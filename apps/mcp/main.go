package main

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"io"
	"log"
	"math"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync/atomic"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/tiktoken-go/tokenizer"
	"golang.org/x/time/rate"
)

//go:embed catalog.json
var seed []byte

type model struct {
	ID               string `json:"id"`
	Provider         string `json:"provider,omitempty"`
	Label            string `json:"label,omitempty"`
	Context          int    `json:"contextWindow"`
	MaxInput         int    `json:"maxInput,omitempty"`
	MaxOutput        int    `json:"maxOutput"`
	Repository       string `json:"repository,omitempty"`
	Revision         string `json:"revision,omitempty"`
	Encoding         string `json:"encoding,omitempty"`
	EncodingVerified bool   `json:"encodingVerified,omitempty"`
}
type livePriceTier struct {
	MaxInput *int     `json:"maxInput"`
	Label    string   `json:"label"`
	Input    float64  `json:"input"`
	Cache    *float64 `json:"cache,omitempty"`
	Output   float64  `json:"output"`
}
type livePriceEntry struct {
	Tiers          []livePriceTier `json:"tiers"`
	CacheWriteMult float64         `json:"cacheWriteMult,omitempty"`
	SourceURL      string          `json:"sourceUrl,omitempty"`
}
type catalog struct {
	GPT      []model                   `json:"gpt"`
	DeepSeek []model                   `json:"deepseek"`
	Gemini   []model                   `json:"gemini"`
	Extra    []model                   `json:"extra,omitempty"`
	Claude   []model                   `json:"claude,omitempty"`
	Pricing  map[string]livePriceEntry `json:"pricing,omitempty"`
	Updated  string                    `json:"updated"`
}

var active atomic.Pointer[catalog]

func install(data []byte) error {
	var c catalog
	if json.Unmarshal(data, &c) != nil || len(c.GPT) == 0 || len(c.DeepSeek) != 2 || len(c.Gemini) == 0 || c.Updated == "" {
		return errors.New("invalid catalog")
	}
	for _, group := range [][]model{c.GPT, c.DeepSeek, c.Gemini, c.Extra, c.Claude} {
		for _, m := range group {
			if m.Context < 1 || m.MaxOutput < 1 || m.MaxOutput > m.Context || m.ID == "" {
				return errors.New("invalid model")
			}
		}
	}
	active.Store(&c)
	return nil
}
func refresh() {
	client := http.Client{Timeout: 12 * time.Second}
	r, err := client.Get("https://token-api.ljhboard.cn/api/catalog")
	if err != nil {
		log.Print("catalog unreachable")
		return
	}
	defer r.Body.Close()
	data, err := io.ReadAll(io.LimitReader(r.Body, 262144))
	if err != nil || r.StatusCode != 200 || install(data) != nil {
		log.Print("catalog refresh rejected")
	}
}

type countArgs struct {
	Text  string `json:"text"`
	Model string `json:"model,omitempty"`
}
type countResult struct {
	Tokens   int    `json:"tokens"`
	Encoding string `json:"encoding"`
	Model    string `json:"model,omitempty"`
	Mode     string `json:"mode,omitempty"`
}
type budgetArgs struct {
	Model   string `json:"model"`
	Input   int    `json:"inputTokens"`
	Reserve int    `json:"reserveOutput,omitempty"`
}
type budgetResult struct {
	InputLimit int  `json:"inputLimit"`
	Remaining  int  `json:"remaining"`
	Fits       bool `json:"fits"`
}

func budget(a budgetArgs) (budgetResult, error) {
	c := active.Load()
	for _, group := range [][]model{c.GPT, c.DeepSeek, c.Gemini, c.Extra, c.Claude} {
		for _, m := range group {
			if m.ID != a.Model {
				continue
			}
			if a.Input < 0 || a.Reserve < 0 || a.Reserve > m.MaxOutput {
				return budgetResult{}, errors.New("invalid input or output reserve")
			}
			n := m.Context - a.Reserve
			if m.MaxInput > 0 {
				n = min(n, m.MaxInput)
			}
			// Earlier Gemini models publish separate input and output limits.
			if strings.HasPrefix(m.ID, "gemini-3") {
				n = m.Context
			}
			return budgetResult{n, n - a.Input, a.Input <= n}, nil
		}
	}
	return budgetResult{}, errors.New("unknown model, call list_models")
}

