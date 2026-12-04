package handlers

import (
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"backend/internal/config"
	"backend/internal/models"

	"github.com/gin-gonic/gin"
)

type settingCacheEntry struct {
	value     string
	fetchedAt time.Time
}

var (
	settingsCacheMu sync.RWMutex
	settingsCache   = make(map[string]settingCacheEntry)
)

const settingsCacheTTL = 2 * time.Minute

func getCachedSettingValue(key string) (string, bool) {
	settingsCacheMu.RLock()
	entry, ok := settingsCache[key]
	settingsCacheMu.RUnlock()
	if ok && time.Since(entry.fetchedAt) < settingsCacheTTL {
		return entry.value, true
	}

	db := config.DB
	if db == nil {
		return "", false
	}

	var setting models.SystemSetting
	if err := db.First(&setting, "key = ?", key).Error; err != nil {
		settingsCacheMu.Lock()
		settingsCache[key] = settingCacheEntry{value: "", fetchedAt: time.Now()}
		settingsCacheMu.Unlock()
		return "", false
	}

	settingsCacheMu.Lock()
	settingsCache[key] = settingCacheEntry{value: setting.Value, fetchedAt: time.Now()}
	settingsCacheMu.Unlock()
	return setting.Value, setting.Value != ""
}

func setCachedSettingValue(key, val string) {
	settingsCacheMu.Lock()
	settingsCache[key] = settingCacheEntry{value: val, fetchedAt: time.Now()}
	settingsCacheMu.Unlock()
}

type SettingsHandler struct{}

type HotlineItem struct {
	ID     string `json:"id"`
	Title  string `json:"title"`
	Number string `json:"number"`
	Desc   string `json:"desc"`
	Color  string `json:"color,omitempty"`
}

var defaultEmergencyHotlines = []HotlineItem{
	{ID: "1", Title: "Emergency Response (National 911)", Number: "911", Desc: "Police, Medical & Rescue", Color: "bg-rose-500"},
	{ID: "2", Title: "Barangay San Isidro Main Hall", Number: "(049) 501-2749", Desc: "Barangay Desk & Security", Color: "bg-blue-600"},
	{ID: "3", Title: "Barangay Health Center / RHU", Number: "(049) 501-2750", Desc: "Doctor, Nurse & Ambulance", Color: "bg-emerald-600"},
	{ID: "4", Title: "PNP Local Police Station", Number: "(049) 501-1122", Desc: "Patrol & Law Enforcement", Color: "bg-indigo-600"},
	{ID: "5", Title: "BFP Bureau of Fire Protection", Number: "(049) 501-3473", Desc: "Fire Rescue & Disaster Unit", Color: "bg-amber-600"},
}

