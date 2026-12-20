export type RegistrationStatus =
  | "pending_verification"
  | "confirmed"
  | "cancelled";

export type AdminRole = "super_admin" | "organizer" | "verifier";

export interface EventConfig {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  organization: string;
  description: string | null;
  event_date: string | null;
  registration_deadline: string | null;
  venue: string;
  contact_email: string;
  contact_phone: string | null;
  min_team_size: number;
  max_team_size: number;
  categories: string[];
  is_registration_open: boolean;
  id_prefix: string;
  next_sequence: number;
  created_at: string;
  updated_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  member_name: string;
  member_email: string;
  department: string;
  academic_year: string;
  is_leader: boolean;
  created_at: string;
}

export interface RegistrationPass {
  id: string;
  team_id: string;
  registration_id: string;
  pass_token: string;
  is_active: boolean;
  issued_at: string;
  revoked_at: string | null;
  revoked_reason: string | null;
  last_scanned_at: string | null;
  last_scanned_by: string | null;
}

export interface TeamRecord {
  id: string;
  event_id: string;
  registration_id: string | null;
  team_name: string;
  project_title: string;
  category: string;
  problem_statement: string;
  proposed_solution: string;
  short_description: string;
  leader_name: string;
  leader_email: string;
  leader_phone: string;
  college: string;
  department: string;
  academic_year: string;
  email_verified: boolean;
  email_verified_at: string | null;
  registration_status: RegistrationStatus;
  terms_accepted: boolean;
  terms_accepted_at: string | null;
  confirmed_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
  team_members?: TeamMember[];
  registration_passes?: RegistrationPass[];
}

export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  is_active: boolean;
}

export interface AnalyticsSummary {
  totalTeams: number;
  totalParticipants: number;
  verifiedRegistrations: number;
  pendingVerification: number;
  cancelledRegistrations: number;
  byDepartment: { name: string; count: number }[];
  byYear: { name: string; count: number }[];
  byCategory: { name: string; count: number }[];
  trend: { date: string; count: number }[];
}
