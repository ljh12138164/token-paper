package main

import (
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func TestService(t *testing.T) {
	if install(seed) != nil {
		t.Fatal("seed")
	}
	b, e := budget(budgetArgs{"gpt-6.2-sol", 930000, 1000})
	if e != nil || b.Fits || b.Remaining != -8000 {
		t.Fatal(b, e)
	}
	if install([]byte("{}")) == nil || active.Load() == nil {
		t.Fatal("invalid data accepted")
	}
	t.Setenv("GEMINI_API_KEY", "")
	h := handler()
	for _, tc := range []struct {
		body, origin string
		code         int
		want         string
	}{
		{`{"jsonrpc":"2.0","id":1,"method":"tools/list"}`, "", 200, "estimate_cost"},
		{`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"count_tokens","arguments":{"text":"你好，世界"}}}`, "", 200, `"tokens":3`},
		{`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"count_tokens","arguments":{"text":"hi","model":"gemini-3.8-flash"}}}`, "", 200, "GEMINI_API_KEY not set"},
		{`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"count_tokens","arguments":{"text":"hi","model":"unknown-foo"}}}`, "", 200, "unsupported model"},
		{`{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"estimate_cost","arguments":{"model":"gpt-6.1-terra","inputTokens":10000,"cachedReadTokens":4000,"outputTokens":1000,"requestsPerDay":100,"days":30,"inputRatePer1M":2,"cacheReadRatePer1M":0.5,"outputRatePer1M":8}}}`, "", 200, `"periodTotalUsd":66`},
		{`{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"estimate_cost","arguments":{"model":"deepseek-flash","inputTokens":500000,"outputTokens":100000,"requestsPerDay":1,"days":1}}}`, "", 200, `"perRequestTotalUsd":0.27`},
		{`{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"estimate_cost","arguments":{"model":"qwen-3.5","inputTokens":1000,"outputTokens":100}}}`, "", 200, `"verified":true`},
		{`{"jsonrpc":"2.0","id":11,"method":"tools/call","params":{"name":"estimate_cost","arguments":{"model":"unverified-custom","inputTokens":1000,"outputTokens":100}}}`, "", 200, `"perRequestTotalUsd":null`},
		{`{"jsonrpc":"2.0","id":8,"method":"tools/list"}`, "", 200, "estimate_agent_cost"},
		{`{"jsonrpc":"2.0","id":9,"method":"tools/call","params":{"name":"estimate_agent_cost","arguments":{"model":"claude-sonnet-5-6","turns":10,"systemAndToolsTokens":4500,"userTurnTokens":800,"toolResultGrowthPerTurn":1800,"visibleOutputTokens":600,"reasoningMultiplier":1.5,"promptCacheEnabled":true,"cacheHitRatio":0.85,"runsCount":1000}}}`, "", 200, `"cacheSavingsPct"`},
		{`{"jsonrpc":"2.0","id":10,"method":"tools/call","params":{"name":"estimate_agent_cost","arguments":{"model":"qwen-3.5","turns":3,"systemAndToolsTokens":1000,"userTurnTokens":200,"toolResultGrowthPerTurn":500,"visibleOutputTokens":200}}}`, "", 200, `"cacheSavingsPct":0`},
		{`{"jsonrpc":"2.0","id":12,"method":"tools/call","params":{"name":"estimate_agent_cost","arguments":{"model":"unverified-custom","turns":3,"systemAndToolsTokens":1000,"userTurnTokens":200,"toolResultGrowthPerTurn":500,"visibleOutputTokens":200}}}`, "", 200, `"singleRunUsd":null`},
		{strings.Repeat("a", 65537), "", 413, ""},
		{"{}", "https://invalid.example", 403, ""},
	} {
		req := httptest.NewRequest("POST", "http://localhost/mcp", strings.NewReader(tc.body))
		req.Header.Set("Accept", "application/json, text/event-stream")
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Origin", tc.origin)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != tc.code || !strings.Contains(w.Body.String(), tc.want) {
			t.Errorf("%d %s", w.Code, w.Body.String())
		}
	}

	// Verify live catalog pricing overrides static verifiedPrices dynamically.
	liveCat := *active.Load()
	liveCat.Updated = "2027-01-12T00:00:00Z"
	liveCat.Claude = []model{{ID: "claude-sonnet-5-6", Label: "Claude Sonnet 5.6", Context: 1000000, MaxOutput: 128000}}
	cr := 0.05
	liveCat.Pricing = map[string]livePriceEntry{
		"gemini-4-neon": {
			Tiers:          []livePriceTier{{MaxInput: nil, Label: "live", Input: 2.5, Cache: &cr, Output: 12}},
			CacheWriteMult: 1.25,
		},
	}
	active.Store(&liveCat)
	res, err := estimateCost(costArgs{Model: "gemini-4-neon", InputTokens: 1000000, OutputTokens: 0})
	if err != nil || !res.Verified || res.PricingVersion != "live-2027-01-12" || res.PerRequestTotalUSD == nil || *res.PerRequestTotalUSD != 2.5 {
		t.Fatalf("unexpected live estimateCost: %+v err=%v", res, err)
	}
}

func TestDeepSeekParity(t *testing.T) {
	path := os.Getenv("DEEPSEEK_TOKENIZER_JSON")
	if path == "" {
		t.Skip("DEEPSEEK_TOKENIZER_JSON not set")
	}
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	tok, err := parseDeepSeekTokenizer(data, "DeepSeek-V4.1-Flash-1214", "1589ebaad349c28fa53ee02584ff0b48c1728522")
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		text string
		want int
	}{
		{"hello world", 2},
		{"你好，世界", 3},
		{"const 变量 = 123.4", 8},
		{"line1\r\nline2", 6},
		{`{"键":"值"}`, 5},
		{"🧑‍💻", 5},
		{"e\u0301", 2},
		{"<｜System｜>", 1},
	} {
		got, err := tok.count(tc.text)
		if err != nil || got != tc.want {
			t.Errorf("count(%q) = %d (err=%v), want %d", tc.text, got, err, tc.want)
		}
	}
}
