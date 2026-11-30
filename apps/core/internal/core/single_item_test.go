package core

import (
	"caorushizi.cn/mediago/internal/core/schema"
	"path/filepath"
	"slices"
	"testing"
)

func TestCapturedHLSUsesBundledFFmpegAndMuxesTracks(t *testing.T) {
	settings, ok := schema.DefaultSchemas().GetByType("m3u8")
	if !ok {
		t.Fatal("missing HLS schema")
	}
	binary := filepath.Join("bundle with spaces", "deps", "N_m3u8DL-RE.exe")
	downloader := NewDownloader(map[DownloadType]string{TypeM3U8: binary}, nil, schema.DefaultSchemas(), singleItemTestConfig{})
	args := downloader.buildArgs(DownloadParams{Type: TypeM3U8, URL: "https://example.com/master.m3u8", Name: "clip"}, settings)
	for flag, want := range map[string]string{"--ffmpeg-binary-path": filepath.Join(filepath.Dir(binary), "ffmpeg.exe"), "--mux-after-done": "format=mp4"} {
		index := slices.Index(args, flag)
		if index < 0 || index+1 >= len(args) || args[index+1] != want {
			t.Fatalf("missing HLS argument %s=%s in %v", flag, want, args)
		}
	}
	legacy, _ := schema.DefaultSchemas().GetByType("direct")
	if slices.Contains(downloader.buildArgs(DownloadParams{Type: TypeDirect}, legacy), "--mux-after-done") {
		t.Fatal("HLS options leaked to direct downloads")
	}
}

type singleItemTestConfig struct{}

func (singleItemTestConfig) GetLocalDir() string     { return "." }
func (singleItemTestConfig) GetDeleteSegments() bool { return true }
func (singleItemTestConfig) GetUseProxy() bool       { return false }
func (singleItemTestConfig) GetProxy() string        { return "" }

func TestWorkbenchSingleItemDoesNotDownloadPlaylist(t *testing.T) {
	settings, ok := schema.DefaultSchemas().GetByType("youtube")
	if !ok {
		t.Fatal("missing yt-dlp schema")
	}
	downloader := NewDownloader(nil, nil, schema.DefaultSchemas(), singleItemTestConfig{})
	params := DownloadParams{Type: DownloadType("youtube-single"), URL: "https://www.youtube.com/watch?v=aqz-KE-bpKQ&list=example", Name: "clip.mp4"}
	if !slices.Contains(downloader.buildArgs(params, settings), "--no-playlist") {
		t.Fatal("a single-item workbench task can expand into a playlist")
	}
	params.Type = TypeYoutube
	if slices.Contains(downloader.buildArgs(params, settings), "--no-playlist") {
		t.Fatal("legacy advanced playlist behavior changed")
	}
}
