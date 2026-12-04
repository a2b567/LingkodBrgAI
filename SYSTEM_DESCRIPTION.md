# LingkodBrgyAI — Comprehensive System Description

| Field | Details |
| :--- | :--- |
| **System Name** | **LingkodBrgyAI** — Smart Barangay Management Information System (BMIS) & Citizen e-Governance Platform |
| **Version** | `v2.0.4` (Enterprise Cloud Release 2026.11) |
| **Target LGU** | **Barangay Santa Cruz, Bay, Laguna 4033, Philippines** |
| **Jurisdiction Covered** | Purok 1–7, Sitio Calo, Sitio Luyong, Sitio Ilaya, Sitio Ibaba, and F.T. San Luis Avenue |
| **Developers** | **Lawrence Aranas & Group Campushub** |
| **License** | Proprietary © 2026 • Barangay Santa Cruz LGU |
| **Compliance** | Republic Act No. 10173 (Data Privacy Act of 2012) & Republic Act No. 11261 (First Time Jobseekers Assistance Act) |
| **Production Portals** | https://lingkodbrgy.vercel.app • https://lingkodbrgyasystem.vercel.app • https://lingkodbrgyai.vercel.app |

---

## 1. Executive Summary

**LingkodBrgyAI** is a cloud-native, Progressive Web Application (PWA) Barangay Management Information System (BMIS) and public e-Governance platform engineered specifically for **Barangay Santa Cruz, Bay, Laguna**.

The system modernizes traditional paper-based barangay operations into a unified digital platform connecting barangay officials, staff, health workers, walk-in lobby kiosk users, and registered citizens. It covers the full lifecycle of local governance: citizen registry management, Registry of Barangay Inhabitants (RBI) household profiling with visual family trees, QR-verifiable document and certificate issuance, operating-hours-synced pickup queues, Katarungang Pambarangay blotter and mediation tracking, commercial business permits, rural health center medical records and pharmacy inventory, and AI-assisted governance support.

Built with strict adherence to **Republic Act No. 10173 (Data Privacy Act of 2012)**, LingkodBrgyAI enforces Role-Based Access Control (RBAC), toggleable PII Privacy Masking, JWT session security, immutable audit trails, and zero-duplicate citizen account linking.

---

## 2. System Objectives

1. **Eliminate Paper Bottlenecks & Long Queues:** Enable online certificate requests, appointment scheduling, self-service lobby kiosks, and real-time voice-announced queue management.
2. **Maintain a Single Source of Truth for Citizens & Families:** Prevent duplicate resident records through smart account linking and connect every citizen to their official RBI household profile and visual Family Tree.
3. **Guarantee Document Authenticity:** Embed cryptographic QR verification hashes on every issued barangay certificate and digital Resident ID so employers, banks, and schools can verify authenticity instantly online.
4. **Enforce Data Privacy & Accountability:** Protect Personally Identifiable Information (PII) with privacy masks, encrypted passwords, rate-limited authentication, and full audit logging.
5. **Empower Decision-Making with AI & Analytics:** Provide real-time demographic, revenue, congestion, and legal blotter insights powered by a role-scoped Retrieval-Augmented Generation (RAG) AI assistant.

---

## 3. System Architecture & Technology Stack

LingkodBrgyAI follows a **Three-Tier Full-Stack Cloud Architecture** with built-in offline resilience:

| Layer | Technology | Role in the System |
| :--- | :--- | :--- |
| **Frontend (Client & PWA)** | React 19, TypeScript 5.8, Vite (Rolldown), Tailwind CSS, Lucide Icons | Responsive light/dark UI, installable PWA, code-split lazy modules, and client-side GET request deduplication/micro-caching |
| **State & Visualization** | Zustand 5, Recharts, `qrcode.react`, Web Speech API | Persistent auth/theme/privacy state, demographic & revenue charts, live QR rendering, and AI voice queue announcements |
| **Backend API & Real-Time** | Go (Golang), Gin Web Framework, GORM ORM, Gorilla WebSockets | High-concurrency REST API, JWT & RBAC enforcement, rate limiting, idempotency protection, PDF generation (`gofpdf`), and live WebSocket alerts |
| **Primary Cloud Database** | Supabase PostgreSQL (Transaction Pooler) | 17 normalized relational tables storing residents, RBI households, certificates, blotters, businesses, health records, settings, and logs |
| **Offline Mirror Fallback** | Glebarez SQLite (Pure Go) | Automatic local fallback database for zero-downtime operation during offline local deployments |
| **AI Intelligence Layer** | Groq Cloud LLM + Backend RAG Context Engine + Rule-Based Fallback | Role-aware citizen/staff chat assistant and Katarungang Pambarangay blotter summarization |
| **Email & Cloud Services** | Gmail SMTP (STARTTLS 587 / SSL 465) & Firebase Storage | 6-digit OTP delivery for password resets/verifications and cloud storage for profile photos & QR assets |
| **Hosting & Deployment** | Vercel Global Edge CDN & Serverless Go Functions | Instant HTTPS delivery across all three production domains |

