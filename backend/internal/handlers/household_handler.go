package handlers

import (
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"

	"backend/internal/config"
	"backend/internal/models"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type HouseholdHandler struct{}

var householdSchemaOnce sync.Once

// ensureHouseholdColumns ensures all RBI housing/socio-economic columns exist on the households table.
func ensureHouseholdColumns(db *gorm.DB) {
	if db == nil {
		return
	}
	householdSchemaOnce.Do(func() {
		if !db.Migrator().HasColumn(&models.Household{}, "housing_tenure") ||
			!db.Migrator().HasColumn(&models.Household{}, "is_4ps_member") ||
			!db.Migrator().HasColumn(&models.Household{}, "head_birthplace") {
			_ = db.AutoMigrate(&models.Household{})
		}
	})
}

type familyMemberInput struct {
	ID          string `json:"id"`
	FirstName   string `json:"first_name"`
	MiddleName  string `json:"middle_name"`
	LastName    string `json:"last_name"`
	FullName    string `json:"full_name"`
	Relation    string `json:"relation"`
	Birthdate   string `json:"birthdate"`
	Gender      string `json:"gender"`
	CivilStatus string `json:"civil_status"`
	Occupation  string `json:"occupation"`
}

type householdPayload struct {
	HouseholdNumber    string              `json:"household_number"`
	HeadID             *uuid.UUID          `json:"head_id,omitempty"`
	PovertyLevel       string              `json:"poverty_level"`
	Purok              string              `json:"purok"`
	Address            string              `json:"address"`
	HeadFirstName      string              `json:"head_first_name"`
	HeadMiddleName     string              `json:"head_middle_name"`
	HeadLastName       string              `json:"head_last_name"`
	HeadBirthdate      string              `json:"head_birthdate"`
	HeadBirthplace     string              `json:"head_birthplace"`
	HeadGender         string              `json:"head_gender"`
	HeadCivilStatus    string              `json:"head_civil_status"`
	HeadReligion       string              `json:"head_religion"`
	HeadEducation      string              `json:"head_education"`
	HeadOccupation     string              `json:"head_occupation"`
	HeadMonthlyIncome  string              `json:"head_monthly_income"`
	HousingTenure      string              `json:"housing_tenure"`
	HouseMaterials     string              `json:"house_materials"`
	NumberOfRooms      string              `json:"number_of_rooms"`
	WaterSource        string              `json:"water_source"`
	PowerSource        string              `json:"power_source"`
	ToiletType         string              `json:"toilet_type"`
	WasteDisposal      string              `json:"waste_disposal"`
	TotalFamilyIncome  string              `json:"total_family_income"`
	OtherIncomeSources string              `json:"other_income_sources"`
	Is4PsMember        bool                `json:"is_4ps_member"`
	SpecialCategories  string              `json:"special_categories"`
	PhilHealthCoverage string              `json:"philhealth_coverage"`
	ContactNumber      string              `json:"contact_number"`
	EmailAddress       string              `json:"email_address"`
	FamilyMembersList  []familyMemberInput `json:"family_members_list"`
}

func applyHouseholdProfileFields(household *models.Household, payload *householdPayload) {
	household.HeadFirstName = titleCaseName(payload.HeadFirstName)
	household.HeadMiddleName = titleCaseName(payload.HeadMiddleName)
	household.HeadLastName = titleCaseName(payload.HeadLastName)
	household.HeadBirthdate = strings.TrimSpace(payload.HeadBirthdate)
	household.HeadBirthplace = strings.TrimSpace(payload.HeadBirthplace)
	household.HeadGender = strings.TrimSpace(payload.HeadGender)
	household.HeadCivilStatus = strings.TrimSpace(payload.HeadCivilStatus)
	household.HeadReligion = strings.TrimSpace(payload.HeadReligion)
	household.HeadEducation = strings.TrimSpace(payload.HeadEducation)
	household.HeadOccupation = strings.TrimSpace(payload.HeadOccupation)
	household.HeadMonthlyIncome = strings.TrimSpace(payload.HeadMonthlyIncome)

	household.HousingTenure = strings.TrimSpace(payload.HousingTenure)
	household.HouseMaterials = strings.TrimSpace(payload.HouseMaterials)
	household.NumberOfRooms = strings.TrimSpace(payload.NumberOfRooms)
	household.WaterSource = strings.TrimSpace(payload.WaterSource)
	household.PowerSource = strings.TrimSpace(payload.PowerSource)
	household.ToiletType = strings.TrimSpace(payload.ToiletType)
	household.WasteDisposal = strings.TrimSpace(payload.WasteDisposal)

	household.TotalFamilyIncome = strings.TrimSpace(payload.TotalFamilyIncome)
	household.OtherIncomeSources = strings.TrimSpace(payload.OtherIncomeSources)
	household.Is4PsMember = payload.Is4PsMember
	household.SpecialCategories = strings.TrimSpace(payload.SpecialCategories)
	household.PhilHealthCoverage = strings.TrimSpace(payload.PhilHealthCoverage)

	household.ContactNumber = strings.TrimSpace(payload.ContactNumber)
	household.EmailAddress = strings.TrimSpace(payload.EmailAddress)
}

func parseFlexibleDate(val string) time.Time {
	val = strings.TrimSpace(val)
	if val == "" {
		return time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC)
	}
	if len(val) >= 10 {
		if t, err := time.Parse("2006-01-02", val[:10]); err == nil {
			return t
		}
	}
	if t, err := time.Parse(time.RFC3339, val); err == nil {
		return t
	}
	return time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC)
}

