package postmedia

import (
	"context"
	"errors"
	"net/url"
	"regexp"
)

const DouyinResolver = "douyin-browser"

var douyinVideo = regexp.MustCompile(`^/(?:video|note)/[0-9]{15,25}/?$`)
var douyinShort = regexp.MustCompile(`^/[A-Za-z0-9_-]{4,64}/?$`)
var douyinShare = regexp.MustCompile(`^/share/video/([0-9]{15,25})/?$`)
var douyinImageHost = regexp.MustCompile(`^p[0-9]+(?:-pc)?-sign\.douyinpic\.com$`)

func DouyinCDNURL(source string) bool {
	u, err := url.Parse(source)
	return err == nil && u.Scheme == "https" && u.User == nil && u.Port() == "" && douyinImageHost.MatchString(u.Hostname())
}

func ValidateDouyinSource(source string) error {
	_, err := normalizeDouyinSource(source)
	return err
}

func normalizeDouyinSource(source string) (string, error) {
	u, err := url.Parse(source)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return "", errors.New("invalid Douyin source")
	}
	if u.Host == "www.douyin.com" && douyinVideo.MatchString(u.EscapedPath()) {
		return source, nil
	}
	if u.Host == "v.douyin.com" && douyinShort.MatchString(u.EscapedPath()) {
		return source, nil
	}
	if u.Host == "www.iesdouyin.com" || u.Host == "iesdouyin.com" {
		if m := douyinShare.FindStringSubmatch(u.EscapedPath()); m != nil {
			u.Host = "www.douyin.com"
			u.Path, u.RawPath = "/video/"+m[1], ""
			return u.String(), nil
		}
	}
	return "", errors.New("a single Douyin post is required")
}

func ExtractDouyin(ctx context.Context, source, proxy string) ([]byte, error) {
	normalized, err := normalizeDouyinSource(source)
	if err != nil {
		return nil, err
	}
	return extractBrowser(ctx, normalized, proxy, "Douyin")
}
