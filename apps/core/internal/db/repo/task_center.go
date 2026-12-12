package repo

import (
	"caorushizi.cn/mediago/internal/db"
	"errors"
	"gorm.io/gorm"
	"strings"
)

// TaskCenterRepository is a read-only view over the existing task tables.
type TaskCenterRepository struct{ db *gorm.DB }

func NewTaskCenterRepository(database *db.Database) *TaskCenterRepository {
	return &TaskCenterRepository{db: database.DB}
}

type CenterTask struct {
	ID           int64  `json:"id"`
	Source       string `json:"source"`
	Kind         string `json:"kind"`
	Name         string `json:"name"`
	Status       string `json:"status"`
	State        string `json:"state"`
	Path         string `json:"path"`
	OutputPath   string `json:"outputPath" gorm:"column:outputPath"`
	OutputFormat string `json:"outputFormat" gorm:"column:outputFormat"`
	CreatedDate  string `json:"createdDate" gorm:"column:createdDate"`
	Progress     int    `json:"progress"`
}
type CenterQuery struct {
	Current, PageSize         int
	Kind, State, Search, Path string
}
type CenterResult struct {
	List  []CenterTask `json:"list"`
	Total int64        `json:"total"`
}

// No filesystem inspection, URLs, headers or credential-bearing options are needed for a list.
const centerUnion = `SELECT id, 'download' source, 'download' kind, name, status,
 CASE status WHEN 'ready' THEN 'waiting' WHEN 'pending' THEN 'waiting' WHEN 'downloading' THEN 'running' WHEN 'stopped' THEN 'stopped' WHEN 'failed' THEN 'failed' WHEN 'success' THEN 'done' ELSE 'unknown' END state,
 '' path, COALESCE(outputPath,'') outputPath, '' outputFormat, createdDate, 0 progress, '{}' opts FROM video
 UNION ALL SELECT id, 'conversion' source,
 CASE WHEN json_type(opts,'$.mux')='object' THEN 'mux'
 WHEN json_type(opts,'$.capture')='object' THEN 'capture'
 WHEN json_type(opts,'$.compress')='object' THEN 'compress'
 WHEN json_type(opts,'$.merge')='object' THEN 'merge'
 WHEN json_type(opts,'$.trim')='object' THEN 'trim'
 WHEN LOWER(COALESCE(outputFormat,'')) IN ('mp3','m4a','aac','flac','wav','ogg','opus','original') THEN 'audio'
 WHEN LOWER(COALESCE(outputFormat,'')) IN ('png','jpg','webp','bmp') THEN 'image' ELSE 'video' END kind,
 COALESCE(name,''), status,
 CASE WHEN status='failed' AND (instr(lower(COALESCE(error,'')),'cancelled')>0 OR instr(lower(COALESCE(error,'')),'canceled')>0) THEN 'stopped' WHEN status='pending' THEN 'waiting' WHEN status='converting' THEN 'running' WHEN status='done' THEN 'done' WHEN status='failed' THEN 'failed' ELSE 'unknown' END state,
 path, COALESCE(outputPath,''), COALESCE(outputFormat,''), createdDate, progress, opts
 FROM (SELECT *, CASE WHEN json_valid(options) THEN options ELSE '{}' END opts FROM conversion)`

func (r *TaskCenterRepository) List(q CenterQuery) (*CenterResult, error) {
	switch q.Kind {
	case "", "download", "video", "audio", "image", "trim", "merge", "capture", "compress", "mux":
	default:
		return nil, errors.New("invalid task kind")
	}
	switch q.State {
	case "", "waiting", "running", "stopped", "failed", "done", "unknown":
	default:
		return nil, errors.New("invalid task state")
	}
	if len(q.Search) > 600 || len(q.Path) > 32768 {
		return nil, errors.New("task filter is too long")
	}
	if q.Current < 1 {
		q.Current = 1
	}
	if q.Current > 1000000 {
		return nil, errors.New("page out of range")
	}
	if q.PageSize < 1 {
		q.PageSize = 40
	}
	if q.PageSize > 200 {
		q.PageSize = 200
	}
	query := r.db.Table("(" + centerUnion + ") AS tasks")
	if q.Kind != "" {
		query = query.Where("kind = ?", q.Kind)
	}
	if q.State != "" {
		query = query.Where("state = ?", q.State)
	}
	if q.Search != "" {
		term := strings.ToLower(q.Search)
		query = query.Where("(instr(lower(name), ?) > 0 OR instr(lower(path), ?) > 0 OR instr(lower(outputPath), ?) > 0)", term, term, term)
	}
	if q.Path != "" {
		// Only exact full-path matches; a match is not proof of immutable provenance.
		norm := func(p string) string {
			if len(p) > 1 && p[1] == ':' || strings.HasPrefix(p, `\\`) {
				return strings.ToLower(strings.ReplaceAll(p, "/", `\`))
			}
			return p
		}
		target := norm(q.Path)
		sqlnorm := func(p string) string {
			return "CASE WHEN substr(" + p + ",2,1)=':' OR substr(" + p + ",1,2)='\\\\' THEN lower(replace(" + p + ",'/', '\\')) ELSE " + p + " END"
		}
		query = query.Where("("+sqlnorm("path")+" = ? OR "+sqlnorm("outputPath")+" = ? OR EXISTS (SELECT 1 FROM json_each(CASE WHEN json_type(opts,'$.merge.paths')='array' THEN json_extract(opts,'$.merge.paths') ELSE '[]' END) p WHERE "+sqlnorm("p.value")+" = ?) OR "+sqlnorm("COALESCE(json_extract(opts,'$.mux.audioPath'),'')")+" = ?)", target, target, target, target)
	}
	result := &CenterResult{List: []CenterTask{}}
	if err := query.Count(&result.Total).Error; err != nil {
		return nil, err
	}
	err := query.Select("id,source,kind,name,status,state,path,outputPath,outputFormat,createdDate,progress").Order("julianday(createdDate) DESC, source ASC, id DESC").Offset((q.Current - 1) * q.PageSize).Limit(q.PageSize).Scan(&result.List).Error
	return result, err
}
