package repo

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"caorushizi.cn/mediago/internal/db"
)

func TestCenterContract(t *testing.T) {
	raw, err := os.ReadFile("testdata/task-center.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		Source, Kind, Status, State, Path, Format, Error string
		Options                                          json.RawMessage
	}
	if err = json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	d, err := db.New(filepath.Join(t.TempDir(), "contract.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	r := NewTaskCenterRepository(d)
	for _, c := range cases {
		if c.Source == "download" {
			err = d.DB.Create(&db.Video{Name: c.Status, URL: "https://example.org/" + c.Status, Status: c.Status}).Error
		} else {
			err = d.DB.Exec("INSERT INTO conversion (path,outputFormat,status,options,error) VALUES (?,?,?,?,?)", c.Path, c.Format, c.Status, string(c.Options), c.Error).Error
		}
		if err != nil {
			t.Fatal(err)
		}
		q := CenterQuery{Path: c.Path, Kind: c.Kind, State: c.State}
		if c.Source == "download" {
			q.Search = c.Status
		}
		p, e := r.List(q)
		if e != nil || len(p.List) != 1 || p.List[0].Source != c.Source || p.List[0].Status != c.Status || p.List[0].Path != c.Path {
			t.Fatalf("%+v: %+v %v", c, p, e)
		}
	}
}
