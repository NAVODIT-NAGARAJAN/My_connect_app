import type {
  Branch,
  Customer,
  Employee,
  FollowUp,
  Lead,
  Organization,
  Pagination,
  User,
  TelephonyConfig,
  CallLog,
} from './types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('myconnect.accessToken');
  const headers = new Headers(options.headers);
  headers.set('accept', 'application/json');
  if (options.body) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('myconnect:unauthorized'));
    throw new ApiError(body.message || 'Request failed.', response.status, body.code);
  }
  return body as T;
}

function query(params: Record<string, string | number | boolean | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const result = search.toString();
  return result ? `?${result}` : '';
}

export interface ReportOverview {
  organizationId: string;
  branchId: string | null;
  from: string;
  to: string;
  generatedAt: string;
  totals: {
    customers: number;
    leads: number;
    openLeads: number;
    wonLeads: number;
    lostLeads: number;
    followUpsDue: number;
    calls: number;
    answeredCalls: number;
    missedCalls: number;
    talkSeconds: number;
  };
  leadsByStatus: { status: string; count: number }[];
  leadsByPriority: { priority: string; count: number }[];
  callsByStatus: { status: string; count: number }[];
  callsByDay: { date: string; calls: number; answered: number; missed: number; talkSeconds: number }[];
  employeePerformance: {
    employeeId: string;
    name: string;
    calls: number;
    answered: number;
    missed: number;
    talkSeconds: number;
    leadsAssigned: number;
    leadsWon: number;
    followUpsCompleted: number;
  }[];
}

export const api = {
  login: (employeeId: string, password: string, organizationCode?: string) =>
    request<{ token: string; employee: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ employeeId, password, organizationCode: organizationCode || undefined }),
    }),
  me: () => request<{ user: User }>('/api/auth/me'),
  organizations: () => request<{ organizations: Organization[] }>('/api/organizations'),
  createOrganization: (body: Record<string, unknown>) => request<{ organization: Organization }>('/api/organizations', { method: 'POST', body: JSON.stringify(body) }),
  updateOrganization: (id: string, body: Partial<Pick<Organization, 'name' | 'status'>> & { timezone?: string; currency?: string }) =>
    request<{ organization: Organization }>(`/api/organizations/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  branches: (organizationId?: string) => request<{ branches: Branch[] }>(`/api/branches${query({ organizationId })}`),
  createBranch: (body: Record<string, unknown>) => request<{ branch: Branch }>('/api/branches', { method: 'POST', body: JSON.stringify(body) }),
  updateBranch: (id: string, body: Record<string, unknown>) => request<{ branch: Branch }>(`/api/branches/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  employees: (params: Record<string, string | number | boolean | undefined> = {}) =>
    request<{ employees: Employee[]; pagination: Pagination }>(`/api/employees${query(params)}`),
  createEmployee: (body: Record<string, unknown>) => request<{ employee: Employee }>('/api/employees', { method: 'POST', body: JSON.stringify(body) }),
  updateEmployee: (id: string, body: Record<string, unknown>) => request<{ employee: Employee }>(`/api/employees/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  customers: (params: Record<string, string | number | boolean | undefined> = {}) =>
    request<{ customers: Customer[]; pagination: Pagination }>(`/api/customers${query(params)}`),
  createCustomer: (body: Record<string, unknown>) => request<{ customer: Customer }>('/api/customers', { method: 'POST', body: JSON.stringify(body) }),
  updateCustomer: (id: string, body: Record<string, unknown>) => request<{ customer: Customer }>(`/api/customers/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deactivateCustomer: (id: string) => request<{ customer: Customer }>(`/api/customers/${id}`, { method: 'DELETE' }),
  leads: (params: Record<string, string | number | boolean | undefined> = {}) =>
    request<{ leads: Lead[]; pagination: Pagination }>(`/api/leads${query(params)}`),
  createLead: (body: Record<string, unknown>) => request<{ lead: Lead }>('/api/leads', { method: 'POST', body: JSON.stringify(body) }),
  updateLead: (id: string, body: Record<string, unknown>) => request<{ lead: Lead }>(`/api/leads/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  assignLead: (id: string, assignedTo: string) => request<{ lead: Lead }>(`/api/leads/${id}/assign`, { method: 'POST', body: JSON.stringify({ assignedTo }) }),
  followUps: (params: Record<string, string | number | boolean | undefined> = {}) =>
    request<{ followUps: FollowUp[]; pagination: Pagination }>(`/api/follow-ups${query(params)}`),
  createFollowUp: (body: Record<string, unknown>) => request<{ followUp: FollowUp }>('/api/follow-ups', { method: 'POST', body: JSON.stringify(body) }),
  updateFollowUp: (id: string, body: Record<string, unknown>) => request<{ followUp: FollowUp }>(`/api/follow-ups/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  telephonyConfig: (organizationId?: string) => request<{ telephonyConfig: TelephonyConfig }>(`/api/telephony/config${query({ organizationId })}`),
  updateTelephonyConfig: (body: Record<string, unknown>) => request<{ telephonyConfig: TelephonyConfig }>('/api/telephony/config', { method: 'PATCH', body: JSON.stringify(body) }),
  callLogs: (params: Record<string, string | number | boolean | undefined> = {}) =>
    request<{ callLogs: CallLog[]; pagination: Pagination }>(`/api/call-logs${query(params)}`),
  callLog: (id: string) => request<{ callLog: CallLog }>(`/api/call-logs/${id}`),
  callRecordingMeta: (id: string) =>
    request<{ recording: { available: boolean; durationSeconds?: number | null; contentType?: string | null; bytes?: number | null } }>(`/api/call-logs/${id}/recording/meta`),
  reportsOverview: (params: { organizationId?: string; from?: string; to?: string; branchId?: string }) =>
    request<{ report: ReportOverview }>(`/api/reports/overview${query(params)}`),
  callRecordingBlobUrl: async (id: string): Promise<string> => {
    const token = localStorage.getItem('myconnect.accessToken');
    const headers = new Headers();
    if (token) headers.set('authorization', `Bearer ${token}`);
    const response = await fetch(`${API_BASE_URL}/api/call-logs/${id}/recording`, { headers });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new ApiError(body.message || 'Recording unavailable.', response.status, body.code);
    }
    return URL.createObjectURL(await response.blob());
  },
};
