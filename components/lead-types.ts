export type UserRole = 'admin' | 'user' | 'channel_partner';

export interface Bank           { id: number; bank_name: string; }
export interface LoanType       { id: number; loan_type: string; }
export interface LeadStatus     { id: number; lead_status: string; stage_order: number; }
export interface ChannelPartner { id: string; name: string; }

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role_name: UserRole;
  gender: string | null;
  address: string | null;
  cp_email: string | null;
  pan_card: string | null;
  mobile_no: string | null;
  dob: string | null;
  aadhar_no: string | null;
  bank_name: string | null;
  account_no: string | null;
  ifsc_code: string | null;
  office_address: string | null;
  pin_code: string | null;
  assigned_cp_ids?: string[];
  lead_count: string;
  created_at: string;
}

export interface Lead {
  id: string;
  full_name: string;
  phone: string;
  dob?: string;
  lead_status: string;
  loan_type: string;
  loan_number?: string;
  cp_name: string | null;
  cp_id: string | null;
  created_by?: string;
  created_by_name?: string;
  status_id: number;
  loan_type_id: number;
  created_at: string;
  updated_at?: string;
  loan_amount?: string;
  bank_name?: string;
  remark?: string;
  login_date?: string;
  sanction_date?: string;
  disbursal_date?: string;
  transaction_date?: string;
  scheduled_at?: string;
  company?: string;
  occupation?: string;
  salary?: string;
  turnover?: string;
  location?: string;
  cp_email?: string;
}

export interface LeadCommentItem {
  id: number;
  lead_id: string;
  user_id?: string;
  user_name: string;
  lead_name?: string;
  comment_text: string;
  new_status_name?: string | null;
  created_at: string;
}
