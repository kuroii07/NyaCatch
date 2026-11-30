package postmedia

import (
	"os"
	"path/filepath"
	"slices"
	"testing"
)

func TestVimeoPluginIsScopedAndKeepsMissingFormatsAsAnError(t *testing.T) {
	dir := t.TempDir()
	if len(PluginArguments(dir, "https://vimeo.com/76979871")) != 0 {
		t.Fatal("missing adapter advertised")
	}
	plugin := filepath.Join(dir, "plugins", "nyacatch", "yt_dlp_plugins", "extractor", "nyacatch_vimeo.py")
	if err := os.MkdirAll(filepath.Dir(plugin), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(plugin, []byte("# test"), 0600); err != nil {
		t.Fatal(err)
	}
	args := PluginArguments(dir, "https://vimeo.com/76979871?h=a%2Fb")
	if !slices.Contains(args, "--plugin-dirs") || slices.Contains(args, "--ignore-no-formats-error") {
		t.Fatalf("adapter not scoped: %v", args)
	}
	for _, bad := range []string{"https://vimeo.com.evil.test/76979871", "https://user@vimeo.com/76979871", "https://vimeo.com:444/76979871", "https://example.com/76979871"} {
		if len(PluginArguments(dir, bad)) != 0 {
			t.Fatalf("adapter leaked: %s", bad)
		}
	}
}
