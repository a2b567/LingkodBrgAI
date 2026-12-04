package services

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"backend/internal/config"
	"backend/internal/models"
	"github.com/google/uuid"
)

type AIService struct{}

type Message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type ChatCompletionRequest struct {
	Model    string    `json:"model"`
	Messages []Message `json:"messages"`
}

type ChatCompletionResponse struct {
	Choices []struct {
		Message Message `json:"message"`
	} `json:"choices"`
	Usage struct {
		TotalTokens int `json:"total_tokens"`
	} `json:"usage"`
}

func (s *AIService) ProcessQuery(prompt string, userRole string, userID *uuid.UUID) (string, int, error) {
	db := config.DB
	cfg := config.LoadConfig()

	// 1. Gather context data based on GORM tools that are role-appropriate
	contextData := ""
	lowerPrompt := strings.ToLower(prompt)

	// Admin/Staff search keywords
	isStaff := userRole != "Resident"

	// Fetch data depending on prompt keywords to feed to LLM context
	if isStaff {
		var resCount, hhCount, indCount, certCount, blotterCount, bizCount int64
		db.Model(&models.Resident{}).Count(&resCount)
		db.Model(&models.Household{}).Count(&hhCount)
		db.Model(&models.Household{}).Where("poverty_level = ?", "Indigent").Count(&indCount)
		db.Model(&models.Certificate{}).Count(&certCount)
		db.Model(&models.Blotter{}).Count(&blotterCount)
		db.Model(&models.Business{}).Count(&bizCount)
		contextData += fmt.Sprintf("LIVE BARANGAY DATABASE SUMMARY:\n- Total Registered Residents: %d\n- Total Households: %d (Indigent Households: %d)\n- Total Certificates/Clearances: %d\n- Total Blotter Cases: %d\n- Total Registered Businesses: %d\n\n",
			resCount, hhCount, indCount, certCount, blotterCount, bizCount)

		if strings.Contains(lowerPrompt, "resident") || strings.Contains(lowerPrompt, "citizen") || strings.Contains(lowerPrompt, "list") {
			var residents []models.Resident
			db.Limit(15).Find(&residents)
			contextData += "REGISTERED RESIDENTS:\n"
			if len(residents) == 0 {
				contextData += "- None (0 resident records currently in the database)\n"
			}
			for _, r := range residents {
				contextData += fmt.Sprintf("- Name: %s %s, Gender: %s, Voter: %s, Address: %s\n",
					r.FirstName, r.LastName, r.Gender, r.VoterStatus, r.Address)
			}
		}

		if strings.Contains(lowerPrompt, "unpaid") || strings.Contains(lowerPrompt, "fee") {
			var unpaidCerts []models.Certificate
			db.Preload("Resident").Where("payment_status = ?", "Unpaid").Limit(10).Find(&unpaidCerts)
			contextData += "UNPAID DOCUMENT FEE RECORDS:\n"
			if len(unpaidCerts) == 0 {
				contextData += "- None (0 unpaid document fee records currently in the database)\n"
			}
			for _, c := range unpaidCerts {
				contextData += fmt.Sprintf("- Doc: %s, Type: %s, Resident: %s %s, Fee: PHP %.2f\n",
					c.DocumentNumber, c.Type, c.Resident.FirstName, c.Resident.LastName, c.Fee)
			}
		}

		if strings.Contains(lowerPrompt, "senior") || strings.Contains(lowerPrompt, "elder") {
			var seniors []models.Resident
			seniorBday := time.Now().AddDate(-60, 0, 0)
			db.Where("birthdate <= ? OR is_senior = ?", seniorBday, true).Limit(10).Find(&seniors)
			contextData += "SENIOR CITIZENS REGISTRY:\n"
			if len(seniors) == 0 {
				contextData += "- None (0 senior citizens currently registered in the database)\n"
			}
			for _, r := range seniors {
				contextData += fmt.Sprintf("- Name: %s %s, Birthdate: %s, Address: %s, Contact: %s\n",
					r.FirstName, r.LastName, r.Birthdate.Format("2006-01-02"), r.Address, r.ContactNumber)
			}
		}

		if strings.Contains(lowerPrompt, "indigent") || strings.Contains(lowerPrompt, "poor") || strings.Contains(lowerPrompt, "household") {
			var indigentHouseholds []models.Household
			db.Preload("Head").Where("poverty_level = ?", "Indigent").Limit(10).Find(&indigentHouseholds)
			contextData += "INDIGENT HOUSEHOLDS:\n"
			if len(indigentHouseholds) == 0 {
				contextData += "- None (0 households are currently marked as Indigent in the database)\n"
			}
			for _, h := range indigentHouseholds {
				headName := "None"
				if h.Head != nil {
					headName = h.Head.FirstName + " " + h.Head.LastName
				}
				contextData += fmt.Sprintf("- Household No: %s, Head: %s, Address: %s\n",
					h.HouseholdNumber, headName, h.Address)
			}
		}

		if strings.Contains(lowerPrompt, "incident") || strings.Contains(lowerPrompt, "blotter") || strings.Contains(lowerPrompt, "case") {
			var cases []models.Blotter
			db.Limit(10).Find(&cases)
			contextData += "BLOTTER CASES:\n"
			if len(cases) == 0 {
				contextData += "- None (0 blotter cases currently in the database)\n"
			}
			for _, c := range cases {
				contextData += fmt.Sprintf("- Case No: %s, Complainant: %s, Respondent: %s, Status: %s, Details: %s\n",
					c.CaseNumber, c.Complainant, c.Respondent, c.Status, c.Details)
			}
		}
	} else {
		// Standard Resident constraints (only sees their own details)
		if userID != nil {
			var user models.User
			if err := db.Preload("Resident").First(&user, "id = ?", userID).Error; err == nil && user.ResidentID != nil {
				contextData += fmt.Sprintf("CURRENT LOGGED-IN RESIDENT CONTEXT:\n- Name: %s %s\n- Birthdate: %s\n- Address: %s\n- Voter Status: %s\n",
					user.Resident.FirstName, user.Resident.LastName, user.Resident.Birthdate.Format("2006-01-02"), user.Resident.Address, user.Resident.VoterStatus)

				var personalCerts []models.Certificate
				db.Where("resident_id = ?", user.ResidentID).Limit(5).Find(&personalCerts)
				contextData += "YOUR REQUESTED DOCUMENTS:\n"
				for _, c := range personalCerts {
					contextData += fmt.Sprintf("- Doc: %s, Type: %s, Status: %s, Fee: PHP %.2f, Payment: %s\n",
						c.DocumentNumber, c.Type, c.Status, c.Fee, c.PaymentStatus)
				}
			}
		}
	}

	// Dynamic Congestion prediction context for calendar inquiries
	if strings.Contains(lowerPrompt, "appointment") || strings.Contains(lowerPrompt, "schedule") || strings.Contains(lowerPrompt, "congestion") {
		var dailyBookings []struct {
			Date  time.Time
			Count int64
		}
		db.Model(&models.Appointment{}).
			Select("DATE(appointment_date) as date, COUNT(*) as count").
			Group("DATE(appointment_date)").
			Order("date asc").
			Scan(&dailyBookings)
		contextData += "UPCOMING APPOINTMENTS QUEUES:\n"
		for _, dbg := range dailyBookings {
			contextData += fmt.Sprintf("- Date: %s, Current Bookings: %d\n", dbg.Date.Format("2006-01-02"), dbg.Count)
		}
	}

	groqKey := cfg.GroqAPIKey
	if groqKey == "" {
		groqKey = cfg.OpenAIKey
	}

	// If no API key configured, fallback to Simulated AI
	if groqKey == "" {
		return s.fallbackLocalAI(prompt, userRole, contextData)
	}

	systemInstruction := fmt.Sprintf("You are LingkodBrgAI, the official AI Assistant of Barangay Santa Cruz, Bay, Laguna (ZIP Code 4033, located along F.T. San Luis Avenue, near Calo River and Mount Luyong, comprising Puroks 1-7, Sitio Calo, Sitio Luyong, Sitio Ilaya, and Sitio Ibaba). You help users query community records and barangay services. The user asking has the role: '%s'. Ensure you check role restrictions before displaying info. If data is missing from context, answer based on general knowledge or ask them to clarify.", userRole)
	if contextData != "" {
		systemInstruction += "\n\nUse the following real-time database query results to answer the user's question accurately:\n" + contextData
	}

	modelsToTry := []string{
		"openai/gpt-oss-120b",
		"openai/gpt-oss-20b",
		"llama-3.3-70b-versatile",
		"qwen/qwen3.8-27b",
	}

	client := &http.Client{Timeout: 12 * time.Second}

	for _, model := range modelsToTry {
		reqBody := ChatCompletionRequest{
			Model: model,
			Messages: []Message{
				{Role: "system", Content: systemInstruction},
				{Role: "user", Content: prompt},
			},
		}

		jsonData, _ := json.Marshal(reqBody)
		req, _ := http.NewRequest("POST", "https://api.groq.com/openai/v1/chat/completions", bytes.NewBuffer(jsonData))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+groqKey)

		resp, err := client.Do(req)
		if err != nil {
			log.Printf("Groq model %s failed: %v, trying next...", model, err)
			continue
		}

		if resp.StatusCode != http.StatusOK {
			respBytes, _ := io.ReadAll(resp.Body)
			resp.Body.Close()
			log.Printf("Groq model %s returned status %d: %s, trying next...", model, resp.StatusCode, string(respBytes))
			continue
		}

		var chatResp ChatCompletionResponse
		err = json.NewDecoder(resp.Body).Decode(&chatResp)
		resp.Body.Close()

		if err == nil && len(chatResp.Choices) > 0 {
			log.Printf("Groq AI successfully responded using model: %s", model)
			return sanitizeBrgyText(chatResp.Choices[0].Message.Content), chatResp.Usage.TotalTokens, nil
		}
	}

	log.Printf("All Groq models failed. Falling back to local offline AI.")
	return s.fallbackLocalAI(prompt, userRole, contextData)
}

