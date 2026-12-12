package server

import (
	"caorushizi.cn/mediago/internal/core"
	"caorushizi.cn/mediago/internal/db"
	"caorushizi.cn/mediago/internal/logger"
	"go.uber.org/zap"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestTaskCenterRetainsAuthOriginAndReadOnlyBoundary(t *testing.T) {
	previous := logger.Logger
	logger.Logger = zap.NewNop()
	t.Cleanup(func() { logger.Logger = previous })
	database, err := db.New(filepath.Join(t.TempDir(), "tasks.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer database.Close()
	secret := "private-request-header"
	database.DB.Create(&db.Video{Name: "download", URL: "https://example.org/a.mp4", Headers: &secret})
	database.DB.Create(&db.Conversion{Path: "fixture", Status: "done", OutputFormat: "mp4"})
	s := New(core.NewTaskQueue(nil, 1), nil, database, playbackTestConfig{"apiKey": "fixture-key", "language": "en"}, Options{EnableAuth: true, DesktopOrigins: true})
	for _, tc := range []struct {
		route, key, origin string
		code               int
	}{
		{"/api/task-center", "", "", 401},
		{"/api/task-center/conversion/1", "", "", 401},
		{"/api/task-center", "fixture-key", "https://external.example", 403},
		{"/api/task-center", "fixture-key", "", 200},
		{"/api/task-center/download/1", "fixture-key", "", 200},
		{"/api/task-center/conversion/1", "fixture-key", "", 200},
		{"/api/task-center/conversion/999", "fixture-key", "", 404},
		{"/api/task-center/download/999", "fixture-key", "", 404},
		{"/api/task-center/other/1", "fixture-key", "", 400},
		{"/api/task-center/download/-1", "fixture-key", "", 400},
		{"/api/task-center?kind=video%7Caudio", "fixture-key", "", 400},
		{"/api/task-center?current=oops", "fixture-key", "", 400},
	} {
		r := httptest.NewRequest("GET", "http://127.0.0.1"+tc.route, nil)
		r.Header.Set("X-API-Key", tc.key)
		if tc.origin != "" {
			r.Header.Set("Origin", tc.origin)
		}
		w := httptest.NewRecorder()
		s.Engine().ServeHTTP(w, r)
		if w.Code != tc.code {
			t.Fatalf("%s key=%t origin=%s got %d %s", tc.route, tc.key != "", tc.origin, w.Code, w.Body.String())
		}
		if strings.Contains(w.Body.String(), secret) {
			t.Fatal("task center exposed request headers")
		}
	}
	w := httptest.NewRecorder()
	r := httptest.NewRequest("DELETE", "http://127.0.0.1/api/task-center/download/1", nil)
	r.Header.Set("X-API-Key", "fixture-key")
	s.Engine().ServeHTTP(w, r)
	if w.Code != 404 {
		t.Fatal("aggregate accepted a mutation")
	}
	var downloads, conversions int64
	database.DB.Model(&db.Video{}).Count(&downloads)
	database.DB.Model(&db.Conversion{}).Count(&conversions)
	if downloads != 1 || conversions != 1 {
		t.Fatal("read-only checks changed records")
	}
}