---

## 4. User Roles & Access Control (RBAC)

Access to every page and API endpoint is strictly governed by JWT claims and role middleware:

| Role | Scope & Responsibilities |
| :--- | :--- |
| **Barangay Captain** | Full executive access to analytics, residents, RBI households, certificates, blotters, business permits, health center, portal/operating-hours settings, fee schedules, kiosk customization, and staff account management |
| **Super Admin** | Full administrative access across all operational modules and staff accounts (protected from modification/deletion in the staff list) |
| **Secretary** | Manages residents, households, certificate approvals/printing, blotter mediation, business permits, and queue schedules |
| **Treasurer** | Manages fee schedules, certificate payment tracking, business permit billing, and revenue analytics |
| **Health Worker** | Manages patient medical records, medicine stock inventory, dispensing logs, and Barangay Health Center clinic schedules/queues |
| **Staff** | Front-desk operational support for residents, households, documents, blotters, permits, and daily queue calling |
| **Resident (Citizen)** | Self-service portal access: digital QR ID, own profile & always-visible Household/Family Tree, certificate requests, appointment booking, clinic queue status, and personal AI assistant |
| **Developer** | Dedicated access to the Developer Console (`/dev-console`) for system telemetry, database health, audit trails, error logs, and license management |

---

## 5. Module-by-Module Functional Description

### 5.1. Public Portal, Emergency SOS & QR Verification
- **Public Landing Page (`/`):** Presents official Barangay Santa Cruz announcements, live transparency metrics, synced operating hours, address/contact details, and a one-click **Emergency SOS Hotlines Modal** (National 911, Barangay Hall, Health Center, PNP, BFP — editable by the Captain).
- **Public QR Verification (`/verify/:hash`):** Allows anyone to scan the QR code printed on a Barangay Certificate or Resident Digital ID to verify validity, holder name, document type, issue date, and purpose without logging in.

### 5.2. Authentication, OTP Recovery & Smart Registration
- **Login & Recovery (`/login`):** Supports standard Username/Email + Password login, Google Sign-In verification, and **Gmail SMTP 6-Digit OTP Password Recovery** with rate-limiting protection.
- **Resident Registration (`/register`):**
  - Captures account credentials, personal info (with automatic **Title Case capitalization** on First, Middle, and Last Names), Purok/Sitio address, optional PWD/Senior Citizen ID upload with AI legitimacy verification, RA 10173 Data Privacy consent, and CAPTCHA verification.
  - **Smart Account Linking (Zero Duplicates):** If a Barangay Captain or Staff already pre-encoded a resident (even without an email address), matching `First Name + Last Name + Birthdate` automatically links the resident's new online login to their **existing Resident record**, preserving their QR ID, household membership, and Family Tree without creating duplicate profiles.

### 5.3. Role-Adaptive Dashboard & LingkodBrgyAI Assistant
- **Dashboard (`/dashboard`):**
  - *Staff View:* Displays real-time KPI cards (population, households, pending certificates, active blotters, revenue), Recharts visualizations, and quick operational links.
  - *Resident View:* Displays the citizen's Digital QR ID, active certificate request statuses, upcoming appointments, and barangay announcements.
- **LingkodBrgyAI Floating Assistant:** Context-aware RAG chat assistant that answers governance analytics queries for staff and personal document/requirement questions for residents.