func splitMemberName(m familyMemberInput) (string, string, string) {
	first := strings.TrimSpace(m.FirstName)
	middle := strings.TrimSpace(m.MiddleName)
	last := strings.TrimSpace(m.LastName)
	if first != "" || last != "" {
		return first, middle, last
	}
	parts := strings.Fields(strings.TrimSpace(m.FullName))
	if len(parts) == 0 {
		return "", "", ""
	}
	if len(parts) == 1 {
		return parts[0], "", ""
	}
	if len(parts) == 2 {
		return parts[0], "", parts[1]
	}
	return parts[0], strings.Join(parts[1:len(parts)-1], " "), parts[len(parts)-1]
}

// syncHouseholdMembers links or creates Resident records for the Head and every Family Member so they immediately appear in the Family Tree.
func syncHouseholdMembers(tx *gorm.DB, household *models.Household, payload *householdPayload) {
	// 1. Sync Head of Household
	if household.HeadID != nil && *household.HeadID != uuid.Nil {
		_ = tx.Model(&models.Resident{}).Where("id = ?", *household.HeadID).Updates(map[string]interface{}{
			"household_id":         household.ID,
			"is_household_head":    true,
			"relationship_to_head": "Punong Pamilya (Head of Household)",
		}).Error
	} else {
		headFirst := strings.TrimSpace(payload.HeadFirstName)
		headLast := strings.TrimSpace(payload.HeadLastName)
		if headFirst != "" && headLast != "" {
			var existing models.Resident
			if err := tx.Where("LOWER(first_name) = ? AND LOWER(last_name) = ?", strings.ToLower(headFirst), strings.ToLower(headLast)).First(&existing).Error; err == nil {
				household.HeadID = &existing.ID
				_ = tx.Model(household).Update("head_id", existing.ID).Error
				_ = tx.Model(&models.Resident{}).Where("id = ?", existing.ID).Updates(map[string]interface{}{
					"household_id":         household.ID,
					"is_household_head":    true,
					"relationship_to_head": "Punong Pamilya (Head of Household)",
				}).Error
			} else {
				newHeadID := uuid.New()
				gender := strings.TrimSpace(payload.HeadGender)
				if gender == "" {
					gender = "Male"
				}
				civilStatus := strings.TrimSpace(payload.HeadCivilStatus)
				if civilStatus == "" {
					civilStatus = "Single"
				}
				addr := strings.TrimSpace(household.Address)
				if addr == "" {
					addr = "Barangay Santa Cruz, Bay, Laguna"
				}
				newHead := models.Resident{
					Base:               models.Base{ID: newHeadID},
					FirstName:          titleCaseName(headFirst),
					MiddleName:         titleCaseName(payload.HeadMiddleName),
					LastName:           titleCaseName(headLast),
					Birthdate:          parseFlexibleDate(payload.HeadBirthdate),
					Gender:             gender,
					CivilStatus:        civilStatus,
					Occupation:         strings.TrimSpace(payload.HeadOccupation),
					ContactNumber:      strings.TrimSpace(payload.ContactNumber),
					Email:              strings.TrimSpace(payload.EmailAddress),
					Address:            addr,
					Citizenship:        "Filipino",
					ResidencyStatus:    "Permanent",
					VoterStatus:        "Not Registered",
					HouseholdID:        &household.ID,
					IsHouseholdHead:    true,
					RelationshipToHead: "Punong Pamilya (Head of Household)",
					QRID:               fmt.Sprintf("QR-RES-%s", strings.ToUpper(newHeadID.String()[:8])),
				}
				if err := tx.Create(&newHead).Error; err == nil {
					household.HeadID = &newHeadID
					_ = tx.Model(household).Update("head_id", newHeadID).Error
				}
			}
		}
	}

	// 2. Sync Family Members List (Tab 2)
	for _, m := range payload.FamilyMembersList {
		firstName, middleName, lastName := splitMemberName(m)
		relation := strings.TrimSpace(m.Relation)
		if relation == "" {
			relation = "Miyembro ng Pamilya"
		}

		// Case A: Selected from an existing Resident by UUID
		if parsedID, err := uuid.Parse(strings.TrimSpace(m.ID)); err == nil && parsedID != uuid.Nil {
			var existing models.Resident
			if err := tx.First(&existing, "id = ?", parsedID).Error; err == nil {
				updates := map[string]interface{}{
					"household_id":         household.ID,
					"relationship_to_head": relation,
				}
				if household.HeadID == nil || *household.HeadID != existing.ID {
					updates["is_household_head"] = false
				}
				_ = tx.Model(&models.Resident{}).Where("id = ?", existing.ID).Updates(updates).Error
				continue
			}
		}

		if firstName == "" || lastName == "" {
			continue
		}

		// Case B: Match existing Resident by First + Last Name (zero duplicates)
		var existing models.Resident
		if err := tx.Where("LOWER(first_name) = ? AND LOWER(last_name) = ?", strings.ToLower(firstName), strings.ToLower(lastName)).First(&existing).Error; err == nil {
			updates := map[string]interface{}{
				"household_id":         household.ID,
				"relationship_to_head": relation,
			}
			if middleName != "" && strings.TrimSpace(existing.MiddleName) == "" {
				updates["middle_name"] = middleName
			}
			if household.HeadID == nil || *household.HeadID != existing.ID {
				updates["is_household_head"] = false
			}
			_ = tx.Model(&models.Resident{}).Where("id = ?", existing.ID).Updates(updates).Error
			continue
		}

		// Case C: Manually entered family member — create Resident linked to this Household & Family Tree
		newMemberID := uuid.New()
		gender := strings.TrimSpace(m.Gender)
		if gender == "" {
			gender = "Female"
		}
		civilStatus := strings.TrimSpace(m.CivilStatus)
		if civilStatus == "" {
			civilStatus = "Single"
		}
		addr := strings.TrimSpace(household.Address)
		if addr == "" {
			addr = "Barangay Santa Cruz, Bay, Laguna"
		}
		newRes := models.Resident{
			Base:               models.Base{ID: newMemberID},
			FirstName:          titleCaseName(firstName),
			MiddleName:         titleCaseName(middleName),
			LastName:           titleCaseName(lastName),
			Birthdate:          parseFlexibleDate(m.Birthdate),
			Gender:             gender,
			CivilStatus:        civilStatus,
			Occupation:         strings.TrimSpace(m.Occupation),
			Address:            addr,
			Citizenship:        "Filipino",
			ResidencyStatus:    "Permanent",
			VoterStatus:        "Not Registered",
			HouseholdID:        &household.ID,
			IsHouseholdHead:    false,
			RelationshipToHead: relation,
			QRID:               fmt.Sprintf("QR-RES-%s", strings.ToUpper(newMemberID.String()[:8])),
		}
		_ = tx.Create(&newRes).Error
	}
}