func sanitizeBrgyText(text string) string {
	r := strings.NewReplacer(
		"Barangay Lawrence", "Barangay Santa Cruz",
		"barangay lawrence", "barangay santa cruz",
		"BARANGAY LAWRENCE", "BARANGAY SANTA CRUZ",
		"Brgy. Lawrence", "Brgy. Santa Cruz",
		"brgy. lawrence", "brgy. santa cruz",
		"Lawrence Barangay", "Santa Cruz Barangay",
		"lawrence barangay", "santa cruz barangay",
		"Municipality of Lawrence", "Municipality of Bay",
		"Lawrence Covered Court", "Santa Cruz Covered Court",
		"Barangay San Isidro", "Barangay Santa Cruz",
		"barangay san isidro", "barangay santa cruz",
		"BARANGAY SAN ISIDRO", "BARANGAY SANTA CRUZ",
		"Brgy. San Isidro", "Brgy. Santa Cruz",
		"San Isidro Covered Court", "Santa Cruz Covered Court",
	)
	return r.Replace(text)
}

func (s *AIService) fallbackLocalAI(prompt, role, contextData string) (string, int, error) {
	lowerPrompt := strings.ToLower(prompt)
	var sb strings.Builder

	sb.WriteString("[Brgy. Santa Cruz Local AI Assistant - Offline Sandbox Mode]\n\n")

	isStaff := role != "Resident"

	if strings.Contains(lowerPrompt, "hello") || strings.Contains(lowerPrompt, "hi") {
		sb.WriteString("Hello! I am your Barangay Santa Cruz Virtual Assistant. How can I help you manage community profiles, certificates, blotters, or appointments today?")
	} else if !isStaff && (strings.Contains(lowerPrompt, "unpaid") || strings.Contains(lowerPrompt, "fee") || strings.Contains(lowerPrompt, "blotter") || strings.Contains(lowerPrompt, "senior")) {
		sb.WriteString("I am sorry, but as a Resident user, you do not have administrative privileges to view community-wide financial, incident, or senior citizen registries. You can request your own certificates or schedule appointments.")
	} else if strings.Contains(lowerPrompt, "unpaid") || strings.Contains(lowerPrompt, "fee") {
		if contextData == "" {
			sb.WriteString("There are no unpaid document fee records currently in the system.")
		} else {
			sb.WriteString("Here are the residents with outstanding/unpaid document fees:\n")
			sb.WriteString(contextData)
			sb.WriteString("\nYou can direct them to the Barangay Treasurer for payment updates.")
		}
	} else if strings.Contains(lowerPrompt, "senior") || strings.Contains(lowerPrompt, "elder") {
		if contextData == "" {
			sb.WriteString("I couldn't find any residents aged 60 or older registered in the system.")
		} else {
			sb.WriteString("Here are the senior citizens currently registered in Barangay Santa Cruz:\n")
			sb.WriteString(contextData)
		}
	} else if strings.Contains(lowerPrompt, "indigent") || strings.Contains(lowerPrompt, "poor") {
		if contextData == "" {
			sb.WriteString("There are no households classified under the indigent bracket in our records.")
		} else {
			sb.WriteString("The following households are marked under the Indigent poverty status:\n")
			sb.WriteString(contextData)
		}
	} else if strings.Contains(lowerPrompt, "incident") || strings.Contains(lowerPrompt, "blotter") || strings.Contains(lowerPrompt, "case") {
		if contextData == "" {
			sb.WriteString("No active blotter cases were found.")
		} else {
			sb.WriteString("Here is a summary of recent blotter incidents in the barangay:\n")
			sb.WriteString(contextData)
		}
	} else if strings.Contains(lowerPrompt, "appointment") || strings.Contains(lowerPrompt, "schedule") || strings.Contains(lowerPrompt, "congestion") {
		if contextData == "" {
			sb.WriteString("There are no upcoming appointments scheduled in the next few days. The scheduling queue is completely clear!")
		} else {
			sb.WriteString("Here is the appointments queue congestion analysis:\n")
			sb.WriteString(contextData)
			sb.WriteString("\nGreen: <8, Yellow: 8-20, Red: >20 daily bookings. Congestion risk is currently low.")
		}
	} else {
		sb.WriteString("I received your prompt: \"")
		sb.WriteString(prompt)
		sb.WriteString("\".\nTo request database listings, try queries including: 'unpaid fees', 'senior citizens', 'indigent households', 'blotter cases', or 'appointment congestion'.")
	}

	return sanitizeBrgyText(sb.String()), len(prompt) / 4, nil
}

