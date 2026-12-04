package routes

import (
	"net/http"

	"backend/internal/handlers"
	"backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func SetupRouter() *gin.Engine {
	r := gin.Default()

	// 1. TLS & Security Headers (HSTS, CSP, X-Frame-Options, CORS)
	r.Use(middleware.SecurityHeadersMiddleware())
	r.Use(middleware.CORSMiddleware())

	// 2. Async Non-Blocking Audit Logging for legal compliance
	r.Use(middleware.AsyncAuditLogger())

	// 3. Auto-capture all 4xx/5xx errors into error_logs table
	r.Use(middleware.ErrorCaptureMiddleware())

	// Root health landing route
	r.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"system":  "LingkodBrgyAI — Smart Governance API",
			"status":  "online",
			"version": "2.0.0",
			"health":  "/api/ping",
		})
	})
	r.HEAD("/", func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	// Serve Static files for uploads (photos, certificates, etc.)
	r.Static("/uploads", "./uploads")

	// Handlers Init
	authHandler := &handlers.AuthHandler{}
	resHandler := &handlers.ResidentHandler{}
	houseHandler := &handlers.HouseholdHandler{}
	certHandler := &handlers.CertificateHandler{}
	blotterHandler := &handlers.BlotterHandler{}
	bizHandler := &handlers.BusinessHandler{}
	appHandler := &handlers.AppointmentHandler{}
	notifHandler := &handlers.NotificationHandler{}
	payHandler := &handlers.PaymentHandler{}
	aiHandler := &handlers.AIHandler{}
	analyticsHandler := &handlers.AnalyticsHandler{}
	licenseHandler := &handlers.LicenseHandler{}
	healthHandler := &handlers.HealthHandler{}
	devHandler := &handlers.DevHandler{}
	settingsHandler := &handlers.SettingsHandler{}

	// Public Routes
	api := r.Group("/api")
	{
		api.GET("/ping", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{"message": "pong"})
		})
		api.HEAD("/ping", func(c *gin.Context) {
			c.Status(http.StatusOK)
		})
		api.GET("/system/db-status", analyticsHandler.GetDBStatus)
		api.GET("/public/stats", analyticsHandler.GetPublicStats)
		api.GET("/settings/hotlines", settingsHandler.GetHotlines)
		api.GET("/settings/fees", settingsHandler.GetFees)
		api.GET("/settings/clinic-schedule", settingsHandler.GetClinicSchedule)
		api.GET("/settings/kiosk-wallpaper", settingsHandler.GetKioskWallpaper)
		api.GET("/settings/portal-config", settingsHandler.GetPortalConfig)
		api.GET("/settings/hero-banner", settingsHandler.GetHeroBanner)

		// Frontend JS error reporting (publicly accessible so errors on /login or before authentication are captured)
		api.POST("/dev/report-error", middleware.ReportFrontendError)

		// License Validation & Activation (Publicly accessible for system activation checks)
		licenses := api.Group("/licenses")
		{
			licenses.POST("/validate", licenseHandler.Validate)
			licenses.POST("/activate", licenseHandler.Activate)
			licenses.GET("/status", licenseHandler.Status)
		}

		// Auth (Strict Rate Limiting: Max 10 requests per minute for login/register/reset)
		auth := api.Group("/auth")
		auth.Use(middleware.KioskPublicRateLimiter())
		{
			auth.POST("/login", authHandler.Login)
			auth.POST("/google", authHandler.GoogleAuth)
			auth.POST("/register", authHandler.Register)
			auth.POST("/verify-otp", authHandler.VerifyOTP)
			auth.POST("/forgot-password", authHandler.ForgotPassword)
			auth.POST("/reset-password", authHandler.ResetPassword)
		}
		api.POST("/auth/refresh", authHandler.RefreshToken)
		api.POST("/reset-password", middleware.KioskPublicRateLimiter(), authHandler.ResetPassword)
		api.POST("/send-otp", middleware.KioskPublicRateLimiter(), authHandler.SendOTPGateway)

		// Public Verification (QR Scanner landing page)
		api.GET("/verify/document/:hash", certHandler.VerifyQR)

		// Public Kiosk Request (Rate limited for public lobby kiosks)
		api.POST("/public/certificates/request", middleware.KioskPublicRateLimiter(), certHandler.PublicRequest)

		// Public Server-Side AI ID Format Verification for Resident Registration (Rate limited)
		api.POST("/ai/verify-id", middleware.KioskPublicRateLimiter(), aiHandler.VerifyID)

		// WebSockets for live updates
		api.GET("/ws", notifHandler.WebSocketEndpoint)
	}

	// Protected Routes (Strict JWT Authorization Required: Header 'Authorization: Bearer <token>' ONLY)
	protected := api.Group("")
	protected.Use(middleware.StrictAuthMiddleware())
	protected.Use(middleware.AuthenticatedUserRateLimiter())
	protected.Use(middleware.IdempotencyMiddleware())
	{
		// Auth profile info & updating
		protected.GET("/auth/me", authHandler.GetMe)
		protected.PUT("/auth/me", authHandler.UpdateProfile)
		protected.PUT("/auth/profile", authHandler.UpdateProfile)
		protected.POST("/auth/change-password", authHandler.ChangePassword)

		// Notifications
		protected.GET("/notifications", notifHandler.List)
		protected.PATCH("/notifications/:id/read", notifHandler.Read)

		// AI Chat panel (Rate limited to 15 messages per minute to preserve AI quota)
		protected.POST("/ai/chat", middleware.KioskPublicRateLimiter(), aiHandler.Chat)

		// Appointments (Residents & Staff)
		protected.GET("/appointments", appHandler.List)
		protected.POST("/appointments", appHandler.Book)
		protected.PUT("/appointments/:id/status", appHandler.UpdateStatus)
		protected.GET("/appointments/congestion", appHandler.PredictCongestion)

		// Certificates requesting (Residents & Staff)
		protected.GET("/certificates", certHandler.List)
		protected.POST("/certificates", certHandler.Request)
		protected.GET("/certificates/:id", certHandler.Get)

		// Household directory (for residents to link/join their household in Profile Settings)
		protected.GET("/households/directory", houseHandler.Directory)

		// Staff & Admins Only endpoints
		staffOnly := protected.Group("")
		staffOnly.Use(middleware.RequireRoles(
			"Super Admin",
			"Barangay Captain",
			"Secretary",
			"Treasurer",
			"Health Worker",
			"Staff",
			"Developer",
		))
		{
			// Resident Management
			staffOnly.GET("/residents", resHandler.List)
			staffOnly.POST("/residents", resHandler.Create)
			staffOnly.GET("/residents/:id", resHandler.Get)
			staffOnly.PUT("/residents/:id", resHandler.Update)
			staffOnly.DELETE("/residents/:id", resHandler.Delete)
			staffOnly.POST("/residents/upload-photo", resHandler.UploadPhoto)
			staffOnly.POST("/residents/:id/reset-account", resHandler.ResetResidentAccount)

			// Household Management
			staffOnly.GET("/households", houseHandler.List)
			staffOnly.POST("/households", houseHandler.Create)
			staffOnly.GET("/households/:id", houseHandler.Get)
			staffOnly.PUT("/households/:id", houseHandler.Update)
			staffOnly.DELETE("/households/:id", houseHandler.Delete)
			staffOnly.POST("/households/assign-member", houseHandler.AssignMember)

			// Blotter Incident reports
			staffOnly.GET("/blotters", blotterHandler.List)
			staffOnly.POST("/blotters", blotterHandler.Create)
			staffOnly.GET("/blotters/:id", blotterHandler.Get)
			staffOnly.PUT("/blotters/:id", blotterHandler.Update)
			staffOnly.DELETE("/blotters/:id", blotterHandler.Delete)
			staffOnly.POST("/blotters/:id/summarize", aiHandler.SummarizeCase)

			// Business Clearance
			staffOnly.GET("/businesses", bizHandler.List)
			staffOnly.POST("/businesses", bizHandler.Create)
			staffOnly.GET("/businesses/:id", bizHandler.Get)
			staffOnly.PUT("/businesses/:id", bizHandler.Update)
			staffOnly.DELETE("/businesses/:id", bizHandler.Delete)

			// Documents Approval & Editing
			staffOnly.POST("/certificates/:id/approve", certHandler.Approve)
			staffOnly.POST("/certificates/:id/reject", certHandler.Reject)
			staffOnly.PUT("/certificates/:id", certHandler.Update)
			staffOnly.DELETE("/certificates/:id", certHandler.Delete)
			staffOnly.POST("/certificates/seed-samples", certHandler.SeedSamples)

			// Payment Ledgers
			staffOnly.GET("/payments", payHandler.List)
			staffOnly.GET("/payments/:id", payHandler.Get)

			// Announcements creation
			staffOnly.POST("/announcements", notifHandler.CreateAnnouncement)

			// Official System Settings & Hotlines (Captain & Staff editable)
			staffOnly.PUT("/settings/hotlines", settingsHandler.UpdateHotlines)
			staffOnly.PUT("/settings/fees", settingsHandler.UpdateFees)
			staffOnly.PUT("/settings/clinic-schedule", settingsHandler.UpdateClinicSchedule)
			staffOnly.PUT("/settings/kiosk-wallpaper", settingsHandler.UpdateKioskWallpaper)
			staffOnly.PUT("/settings/portal-config", settingsHandler.UpdatePortalConfig)
			staffOnly.PUT("/settings/hero-banner", settingsHandler.UpdateHeroBanner)

			// Dashboards
			staffOnly.GET("/analytics/dashboard", analyticsHandler.GetStats)

			// Health Records & Medicine Inventory Persistence
			staffOnly.GET("/health-records", healthHandler.ListRecords)
			staffOnly.POST("/health-records", healthHandler.CreateRecord)
			staffOnly.DELETE("/health-records/:id", healthHandler.DeleteRecord)
			staffOnly.POST("/health-records/:id/dispense", healthHandler.DispenseMedicine)

			staffOnly.GET("/medicine-stock", healthHandler.ListStock)
			staffOnly.POST("/medicine-stock", healthHandler.AddStock)
			staffOnly.PUT("/medicine-stock/:id/restock", healthHandler.Restock)
			staffOnly.DELETE("/medicine-stock/:id", healthHandler.DeleteStock)

			// License Key Generation
			staffOnly.POST("/licenses/generate", licenseHandler.Generate)

			// Staff Account Management (Super Admin + Barangay Captain only)
			adminOnly := staffOnly.Group("")
			adminOnly.Use(middleware.RequireRoles("Super Admin", "Barangay Captain", "Developer"))
			{
				adminOnly.GET("/users/staff", authHandler.ListStaffAccounts)
				adminOnly.POST("/users/staff", authHandler.CreateStaffAccount)
				adminOnly.PUT("/users/staff/:id", authHandler.UpdateStaffAccount)
				adminOnly.DELETE("/users/staff/:id", authHandler.DeleteStaffAccount)
			}
		}

		// Developer Console Routes (Developer role only)
		devOnly := protected.Group("/dev")
		devOnly.Use(middleware.RequireRoles("Developer"))
		{
			devOnly.GET("/audit-logs", devHandler.GetAuditLogs)
			devOnly.GET("/users", devHandler.GetAllUsers)
			devOnly.GET("/stats", devHandler.GetSystemStats)
			devOnly.GET("/error-logs", devHandler.GetErrorLogs)
			devOnly.DELETE("/error-logs", devHandler.ClearErrorLogs)
		}
	}

	return r
}