// GetHotlines returns the official barangay emergency hotlines
func (h *SettingsHandler) GetHotlines(c *gin.Context) {
	val, ok := getCachedSettingValue("emergency_hotlines")
	if !ok {
		c.JSON(http.StatusOK, gin.H{"data": defaultEmergencyHotlines})
		return
	}

	var items []HotlineItem
	if err := json.Unmarshal([]byte(val), &items); err != nil || len(items) == 0 {
		c.JSON(http.StatusOK, gin.H{"data": defaultEmergencyHotlines})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": items})
}

// UpdateHotlines allows the Barangay Captain or Admin to edit the real contact numbers
func (h *SettingsHandler) UpdateHotlines(c *gin.Context) {
	db := config.DB
	if db == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Database unavailable"})
		return
	}

	var req struct {
		Hotlines []HotlineItem `json:"hotlines" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payload format: hotlines list is required"})
		return
	}

	dataBytes, err := json.Marshal(req.Hotlines)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize hotlines"})
		return
	}

	setting := models.SystemSetting{
		Key:       "emergency_hotlines",
		Value:     string(dataBytes),
		UpdatedAt: time.Now(),
	}

	// Upsert setting
	var existing models.SystemSetting
	if err := db.First(&existing, "key = ?", "emergency_hotlines").Error; err != nil {
		if createErr := db.Create(&setting).Error; createErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save emergency hotlines"})
			return
		}
	} else {
		existing.Value = setting.Value
		existing.UpdatedAt = setting.UpdatedAt
		if saveErr := db.Save(&existing).Error; saveErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update emergency hotlines"})
			return
		}
	}

	setCachedSettingValue("emergency_hotlines", setting.Value)

	c.JSON(http.StatusOK, gin.H{
		"message": "Matagumpay na na-update ang mga Emergency SOS Hotlines!",
		"data":    req.Hotlines,
	})
}

var DefaultCertFees = map[string]float64{
	"Clearance":             150.00,
	"Indigency":             0.00,
	"Residency":             100.00,
	"Business":              300.00,
	"Cedula":                50.00,
	"Barangay ID":           100.00,
	"First Time Job Seeker": 0.00,
}

// GetFeeScheduleFromDB retrieves the active fee schedule from in-memory cache or DB
func GetFeeScheduleFromDB() map[string]float64 {
	fees := make(map[string]float64)
	for k, v := range DefaultCertFees {
		fees[k] = v
	}

	if val, ok := getCachedSettingValue("cert_fees"); ok {
		var custom map[string]float64
		if err := json.Unmarshal([]byte(val), &custom); err == nil {
			for k, v := range custom {
				fees[k] = v
			}
		}
	}
	return fees
}

// GetFees returns the official certificate & permit fee schedule
func (h *SettingsHandler) GetFees(c *gin.Context) {
	fees := GetFeeScheduleFromDB()
	c.JSON(http.StatusOK, gin.H{
		"data": fees,
	})
}

// UpdateFees updates the official certificate fee schedule across the barangay
func (h *SettingsHandler) UpdateFees(c *gin.Context) {
	db := config.DB
	if db == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Database unavailable"})
		return
	}

	var req struct {
		Fees map[string]float64 `json:"fees" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid fee schedule format"})
		return
	}

	merged := GetFeeScheduleFromDB()
	for k, v := range req.Fees {
		if v < 0 {
			v = 0
		}
		merged[k] = v
	}

	// Indigency and First Time Job Seeker (RA 11261) must remain 0 by law/welfare mandate
	merged["Indigency"] = 0.00
	merged["First Time Job Seeker"] = 0.00

	dataBytes, err := json.Marshal(merged)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize fee schedule"})
		return
	}

	setting := models.SystemSetting{
		Key:       "cert_fees",
		Value:     string(dataBytes),
		UpdatedAt: time.Now(),
	}

	var existing models.SystemSetting
	if err := db.First(&existing, "key = ?", "cert_fees").Error; err != nil {
		if createErr := db.Create(&setting).Error; createErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save fee schedule"})
			return
		}
	} else {
		existing.Value = setting.Value
		existing.UpdatedAt = setting.UpdatedAt
		if saveErr := db.Save(&existing).Error; saveErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update fee schedule"})
			return
		}
	}

	setCachedSettingValue("cert_fees", setting.Value)

	c.JSON(http.StatusOK, gin.H{
		"message": "Matagumpay na na-update ang Certificate & Permit Fee Schedule sa buong barangay!",
		"data":    merged,
	})
}

type ClinicSchedule struct {
	IsOpen                bool   `json:"is_open"`
	ScheduleDays          string `json:"schedule_days"`
	OperatingHours        string `json:"operating_hours"`
	NurseOnDuty           string `json:"nurse_on_duty"`
	Advisory              string `json:"advisory"`
	AllowQueueWhileClosed bool   `json:"allow_queue_while_closed"`
	UpdatedAt             string `json:"updated_at,omitempty"`
	UpdatedBy             string `json:"updated_by,omitempty"`
}

var DefaultClinicSchedule = ClinicSchedule{
	IsOpen:                true,
	ScheduleDays:          "Lunes hanggang Biyernes (Mon - Fri)",
	OperatingHours:        "8:00 AM - 5:00 PM",
	NurseOnDuty:           "Barangay Health Worker / Duty Nurse",
	Advisory:              "Bukas ang clinic para sa regular checkup, pagpapabakuna, at libreng gamot. Para sa agarang medical emergency, tumawag sa RHU o 911.",
	AllowQueueWhileClosed: false,
}