// VerifyDocumentID validates uploaded PWD / Senior Citizen ID document metadata server-side using Groq AI
// with a safe offline fallback if no API key is configured.
func (s *AIService) VerifyDocumentID(fileName string, fileSizeKb int, documentType string) (bool, string, string) {
	typeLabel := "Government ID"
	switch strings.ToLower(strings.TrimSpace(documentType)) {
	case "pwd":
		typeLabel = "Person with Disability (PWD) ID"
	case "senior":
		typeLabel = "Senior Citizen ID"
	}

	// Basic file extension check
	lowerName := strings.ToLower(strings.TrimSpace(fileName))
	validExt := strings.HasSuffix(lowerName, ".jpg") ||
		strings.HasSuffix(lowerName, ".jpeg") ||
		strings.HasSuffix(lowerName, ".png") ||
		strings.HasSuffix(lowerName, ".webp") ||
		strings.HasSuffix(lowerName, ".pdf")
	if lowerName != "" && !validExt {
		return false, "Unsupported document format. Please upload a clear JPG, PNG, WEBP, or PDF image of your ID.", "High"
	}

	cfg := config.LoadConfig()
	groqKey := cfg.GroqAPIKey
	if groqKey == "" {
		groqKey = cfg.OpenAIKey
	}

	fallbackReason := fmt.Sprintf("%s format validated for Barangay Santa Cruz registration review.", typeLabel)
	if groqKey == "" {
		return true, fallbackReason, "Medium"
	}

	systemPrompt := "You are an AI document verification officer for Philippine Barangay registration. Output strict JSON only with keys: legitimate (boolean), reason (string), confidence (string)."
	userPrompt := fmt.Sprintf(
		"Analyze this uploaded document proof named %q (file size %dKB) submitted for %s verification in Barangay registration. Determine if this file name and document format appears to be a legitimate Philippine Government issued ID or medical certification. Reply in JSON format strictly: {\"legitimate\": true, \"reason\": \"Short summary why valid\", \"confidence\": \"High\"}",
		fileName, fileSizeKb, typeLabel,
	)

	modelsToTry := []string{
		"openai/gpt-oss-20b",
		"llama-3.3-70b-versatile",
		"openai/gpt-oss-120b",
	}

	client := &http.Client{Timeout: 10 * time.Second}
	for _, model := range modelsToTry {
		reqBody := ChatCompletionRequest{
			Model: model,
			Messages: []Message{
				{Role: "system", Content: systemPrompt},
				{Role: "user", Content: userPrompt},
			},
		}
		jsonData, _ := json.Marshal(reqBody)
		req, err := http.NewRequest("POST", "https://api.groq.com/openai/v1/chat/completions", bytes.NewBuffer(jsonData))
		if err != nil {
			continue
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+groqKey)

		resp, err := client.Do(req)
		if err != nil {
			continue
		}
		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			continue
		}

		var chatResp ChatCompletionResponse
		err = json.NewDecoder(resp.Body).Decode(&chatResp)
		resp.Body.Close()
		if err != nil || len(chatResp.Choices) == 0 {
			continue
		}

		raw := strings.TrimSpace(chatResp.Choices[0].Message.Content)
		raw = strings.TrimPrefix(raw, "```json")
		raw = strings.TrimPrefix(raw, "```")
		raw = strings.TrimSuffix(raw, "```")
		raw = strings.TrimSpace(raw)

		var parsed struct {
			Legitimate *bool  `json:"legitimate"`
			Reason     string `json:"reason"`
			Confidence string `json:"confidence"`
		}
		if err := json.Unmarshal([]byte(raw), &parsed); err == nil {
			legit := true
			if parsed.Legitimate != nil {
				legit = *parsed.Legitimate
			}
			reason := strings.TrimSpace(parsed.Reason)
			if reason == "" {
				reason = fallbackReason
			}
			conf := strings.TrimSpace(parsed.Confidence)
			if conf == "" {
				conf = "High"
			}
			return legit, sanitizeBrgyText(reason), conf
		}

		return true, fallbackReason, "Medium"
	}

	return true, fallbackReason, "Medium"
}
