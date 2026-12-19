package youtube

import (
	"bufio"
	"errors"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
)

var cookieCacheMu sync.Mutex

// CookieSession gives yt-dlp a private working copy of the YouTube cookie jar.
// The browser is consulted only when the persistent cache does not exist yet.
type CookieSession struct {
	args      []string
	cachePath string
	workPath  string
	closed    bool
}

func NoopCookieSession() *CookieSession { return &CookieSession{} }

func CookieCachePath(configDir string) string {
	if configDir == "" {
		return ""
	}
	return filepath.Join(configDir, "youtube-browser-cookies.txt")
}

func (s *CookieSession) Args() []string {
	return append([]string(nil), s.args...)
}

// Finalize atomically refreshes the local cache after a successful yt-dlp run.
// It deliberately ignores non-YouTube cookies so the cache does not become a
// copy of the whole browser profile.
func (s *CookieSession) Finalize(success bool) error {
	if s == nil || s.closed {
		return nil
	}
	s.closed = true
	if s.workPath == "" {
		return nil
	}
	defer os.Remove(s.workPath)
	if !success || s.cachePath == "" {
		return nil
	}

	cookieCacheMu.Lock()
	defer cookieCacheMu.Unlock()
	normalized, count, err := normalizeCookieFile(s.workPath, filepath.Dir(s.cachePath))
	if err != nil {
		return err
	}
	defer os.Remove(normalized)
	if count == 0 {
		return nil
	}
	if err := os.Remove(s.cachePath); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return os.Rename(normalized, s.cachePath)
}

// PrepareCookieSession uses the browser only for the first sync (or after the
// cache has been cleared). Every later parse gets an isolated copy of the
// cached Netscape cookie file and therefore does not touch the browser DB.
func PrepareCookieSession(source, browser, cachePath string) (*CookieSession, error) {
	if !IsYouTubeURL(source) {
		return NoopCookieSession(), nil
	}
	if cachePath == "" {
		args, err := CookieArgs(source, browser)
		if err != nil {
			return nil, err
		}
		return &CookieSession{args: args}, nil
	}
	if _, err := CookieArgs(source, browser); err != nil {
		return nil, err
	}
	if err := os.MkdirAll(filepath.Dir(cachePath), 0o700); err != nil {
		return nil, err
	}

	ready := usableCookieFile(cachePath)
	prefix := ".nyacatch-youtube-cookie-"
	if !ready {
		prefix += "pending-"
	}
	work, err := os.CreateTemp(filepath.Dir(cachePath), prefix+"*.txt")
	if err != nil {
		return nil, err
	}
	workPath := work.Name()
	if err := work.Close(); err != nil {
		os.Remove(workPath)
		return nil, err
	}
	if ready {
		if err := copyFile(cachePath, workPath); err != nil {
			os.Remove(workPath)
			return nil, err
		}
	}
	args := []string{"--cookies", workPath}
	if !ready {
		args = []string{"--cookies-from-browser", browser, "--cookies", workPath}
	}
	return &CookieSession{args: args, cachePath: cachePath, workPath: workPath}, nil
}

func ClearCachedCookies(cachePath string) error {
	if cachePath == "" {
		return nil
	}
	cookieCacheMu.Lock()
	defer cookieCacheMu.Unlock()
	if err := os.Remove(cachePath); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}

func usableCookieFile(path string) bool {
	file, err := os.Open(path)
	if err != nil {
		return false
	}
	defer file.Close()
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "# Netscape") {
			continue
		}
		if cookieLineAllowed(line) {
			return true
		}
	}
	return false
}

func normalizeCookieFile(source, dir string) (string, int, error) {
	in, err := os.Open(source)
	if err != nil {
		return "", 0, err
	}
	defer in.Close()
	out, err := os.CreateTemp(dir, ".nyacatch-youtube-cookie-normalized-*.txt")
	if err != nil {
		return "", 0, err
	}
	outPath := out.Name()
	ok := false
	defer func() {
		if !ok {
			os.Remove(outPath)
		}
	}()

	writer := bufio.NewWriter(out)
	newline := "\n"
	if runtime.GOOS == "windows" {
		newline = "\r\n"
	}
	if _, err := writer.WriteString("# Netscape HTTP Cookie File" + newline); err != nil {
		out.Close()
		return "", 0, err
	}
	scanner := bufio.NewScanner(in)
	count := 0
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "# Netscape") {
			continue
		}
		if cookieLineAllowed(line) {
			if _, err := writer.WriteString(line + newline); err != nil {
				out.Close()
				return "", 0, err
			}
			count++
		}
	}
	if err := scanner.Err(); err != nil {
		out.Close()
		return "", 0, err
	}
	if err := writer.Flush(); err != nil {
		out.Close()
		return "", 0, err
	}
	if err := out.Close(); err != nil {
		return "", 0, err
	}
	ok = true
	return outPath, count, nil
}

func cookieLineAllowed(line string) bool {
	if strings.HasPrefix(line, "#HttpOnly_") {
		line = strings.TrimPrefix(line, "#HttpOnly_")
	}
	fields := strings.Split(line, "\t")
	if len(fields) < 7 {
		return false
	}
	domain := strings.ToLower(strings.TrimPrefix(strings.TrimSpace(fields[0]), "."))
	for _, allowed := range []string{"youtube.com", "youtube-nocookie.com", "youtu.be", "google.com", "googleusercontent.com", "googleapis.com", "googlevideo.com"} {
		if domain == allowed || strings.HasSuffix(domain, "."+allowed) {
			return true
		}
	}
	return false
}

func copyFile(source, target string) error {
	in, err := os.Open(source)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(target, os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	_, copyErr := io.Copy(out, in)
	closeErr := out.Close()
	if copyErr != nil {
		return copyErr
	}
	return closeErr
}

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
