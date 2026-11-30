package handlers

import (
	"bytes"
	"encoding/csv"
	"fmt"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"backend/internal/config"
	"backend/internal/models"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/skip2/go-qrcode"
	"golang.org/x/crypto/bcrypt"
)

type ResidentHandler struct{}

// titleCaseName capitalizes the first letter of each word and hyphenated segment in a person's name.
func titleCaseName(s string) string {
	s = strings.TrimSpace(s)
	if s == "" {
		return ""
	}
	words := strings.Fields(s)
	for i, w := range words {
		parts := strings.Split(w, "-")
		for j, p := range parts {
			runes := []rune(strings.ToLower(p))
			if len(runes) > 0 {
				runes[0] = []rune(strings.ToUpper(string(runes[0])))[0]
				parts[j] = string(runes)
			}
		}
		words[i] = strings.Join(parts, "-")
	}
	return strings.Join(words, " ")
}

func (h *ResidentHandler) List(c *gin.Context) {
	db := config.DB
	var residents []models.Resident

	// Query params
	search := c.Query("search")
	gender := c.Query("gender")
	voterStatus := c.Query("voter_status")
	residencyStatus := c.Query("residency_status")
	exportCSV := c.Query("export") == "csv"

	query := db.Model(&models.Resident{})

	if search != "" {
		s := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(first_name) LIKE ? OR LOWER(last_name) LIKE ? OR LOWER(address) LIKE ? OR qr_id LIKE ?", s, s, s, s)
	}
	if gender != "" {
		query = query.Where("gender = ?", gender)
	}
	if voterStatus != "" {
		query = query.Where("voter_status = ?", voterStatus)
	}
	if residencyStatus != "" {
		query = query.Where("residency_status = ?", residencyStatus)
	}

	// Pagination if not exporting
	if !exportCSV {
		page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
		limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
		offset := (page - 1) * limit

		var total int64
		query.Count(&total)

		if err := query.Preload("Household").Preload("Household.Head").Preload("Household.Members").Order("last_name asc, first_name asc").Limit(limit).Offset(offset).Find(&residents).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch residents"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"data":  residents,
			"total": total,
			"page":  page,
			"limit": limit,
		})
		return
	}

	// CSV Export Flow
	if err := query.Order("last_name asc, first_name asc").Find(&residents).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch residents for export"})
		return
	}

	c.Header("Content-Disposition", "attachment; filename=residents.csv")
	c.Header("Content-Type", "text/csv")
	writer := csv.NewWriter(c.Writer)

	writer.Write([]string{"QR ID", "First Name", "Middle Name", "Last Name", "Birthdate", "Gender", "Civil Status", "Address", "Contact Number", "Email", "Voter Status", "Residency Status"})
	for _, r := range residents {
		writer.Write([]string{
			r.QRID,
			r.FirstName,
			r.MiddleName,
			r.LastName,
			r.Birthdate.Format("2006-01-02"),
			r.Gender,
			r.CivilStatus,
			r.Address,
			r.ContactNumber,
			r.Email,
			r.VoterStatus,
			r.ResidencyStatus,
		})
	}
	writer.Flush()
}

func (h *ResidentHandler) Get(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Resident ID"})
		return
	}

	db := config.DB
	var resident models.Resident
	if err := db.Preload("Household").Preload("Household.Head").Preload("Household.Members").First(&resident, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Resident not found"})
		return
	}

	c.JSON(http.StatusOK, resident)
}

func (h *ResidentHandler) Create(c *gin.Context) {
	var resident models.Resident
	if err := c.ShouldBindJSON(&resident); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db := config.DB

	// Strict One-Record Policy: Bawal ang duplicate resident record
	cleanFirst := strings.ToLower(strings.TrimSpace(resident.FirstName))
	cleanLast := strings.ToLower(strings.TrimSpace(resident.LastName))
	if cleanFirst != "" && cleanLast != "" {
		var existing models.Resident
		if err := db.Where("LOWER(TRIM(first_name)) = ? AND LOWER(TRIM(last_name)) = ?", cleanFirst, cleanLast).First(&existing).Error; err == nil {
			c.JSON(http.StatusConflict, gin.H{
				"error": fmt.Sprintf("Bawal ang duplicate profile! Mayroon nang umiiral na profile si '%s %s' sa Barangay Registry (QR ID: %s). I-edit o ayusin na lamang ang umiiral na profile sa halip na gumawa ng bago.", resident.FirstName, resident.LastName, existing.QRID),
				"duplicate_resident": true,
			})
			return
		}
	}

	resident.FirstName = titleCaseName(resident.FirstName)
	resident.MiddleName = titleCaseName(resident.MiddleName)
	resident.LastName = titleCaseName(resident.LastName)

	resident.ID = uuid.New()
	resident.QRID = "QR-RES-" + strings.ReplaceAll(uuid.New().String()[:8], "-", "")

	// Generate QR Code containing the Resident details endpoint
	frontendURL := config.GetEnvPublic("FRONTEND_URL", "http://localhost:5173")
	qrData := fmt.Sprintf("%s/verify/resident/%s", frontendURL, resident.ID)
	
	if qrCode, err := qrcode.Encode(qrData, qrcode.Medium, 256); err == nil {
		destPath := fmt.Sprintf("qr/%s.png", resident.ID)
		config.UploadFileToFirebase(c.Request.Context(), destPath, bytes.NewReader(qrCode), "image/png")
	}

	if err := db.Create(&resident).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save resident"})
		return
	}

	if resident.HouseholdID != nil && *resident.HouseholdID != uuid.Nil && resident.IsHouseholdHead {
		_ = db.Model(&models.Household{}).Where("id = ?", *resident.HouseholdID).Update("head_id", resident.ID).Error
	}

	db.Preload("Household").Preload("Household.Head").Preload("Household.Members").First(&resident, "id = ?", resident.ID)
	c.JSON(http.StatusCreated, resident)
}