var geminiLimiter = rate.NewLimiter(rate.Every(6*time.Second), 3)

func countGeminiRemote(ctx context.Context, modelID, text string) (int, error) {
	key := os.Getenv("GEMINI_API_KEY")
	if key == "" {
		return 0, errors.New("gemini remote counting is disabled on this server (GEMINI_API_KEY not set); use the web UI or a local gpt/deepseek model")
	}
	if !geminiLimiter.Allow() {
		return 0, errors.New("gemini rate limit reached, retry later")
	}
	c := active.Load()
	allowed := false
	for _, m := range c.Gemini {
		if m.ID == modelID {
			allowed = true
			break
		}
	}
	if !allowed {
		return 0, errors.New("unknown or disallowed gemini model, call list_models")
	}
	payload, _ := json.Marshal(map[string]any{
		"contents": []map[string]any{
			{"role": "user", "parts": []map[string]string{{"text": text}}},
		},
	})
	endpoint := "https://generativelanguage.googleapis.com/v1beta/models/" + url.PathEscape(modelID) + ":countTokens"
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return 0, err
	}
	req.Header.Set("content-type", "application/json")
	req.Header.Set("x-goog-api-key", key)
	client := http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return 0, errors.New("gemini upstream unavailable")
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return 0, errors.New("gemini upstream returned non-200")
	}
	var out struct {
		TotalTokens *int `json:"totalTokens"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 4096)).Decode(&out); err != nil || out.TotalTokens == nil || *out.TotalTokens < 0 {
		return 0, errors.New("invalid gemini response")
	}
	return *out.TotalTokens, nil
}

func findDeepSeekModel(modelID string) (model, bool) {
	c := active.Load()
	for _, m := range c.DeepSeek {
		if m.ID == modelID {
			return m, true
		}
	}
	return model{}, false
}

type costArgs struct {
	Model              string   `json:"model"`
	InputTokens        int      `json:"inputTokens"`
	CachedReadTokens   int      `json:"cachedReadTokens,omitempty"`
	OutputTokens       int      `json:"outputTokens"`
	RequestsPerDay     *int     `json:"requestsPerDay,omitempty"`
	Days               *int     `json:"days,omitempty"`
	InputRatePer1M     *float64 `json:"inputRatePer1M,omitempty"`
	CacheReadRatePer1M *float64 `json:"cacheReadRatePer1M,omitempty"`
	OutputRatePer1M    *float64 `json:"outputRatePer1M,omitempty"`
}
type costResult struct {
	Model               string   `json:"model"`
	PricingVersion      string   `json:"pricingVersion"`
	Tier                string   `json:"tier"`
	Verified            bool     `json:"verified"`
	IsLocalAssumption   bool     `json:"isLocalAssumption"`
	UncachedInputTokens int      `json:"uncachedInputTokens"`
	CachedReadTokens    int      `json:"cachedReadTokens"`
	OutputTokens        int      `json:"outputTokens"`
	TotalRequests       int      `json:"totalRequests"`
	PerRequestTotalUSD  *float64 `json:"perRequestTotalUsd"`
	PeriodTotalUSD      *float64 `json:"periodTotalUsd"`
	Note                string   `json:"note,omitempty"`
}

type rateTier struct {
	maxInput   int // 0 means unbounded
	label      string
	input, cache, output float64
}

const pricingCatalogVersion = "2027-01-02-v2"

var verifiedPrices = map[string]struct {
	note  string
	tiers []rateTier
}{
	"gpt-6.3-astra": {
		note: "OpenAI official pricing; >272K input switches to long-context tier",
		tiers: []rateTier{
			{272000, "short (<=272K)", 8, 0.4, 40},
			{0, "long (>272K)", 16, 0.8, 60},
		},
	},
	"gpt-6.2-sol": {
		note: "OpenAI official pricing; >272K input switches to long-context tier",
		tiers: []rateTier{
			{272000, "short (<=272K)", 2, 0.1, 10},
			{0, "long (>272K)", 4, 0.2, 15},
		},
	},
	"gpt-6.1-terra": {
		note: "OpenAI official pricing; >272K input switches to long-context tier",
		tiers: []rateTier{
			{272000, "short (<=272K)", 1, 0.05, 5},
			{0, "long (>272K)", 2, 0.1, 7.5},
		},
	},
	"gpt-6-luna": {
		note: "OpenAI official pricing; >272K input switches to long-context tier",
		tiers: []rateTier{
			{272000, "short (<=272K)", 0.1, 0.01, 0.5},
			{0, "long (>272K)", 0.2, 0.02, 0.75},
		},
	},
	"deepseek-flash": {
		note: "DeepSeek-V4.1-Flash-1214 peak rate; off-peak/weekends/CN holidays are 50% off",
		tiers: []rateTier{{0, "standard (peak)", 0.3, 0.006, 1.2}},
	},
	"deepseek-v4-pro": {
		note: "DeepSeek-V4-Pro-0813 peak rate; off-peak/weekends/CN holidays are 50% off",
		tiers: []rateTier{{0, "standard (peak)", 1.32, 0.044, 3.96}},
	},
	"claude-opus-5-6": {
		note: "Anthropic official pricing; 5m cache write 1.25x, Batch API 50% off",
		tiers: []rateTier{{0, "standard", 4, 0.2, 20}},
	},
	"claude-sonnet-5-6": {
		note: "Anthropic official pricing; 5m cache write 1.25x, Batch API 50% off",
		tiers: []rateTier{{0, "standard", 2, 0.1, 10}},
	},
	"claude-haiku-5-5": {
		note: "Anthropic official pricing; >100K input switches to long-context tier",
		tiers: []rateTier{
			{100000, "short (<=100K)", 0.1, 0.01, 0.5},
			{0, "long (>100K)", 0.5, 0.05, 2.5},
		},
	},
	"gemini-4-carbon": {
		note: "Google Gemini official paid tier; thinking tokens bill as output",
		tiers: []rateTier{{0, "standard", 4, 0.2, 20}},
	},
	"gemini-4-neon": {
		note: "Google Gemini official paid tier; thinking tokens bill as output",
		tiers: []rateTier{{0, "standard", 3, 0.15, 15}},
	},
	"gemini-4-hydrogen": {
		note: "Google Gemini 4 Flash tier; thinking tokens bill as output",
		tiers: []rateTier{{0, "standard", 1.5, 0.075, 7.5}},
	},
	"gemini-3.8-flash": {
		note: "Google Gemini 3.8 Flash standard paid tier (2027-01-01 updated rate)",
		tiers: []rateTier{{0, "standard", 1.5, 0.15, 7.5}},
	},
	"gemini-3.6-flash": {
		note: "Google Gemini 3.6 Flash standard paid tier (2027-01-01 updated rate)",
		tiers: []rateTier{{0, "standard", 1.5, 0.15, 7.5}},
	},
	"gemini-3.1-pro-preview": {
		note: "Google Gemini 3.1 Pro; >200K input switches to long-context tier",
		tiers: []rateTier{
			{200000, "short (<=200K)", 2, 0.2, 12},
			{0, "long (>200K)", 4, 0.4, 18},
		},
	},
	"gemini-3.5-flash-lite": {
		note: "Google Gemini 3.5 Flash-Lite standard paid tier",
		tiers: []rateTier{{0, "standard", 0.3, 0.03, 2.5}},
	},
	"gemini-3.1-flash-lite": {
		note: "Google Gemini 3.1 Flash-Lite standard paid tier",
		tiers: []rateTier{{0, "standard", 0.25, 0.025, 1.5}},
	},
	"qwen-3.5": {
		note: "Alibaba Cloud Model Studio International Qwen3.5-397B-A17B (<=256K); context caching unsupported",
		tiers: []rateTier{{0, "standard (397B-A17B)", 0.6, -1, 3.6}},
	},
	"glm-5": {
		note: "Z.AI official international USD pricing for GLM-5",
		tiers: []rateTier{{0, "standard", 1, 0.2, 3.2}},
	},
	"kimi-k3": {
		note: "Moonshot AI official international USD pricing for Kimi K3 (90% cache discount; reasoning billed as output)",
		tiers: []rateTier{{0, "standard", 3, 0.3, 15}},
	},
}

func roundUSD(v float64) float64 {
	return math.Round(v*1e9) / 1e9
}

func resolvePriceEntry(modelID string) (tiers []rateTier, cacheWriteMult float64, note string, version string, verified bool) {
	version = pricingCatalogVersion
	staticEntry, hasStatic := verifiedPrices[modelID]
	defaultCW := 1.0
	if strings.HasPrefix(modelID, "claude-") {
		defaultCW = 1.25
	}
	if c := active.Load(); c != nil && len(c.Pricing) > 0 {
		if live, ok := c.Pricing[modelID]; ok && len(live.Tiers) > 0 {
			out := make([]rateTier, 0, len(live.Tiers))
			for idx, lt := range live.Tiers {
				maxIn := 0
				if lt.MaxInput != nil && *lt.MaxInput > 0 {
					maxIn = *lt.MaxInput
				}
				ca := -1.0
				if lt.Cache != nil && *lt.Cache >= 0 {
					ca = *lt.Cache
				} else if hasStatic {
					stIdx := idx
					if stIdx >= len(staticEntry.tiers) {
						stIdx = len(staticEntry.tiers) - 1
					}
					if staticEntry.tiers[stIdx].cache >= 0 {
						ca = staticEntry.tiers[stIdx].cache
					}
				}
				out = append(out, rateTier{maxInput: maxIn, label: lt.Label, input: lt.Input, cache: ca, output: lt.Output})
			}
			cw := defaultCW
			if live.CacheWriteMult >= 1.0 && live.CacheWriteMult <= 5.0 {
				cw = live.CacheWriteMult
			}
			if len(c.Updated) >= 10 {
				version = "live-" + c.Updated[:10]
			}
			n := "Live auto-synced upstream pricing (zero-markup)"
			if hasStatic && staticEntry.note != "" {
				n = staticEntry.note
			}
			return out, cw, n, version, true
		}
	}
	if hasStatic {
		return staticEntry.tiers, defaultCW, staticEntry.note, version, true
	}
	return nil, defaultCW, "", version, false
}

func estimateCost(a costArgs) (costResult, error) {
	if a.InputTokens < 0 || a.CachedReadTokens < 0 || a.OutputTokens < 0 {
		return costResult{}, errors.New("token counts must be non-negative integers")
	}
	if a.CachedReadTokens > a.InputTokens {
		return costResult{}, errors.New("cachedReadTokens cannot exceed inputTokens")
	}
	reqPerDay := 1
	if a.RequestsPerDay != nil {
		if *a.RequestsPerDay < 0 {
			return costResult{}, errors.New("requestsPerDay must be non-negative")
		}
		reqPerDay = *a.RequestsPerDay
	}
	days := 30
	if a.Days != nil {
		if *a.Days < 0 {
			return costResult{}, errors.New("days must be non-negative")
		}
		days = *a.Days
	}
	if c := active.Load(); c != nil {
		for _, group := range [][]model{c.GPT, c.DeepSeek, c.Gemini, c.Extra, c.Claude} {
			for _, m := range group {
				if m.ID != a.Model {
					continue
				}
				if a.OutputTokens > m.MaxOutput {
					return costResult{}, errors.New("outputTokens exceeds model maxOutput")
				}
				if a.InputTokens > m.Context-a.OutputTokens {
					return costResult{}, errors.New("inputTokens + outputTokens exceeds model contextWindow")
				}
			}
		}
	}
	uncached := a.InputTokens - a.CachedReadTokens
	totalReqs := reqPerDay * days
	res := costResult{
		Model:               a.Model,
		PricingVersion:      pricingCatalogVersion,
		UncachedInputTokens: uncached,
		CachedReadTokens:    a.CachedReadTokens,
		OutputTokens:        a.OutputTokens,
		TotalRequests:       totalReqs,
	}
	var inR, caR, outR *float64
	if tiers, _, note, version, ok := resolvePriceEntry(a.Model); ok {
		res.Verified = true
		res.Note = note
		res.PricingVersion = version
		chosen := tiers[len(tiers)-1]
		for _, tier := range tiers {
			if tier.maxInput == 0 || a.InputTokens <= tier.maxInput {
				chosen = tier
				break
			}
		}
		res.Tier = chosen.label
		vIn, vOut := chosen.input, chosen.output
		inR, outR = &vIn, &vOut
		if chosen.cache >= 0 {
			vCa := chosen.cache
			caR = &vCa
		}
	} else {
		res.Tier = "unknown"
		res.Note = "No verified official rate for this model; pass custom rates to simulate"
	}
	if a.InputRatePer1M != nil {
		if *a.InputRatePer1M < 0 {
			return costResult{}, errors.New("rates must be non-negative")
		}
		inR = a.InputRatePer1M
		res.IsLocalAssumption = true
	}
	if a.CacheReadRatePer1M != nil {
		if *a.CacheReadRatePer1M < 0 {
			return costResult{}, errors.New("rates must be non-negative")
		}
		caR = a.CacheReadRatePer1M
		res.IsLocalAssumption = true
	}
	if a.OutputRatePer1M != nil {
		if *a.OutputRatePer1M < 0 {
			return costResult{}, errors.New("rates must be non-negative")
		}
		outR = a.OutputRatePer1M
		res.IsLocalAssumption = true
	}
	if (uncached > 0 && inR == nil) || (a.CachedReadTokens > 0 && caR == nil) || (a.OutputTokens > 0 && outR == nil) {
		return res, nil
	}
	var perReq float64
	if uncached > 0 {
		perReq += (float64(uncached) / 1e6) * (*inR)
	}
	if a.CachedReadTokens > 0 {
		perReq += (float64(a.CachedReadTokens) / 1e6) * (*caR)
	}
	if a.OutputTokens > 0 {
		perReq += (float64(a.OutputTokens) / 1e6) * (*outR)
	}
	pReq := roundUSD(perReq)
	pTot := roundUSD(perReq * float64(totalReqs))
	res.PerRequestTotalUSD = &pReq
	res.PeriodTotalUSD = &pTot
	return res, nil
}

type agentCostArgs struct {
	Model                   string   `json:"model"`
	Turns                   int      `json:"turns"`
	SystemAndToolsTokens    int      `json:"systemAndToolsTokens"`
	UserTurnTokens          int      `json:"userTurnTokens"`
	ToolResultGrowthPerTurn int      `json:"toolResultGrowthPerTurn"`
	VisibleOutputTokens     int      `json:"visibleOutputTokens"`
	ReasoningMultiplier     float64  `json:"reasoningMultiplier,omitempty"`
	PromptCacheEnabled      *bool    `json:"promptCacheEnabled,omitempty"`
	CacheHitRatio           *float64 `json:"cacheHitRatio,omitempty"`
	RunsCount               *int     `json:"runsCount,omitempty"`
}

type agentCostResult struct {
	Model                       string   `json:"model"`
	PricingVersion              string   `json:"pricingVersion"`
	Verified                    bool     `json:"verified"`
	Overflow                    bool     `json:"overflow"`
	PeakTurnInputTokens         int      `json:"peakTurnInputTokens"`
	PerTurnBillableOutputTokens int      `json:"perTurnBillableOutputTokens"`
	TotalUncachedInputTokens    int      `json:"totalUncachedInputTokens"`
	TotalCachedReadTokens       int      `json:"totalCachedReadTokens"`
	TotalVisibleOutputTokens    int      `json:"totalVisibleOutputTokens"`
	TotalReasoningOutputTokens  int      `json:"totalReasoningOutputTokens"`
	RunsCount                   int      `json:"runsCount"`
	SingleRunUSD                *float64 `json:"singleRunUsd"`
	SingleRunNoCacheUSD         *float64 `json:"singleRunNoCacheUsd"`
	BatchRunsUSD                *float64 `json:"batchRunsUsd"`
	CacheSavingsPct             *float64 `json:"cacheSavingsPct"`
	ReasoningSharePct           *float64 `json:"reasoningSharePct"`
	Note                        string   `json:"note,omitempty"`
}

func estimateAgentCost(a agentCostArgs) (agentCostResult, error) {
	if a.Turns < 1 || a.Turns > 50 {
		return agentCostResult{}, errors.New("turns must be between 1 and 50")
	}
	if a.SystemAndToolsTokens < 0 || a.UserTurnTokens < 0 || a.ToolResultGrowthPerTurn < 0 || a.VisibleOutputTokens < 0 {
		return agentCostResult{}, errors.New("token counts must be non-negative integers")
	}
	if math.IsNaN(a.ReasoningMultiplier) || math.IsInf(a.ReasoningMultiplier, 0) || a.ReasoningMultiplier < 0 || a.ReasoningMultiplier > 20 {
		return agentCostResult{}, errors.New("reasoningMultiplier must be between 0 and 20")
	}
	cacheEnabled := true
	if a.PromptCacheEnabled != nil {
		cacheEnabled = *a.PromptCacheEnabled
	}
	hitRatio := 0.8
	if a.CacheHitRatio != nil {
		hitRatio = math.Max(0, math.Min(1, *a.CacheHitRatio))
	}
	runs := 1000
	if a.RunsCount != nil {
		if *a.RunsCount < 1 {
			return agentCostResult{}, errors.New("runsCount must be >= 1")
		}
		runs = *a.RunsCount
	}

	reasoningPerTurn := int(math.Round(float64(a.VisibleOutputTokens) * a.ReasoningMultiplier))
	billableOutPerTurn := a.VisibleOutputTokens + reasoningPerTurn

	tiers, liveCW, note, version, verified := resolvePriceEntry(a.Model)
	cacheWriteMult := 1.0
	if cacheEnabled {
		cacheWriteMult = liveCW
	}
	historyTokens := 0
	peakInput := 0
	totalUncached := 0
	totalCached := 0
	totalVisibleOut := 0
	totalReasoningOut := 0
	singleWithCache := 0.0
	singleNoCache := 0.0
	totalReasoningCost := 0.0

	for t := 1; t <= a.Turns; t++ {
		turnInput := a.SystemAndToolsTokens + historyTokens + a.UserTurnTokens
		if turnInput > peakInput {
			peakInput = turnInput
		}
		repeatable := 0
		if t > 1 {
			repeatable = a.SystemAndToolsTokens + historyTokens
		}
		cachedRead := 0
		if cacheEnabled {
			cachedRead = int(math.Round(float64(repeatable) * hitRatio))
		}
		uncached := turnInput - cachedRead
		totalUncached += uncached
		totalCached += cachedRead
		totalVisibleOut += a.VisibleOutputTokens
		totalReasoningOut += reasoningPerTurn

		if verified {
			chosen := tiers[len(tiers)-1]
			for _, tier := range tiers {
				if tier.maxInput == 0 || turnInput <= tier.maxInput {
					chosen = tier
					break
				}
			}
			effCached := cachedRead
			effUncached := uncached
			cacheRate := chosen.cache
			if chosen.cache < 0 {
				effCached = 0
				effUncached = turnInput
				cacheRate = chosen.input
			}
			writeMult := 1.0
			if t == 1 {
				writeMult = cacheWriteMult
			}
			turnInCost := (float64(effUncached)/1e6)*chosen.input*writeMult + (float64(effCached)/1e6)*cacheRate
			turnNoCacheInCost := (float64(turnInput) / 1e6) * chosen.input
			turnOutCost := (float64(billableOutPerTurn) / 1e6) * chosen.output
			singleWithCache += turnInCost + turnOutCost
			singleNoCache += turnNoCacheInCost + turnOutCost
			totalReasoningCost += (float64(reasoningPerTurn) / 1e6) * chosen.output
		}
		historyTokens += a.UserTurnTokens + a.VisibleOutputTokens + a.ToolResultGrowthPerTurn
	}

	overflow := false
	if c := active.Load(); c != nil {
		for _, group := range [][]model{c.GPT, c.DeepSeek, c.Gemini, c.Extra, c.Claude} {
			for _, m := range group {
				if m.ID != a.Model {
					continue
				}
				if (m.MaxOutput > 0 && billableOutPerTurn > m.MaxOutput) || (m.Context > 0 && peakInput+billableOutPerTurn > m.Context) {
					overflow = true
				}
			}
		}
	}

	res := agentCostResult{
		Model:                       a.Model,
		PricingVersion:              version,
		Verified:                    verified,
		Overflow:                    overflow,
		PeakTurnInputTokens:         peakInput,
		PerTurnBillableOutputTokens: billableOutPerTurn,
		TotalUncachedInputTokens:    totalUncached,
		TotalCachedReadTokens:       totalCached,
		TotalVisibleOutputTokens:    totalVisibleOut,
		TotalReasoningOutputTokens:  totalReasoningOut,
		RunsCount:                   runs,
	}
	if !verified {
		res.Note = "No verified official rate for this model; USD totals are null"
		return res, nil
	}
	res.Note = note
	sWith := roundUSD(singleWithCache)
	sNo := roundUSD(singleNoCache)
	batch := roundUSD(singleWithCache * float64(runs))
	savingsPct := 0.0
	if singleNoCache > 0 {
		savingsPct = math.Round(((math.Max(0, singleNoCache-singleWithCache)/singleNoCache)*100)*10) / 10
	}
	reasonPct := 0.0
	if singleWithCache > 0 {
		reasonPct = math.Round(((totalReasoningCost/singleWithCache)*100)*10) / 10
	}
	res.SingleRunUSD = &sWith
	res.SingleRunNoCacheUSD = &sNo
	res.BatchRunsUSD = &batch
	res.CacheSavingsPct = &savingsPct
	res.ReasoningSharePct = &reasonPct
	return res, nil
}

func handler() http.Handler {
	srv := mcp.NewServer(&mcp.Implementation{Name: "token-paper", Version: "1.2.0"}, nil)
	mcp.AddTool(srv, &mcp.Tool{Name: "list_models", Description: "List model IDs, token limits and catalog date. No inference."}, func(context.Context, *mcp.CallToolRequest, struct{}) (*mcp.CallToolResult, catalog, error) {
		return nil, *active.Load(), nil
	})
	mcp.AddTool(srv, &mcp.Tool{Name: "context_budget", Description: "Check a token count plus optional output reserve for a listed model."}, func(_ context.Context, _ *mcp.CallToolRequest, a budgetArgs) (*mcp.CallToolResult, budgetResult, error) {
		r, e := budget(a)
		return nil, r, e
	})
	mcp.AddTool(srv, &mcp.Tool{Name: "estimate_cost", Description: "Estimate per-request and period USD API cost using verified official pricing (2027-01-02-v2: GPT-6, Claude 5.6/5.5, Gemini 4/3.x, DeepSeek V4) or optional custom overrides. Unknown prices return null instead of $0."}, func(_ context.Context, _ *mcp.CallToolRequest, a costArgs) (*mcp.CallToolResult, costResult, error) {
		r, e := estimateCost(a)
		return nil, r, e
	})
	mcp.AddTool(srv, &mcp.Tool{Name: "estimate_agent_cost", Description: "Simulate multi-turn Agent & reasoning workloads (linear context growth, prompt cache hit savings, reasoning output cost share, overflow detection, and batch 1,000-run USD total) using verified official pricing."}, func(_ context.Context, _ *mcp.CallToolRequest, a agentCostArgs) (*mcp.CallToolResult, agentCostResult, error) {
		r, e := estimateAgentCost(a)
		return nil, r, e
	})
	codec, err := tokenizer.Get(tokenizer.O200kBase)
	if err != nil {
		panic(err)
	}
	busy := make(chan struct{}, 1)
	mcp.AddTool(srv, &mcp.Tool{Name: "count_tokens", Description: "Count plain text up to 32 KiB. Optional model: empty/gpt-* uses o200k_base, deepseek-* uses pinned DeepSeek BPE locally, gemini-* requires server GEMINI_API_KEY. Do not send secrets."}, func(ctx context.Context, _ *mcp.CallToolRequest, a countArgs) (*mcp.CallToolResult, countResult, error) {
		if len(a.Text) > 32768 {
			return nil, countResult{}, errors.New("text exceeds 32 KiB")
		}
		target := strings.TrimSpace(a.Model)
		if strings.HasPrefix(target, "gemini-") {
			n, e := countGeminiRemote(ctx, target, a.Text)
			return nil, countResult{Tokens: n, Encoding: "google-countTokens", Model: target, Mode: "official-api"}, e
		}
		select {
		case busy <- struct{}{}:
			defer func() { <-busy }()
		default:
			return nil, countResult{}, errors.New("busy, retry later")
		}
		if strings.HasPrefix(target, "deepseek-") {
			m, ok := findDeepSeekModel(target)
			if !ok {
				return nil, countResult{}, errors.New("unknown deepseek model, call list_models")
			}
			tok, err := getDeepSeekTokenizer(m.Repository, m.Revision)
			if err != nil {
				return nil, countResult{}, err
			}
			n, err := tok.count(a.Text)
			return nil, countResult{Tokens: n, Encoding: m.Repository, Model: m.ID, Mode: "local-exact"}, err
		}
		if target != "" && target != "o200k_base" && !strings.HasPrefix(target, "gpt-") {
			return nil, countResult{}, errors.New("unsupported model for count_tokens; omit model for o200k_base or pass a gpt-*/deepseek-*/gemini-* ID")
		}
		n, e := codec.Count(a.Text)
		return nil, countResult{Tokens: n, Encoding: "o200k_base", Model: target, Mode: "local-exact"}, e
	})
	rpc := mcp.NewStreamableHTTPHandler(func(*http.Request) *mcp.Server { return srv }, &mcp.StreamableHTTPOptions{Stateless: true, JSONResponse: true})
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(200) })
	mux.HandleFunc("GET /api/models", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "public, max-age=300")
		json.NewEncoder(w).Encode(active.Load())
	})
	throttle := rate.NewLimiter(8, 16)
	slots := make(chan struct{}, 4)
	mux.HandleFunc("POST /mcp", func(w http.ResponseWriter, r *http.Request) {
		if origin := r.Header.Get("Origin"); origin != "" && origin != "https://token.ljhboard.cn" {
			http.Error(w, "origin denied", 403)
			return
		}
		if !throttle.Allow() {
			http.Error(w, "rate limited", 429)
			return
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			http.Error(w, "busy", 429)
			return
		}
		if r.ContentLength > 65536 {
			http.Error(w, "request too large", 413)
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 65536)
		rpc.ServeHTTP(w, r)
	})
	return mux
}
func main() {
	if err := install(seed); err != nil {
		panic(err)
	}
	go func() {
		for {
			refresh()
			time.Sleep(15 * time.Minute)
		}
	}()
	s := http.Server{Addr: "127.0.0.1:18083", Handler: handler(), ReadTimeout: 8 * time.Second, WriteTimeout: 12 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16384}
	log.Fatal(s.ListenAndServe())
}