func (h *HouseholdHandler) List(c *gin.Context) {
	db := config.DB
	ensureHouseholdColumns(db)
	var households []models.Household

	poverty := c.Query("poverty_level")
	address := c.Query("address")

	query := db.Preload("Head").Preload("Members")

	if poverty != "" {
		query = query.Where("poverty_level = ?", poverty)
	}
	if address != "" {
		query = query.Where("LOWER(address) LIKE ?", "%"+address+"%")
	}

	if err := query.Find(&households).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch households"})
		return
	}

	c.JSON(http.StatusOK, households)
}

func (h *HouseholdHandler) Get(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Household ID"})
		return
	}

	db := config.DB
	ensureHouseholdColumns(db)
	var household models.Household
	if err := db.Preload("Head").Preload("Members").First(&household, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Household not found"})
		return
	}

	c.JSON(http.StatusOK, household)
}

func (h *HouseholdHandler) Create(c *gin.Context) {
	var payload householdPayload
	if err := c.ShouldBindJSON(&payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db := config.DB
	ensureHouseholdColumns(db)
	household := models.Household{
		Base:            models.Base{ID: uuid.New()},
		HouseholdNumber: strings.TrimSpace(payload.HouseholdNumber),
		HeadID:          payload.HeadID,
		PovertyLevel:    strings.TrimSpace(payload.PovertyLevel),
		Purok:           strings.TrimSpace(payload.Purok),
		Address:         strings.TrimSpace(payload.Address),
	}
	if household.PovertyLevel == "" {
		household.PovertyLevel = "Non-Poor"
	}
	if household.Address == "" {
		household.Address = "Barangay Santa Cruz, Bay, Laguna"
	}
	applyHouseholdProfileFields(&household, &payload)

	tx := db.Begin()
	if err := tx.Create(&household).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create household"})
		return
	}

	// Automatically sync Head and all Family Members into residents table so they appear in Family Tree
	syncHouseholdMembers(tx, &household, &payload)

	tx.Commit()
	db.Preload("Head").Preload("Members").First(&household, "id = ?", household.ID)
	c.JSON(http.StatusCreated, household)
}

