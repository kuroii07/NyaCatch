package youtube

import (
	"reflect"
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
