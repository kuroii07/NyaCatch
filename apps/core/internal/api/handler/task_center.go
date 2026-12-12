package handler

import (
	"caorushizi.cn/mediago/internal/api/dto"
	"caorushizi.cn/mediago/internal/db"
	"caorushizi.cn/mediago/internal/db/repo"
	"caorushizi.cn/mediago/internal/service"
	"github.com/gin-gonic/gin"
	"strconv"
)

type TaskCenterHandler struct {
	center      *repo.TaskCenterRepository
	videos      *repo.VideoRepository
	conversions *repo.ConversionRepository
	conf        ConfigStore
}

func NewTaskCenterHandler(database *db.Database, conf ConfigStore) *TaskCenterHandler {
	return &TaskCenterHandler{repo.NewTaskCenterRepository(database), repo.NewVideoRepository(database), repo.NewConversionRepository(database), conf}
}
func (h *TaskCenterHandler) List(c *gin.Context) {
	page, e1 := strconv.Atoi(c.DefaultQuery("current", "1"))
	size, e2 := strconv.Atoi(c.DefaultQuery("pageSize", "40"))
	if e1 != nil || e2 != nil {
		c.JSON(400, dto.ErrorResponse{Code: 400, Message: "invalid pagination"})
		return
	}
	result, err := h.center.List(repo.CenterQuery{Current: page, PageSize: size, Kind: c.Query("kind"), State: c.Query("state"), Search: c.Query("search"), Path: c.Query("path")})
	if err != nil {
		c.JSON(400, dto.ErrorResponse{Code: 400, Message: err.Error()})
		return
	}
	c.JSON(200, dto.SuccessResponse{Success: true, Code: 200, Data: result})
}
func (h *TaskCenterHandler) Get(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		c.JSON(400, dto.ErrorResponse{Code: 400, Message: "invalid task id"})
		return
	}
	var result any
	switch c.Param("source") {
	case "download":
		v, e := h.videos.FindByID(id)
		err = e
		if v != nil && e == nil {
			v.Headers = nil // The result inspector never needs request credentials.
			local, _ := h.conf.Get("local").(string)
			result = service.ResolveDownloadFile(v, local)
		}
	case "conversion":
		result, err = h.conversions.FindByID(id)
	default:
		c.JSON(400, dto.ErrorResponse{Code: 400, Message: "invalid task source"})
		return
	}
	// A typed nil conversion pointer must not be serialized as a successful detail.
	if err != nil {
		c.JSON(500, dto.ErrorResponse{Code: 500, Message: "cannot read task"})
		return
	}
	if result == nil || (c.Param("source") == "conversion" && result.(*db.Conversion) == nil) {
		c.JSON(404, dto.ErrorResponse{Code: 404, Message: "task not found"})
		return
	}
	c.JSON(200, dto.SuccessResponse{Success: true, Code: 200, Data: result})
}
