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

type youtubeCookieConfig struct {
	enabled bool
}

func (c youtubeCookieConfig) GetYoutubeBrowserCookies() bool { return c.enabled }
func (youtubeCookieConfig) GetYoutubeCookiesBrowser() string { return "chrome" }

func TestYoutubeBrowserCookieAccessRequiresExplicitOptIn(t *testing.T) {
	d := &DownloaderSvc{cfg: youtubeCookieConfig{}}
	args, err := d.youtubeBrowserCookieArgs("https://www.youtube.com/watch?v=aqz-KE-bpKQ")
	if err != nil || len(args) != 0 {
		t.Fatalf("default downloader must stay anonymous: %v, %v", args, err)
	}
	d.cfg = youtubeCookieConfig{enabled: true}
	args, err = d.youtubeBrowserCookieArgs("https://www.youtube.com/shorts/aqz-KE-bpKQ")
	if err != nil || len(args) != 2 || args[0] != "--cookies-from-browser" || args[1] != "chrome" {
		t.Fatalf("explicit YouTube opt-in was not applied: %v, %v", args, err)
	}
	args, err = d.youtubeBrowserCookieArgs("https://example.com/watch")
	if err != nil || len(args) != 0 {
		t.Fatalf("browser cookies leaked to a non-YouTube URL: %v, %v", args, err)
	}
}