func GetClinicScheduleFromDB() ClinicSchedule {
	sched := DefaultClinicSchedule
	if val, ok := getCachedSettingValue("clinic_schedule"); ok {
		_ = json.Unmarshal([]byte(val), &sched)
	}
	return sched
}

// GetClinicSchedule returns the current clinic schedule and open/closed status
func (h *SettingsHandler) GetClinicSchedule(c *gin.Context) {
	sched := GetClinicScheduleFromDB()
	c.JSON(http.StatusOK, gin.H{
		"data": sched,
	})
}

// UpdateClinicSchedule allows Nurse/Health Worker or Staff to toggle open/closed and edit schedule
func (h *SettingsHandler) UpdateClinicSchedule(c *gin.Context) {
	db := config.DB
	if db == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Database unavailable"})
		return
	}

	var req ClinicSchedule
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid clinic schedule format"})
		return
	}

	usernameVal, exists := c.Get("username")
	if exists {
		req.UpdatedBy = usernameVal.(string)
	} else {
		req.UpdatedBy = "Nurse / Health Worker"
	}
	req.UpdatedAt = time.Now().Format(time.RFC3339)

	dataBytes, err := json.Marshal(req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize clinic schedule"})
		return
	}

	setting := models.SystemSetting{
		Key:       "clinic_schedule",
		Value:     string(dataBytes),
		UpdatedAt: time.Now(),
	}

	var existing models.SystemSetting
	if err := db.First(&existing, "key = ?", "clinic_schedule").Error; err != nil {
		if createErr := db.Create(&setting).Error; createErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save clinic schedule"})
			return
		}
	} else {
		existing.Value = setting.Value
		existing.UpdatedAt = setting.UpdatedAt
		if saveErr := db.Save(&existing).Error; saveErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update clinic schedule"})
			return
		}
	}

	setCachedSettingValue("clinic_schedule", setting.Value)

	statusText := "BUKAS (OPEN)"
	if !req.IsOpen {
		statusText = "SARADO (CLOSED)"
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Matagumpay na na-update ang Clinic Schedule (" + statusText + ")!",
		"data":    req,
	})
}

type KioskWallpaperSetting struct {
	ImageURL  string `json:"image_url"`
	Overlay   int    `json:"overlay"` // Darkness percentage 0-100 (default 60)
	Blur      int    `json:"blur"`    // Blur px 0-20 (default 2)
	ThemeName string `json:"theme_name"`
	UpdatedBy string `json:"updated_by"`
	UpdatedAt string `json:"updated_at"`
}

var defaultKioskWallpaper = KioskWallpaperSetting{
	ImageURL:  "",
	Overlay:   60,
	Blur:      2,
	ThemeName: "Default Modern Gradient",
}

