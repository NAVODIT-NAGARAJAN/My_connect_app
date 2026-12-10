import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useWorkspace } from '../workspace';
import { useRealtime } from '../realtimeContext';
import { ErrorNotice, Field, FormActions, Modal, PageHeader, Panel, StatusPill } from '../components';
import type { Branch, Customer, Employee, Lead, LeadPriority, LeadSource, LeadStatus, Pagination } from '../types';

const statuses: LeadStatus[] = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'];
const priorities: LeadPriority[] = ['low', 'medium', 'high', 'urgent'];
const sources: LeadSource[] = ['website', 'referral', 'phone', 'email', 'social', 'advertisement', 'walk_in', 'other'];

export function LeadsPage() {
  const { user } = useAuth();
  const { organizationId } = useWorkspace();
  const { on } = useRealtime();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 25, total: 0, pages: 0 });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function load() {
    if (user?.role === 'super_admin' && !organizationId) { setLeads([]); setPagination({ page: 1, limit: 25, total: 0, pages: 0 }); return; }
    try {
      const [leadResponse, customerResponse, employeeResponse, branchResponse] = await Promise.all([
        api.leads({ organizationId, search, status: status || undefined, priority: priority || undefined, page, limit: 25 }),
        api.customers({ organizationId, limit: 100 }),
        api.employees({ organizationId, limit: 100 }),
        api.branches(organizationId),
      ]);
      setLeads(leadResponse.leads); setPagination(leadResponse.pagination); setCustomers(customerResponse.customers); setEmployees(employeeResponse.employees); setBranches(branchResponse.branches);
    } catch (caught) { setError(caught); }
  }
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    const events = ['lead:created', 'lead:updated', 'lead:assigned'] as const;
    const removers = events.map((event) => on(event, () => setReloadKey((current) => current + 1)));
    return () => removers.forEach((remove) => remove());
  }, [on]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 180); return () => window.clearTimeout(timer); }, [search, status, priority, page, organizationId, user?.organizationId, reloadKey]);

  async function updateLead(lead: Lead, body: Record<string, unknown>) {
    try { await api.updateLead(lead._id, body); await load(); } catch (caught) { setError(caught); }
  }
  async function assignLead(lead: Lead, assignedTo: string) { try { await api.assignLead(lead._id, assignedTo); await load(); } catch (caught) { setError(caught); } }

  return <><PageHeader eyebrow="Pipeline management" title="Leads" description="Track opportunities from first contact through conversion." action={<button className="button primary" disabled={user?.role === 'super_admin' && !organizationId} onClick={() => setShowCreate(true)}>＋ Add lead</button>} /><ErrorNotice error={error} />
    {user?.role === 'super_admin' && !organizationId ? <Panel><div className="empty-state"><strong>Select an organization</strong><span className="muted">Use the organization selector in the sidebar before managing leads.</span></div></Panel> : <><div className="toolbar"><div className="toolbar-left"><div className="search"><span className="search-icon">⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search opportunities…" /></div><select className="select" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item}</option>)}</select><select className="select" value={priority} onChange={(event) => { setPriority(event.target.value); setPage(1); }}><option value="">All priorities</option>{priorities.map((item) => <option key={item} value={item}>{item}</option>)}</select></div></div>
    <Panel title={`${pagination.total} active leads`}><div className="table-wrap"><table className="data-table"><thead><tr><th>Opportunity</th><th>Customer</th><th>Status</th><th>Priority</th><th>Assigned to</th><th>Source</th></tr></thead><tbody>{leads.length ? leads.map((lead) => <tr key={lead._id}><td><div className="cell-title">{lead.title}</div><div className="cell-sub">{lead.expectedValue ? `Value ${lead.expectedValue.toLocaleString()}` : 'No value set'}</div></td><td>{customers.find((customer) => customer._id === lead.customerId)?.name || 'Customer record'}</td><td><select className="inline-select" value={lead.status} onChange={(event) => void updateLead(lead, { status: event.target.value })}>{statuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></td><td><StatusPill value={lead.priority} /></td><td><select className="inline-select" value={lead.assignedTo || ''} onChange={(event) => void assignLead(lead, event.target.value)}><option value="">Unassigned</option>{employees.filter((employee) => employee.isActive).map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></td><td className="muted">{lead.source.replace('_', ' ')}</td></tr>) : <tr><td colSpan={6}><div className="empty-state"><strong>No leads found</strong><span className="muted">Create a lead to start building your pipeline.</span></div></td></tr>}</tbody></table></div><Pagination pagination={pagination} onChange={setPage} /></Panel>
    </>}{showCreate && organizationId && <CreateLeadModal branches={branches} customers={customers} employees={employees} user={user} onClose={() => setShowCreate(false)} onSaved={() => { setShowCreate(false); void load(); }} />}</>;
}

function Pagination({ pagination, onChange }: { pagination: Pagination; onChange: (page: number) => void }) { return <div className="pagination"><span>{pagination.total} records · Page {pagination.page} of {pagination.pages || 1}</span><div className="pagination-actions"><button className="page-button" disabled={pagination.page <= 1} onClick={() => onChange(pagination.page - 1)}>←</button><button className="page-button" disabled={pagination.page >= pagination.pages} onClick={() => onChange(pagination.page + 1)}>→</button></div></div>; }

function CreateLeadModal({ branches, customers, employees, user, onClose, onSaved }: { branches: Branch[]; customers: Customer[]; employees: Employee[]; user: ReturnType<typeof useAuth>['user']; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ title: '', description: '', customerId: '', branchId: user?.branchId || branches[0]?._id || '', source: 'website', priority: 'medium', assignedTo: user?.role === 'employee' || user?.role === 'branch_manager' ? user.id : '' });
  const [error, setError] = useState<unknown>(null); const [saving, setSaving] = useState(false);
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));
  async function submit(event: FormEvent) { event.preventDefault(); setSaving(true); setError(null); try { await api.createLead(form); onSaved(); } catch (caught) { setError(caught); } finally { setSaving(false); } }
  return <Modal title="Add lead" onClose={onClose}><ErrorNotice error={error} /><form onSubmit={submit}><div className="form-grid"><Field label="Opportunity title"><input value={form.title} onChange={(event) => update('title', event.target.value)} required /></Field><Field label="Source"><select className="select" value={form.source} onChange={(event) => update('source', event.target.value)}>{sources.map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</select></Field><Field label="Customer"><select className="select" value={form.customerId} onChange={(event) => update('customerId', event.target.value)} required><option value="">Select customer</option>{customers.filter((customer) => customer.isActive).map((customer) => <option key={customer._id} value={customer._id}>{customer.name} · {customer.phone}</option>)}</select></Field>{user?.role !== 'branch_manager' && user?.role !== 'employee' && <Field label="Branch"><select className="select" value={form.branchId} onChange={(event) => update('branchId', event.target.value)} required><option value="">Select branch</option>{branches.map((branch) => <option key={branch._id} value={branch._id}>{branch.branchName}</option>)}</select></Field>}<Field label="Priority"><select className="select" value={form.priority} onChange={(event) => update('priority', event.target.value)}>{priorities.map((item) => <option key={item} value={item}>{item}</option>)}</select></Field>{user?.role !== 'employee' && <Field label="Assign to"><select className="select" value={form.assignedTo} onChange={(event) => update('assignedTo', event.target.value)}><option value="">Unassigned</option>{employees.filter((employee) => employee.isActive).map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></Field>}<Field label="Description" ><textarea className="full" rows={4} value={form.description} onChange={(event) => update('description', event.target.value)} /></Field></div><FormActions onCancel={onClose} submitLabel="Create lead" submitting={saving} /></form></Modal>;
}
