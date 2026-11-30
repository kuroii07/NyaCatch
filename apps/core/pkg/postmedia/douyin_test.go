package postmedia

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDouyinSource(t *testing.T) {
	for _, valid := range []string{"https://v.douyin.com/ECM9CkNPp-E/", "https://www.douyin.com/video/7700577998572354746", "https://www.douyin.com/note/7700577998572354746"} {
		if err := ValidateDouyinSource(valid); err != nil {
			t.Fatal(err)
		}
	}
	for _, bad := range []string{"http://v.douyin.com/ECM9CkNPp-E/", "https://v.douyin.com.evil.test/ECM9CkNPp-E/", "https://www.douyin.com/note/7700577998572354746/extra", "https://www.douyin.com/video/7700577998572354746/extra"} {
		if ValidateDouyinSource(bad) == nil {
			t.Fatalf("unexpected source accepted: %s", bad)
		}
	}
}

func TestDouyinImageSource(t *testing.T) {
	for _, source := range []string{"https://p3-sign.douyinpic.com/tos-cn-i-test/image", "https://p9-pc-sign.douyinpic.com/image?signature=test"} {
		if !DouyinCDNURL(source) {
			t.Fatal("image CDN rejected")
		}
	}
	for _, source := range []string{"http://p3-sign.douyinpic.com/image", "https://p3-sign.douyinpic.com.evil.test/image", "https://user:pass@p3-sign.douyinpic.com/image", "https://p3-sign.douyinpic.com:444/image", "https://www.douyin.com/image"} {
		if DouyinCDNURL(source) {
			t.Fatal("untrusted image CDN accepted")
		}
	}
}

func TestDouyinShareUsesCanonicalBrowserSourceWithoutLosingParameters(t *testing.T) {
	const suffix = "?share=one%2Btwo&extra=%2F#time=3"
	const id = "7392565659223248165"
	want := "https://www.douyin.com/video/" + id + suffix
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Source string `json:"source"`
			Proxy  string `json:"proxy"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Source != want || body.Proxy != "http://127.0.0.1:12345" || r.Header.Get("Authorization") != "Bearer "+strings.Repeat("a", 64) {
			t.Errorf("wrong browser source: %+v %v", body, err)
		}
		w.Write([]byte(`{"id":"` + id + `"}`))
	}))
	defer server.Close()
	t.Setenv("NYACATCH_XHS_BRIDGE", server.URL+"/resolve")
	t.Setenv("NYACATCH_XHS_SECRET", strings.Repeat("a", 64))
	for _, host := range []string{"www.iesdouyin.com", "iesdouyin.com"} {
		data, err := ExtractDouyin(context.Background(), "https://"+host+"/share/video/"+id+"/"+suffix, "http://127.0.0.1:12345")
		if err != nil || !strings.Contains(string(data), id) {
			t.Fatalf("share failed: %s %v", data, err)
		}
	}
	for _, bad := range []string{"https://www.iesdouyin.com.evil.test/share/video/" + id, "https://user@www.iesdouyin.com/share/video/" + id, "https://www.iesdouyin.com:444/share/video/" + id, "https://www.iesdouyin.com/share/video/%37" + id, "https://www.iesdouyin.com/share/video/" + id + "/extra"} {
		if ValidateDouyinSource(bad) == nil {
			t.Fatalf("untrusted share accepted: %s", bad)
		}
	}
}
