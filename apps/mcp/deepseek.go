package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/dlclark/regexp2/v2"
)

type hfTokenizerFile struct {
	AddedTokens []struct {
		ID      int    `json:"id"`
		Content string `json:"content"`
	} `json:"added_tokens"`
	PreTokenizer struct {
		Type          string `json:"type"`
		Pretokenizers []struct {
			Type    string `json:"type"`
			Pattern struct {
				Regex string `json:"Regex"`
			} `json:"pattern"`
		} `json:"pretokenizers"`
	} `json:"pre_tokenizer"`
	Model struct {
		Type   string          `json:"type"`
		Vocab  map[string]int  `json:"vocab"`
		Merges json.RawMessage `json:"merges"`
	} `json:"model"`
}

type dsTokenizer struct {
	repo       string
	revision   string
	vocab      map[string]uint32
	byteTokens [256]uint32
	ranks      map[uint64]uint32
	splits     []*regexp2.Regexp
	addedMap   map[string]uint32
	addedRe    *regexp.Regexp
}

var (
	dsMu    sync.Mutex
	dsCache = make(map[string]*dsTokenizer)

	byteToUnicode [256]rune
	initByteOnce  sync.Once
)

func initByteTable() {
	initByteOnce.Do(func() {
		var bs [256]bool
		for b := 33; b <= 126; b++ {
			bs[b] = true
			byteToUnicode[b] = rune(b)
		}
		for b := 161; b <= 172; b++ {
			bs[b] = true
			byteToUnicode[b] = rune(b)
		}
		for b := 174; b <= 255; b++ {
			bs[b] = true
			byteToUnicode[b] = rune(b)
		}
		extra := 0
		for b := 0; b < 256; b++ {
			if !bs[b] {
				byteToUnicode[b] = rune(256 + extra)
				extra++
			}
		}
	})
}