// ResetResidentAccount allows staff to fix/reset a resident's login credentials when locked out or unable to sign in
func (h *ResidentHandler) ResetResidentAccount(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid resident ID"})
		return
	}

	var req struct {
		NewPassword string `json:"new_password"`
		NewEmail    string `json:"new_email"`
	}
	_ = c.ShouldBindJSON(&req)

	db := config.DB
	var resident models.Resident
	if err := db.First(&resident, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Hindi natagpuan ang profile ng residente"})
		return
	}

	newPass := strings.TrimSpace(req.NewPassword)
	if newPass == "" {
		newPass = "SantaCruz@2026"
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(newPass), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to encrypt password"})
		return
	}

	cleanEmail := strings.ToLower(strings.TrimSpace(req.NewEmail))
	if cleanEmail == "" {
		cleanEmail = strings.ToLower(strings.TrimSpace(resident.Email))
	}

	// Hanapin ang linked user account
	var user models.User
	userErr := db.Where("resident_id = ? OR LOWER(TRIM(email)) = ?", resident.ID, cleanEmail).First(&user).Error

	if userErr != nil {
		// Gumawa ng bago at maayos na user account para sa residenteng ito
		usernameBase := strings.ToLower(strings.ReplaceAll(resident.FirstName, " ", "")) + strings.ToLower(strings.ReplaceAll(resident.LastName, " ", ""))
		newUser := models.User{
			Username:     usernameBase,
			Email:        cleanEmail,
			PasswordHash: string(hashedPassword),
			Role:         "Resident",
			IsVerified:   true,
			ResidentID:   &resident.ID,
		}
		if err := db.Create(&newUser).Error; err != nil {
			newUser.Username = fmt.Sprintf("%s%d", usernameBase, time.Now().Unix()%1000)
			_ = db.Create(&newUser)
		}
		user = newUser
	} else {
		// I-update at i-reset ang umiiral na user account
		updates := map[string]interface{}{
			"password_hash": string(hashedPassword),
			"is_verified":   true,
			"resident_id":   &resident.ID,
		}
		if cleanEmail != "" {
			updates["email"] = cleanEmail
			resident.Email = cleanEmail
			db.Model(&resident).Update("email", cleanEmail)
		}
		db.Model(&user).Updates(updates)
	}

	c.JSON(http.StatusOK, gin.H{
		"message":      fmt.Sprintf("Matagumpay na naayos ang account ni %s %s!", resident.FirstName, resident.LastName),
		"username":     user.Username,
		"email":        cleanEmail,
		"new_password": newPass,
	})
}

func (h *ResidentHandler) Update(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Resident ID"})
		return
	}

	db := config.DB
	var resident models.Resident
	if err := db.Preload("Household").Preload("Household.Head").Preload("Household.Members").First(&resident, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Resident not found"})
		return
	}

	if err := c.ShouldBindJSON(&resident); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	resident.FirstName = titleCaseName(resident.FirstName)
	resident.MiddleName = titleCaseName(resident.MiddleName)
	resident.LastName = titleCaseName(resident.LastName)
	resident.ID = id // Keep ID immutable
	if resident.HouseholdID == nil || *resident.HouseholdID == uuid.Nil {
		resident.HouseholdID = nil
		resident.IsHouseholdHead = false
		resident.RelationshipToHead = ""
	} else if resident.IsHouseholdHead && strings.TrimSpace(resident.RelationshipToHead) == "" {
		resident.RelationshipToHead = "Punong Pamilya (Head of Household)"
	}

	if err := db.Save(&resident).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update resident"})
		return
	}

	if resident.HouseholdID != nil && *resident.HouseholdID != uuid.Nil && resident.IsHouseholdHead {
		_ = db.Model(&models.Household{}).Where("id = ?", *resident.HouseholdID).Update("head_id", resident.ID).Error
	}

	db.Preload("Household").Preload("Household.Head").Preload("Household.Members").First(&resident, "id = ?", resident.ID)
	c.JSON(http.StatusOK, resident)
}

func (h *ResidentHandler) Delete(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Resident ID"})
		return
	}

	db := config.DB
	if err := db.Delete(&models.Resident{}, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete resident"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Resident deleted successfully"})
}

func (h *ResidentHandler) UploadPhoto(c *gin.Context) {
	file, header, err := c.Request.FormFile("photo")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File parsing error"})
		return
	}
	defer file.Close()

	ext := filepath.Ext(header.Filename)
	filename := fmt.Sprintf("%s%s", uuid.New().String(), ext)
	destPath := "photos/" + filename

	url, err := config.UploadFileToFirebase(c.Request.Context(), destPath, file, header.Header.Get("Content-Type"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not upload photo to cloud"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"photo_url": url})
}
