package postmedia

import (
	"net/url"
	"os"
	"path/filepath"
)

func IsVimeoSource(source string) bool {
	u, err := url.Parse(source)
	return err == nil && (u.Scheme == "https" || u.Scheme == "http") && u.User == nil && u.Port() == "" &&
		(u.Hostname() == "vimeo.com" || u.Hostname() == "www.vimeo.com" || u.Hostname() == "player.vimeo.com")
}

// Load only the bundled adapters for their own platform.
func PluginArguments(binaryDir, source string) []string {
	plugin := "nyacatch_instagram.py"
	_, instagramErr := InstagramID(source)
	if instagramErr != nil {
		if !IsVimeoSource(source) {
			return nil
		}
		plugin = "nyacatch_vimeo.py"
	}
	dir := filepath.Join(binaryDir, "plugins")
	if _, err := os.Stat(filepath.Join(dir, "nyacatch", "yt_dlp_plugins", "extractor", plugin)); err != nil {
		return nil
	}
	args := []string{"--no-plugin-dirs", "--plugin-dirs", dir}
	if instagramErr == nil {
		args = append(args, "--ignore-no-formats-error")
	}
	return args
}