func parseDeepSeekTokenizer(data []byte, repo, revision string) (*dsTokenizer, error) {
	initByteTable()
	var raw hfTokenizerFile
	if err := json.Unmarshal(data, &raw); err != nil {
		return nil, fmt.Errorf("parse tokenizer.json: %w", err)
	}
	if raw.Model.Type != "BPE" || len(raw.Model.Vocab) == 0 {
		return nil, errors.New("unsupported tokenizer model")
	}

	vocab := make(map[string]uint32, len(raw.Model.Vocab))
	for tok, id := range raw.Model.Vocab {
		vocab[tok] = uint32(id)
	}

	var byteTokens [256]uint32
	for b := 0; b < 256; b++ {
		id, ok := vocab[string(byteToUnicode[b])]
		if !ok {
			return nil, fmt.Errorf("missing byte token for %d", b)
		}
		byteTokens[b] = id
	}

	// Parse merges (supports both ["a b", ...] and [["a","b"], ...] formats).
	ranks := make(map[uint64]uint32, 130000)
	var strMerges []string
	if err := json.Unmarshal(raw.Model.Merges, &strMerges); err == nil {
		for i, line := range strMerges {
			a, b, ok := strings.Cut(line, " ")
			if !ok {
				continue
			}
			idA, okA := vocab[a]
			idB, okB := vocab[b]
			if okA && okB {
				ranks[uint64(idA)<<32|uint64(idB)] = uint32(i)
			}
		}
	} else {
		var pairMerges [][2]string
		if err2 := json.Unmarshal(raw.Model.Merges, &pairMerges); err2 != nil {
			return nil, fmt.Errorf("parse merges: %w", err2)
		}
		for i, pair := range pairMerges {
			idA, okA := vocab[pair[0]]
			idB, okB := vocab[pair[1]]
			if okA && okB {
				ranks[uint64(idA)<<32|uint64(idB)] = uint32(i)
			}
		}
	}

	// Build exact merged token ID lookup using token string concatenation during merge.
	var splits []*regexp2.Regexp
	for _, pt := range raw.PreTokenizer.Pretokenizers {
		if pt.Type == "Split" && pt.Pattern.Regex != "" {
			re, err := regexp2.Compile(pt.Pattern.Regex, regexp2.Unicode)
			if err != nil {
				return nil, fmt.Errorf("compile split regex: %w", err)
			}
			re.MatchTimeout = 2 * time.Second
			splits = append(splits, re)
		}
	}
	if len(splits) == 0 {
		return nil, errors.New("missing split pre-tokenizers")
	}

	addedMap := make(map[string]uint32, len(raw.AddedTokens))
	addedList := make([]string, 0, len(raw.AddedTokens))
	for _, at := range raw.AddedTokens {
		if at.Content == "" {
			continue
		}
		if _, exists := addedMap[at.Content]; !exists {
			addedMap[at.Content] = uint32(at.ID)
			addedList = append(addedList, at.Content)
		}
	}
	var addedRe *regexp.Regexp
	if len(addedList) > 0 {
		sort.Slice(addedList, func(i, j int) bool {
			if len(addedList[i]) != len(addedList[j]) {
				return len(addedList[i]) > len(addedList[j])
			}
			return addedList[i] < addedList[j]
		})
		escaped := make([]string, len(addedList))
		for i, s := range addedList {
			escaped[i] = regexp.QuoteMeta(s)
		}
		re, err := regexp.Compile(strings.Join(escaped, "|"))
		if err != nil {
			return nil, fmt.Errorf("compile added tokens: %w", err)
		}
		addedRe = re
	}

	tok := &dsTokenizer{
		repo:       repo,
		revision:   revision,
		vocab:      vocab,
		byteTokens: byteTokens,
		ranks:      ranks,
		splits:     splits,
		addedMap:   addedMap,
		addedRe:    addedRe,
	}

	// Self-verify against DeepSeek golden IDs before exposing.
	if ids, err := tok.encode("hello world"); err != nil || len(ids) != 2 || ids[0] != 33310 || ids[1] != 2058 {
		return nil, fmt.Errorf("deepseek self-test failed for hello world: %v %v", ids, err)
	}
	if ids, err := tok.encode("你好，世界"); err != nil || len(ids) != 3 || ids[0] != 30594 || ids[1] != 303 || ids[2] != 3427 {
		return nil, fmt.Errorf("deepseek self-test failed for zh sample: %v %v", ids, err)
	}
	return tok, nil
}

func splitIsolated(pieces []string, re *regexp2.Regexp) ([]string, error) {
	out := make([]string, 0, len(pieces))
	for _, s := range pieces {
		if s == "" {
			continue
		}
		m, err := re.FindStringMatch(s)
		if err != nil {
			return nil, err
		}
		if m == nil {
			out = append(out, s)
			continue
		}
		pos := 0
		for m != nil {
			idx, length := m.ByteRange()
			if idx > pos {
				out = append(out, s[pos:idx])
			}
			if length > 0 {
				out = append(out, s[idx:idx+length])
			}
			pos = idx + length
			m, err = re.FindNextMatch(m)
			if err != nil {
				return nil, err
			}
		}
		if pos < len(s) {
			out = append(out, s[pos:])
		}
	}
	return out, nil
}

func (t *dsTokenizer) bpePiece(piece string) []uint32 {
	if len(piece) == 0 {
		return nil
	}
	n := len(piece)
	type sym struct {
		id  uint32
		tok string
	}
	syms := make([]sym, n)
	for i := 0; i < n; i++ {
		b := piece[i]
		syms[i] = sym{id: t.byteTokens[b], tok: string(byteToUnicode[b])}
	}
	if n == 1 {
		return []uint32{syms[0].id}
	}
	for len(syms) > 1 {
		bestIdx := -1
		var bestRank uint32 = ^uint32(0)
		for i := 0; i < len(syms)-1; i++ {
			key := uint64(syms[i].id)<<32 | uint64(syms[i+1].id)
			if rank, ok := t.ranks[key]; ok && rank < bestRank {
				bestRank = rank
				bestIdx = i
			}
		}
		if bestIdx < 0 {
			break
		}
		merged := syms[bestIdx].tok + syms[bestIdx+1].tok
		mergedID, ok := t.vocab[merged]
		if !ok {
			break
		}
		syms[bestIdx] = sym{id: mergedID, tok: merged}
		syms = append(syms[:bestIdx+1], syms[bestIdx+2:]...)
	}
	ids := make([]uint32, len(syms))
	for i, s := range syms {
		ids[i] = s.id
	}
	return ids
}