### 5.4. Residents Management & Family Tree Viewer
- **Residents Registry (`/residents`):**
  - Paginated searchable directory with Voter Status and Residency filters, **RA 10173 Privacy Mask toggle** (masks emails/addresses until explicitly revealed), CSV bulk import/export, printable QR ID cards, and a **Staff Account Reset Tool** for locked-out citizens.
  - **Edit / Register Resident Modal (Sections A–F):** Includes Personal Info (auto Title Case), Contact & Occupation, Address, Voter/Residency Status, Priority Categories (Pregnant, Senior, PWD), and **Section F: Household & Family Tree Editor**, enabling staff to assign/change a resident's household, role, and Punong Pamilya status with a live Family Tree preview.
  - **Resident Profile & Family Tree Modal:** Clicking any resident's name, household badge (`HH-...`), or Family Tree icon opens their complete profile alongside an interactive visual **Family Tree** where clicking any relative jumps straight to that relative's profile.

### 5.5. RBI Households & Visual Family Tree Module
- **Households Management (`/households`):** Implements the official **5-Tab Registry of Barangay Inhabitants (RBI) Survey Form**, fully persisted across 25+ database columns in Supabase:
  1. **Tab 1 — Household Head:** Pick an existing resident or enter Head First, Middle, Last Name, Birthdate, Birthplace, Gender, Civil Status, Religion, Education, Occupation, and Monthly Income.
  2. **Tab 2 — Family Members:** Add members from existing Residents or enter manually with separate **First Name**, **Middle Name**, and **Last Name** fields, Relationship to Head, Birthdate, Gender, Civil Status, Education, and Income, complete with a **Live Family Tree Preview**. Saving automatically syncs every member into the `residents` table (matching existing records with zero duplicates) so they immediately appear in the Family Tree across the entire portal.
  3. **Tab 3 — Housing & Property:** Housing Tenure, House Materials, Number of Rooms, Water Source, Power Source, Toilet Type, and Waste Disposal.
  4. **Tab 4 — Socio-Economic & 4Ps:** Total Family Income, Other Income Sources, 4Ps Beneficiary Status, Special Categories, and PhilHealth Coverage.
  5. **Tab 5 — Contact & Address:** Purok/Sitio, Complete Address, Contact Number, and Email.
- **Household Details Modal:** Displays structured tabs for Household Head, Family Members, dedicated **Visual Family Tree** (hierarchical Parents/Elders → Punong Pamilya & Asawa → Children → Siblings/Apo/Relatives), Location & Housing Profile, and Socio-Economic status.

### 5.6. Certificates Issuance & Approvals
- **Certificates (`/certificates`):** Supports **Barangay Clearance**, **Certificate of Indigency**, **Certificate of Residency**, **Business Clearance**, **Community Tax Certificate (Cedula)**, **Barangay ID**, and **Certificate of First Time Job Seeker (RA 11261 — Free `₱0.00`)**.
- Staff can approve, reject, update payment status, edit details, delete records, and generate official printable certificates bearing Barangay Santa Cruz branding and verifiable QR codes.

### 5.7. Operating-Hours-Synced Pickup & Queue Schedule
- **Pickup & Queue Schedule (`/queue-schedule`):**
  - Dynamically generates hourly pickup time slots strictly inside the **Service Operating Hours** configured in Settings (respecting **Operating Days**, **Opening Time**, **Closing Time**, and optional **Lunch Break**).
  - Automatically dims closed days on the weekly calendar and blocks invalid bookings with a clear *"Sarado ang Barangay Hall"* notice.
  - Features live slot load capacity bars, Priority Queue flags (Senior/PWD/Pregnant), **Now Serving / Call Next / Mark Done** controls with Web Speech voice announcements, and a staff **Edit Operating Hours** modal synced straight to Supabase.

### 5.8. Public Lobby Touchscreen Kiosk & Live Queue TV Monitor
- **Touchscreen Self-Service Kiosk (`/kiosk/certificates`):** Walk-in residents tap a document type, submit their request under rate-limited protection, and receive a queue ticket immediately. Includes an **AI Voice ON/OFF** toggle, spoken callouts, a 9-second `NOW CALLING` banner, customizable backgrounds (including official **Barangay Sta. Cruz Hall** and **Sta. Cruz Elementary School** photos), and a PIN-protected admin lock modal.
- **Public Queue Monitor (`/kiosk/queue`):** Full-screen lobby TV display broadcasting the active `NOW SERVING` ticket and upcoming queue numbers.

### 5.9. Appointments & AI Congestion Forecast
- **Appointments (`/appointments`):** Allows residents to book visits with time slots and queue numbers while providing an AI-assisted congestion forecast so citizens can avoid peak hours. Staff manage confirmations, completions, and cancellations.