// GetKioskWallpaper returns the official kiosk wallpaper configuration
func (h *SettingsHandler) GetKioskWallpaper(c *gin.Context) {
	val, ok := getCachedSettingValue("kiosk_wallpaper")
	if !ok {
		c.JSON(http.StatusOK, gin.H{"data": defaultKioskWallpaper})
		return
	}

	var configData KioskWallpaperSetting
	if err := json.Unmarshal([]byte(val), &configData); err != nil {
		c.JSON(http.StatusOK, gin.H{"data": defaultKioskWallpaper})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": configData})
}

// UpdateKioskWallpaper allows the Barangay Captain or Admin to set the kiosk wallpaper
func (h *SettingsHandler) UpdateKioskWallpaper(c *gin.Context) {
	db := config.DB
	if db == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Database unavailable"})
		return
	}

	var req KioskWallpaperSetting
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid kiosk wallpaper configuration format"})
		return
	}

	usernameVal, exists := c.Get("username")
	if exists {
		req.UpdatedBy = usernameVal.(string)
	} else {
		req.UpdatedBy = "Barangay Captain / Admin"
	}
	req.UpdatedAt = time.Now().Format(time.RFC3339)

	if req.Overlay <= 0 {
		req.Overlay = 60
	}

	dataBytes, err := json.Marshal(req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize kiosk wallpaper setting"})
		return
	}

	setting := models.SystemSetting{
		Key:       "kiosk_wallpaper",
		Value:     string(dataBytes),
		UpdatedAt: time.Now(),
	}

	var existing models.SystemSetting
	if err := db.First(&existing, "key = ?", "kiosk_wallpaper").Error; err != nil {
		if createErr := db.Create(&setting).Error; createErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save kiosk wallpaper setting"})
			return
		}
	} else {
		existing.Value = setting.Value
		existing.UpdatedAt = setting.UpdatedAt
		if saveErr := db.Save(&existing).Error; saveErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update kiosk wallpaper setting"})
			return
		}
	}

	setCachedSettingValue("kiosk_wallpaper", setting.Value)

	c.JSON(http.StatusOK, gin.H{
		"message": "Matagumpay na na-update ang Kiosk Wallpaper at Display!",
		"data":    req,
	})
}

// PortalConfig stores the Public Portal Contact & Service Operating Hours used across the portal and Pickup & Queue Schedule.
type PortalConfig struct {
	Address       string `json:"address"`
	Hotline       string `json:"hotline"`
	Email         string `json:"email"`
	BusinessHours string `json:"business_hours"`
	OpenDays      []int  `json:"open_days"`   // 0=Sun .. 6=Sat
	OpenTime      string `json:"open_time"`   // 24h "08:00"
	CloseTime     string `json:"close_time"`  // 24h "17:00"
	LunchStart    string `json:"lunch_start"` // 24h "12:00" (empty = no lunch break)
	LunchEnd      string `json:"lunch_end"`   // 24h "13:00"
	UpdatedBy     string `json:"updated_by,omitempty"`
	UpdatedAt     string `json:"updated_at,omitempty"`
}

var defaultPortalConfig = PortalConfig{
	Address:       "F.T. San Luis Ave., Barangay Santa Cruz, Bay, Laguna 4033",
	Hotline:       "(049) 501-2749",
	Email:         "info@santacruzbay.gov.ph",
	BusinessHours: "Mon-Fri: 8:00 AM - 5:00 PM",
	OpenDays:      []int{1, 2, 3, 4, 5},
	OpenTime:      "08:00",
	CloseTime:     "17:00",
	LunchStart:    "12:00",
	LunchEnd:      "13:00",
}

// GetPortalConfig returns the Public Portal Contact & Service Operating Hours
func (h *SettingsHandler) GetPortalConfig(c *gin.Context) {
	val, ok := getCachedSettingValue("portal_config")
	if !ok {
		c.JSON(http.StatusOK, gin.H{"data": defaultPortalConfig})
		return
	}

	var cfg PortalConfig
	if err := json.Unmarshal([]byte(val), &cfg); err != nil {
		c.JSON(http.StatusOK, gin.H{"data": defaultPortalConfig})
		return
	}
	if cfg.OpenTime == "" {
		cfg.OpenTime = defaultPortalConfig.OpenTime
	}
	if cfg.CloseTime == "" {
		cfg.CloseTime = defaultPortalConfig.CloseTime
	}
	if len(cfg.OpenDays) == 0 {
		cfg.OpenDays = defaultPortalConfig.OpenDays
	}
	if cfg.BusinessHours == "" {
		cfg.BusinessHours = defaultPortalConfig.BusinessHours
	}

	c.JSON(http.StatusOK, gin.H{"data": cfg})
}

