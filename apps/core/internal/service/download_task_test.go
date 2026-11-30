package service

import (
	"caorushizi.cn/mediago/internal/db"
	"caorushizi.cn/mediago/internal/db/repo"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestHLSMergedOutputIsAvailableWithoutChangingDirectLookup(t *testing.T) {
	directory := t.TempDir()
	database, err := db.New(filepath.Join(directory, "tasks.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer database.Close()
	repository := repo.NewVideoRepository(database)
	svc := NewDownloadTaskService(repository, nil, nil)
	for _, kind := range []string{"m3u8", "direct"} {
		task, err := svc.AddDownloadTask(&AddDownloadTaskInput{Name: kind, Type: kind, URL: "https://example.com/master.m3u8"})
		if err != nil {
			t.Fatal(err)
		}
		if err := repository.UpdateStatus([]int64{task.ID}, "success"); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(directory, task.Name+".MUX.mp4"), []byte("merged fixture"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	result, err := svc.GetDownloadTasks(1, 10, "", directory)
	if err != nil {
		t.Fatal(err)
	}
	for _, task := range result.List {
		if task.Type == "m3u8" && (!task.Exists || task.File != filepath.Join(directory, "m3u8.MUX.mp4")) {
			t.Fatalf("merged HLS unavailable: %+v", task)
		}
		if task.Type == "direct" && task.Exists {
			t.Fatal("HLS lookup leaked into direct downloads")
		}
	}
}

func TestDuplicateMediaDownloadsKeepExtension(t *testing.T) {
	database, err := db.New(filepath.Join(t.TempDir(), "tasks.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer database.Close()
	svc := NewDownloadTaskService(repo.NewVideoRepository(database), nil, nil)
	for _, ext := range []string{".mp4", ".m4a"} {
		input := &AddDownloadTaskInput{Name: "Flower" + ext, Type: "youtube-single", URL: "https://example.com/flower"}
		first, err := svc.AddDownloadTask(input)
		if err != nil {
			t.Fatal(err)
		}
		second, err := svc.AddDownloadTasks([]*AddDownloadTaskInput{input})
		if err != nil {
			t.Fatal(err)
		}
		if first.Name == second[0].Name || !strings.HasSuffix(second[0].Name, ext) {
			t.Errorf("duplicate filename lost %s: %q", ext, second[0].Name)
		}
	}
}