### 5.10. Katarungang Pambarangay Blotter & Mediation Registry
- **Blotter Records (`/blotter`):**
  - Logs dispute and peace-and-order cases with support for **multiple Complainants (Accusers)** and **multiple Respondents (Accused)** — each with separate **First Name**, **Middle Name**, and **Last Name** fields (auto Title Case).
  - Uses a clean **12-hour AM / PM Incident Time selector**, tracks multi-session **Peace Hearing Schedules**, manages case statuses (`Pending`, `Active`, `Settled`, `Dismissed`), enforces PII privacy masking, supports CSV import/export, and offers one-click **AI Case Strategic Digest** summarization.

### 5.11. Commercial Business Permits Registry
- **Business Permits (`/businesses`):** Tracks local commercial establishments, permit numbers, resident owners, business categories, sanitation/health inspection status (`Pending`, `Passed`, `Failed`), permit lifecycle (`Active`, `Suspended`, `Expired`, `Reactivate`), and permanent record deletion with confirmation.

### 5.12. Rural Health Center, Pharmacy Inventory & Clinic Queue
- **Health Records (`/health-records`):** Maintains resident medical profiles (blood type, allergies, conditions, checkup history, health status), tracks **Medicine Stock Inventory** with low-stock thresholds, logs dispensed medicines per consultation, and lets health workers update the clinic's open/closed status and duty nurse.
- **Clinic Queue View (`/clinic-queue`):** Displays live clinic open/closed advisories, duty nurse information, and active consultation queue status for residents and health workers.

### 5.13. Settings, Citizen Profile, Staff Accounts & Developer Console
- **Settings (`/settings`):**
  - *Resident Profile:* Displays the official Resident QR ID, editable citizen details, household directory selector (`/api/households/directory`), and an **always-visible My Household & Family Tree card**.
  - *Shared Preferences:* Audio notification chimes and password security management.
  - *Staff Administration:* Public Portal Contact & Operating Hours editor, Emergency SOS Hotlines manager, Announcements broadcaster, Kiosk Wallpaper manager, and Official Certificate Fee Schedule manager.
  - *System Info Card:* Displays version `v2.0.4`, architecture, engine, Supabase PostgreSQL status, RA 10173 DPA compliance, developer credit (**Lawrence Aranas & Group Campushub**), and LGU license notice.
- **Staff Accounts (`/staff-accounts`):** Enables the Barangay Captain and Super Admin to create, edit roles/credentials, and delete staff accounts while keeping hidden system administrator/developer accounts protected.
- **Developer Console (`/dev-console`):** Provides real-time system health telemetry, database metrics, audit trails, captured frontend/backend error logs, and software license management.

---

## 6. Database Overview & Scalability

- **Schema Design:** 17 PostgreSQL tables normalized to **Third Normal Form (3NF)** (`users`, `residents`, `households`, `certificates`, `queue_tickets`, `appointments`, `businesses`, `payments`, `blotters`, `health_records`, `dispensed_items`, `medicine_stocks`, `notifications`, `audit_logs`, `ai_logs`, `error_logs`, `system_settings`, and `licenses`).
- **Dynamic Derived Attributes:** Resident `Age` is dynamically computed from `birthdate` upon retrieval (`AfterFind`), preventing stale age data.
- **Capacity Profile:** Engineered to support **20,000–30,000+ resident records** comfortably within PostgreSQL (~50–150 MB including households, certificates, and logs), using paginated queries, composite lookups, and frontend/backend caching for sub-second response times.

---

## 7. Security, Privacy & Reliability Highlights

- **Strict Authentication:** Bcrypt password hashing, signed JWT Bearer tokens with silent refresh, and role-restricted route groups (`protected`, `staffOnly`, `adminOnly`, `devOnly`).
- **Anti-Abuse Controls:** Per-endpoint rate limiting on login, OTP, registration, AI chat, and public kiosk endpoints, plus request idempotency middleware and CAPTCHA protection.
- **RA 10173 Data Privacy Compliance:** Explicit consent capture during registration, global Privacy Mask mode across Residents and Blotters, and full audit logging of sensitive actions.
- **Real-Time Observability:** Automatic frontend exception reporting and backend error capture stored in `error_logs` for rapid diagnosis in the Developer Console.