// UpdatePortalConfig saves the Public Portal Contact & Service Operating Hours to the database
func (h *SettingsHandler) UpdatePortalConfig(c *gin.Context) {
	db := config.DB
	if db == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Database unavailable"})
		return
	}

	var req PortalConfig
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid portal configuration payload"})
		return
	}

	if req.OpenTime == "" {
		req.OpenTime = "08:00"
	}
	if req.CloseTime == "" {
		req.CloseTime = "17:00"
	}
	if len(req.OpenDays) == 0 {
		req.OpenDays = []int{1, 2, 3, 4, 5}
	}

	if usernameVal, exists := c.Get("username"); exists {
		req.UpdatedBy = usernameVal.(string)
	} else {
		req.UpdatedBy = "Barangay Captain / Staff"
	}
	req.UpdatedAt = time.Now().Format(time.RFC3339)

	dataBytes, err := json.Marshal(req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize portal configuration"})
		return
	}

	setting := models.SystemSetting{
		Key:       "portal_config",
		Value:     string(dataBytes),
		UpdatedAt: time.Now(),
	}

	var existing models.SystemSetting
	if err := db.First(&existing, "key = ?", "portal_config").Error; err != nil {
		if createErr := db.Create(&setting).Error; createErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save portal configuration"})
			return
		}
	} else {
		existing.Value = setting.Value
		existing.UpdatedAt = setting.UpdatedAt
		if saveErr := db.Save(&existing).Error; saveErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update portal configuration"})
			return
		}
	}

	setCachedSettingValue("portal_config", setting.Value)

	c.JSON(http.StatusOK, gin.H{
		"message": "Portal contact & operating hours saved and synced to Pickup & Queue Schedule!",
		"data":    req,
	})
}

// HeroBannerConfig stores the public Landing Page Hero Background synchronized across all users and devices.
type HeroBannerConfig struct {
	ImageURL  string `json:"image_url"`
	ThemeName string `json:"theme_name"`
	UpdatedBy string `json:"updated_by,omitempty"`
	UpdatedAt string `json:"updated_at,omitempty"`
}

// GetHeroBanner returns the active public Landing Page Hero Background
func (h *SettingsHandler) GetHeroBanner(c *gin.Context) {
	val, ok := getCachedSettingValue("landing_hero_bg")
	if !ok {
		c.JSON(http.StatusOK, gin.H{"data": HeroBannerConfig{ImageURL: "", ThemeName: "Default Clean Theme"}})
		return
	}

	var cfg HeroBannerConfig
	if err := json.Unmarshal([]byte(val), &cfg); err != nil {
		c.JSON(http.StatusOK, gin.H{"data": HeroBannerConfig{ImageURL: "", ThemeName: "Default Clean Theme"}})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": cfg})
}

// UpdateHeroBanner allows staff/captain to upload, select, or clear the global Landing Page Hero Background
func (h *SettingsHandler) UpdateHeroBanner(c *gin.Context) {
	db := config.DB
	if db == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Database unavailable"})
		return
	}

	var req HeroBannerConfig
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid hero banner payload"})
		return
	}

	if usernameVal, exists := c.Get("username"); exists {
		req.UpdatedBy = usernameVal.(string)
	} else {
		req.UpdatedBy = "Barangay Captain / Admin"
	}
	req.UpdatedAt = time.Now().Format(time.RFC3339)

	dataBytes, err := json.Marshal(req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize hero banner setting"})
		return
	}

	setting := models.SystemSetting{
		Key:       "landing_hero_bg",
		Value:     string(dataBytes),
		UpdatedAt: time.Now(),
	}

	var existing models.SystemSetting
	if err := db.First(&existing, "key = ?", "landing_hero_bg").Error; err != nil {
		if createErr := db.Create(&setting).Error; createErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save hero banner setting"})
			return
		}
	} else {
		existing.Value = setting.Value
		existing.UpdatedAt = setting.UpdatedAt
		if saveErr := db.Save(&existing).Error; saveErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update hero banner setting"})
			return
		}
	}

	setCachedSettingValue("landing_hero_bg", setting.Value)

	c.JSON(http.StatusOK, gin.H{
		"message": "Matagumpay na na-save ang Landing Page Hero Background para sa lahat ng user!",
		"data":    req,
	})
}
