//go:build windows

package youtube

import (
	"strings"

	"golang.org/x/sys/windows/registry"
)

func DefaultBrowser() string {
	key, err := registry.OpenKey(registry.CURRENT_USER, `Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice`, registry.QUERY_VALUE)
	if err != nil {
		return ""
	}
	defer key.Close()
	progID, _, err := key.GetStringValue("ProgId")
	if err != nil {
		return ""
	}
	id := strings.ToLower(progID)
	switch {
	case strings.Contains(id, "chromehtml"):
		return "chrome"
	case strings.Contains(id, "msedgehtm"):
		return "edge"
	case strings.Contains(id, "firefox"):
		return "firefox"
	case strings.Contains(id, "bravehtml"):
		return "brave"
	case strings.Contains(id, "vivaldihtm"):
		return "vivaldi"
	case strings.Contains(id, "operastable"):
		return "opera"
	default:
		return ""
	}
}
