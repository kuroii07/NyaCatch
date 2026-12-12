package repo

import (
	"caorushizi.cn/mediago/internal/core"
	"caorushizi.cn/mediago/internal/db"
	"path/filepath"
	"testing"
	"time"
)

func TestTaskCenterCrossTablePaginationAndFilters(t *testing.T) {
	d, err := db.New(filepath.Join(t.TempDir(), "tasks.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	r := NewTaskCenterRepository(d)
	date := time.Now()
	for i := 0; i < 5; i++ {
		if e := d.DB.Create(&db.Video{Name: []string{"d0", "d1", "100%_literal", "d3", "d4"}[i], URL: "https://example.org", Status: "success", CreatedDate: date.Add(time.Duration(i) * time.Minute)}).Error; e != nil {
			t.Fatal(e)
		}
	}
	for i := 0; i < 5; i++ {
		if e := d.DB.Create(&db.Conversion{Path: `C:\Media\Source.mp4`, Status: []string{"done", "failed", "converting", "pending", "future"}[i], OutputFormat: "wav", CreatedDate: date.Add(time.Duration(i)*time.Minute + time.Second)}).Error; e != nil {
			t.Fatal(e)
		}
	}
	first, e := r.List(CenterQuery{PageSize: 3})
	if e != nil {
		t.Fatal(e)
	}
	if first.Total != 10 || len(first.List) != 3 || first.List[0].Source != "conversion" || first.List[1].Source != "download" {
		t.Fatalf("bad mixed page: %+v", first)
	}
	seen := map[string]bool{}
	for p := 1; p <= 4; p++ {
		page, e := r.List(CenterQuery{Current: p, PageSize: 3})
		if e != nil {
			t.Fatal(e)
		}
		for _, v := range page.List {
			key := v.Source + ":" + string(rune(v.ID))
			if seen[key] {
				t.Fatal("duplicate identity")
			}
			seen[key] = true
		}
	}
	if len(seen) != 10 {
		t.Fatal("pagination lost tasks")
	}
	for _, tc := range []struct {
		q     CenterQuery
		total int64
	}{
		{CenterQuery{Kind: "audio"}, 5}, {CenterQuery{State: "done"}, 6}, {CenterQuery{State: "unknown"}, 1},
		{CenterQuery{Search: "%_"}, 1}, {CenterQuery{Path: `c:/media/source.mp4`}, 5}, {CenterQuery{Search: "' OR 1=1 --"}, 0},
	} {
		v, e := r.List(tc.q)
		if e != nil || v.Total != tc.total {
			t.Fatalf("%+v: %+v %v", tc.q, v, e)
		}
	}
	for _, q := range []CenterQuery{{Kind: "down"}, {State: "future"}, {Current: 1000001}} {
		if _, e := r.List(q); e == nil {
			t.Fatalf("accepted invalid filter %+v", q)
		}
	}
}

func TestTaskCenterKindsLegacyAndExactRelatedPaths(t *testing.T) {
	d, err := db.New(filepath.Join(t.TempDir(), "kinds.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	entries := []struct {
		format string
		opts   *core.ConversionOptions
		kind   string
	}{
		{"mp4", nil, "video"}, {"png", nil, "image"}, {"original", nil, "audio"},
		{"mp4", &core.ConversionOptions{Version: 1, Trim: &core.TrimRange{EndMs: 1000}}, "trim"},
		{"gif", &core.ConversionOptions{Version: 1, Capture: &core.CaptureRange{StartMs: 0}}, "capture"},
		{"wav", &core.ConversionOptions{Version: 1, Merge: &core.MergeSources{Paths: []string{`C:\Media\first.wav`, `C:\Media\second.wav`}}}, "merge"},
		{"mp4", &core.ConversionOptions{Version: 1, Compress: &core.CompressionOptions{Codec: "h264"}}, "compress"},
		{"mkv", &core.ConversionOptions{Version: 1, Mux: &core.MuxOptions{AudioPath: `C:\Media\second.wav`}}, "mux"},
	}
	for _, v := range entries {
		if e := d.DB.Create(&db.Conversion{Path: `C:\Media\first.wav`, OutputFormat: v.format, Options: v.opts, Status: "done"}).Error; e != nil {
			t.Fatal(e)
		}
	}
	// Malformed legacy options remain readable in the aggregate, without JSON deserialization.
	d.DB.Exec(`INSERT INTO conversion (path,outputFormat,status,options) VALUES ('/media/Source.mp4','mp4','failed','invalid legacy')`)
	r := NewTaskCenterRepository(d)
	for _, v := range entries {
		p, e := r.List(CenterQuery{Kind: v.kind})
		want := int64(1)
		if v.kind == "video" {
			want = 2
		}
		if e != nil || p.Total != want {
			t.Fatalf("%s: %+v %v", v.kind, p, e)
		}
	}
	for _, tc := range []struct {
		path  string
		count int64
	}{{`c:/media/second.wav`, 2}, {`C:\Media\first`, 0}, {`/media/source.mp4`, 0}, {`/media/Source.mp4`, 1}} {
		p, e := r.List(CenterQuery{Path: tc.path})
		if e != nil || p.Total != tc.count {
			t.Fatalf("%s: %+v %v", tc.path, p, e)
		}
	}
}

func TestTaskCenterCancellationHasStoppedFilterWithoutChangingWorkerState(t *testing.T) {
	d, err := db.New(filepath.Join(t.TempDir(), "stop.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	detail := "conversion cancelled"
	d.DB.Create(&db.Conversion{Path: "fixture", Status: "failed", Error: &detail})
	page, err := NewTaskCenterRepository(d).List(CenterQuery{State: "stopped"})
	if err != nil {
		t.Fatal(err)
	}
	if page.Total != 1 || page.List[0].Status != "failed" || page.List[0].State != "stopped" {
		t.Fatalf("bad cancellation: %+v", page)
	}
}

func TestTaskCenterSortsLegacyISOAndSQLDatesChronologically(t *testing.T) {
	d, err := db.New(filepath.Join(t.TempDir(), "dates.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	d.DB.Exec(`INSERT INTO video (name,url,status,createdDate) VALUES ('later','https://example.org','success','2020-01-01 02:00:00+00:00')`)
	d.DB.Exec(`INSERT INTO conversion (path,status,createdDate) VALUES ('older','done','2020-01-01T01:00:00Z')`)
	p, err := NewTaskCenterRepository(d).List(CenterQuery{})
	if err != nil {
		t.Fatal(err)
	}
	if p.List[0].Name != "later" {
		t.Fatalf("lexical order won: %+v", p.List)
	}
}
