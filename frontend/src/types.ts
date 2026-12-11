export type Role = 'super_admin' | 'org_admin' | 'branch_manager' | 'employee';

export interface User {
  id: string;
  employeeId: string;
  name: string;
  email?: string;
  phone?: string;
  role: Role;
  organizationId: string | null;
  branchId: string | null;
}

export interface Organization {
  _id: string;
  code: string;
  name: string;
  status: 'active' | 'suspended';
  isActive: boolean;
  settings: { timezone?: string; currency?: string };
}

export interface Branch {
  _id: string;
  organizationId: string;
  branchId: string;
  branchName: string;
  address?: string;
  city: string;
  state?: string;
  isActive: boolean;
}

export interface Employee extends User {
  _id?: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface Customer {
  _id: string;
  organizationId: string;
  branchId: string;
  name: string;
  email?: string;
  phone: string;
  alternatePhone?: string;
  address?: string;
  city?: string;
  state?: string;
  notes?: string;
  ownerEmployeeId?: string | null;
  isActive: boolean;
  createdAt: string;
}

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'proposal' | 'won' | 'lost';
export type LeadPriority = 'low' | 'medium' | 'high' | 'urgent';
export type LeadSource = 'website' | 'referral' | 'phone' | 'email' | 'social' | 'advertisement' | 'walk_in' | 'other';

export interface AssignmentHistory {
  employeeId: string;
  assignedBy: string;
  assignedAt: string;
}

export interface Lead {
  _id: string;
  organizationId: string;
  branchId: string;
  customerId: string;
  title: string;
  description?: string;
  status: LeadStatus;
  priority: LeadPriority;
  source: LeadSource;
  assignedTo?: string | null;
  assignmentHistory: AssignmentHistory[];
  expectedValue?: number | null;
  expectedCloseDate?: string | null;
  lostReason?: string;
  isActive: boolean;
  createdAt: string;
}

export type FollowUpStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'missed';
export type FollowUpChannel = 'call' | 'email' | 'sms' | 'whatsapp' | 'meeting' | 'other';

export interface FollowUp {
  _id: string;
  organizationId: string;
  branchId: string;
  leadId: string;
  customerId: string;
  assignedTo: string;
  scheduledAt: string;
  channel: FollowUpChannel;
  status: FollowUpStatus;
  subject: string;
  notes?: string;
  completedAt?: string | null;
  outcome?: string;
  createdAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export type CallDirection = 'incoming' | 'outgoing';
export type CallStatus = 'initiated' | 'ringing' | 'answered' | 'completed' | 'missed' | 'busy' | 'failed' | 'cancelled';

export interface CallLog {
  id: string;
  organizationId: string;
  branchId?: string | null;
  provider?: string | null;
  direction: CallDirection;
  status: CallStatus;
  fromNumber?: string;
  toNumber?: string;
  employeeId?: string | null;
  customerId?: string | null;
  leadId?: string | null;
  startedAt?: string | null;
  answeredAt?: string | null;
  endedAt?: string | null;
  durationSeconds?: number;
  recordingAvailable?: boolean;
  recording?: RecordingMeta;
  statusHistory: { status: CallStatus; at: string }[];
  createdAt: string;
  updatedAt?: string;
}

export interface RecordingMeta {
  available: boolean;
  durationSeconds?: number | null;
  contentType?: string | null;
  bytes?: number | null;
}

export interface TelephonyConfig {
  id?: string;
  organizationId: string;
  provider: 'none' | 'twilio' | 'plivo' | 'messagebird' | 'other';
  accountSid?: string | null;
  defaultRegion?: string | null;
  incomingNumber?: string | null;
  outgoingNumber?: string | null;
  hasCredentials?: boolean;
  webhookSecret?: string | null;
  webhookSecretConfigured?: boolean;
  isEnabled?: boolean;
  createdAt?: string;
  updatedAt?: string;
}
