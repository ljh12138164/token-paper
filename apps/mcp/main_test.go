package main

import (
	"net/http/httptest"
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
	h := handler()
	for _, tc := range []struct {
		body, origin string
		code         int
		want         string
	}{
		{`{"jsonrpc":"2.0","id":1,"method":"tools/list"}`, "", 200, "context_budget"},
		{`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"count_tokens","arguments":{"text":"你好，世界"}}}`, "", 200, `"tokens":3`},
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
}
