package server

import (
	"os"
	"path/filepath"

	"caorushizi.cn/mediago/assets"
	"caorushizi.cn/mediago/internal/api/handler"
	"caorushizi.cn/mediago/internal/api/middleware"
	"caorushizi.cn/mediago/internal/api/sse"
	"caorushizi.cn/mediago/internal/core"
	"caorushizi.cn/mediago/internal/db"
	"caorushizi.cn/mediago/internal/db/repo"
	"caorushizi.cn/mediago/internal/i18n"
	"caorushizi.cn/mediago/internal/service"
	"caorushizi.cn/mediago/internal/tasklog"
	"caorushizi.cn/mediago/internal/video"
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

// Server wraps the Gin Engine with its business dependencies.
type Server struct {
	queue  *core.TaskQueue
	hub    *sse.Hub
	engine *gin.Engine
	logs   *tasklog.Manager

	taskHandler   *handler.TaskHandler
	configHandler *handler.ConfigHandler
	eventHandler  *handler.EventHandler
	healthHandler *handler.HealthHandler
	authHandler   *handler.AuthHandler
	utilHandler   *handler.UtilHandler
	mediaHandler  *handler.MediaHandler

	// Database persistence handlers (available when database is non-nil)
	thumbnailHandler  *handler.TaskThumbnailHandler
	downloadHandler   *handler.DownloadHandler
	favoriteHandler   *handler.FavoriteHandler
	conversionHandler *handler.ConversionHandler
	centerHandler     *handler.TaskCenterHandler

	// Download task service (used by queue callbacks to update database state)
	downloadService *service.DownloadTaskService

	// Video player handler (available when video-root is configured)
	videoHandler *video.Handler
}

// Options holds optional configuration for the server.
type Options struct {
	DesktopOrigins bool
	EnableAuth     bool
	StaticDir      string
	FFmpegBin      string
	VideoRoot      string
	EnvPaths       handler.EnvPaths
	MediaBinDir    string
}

// New creates an HTTP server instance.
func New(queue *core.TaskQueue, logs *tasklog.Manager, database *db.Database, confStore handler.ConfigStore, opts ...Options) *Server {
	var opt Options
	if len(opts) > 0 {
		opt = opts[0]
	}
	if opt.MediaBinDir == "" {
		opt.MediaBinDir = opt.EnvPaths.BinDir
	}

	engine := gin.New()
	engine.Use(gin.Logger(), gin.Recovery())
	if opt.DesktopOrigins {
		engine.Use(middleware.DesktopOrigin())
	}
	engine.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Accept-Language", "Authorization", "X-API-Key", "Range", "If-Range"},
		ExposeHeaders:    []string{"Content-Length", "Content-Range", "Accept-Ranges"},
		AllowCredentials: true,
	}))

	// i18n middleware — resolve language before auth so error messages are translated
	engine.Use(i18n.Middleware(func() string {
		lang, _ := confStore.Get("language").(string)
		return lang
	}))

	mediaHandler := handler.NewMediaHandler(opt.MediaBinDir, confStore, opt.EnvPaths.ConfigDir)
	// Media elements cannot attach the API key. Only a random, short-lived
	// playback capability created by the authenticated POST can access these tracks.
	engine.GET("/api/media/playback/:session/:track", mediaHandler.StreamPlayback)
	engine.HEAD("/api/media/playback/:session/:track", mediaHandler.StreamPlayback)

	// Optional auth middleware
	if opt.EnableAuth {
		engine.Use(middleware.AuthMiddleware(confStore))
	}

	hub := sse.New()

	srv := &Server{
		queue:         queue,
		hub:           hub,
		engine:        engine,
		logs:          logs,
		taskHandler:   handler.NewTaskHandler(queue, logs),
		configHandler: handler.NewConfigHandler(confStore, hub),
		eventHandler:  handler.NewEventHandler(hub),
		healthHandler: handler.NewHealthHandler(),
		authHandler:   handler.NewAuthHandler(confStore),
		utilHandler:   handler.NewUtilHandler(opt.EnvPaths),
		mediaHandler:  mediaHandler,
	}

	// Initialize persistence-related components when a database is provided
	if database != nil {
		videoRepo := repo.NewVideoRepository(database)
		favoriteRepo := repo.NewFavoriteRepository(database)
		conversionRepo := repo.NewConversionRepository(database)
		if err := conversionRepo.RecoverInterrupted(); err != nil {
			panic("cannot recover interrupted conversions: " + err.Error())
		}

		downloadSvc := service.NewDownloadTaskService(videoRepo, queue, logs)
		if err := downloadSvc.RecoverInterruptedTasks(); err != nil {
			panic("cannot recover interrupted tasks: " + err.Error())
		}
		favoriteSvc := service.NewFavoriteService(favoriteRepo)
		converter := service.NewConverter(opt.FFmpegBin)
		var previewDir string
		if opt.EnvPaths.ConfigDir != "" {
			previewDir = filepath.Join(opt.EnvPaths.ConfigDir, "preview-cache")
		}
		conversionSvc := service.NewConversionService(conversionRepo, converter, hub, previewDir)

		srv.downloadHandler = handler.NewDownloadHandler(downloadSvc, confStore, hub)
		if opt.EnvPaths.ConfigDir != "" {
			srv.thumbnailHandler = handler.NewTaskThumbnailHandler(service.NewTaskThumbnailService(downloadSvc, opt.MediaBinDir, filepath.Join(opt.EnvPaths.ConfigDir, "thumbnails"), confStore))
		}
		srv.favoriteHandler = handler.NewFavoriteHandler(favoriteSvc)
		srv.conversionHandler = handler.NewConversionHandler(conversionSvc)
		srv.downloadService = downloadSvc
		srv.centerHandler = handler.NewTaskCenterHandler(database, confStore)

		// Video player service (requires video root directory)
		if opt.VideoRoot != "" {
			videoSvc := video.NewService(videoRepo, opt.VideoRoot)
			srv.videoHandler = video.NewHandler(videoSvc)
		}
	}

	srv.registerRoutes()
	srv.setupQueueCallbacks()

	// Static file serving for SPA (optional)
	if opt.StaticDir != "" {
		srv.serveStatic(opt.StaticDir)
	}

	// Serve embedded player UI at /player/
	srv.engine.Use(newPlayerSPAHandler(playerSPAConfig{
		FS:         assets.PlayerFS,
		Root:       "player",
		PathPrefix: "/player",
	}))

	return srv
}

// serveStatic configures the engine to serve static files and SPA fallback.
func (s *Server) serveStatic(dir string) {
	s.engine.Static("/assets", filepath.Join(dir, "assets"))
	s.engine.StaticFile("/favicon.ico", filepath.Join(dir, "favicon.ico"))

	// SPA fallback: serve index.html for any unmatched route
	indexPath := filepath.Join(dir, "index.html")
	s.engine.NoRoute(func(c *gin.Context) {
		if _, err := os.Stat(indexPath); err == nil {
			c.File(indexPath)
		}
	})
}

// Run starts the HTTP server on the given address.
func (s *Server) Run(addr string) error {
	return s.engine.Run(addr)
}

// Engine returns the underlying Gin Engine (primarily used for testing).
func (s *Server) Engine() *gin.Engine {
	return s.engine
}
