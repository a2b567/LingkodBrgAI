export interface User {
  id: string;
  username: string;
  email: string;
  role: string;
  is_verified: boolean;
  resident_id?: string;
  resident?: Resident;
  household?: Household;
}

export interface Resident {
  id: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  suffix?: string;
  birthdate: string;
  age?: number;
  gender: string;
  civil_status: string;
  occupation?: string;
  contact_number?: string;
  email?: string;
  address: string;
  citizenship: string;
  residency_status: string;
  voter_status: string;
  is_pregnant?: boolean;
  is_senior?: boolean;
  is_pwd?: boolean;
  profile_photo?: string;
  photo_url?: string;
  household_id?: string;
  household?: Household;
  is_household_head: boolean;
  relationship_to_head?: string;
  qr_id: string;
  created_at: string;
  updated_at: string;
}

export interface HouseholdMemberInfo {
  id?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  full_name: string;
  relation: string;
  birthdate: string;
  gender: string;
  civil_status: string;
  education_level: string;
  occupation: string;
  monthly_income: string;
}

export interface Household {
  id: string;
  household_number: string;
  head_id?: string;
  head?: Resident;
  poverty_level: string;
  address: string;
  members?: Resident[];

  // Comprehensive profiling details
  head_first_name?: string;
  head_middle_name?: string;
  head_last_name?: string;
  head_birthdate?: string;
  head_birthplace?: string;
  head_gender?: string;
  head_civil_status?: string;
  head_religion?: string;
  head_education?: string;
  head_occupation?: string;
  head_monthly_income?: string;

  family_members_list?: HouseholdMemberInfo[];

  purok?: string;
  housing_tenure?: string;
  house_materials?: string;
  number_of_rooms?: string;
  water_source?: string;
  power_source?: string;
  toilet_type?: string;
  waste_disposal?: string;

  total_family_income?: string;
  other_income_sources?: string;
  is_4ps_member?: boolean;
  special_categories?: string;
  philhealth_coverage?: string;

  contact_number?: string;
  email_address?: string;

  created_at: string;
  updated_at: string;
}

export interface Certificate {

  id: string;
  resident_id: string;
  resident?: Resident;
  type: string;
  document_number: string;
  status: string;
  purpose: string;
  e_signature_path?: string;
  signature?: string;
  pdf_path?: string;
  qr_hash: string;
  fee: number;
  payment_status: string;
  request_date: string;
  issue_date?: string;
  created_at: string;
}

export interface PublicCertificateRequest {
  first_name: string;
  last_name: string;
  type: string;
  purpose: string;
  fee?: number;
}

export interface PublicCertificateResponse {
  certificate: Certificate;
  queue_number: string;
}

export interface Blotter {
  id: string;
  case_number: string;
  complainant: string;
  respondent: string;
  details: string;
  status: string;
  incident_date: string;
  filing_date: string;
  hearing_schedules?: string; // JSON list
  settlement_details?: string;
  evidence_paths?: string;
  ai_summary?: string;
  created_at: string;
}

export interface Business {
  id: string;
  business_name: string;
  owner_id: string;
  owner?: Resident;
  permit_number: string;
  status: string;
  address: string;
  category?: string;
  registration_date: string;
  expiry_date: string;
  inspection_status: string;
  created_at: string;
}

export interface Appointment {
  id: string;
  resident_id: string;
  resident?: Resident;
  purpose: string;
  appointment_date: string;
  time_slot: string;
  status: string;
  queue_number: number;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id?: string;
  title: string;
  content: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface Payment {
  id: string;
  reference_number: string;
  purpose: string;
  amount: number;
  status: string;
  payor_name: string;
  certificate_id?: string;
  business_id?: string;
  transaction_date: string;
  created_at: string;
}

export interface DashboardStats {
  total_residents: number;
  total_households: number;
  indigent_households: number;
  active_incidents: number;
  active_businesses: number;
  voters_count: number;
  senior_citizens: number;
  solo_parents: number;
  pwd_residents: number;
  total_clearances?: number;
  total_ai_queries?: number;
  age_demographics: {
    children: number;
    youth: number;
    adults: number;
    seniors: number;
  };
  gender_ratio: {
    [key: string]: number;
  };
  revenue_history: {
    month: string;
    amount: number;
  }[];
}
