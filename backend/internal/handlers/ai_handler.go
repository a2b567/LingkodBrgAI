package handlers

import (
	"fmt"
	"net/http"

	"backend/internal/config"
	"backend/internal/models"
	"backend/internal/services"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type AIHandler struct {
	aiService services.AIService
}

type AIChatRequest struct {
	Prompt string `json:"prompt" binding:"required"`
}

func (h *AIHandler) Chat(c *gin.Context) {
	var req AIChatRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userRoleVal, _ := c.Get("role")
	userRole, _ := userRoleVal.(string)

	userIDVal, _ := c.Get("userID")
	var logUserID *uuid.UUID
	if userIDVal != nil {
		uid := userIDVal.(uuid.UUID)
		logUserID = &uid
	}

	// Call AI service
	response, tokens, err := h.aiService.ProcessQuery(req.Prompt, userRole, logUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	// Log interaction to DB
	db := config.DB
	db.Create(&models.AILog{
		UserID:     logUserID,
		Prompt:     req.Prompt,
		Response:   response,
		TokensUsed: tokens,
	})

	c.JSON(http.StatusOK, gin.H{
		"response": response,
	})
}

func (h *AIHandler) SummarizeCase(c *gin.Context) {
	idStr := c.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	db := config.DB
	var kase models.Blotter
	if err := db.First(&kase, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Case not found"})
		return
	}

	prompt := fmt.Sprintf(
		"Write a formal, concise 2-3 sentence Katarungang Pambarangay AI Case Digest and recommended mediation action for this barangay blotter record (do not ask follow-up questions; summarize directly based on the provided record): Case Number: %s | Complainant: %s | Respondent: %s | Incident Date: %s | Status: %s | Incident Narrative: %s",
		kase.CaseNumber, kase.Complainant, kase.Respondent, kase.IncidentDate.Format("2006-01-02"), kase.Status, kase.Details,
	)
	response, _, err := h.aiService.ProcessQuery(prompt, "Secretary", nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate summary"})
		return
	}

	// Save summary back to DB
	kase.AISummary = response
	db.Save(&kase)

	c.JSON(http.StatusOK, gin.H{
		"summary": response,
	})
}

type AIVerifyIDRequest struct {
	FileName     string `json:"file_name" binding:"required"`
	FileSizeKB   int    `json:"file_size_kb"`
	DocumentType string `json:"document_type"`
}

// VerifyID performs server-side AI validation for PWD / Senior Citizen ID uploads during registration.
func (h *AIHandler) VerifyID(c *gin.Context) {
	var req AIVerifyIDRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid verification payload"})
		return
	}

	legitimate, reason, confidence := h.aiService.VerifyDocumentID(req.FileName, req.FileSizeKB, req.DocumentType)
	c.JSON(http.StatusOK, gin.H{
		"legitimate": legitimate,
		"reason":     reason,
		"confidence": confidence,
	})
}
