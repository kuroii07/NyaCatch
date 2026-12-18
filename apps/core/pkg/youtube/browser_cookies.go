package youtube

import (
	"errors"
	"net/url"
	"strings"
)

func IsYouTubeURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.User != nil || (u.Scheme != "https" && u.Scheme != "http") {
		return false
	}
	if port := u.Port(); port != "" {
		if (u.Scheme == "https" && port != "443") || (u.Scheme == "http" && port != "80") {
			return false
		}
	}
	host := strings.ToLower(strings.TrimSuffix(u.Hostname(), "."))
	switch host {
	case "youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be":
		return true
	default:
		return false
	}
}

func CookieArgs(source, browser string) ([]string, error) {
	if !IsYouTubeURL(source) {
		return nil, nil
	}
	switch browser {
	case "chrome", "edge", "firefox", "brave", "vivaldi", "opera":
		return []string{"--cookies-from-browser", browser}, nil
	default:
		return nil, errors.New("the system default browser is not supported for YouTube cookie access")
	}
}
