export type Role = 'customer' | 'inspector' | 'ops' | 'admin';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: Role;
  /** Set for 'ops' accounts: operations, reviewer or finance (see permissions.ts). */
  staff_role?: string | null;
  suspended_at?: string | null;
  avatar_url: string | null;
  identity_status: 'unverified' | 'review' | 'verified' | 'failed';
}

export interface Person {
  full_name: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface Project {
  id: string;
  code: string;
  title: string;
  customer_id: string;
  project_manager_id: string | null;
  service: 'single_visit' | 'milestone_plan' | 'land_check' | 'managed';
  status: 'active' | 'on_hold' | 'completed' | 'cancelled';
  address: string | null;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  cover_image_url: string | null;
  budget_ngn: number | null;
  fee_ngn: number | null;
  start_date: string | null;
  target_completion: string | null;
  contractor_name: string | null;
  contractor_phone: string | null;
  created_at: string;
}

export type MilestoneStatus = 'not_started' | 'in_progress' | 'completed' | 'delayed';

export interface Milestone {
  id: string;
  project_id: string;
  name: string;
  sort_order: number;
  start_date: string | null;
  end_date: string | null;
  progress: number;
  status: MilestoneStatus;
}

export type ChecklistResult = 'pass' | 'fail' | 'na' | null;

export interface ChecklistItem {
  id: string;
  label: string;
  result: ChecklistResult;
  note: string;
}

export type Rating = 'on_track' | 'minor_issues' | 'major_issues' | 'urgent';
export type Severity = 'minor' | 'major' | 'urgent';

export interface Report {
  id: string;
  visit_id: string;
  project_id: string;
  checklist: ChecklistItem[];
  summary: string | null;
  rating: Rating | null;
  status: 'draft' | 'submitted';
  submitted_at: string | null;
  report_hash: string | null;
  released_at: string | null;
  created_at: string;
}

export interface Defect {
  id: string;
  report_id: string;
  project_id: string;
  title: string;
  detail: string | null;
  severity: Severity;
  status: 'open' | 'fixed' | 'verified';
  created_at: string;
}

export interface Media {
  id: string;
  project_id: string;
  visit_id: string | null;
  report_id: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  sha256: string;
  source: 'in_app' | 'supporting';
  device_captured_at: string | null;
  uploaded_at: string;
  latitude: number | null;
  longitude: number | null;
  accuracy_m: number | null;
  distance_from_site_m: number | null;
  off_site: boolean;
  caption: string | null;
}