func (t *dsTokenizer) encode(text string) ([]uint32, error) {
	if text == "" {
		return nil, nil
	}
	var ids []uint32
	encodePlain := func(seg string) error {
		if seg == "" {
			return nil
		}
		pieces := []string{seg}
		for _, re := range t.splits {
			var err error
			pieces, err = splitIsolated(pieces, re)
			if err != nil {
				return err
			}
		}
		for _, p := range pieces {
			ids = append(ids, t.bpePiece(p)...)
		}
		return nil
	}
	if t.addedRe == nil {
		return ids, encodePlain(text)
	}
	matches := t.addedRe.FindAllStringIndex(text, -1)
	pos := 0
	for _, loc := range matches {
		if loc[0] > pos {
			if err := encodePlain(text[pos:loc[0]]); err != nil {
				return nil, err
			}
		}
		ids = append(ids, t.addedMap[text[loc[0]:loc[1]]])
		pos = loc[1]
	}
	if pos < len(text) {
		if err := encodePlain(text[pos:]); err != nil {
			return nil, err
		}
	}
	return ids, nil
}

func (t *dsTokenizer) count(text string) (int, error) {
	ids, err := t.encode(text)
	return len(ids), err
}

func getDeepSeekTokenizer(repo, revision string) (*dsTokenizer, error) {
	if repo == "" || len(revision) != 40 {
		return nil, errors.New("invalid deepseek tokenizer revision")
	}
	key := repo + "@" + revision
	dsMu.Lock()
	defer dsMu.Unlock()
	if tok, ok := dsCache[key]; ok {
		return tok, nil
	}
	data, err := loadDeepSeekVocabBytes(repo, revision)
	if err != nil {
		return nil, err
	}
	tok, err := parseDeepSeekTokenizer(data, repo, revision)
	if err != nil {
		return nil, err
	}
	// Keep at most 2 revisions in memory to stay well under the 240 MiB cap.
	if len(dsCache) >= 2 {
		for k := range dsCache {
			delete(dsCache, k)
			break
		}
	}
	dsCache[key] = tok
	return tok, nil
}

func loadDeepSeekVocabBytes(repo, revision string) ([]byte, error) {
	cacheDir := os.Getenv("DEEPSEEK_VOCAB_CACHE")
	if cacheDir == "" {
		cacheDir = filepath.Join(os.TempDir(), "token-paper-vocab")
	}
	localPath := filepath.Join(cacheDir, repo+"-"+revision+".json")
	if data, err := os.ReadFile(localPath); err == nil && len(data) > 0 {
		return data, nil
	}
	client := http.Client{Timeout: 30 * time.Second}
	var lastErr error
	for _, host := range []string{"https://hf-mirror.com", "https://huggingface.co"} {
		url := fmt.Sprintf("%s/deepseek-ai/%s/resolve/%s/tokenizer.json", host, repo, revision)
		resp, err := client.Get(url)
		if err != nil {
			lastErr = err
			continue
		}
		if resp.StatusCode != 200 {
			resp.Body.Close()
			lastErr = fmt.Errorf("%s HTTP %d", host, resp.StatusCode)
			continue
		}
		data, err := io.ReadAll(io.LimitReader(resp.Body, 16*1024*1024))
		resp.Body.Close()
		if err != nil || len(data) == 0 {
			lastErr = fmt.Errorf("read %s: %w", host, err)
			continue
		}
		if err := os.MkdirAll(cacheDir, 0o755); err == nil {
			_ = os.WriteFile(localPath, data, 0o644)
		}
		return data, nil
	}
	return nil, fmt.Errorf("deepseek vocab unavailable: %w", lastErr)
}
