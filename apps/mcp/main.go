package main

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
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
	ID         string `json:"id"`
	Context    int    `json:"contextWindow"`
	MaxInput   int    `json:"maxInput,omitempty"`
	MaxOutput  int    `json:"maxOutput"`
	Repository string `json:"repository,omitempty"`
	Revision   string `json:"revision,omitempty"`
}
type catalog struct {
	GPT      []model `json:"gpt"`
	DeepSeek []model `json:"deepseek"`
	Gemini   []model `json:"gemini"`
	Updated  string  `json:"updated"`
}

var active atomic.Pointer[catalog]

func install(data []byte) error {
	var c catalog
	if json.Unmarshal(data, &c) != nil || len(c.GPT) == 0 || len(c.DeepSeek) != 2 || len(c.Gemini) == 0 || c.Updated == "" {
		return errors.New("invalid catalog")
	}
	for _, group := range [][]model{c.GPT, c.DeepSeek, c.Gemini} {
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
	data, err := io.ReadAll(io.LimitReader(r.Body, 65536))
	if err != nil || r.StatusCode != 200 || install(data) != nil {
		log.Print("catalog refresh rejected")
	}
}

type countArgs struct {
	Text string `json:"text"`
}
type countResult struct {
	Tokens   int    `json:"tokens"`
	Encoding string `json:"encoding"`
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
	for _, group := range [][]model{c.GPT, c.DeepSeek, c.Gemini} {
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
func handler() http.Handler {
	srv := mcp.NewServer(&mcp.Implementation{Name: "token-paper", Version: "1.0.0"}, nil)
	mcp.AddTool(srv, &mcp.Tool{Name: "list_models", Description: "List model IDs, token limits and catalog date. No inference."}, func(context.Context, *mcp.CallToolRequest, struct{}) (*mcp.CallToolResult, catalog, error) {
		return nil, *active.Load(), nil
	})
	mcp.AddTool(srv, &mcp.Tool{Name: "context_budget", Description: "Check a token count plus optional output reserve for a listed model."}, func(_ context.Context, _ *mcp.CallToolRequest, a budgetArgs) (*mcp.CallToolResult, budgetResult, error) {
		r, e := budget(a)
		return nil, r, e
	})
	codec, err := tokenizer.Get(tokenizer.O200kBase)
	if err != nil {
		panic(err)
	}
	busy := make(chan struct{}, 1)
	mcp.AddTool(srv, &mcp.Tool{Name: "count_tokens", Description: "Count plain text using o200k_base only, up to 32 KiB. No chat overhead. Do not send secrets."}, func(_ context.Context, _ *mcp.CallToolRequest, a countArgs) (*mcp.CallToolResult, countResult, error) {
		if len(a.Text) > 32768 {
			return nil, countResult{}, errors.New("text exceeds 32 KiB")
		}
		select {
		case busy <- struct{}{}:
			defer func() { <-busy }()
		default:
			return nil, countResult{}, errors.New("busy, retry later")
		}
		n, e := codec.Count(a.Text)
		return nil, countResult{n, "o200k_base"}, e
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