// Directory returns lightweight household options for residents to select and join their household in Profile Settings
func (h *HouseholdHandler) Directory(c *gin.Context) {
	db := config.DB
	var households []models.Household
	if err := db.Preload("Head").Order("household_number asc").Find(&households).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch household directory"})
		return
	}
	c.JSON(http.StatusOK, households)
}

func (h *HouseholdHandler) Update(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Household ID"})
		return
	}

	db := config.DB
	ensureHouseholdColumns(db)
	var household models.Household
	if err := db.First(&household, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Household not found"})
		return
	}

	var payload householdPayload
	if err := c.ShouldBindJSON(&payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if strings.TrimSpace(payload.HouseholdNumber) != "" {
		household.HouseholdNumber = strings.TrimSpace(payload.HouseholdNumber)
	}
	if payload.HeadID != nil && *payload.HeadID != uuid.Nil {
		household.HeadID = payload.HeadID
	}
	if strings.TrimSpace(payload.PovertyLevel) != "" {
		household.PovertyLevel = strings.TrimSpace(payload.PovertyLevel)
	}
	if strings.TrimSpace(payload.Purok) != "" {
		household.Purok = strings.TrimSpace(payload.Purok)
	}
	if strings.TrimSpace(payload.Address) != "" {
		household.Address = strings.TrimSpace(payload.Address)
	}
	applyHouseholdProfileFields(&household, &payload)

	tx := db.Begin()
	if err := tx.Save(&household).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update household"})
		return
	}

	syncHouseholdMembers(tx, &household, &payload)

	tx.Commit()
	db.Preload("Head").Preload("Members").First(&household, "id = ?", household.ID)
	c.JSON(http.StatusOK, household)
}

func (h *HouseholdHandler) Delete(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Household ID"})
		return
	}

	db := config.DB
	tx := db.Begin()

	// Clear household link for all members
	if err := tx.Model(&models.Resident{}).Where("household_id = ?", id).Update("household_id", nil).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to unlink household members"})
		return
	}

	if err := tx.Delete(&models.Household{}, "id = ?", id).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete household record"})
		return
	}

	tx.Commit()
	c.JSON(http.StatusOK, gin.H{"message": "Household deleted successfully"})
}

func (h *HouseholdHandler) AssignMember(c *gin.Context) {
	var req struct {
		HouseholdID        uuid.UUID `json:"household_id" binding:"required"`
		ResidentID         uuid.UUID `json:"resident_id" binding:"required"`
		IsHead             bool      `json:"is_head"`
		RelationshipToHead string    `json:"relationship_to_head"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db := config.DB
	tx := db.Begin()

	rel := req.RelationshipToHead
	if req.IsHead && rel == "" {
		rel = "Punong Pamilya (Head of Household)"
	} else if rel == "" {
		rel = "Miyembro"
	}

	// Assign resident to household
	if err := tx.Model(&models.Resident{}).Where("id = ?", req.ResidentID).Updates(map[string]interface{}{
		"household_id":         req.HouseholdID,
		"is_household_head":    req.IsHead,
		"relationship_to_head": rel,
	}).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to assign resident"})
		return
	}

	// If marked as head, update household head pointer and reset others in the same household
	if req.IsHead {
		if err := tx.Model(&models.Resident{}).Where("household_id = ? AND id != ?", req.HouseholdID, req.ResidentID).Update("is_household_head", false).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to reset old heads"})
			return
		}

		if err := tx.Model(&models.Household{}).Where("id = ?", req.HouseholdID).Update("head_id", req.ResidentID).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update household head reference"})
			return
		}
	}

	tx.Commit()
	c.JSON(http.StatusOK, gin.H{"message": "Member assigned successfully"})
}
