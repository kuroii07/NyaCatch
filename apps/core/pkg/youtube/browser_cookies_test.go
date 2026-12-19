package youtube

import (
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestCookieArgsAreScopedToYouTubeAndKnownBrowsers(t *testing.T) {
	args, err := CookieArgs("https://www.youtube.com/watch?v=aqz-KE-bpKQ", "chrome")
	if err != nil || !reflect.DeepEqual(args, []string{"--cookies-from-browser", "chrome"}) {
		t.Fatalf("unexpected YouTube cookie args: %v, %v", args, err)
	}
	args, err = CookieArgs("https://example.com/watch", "chrome")
	if err != nil || len(args) != 0 {
		t.Fatalf("non-YouTube source received browser cookies: %v, %v", args, err)
	}
	if _, err = CookieArgs("https://youtube.com/watch?v=aqz-KE-bpKQ", "unknown"); err == nil {
		t.Fatal("unsupported browser was silently accepted")
	}
}

func TestYouTubeHostValidationDoesNotAcceptLookalikes(t *testing.T) {
	for _, source := range []string{
		"https://youtu.be/aqz-KE-bpKQ",
		"https://music.youtube.com/watch?v=aqz-KE-bpKQ",
		"https://youtube-nocookie.com/embed/aqz-KE-bpKQ",
	} {
		if !IsYouTubeURL(source) {
			t.Errorf("rejected YouTube URL %q", source)
		}
	}
	for _, source := range []string{
		"https://youtube.com.example.net/watch?v=aqz-KE-bpKQ",
		"https://user:secret@youtube.com/watch?v=aqz-KE-bpKQ",
		"file:///youtube.com/watch?v=aqz-KE-bpKQ",
	} {
		if IsYouTubeURL(source) {
			t.Errorf("accepted non-YouTube URL %q", source)
		}
	}
}

func TestCookieSessionUsesCacheAfterInitialSync(t *testing.T) {
	dir := t.TempDir()
	cache := filepath.Join(dir, "youtube-browser-cookies.txt")
	if err := os.WriteFile(cache, []byte("# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t0\tSID\told\n.example.com\tTRUE\t/\tTRUE\t0\tsecret\tnope\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	session, err := PrepareCookieSession("https://www.youtube.com/watch?v=aqz-KE-bpKQ", "chrome", cache)
	if err != nil {
		t.Fatal(err)
	}
	args := session.Args()
	if !reflect.DeepEqual(args[:1], []string{"--cookies"}) || strings.Contains(strings.Join(args, " "), "--cookies-from-browser") {
		t.Fatalf("existing cache still read the browser: %v", args)
	}
	if err := session.Finalize(true); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(cache)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(data), "example.com") || !strings.Contains(string(data), "youtube.com") {
		t.Fatalf("cookie cache was not limited to YouTube-related domains: %s", data)
	}
}

func TestCookieSessionReadsBrowserOnlyWhenCacheIsMissing(t *testing.T) {
	dir := t.TempDir()
	session, err := PrepareCookieSession("https://www.youtube.com/watch?v=aqz-KE-bpKQ", "chrome", filepath.Join(dir, "youtube-browser-cookies.txt"))
	if err != nil {
		t.Fatal(err)
	}
	args := strings.Join(session.Args(), " ")
	if !strings.Contains(args, "--cookies-from-browser chrome") || !strings.Contains(args, "--cookies ") {
		t.Fatalf("missing one-time browser sync arguments: %v", session.Args())
	}
	if err := session.Finalize(false); err != nil {
		t.Fatal(err)
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 0 {
		t.Fatalf("failed sync left cookie files behind: %v", entries)
	}
}
