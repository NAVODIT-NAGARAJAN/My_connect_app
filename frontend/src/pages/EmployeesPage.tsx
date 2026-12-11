import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useWorkspace } from '../workspace';
import { EmptyState, ErrorNotice, Field, FormActions, Modal, PageHeader, Panel, StatusPill } from '../components';
import type { Branch, Employee, Pagination, Role } from '../types';

export function EmployeesPage() {
  const { user } = useAuth();
  const { organizationId } = useWorkspace();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 25, total: 0, pages: 0 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [error, setError] = useState<unknown>(null);

  async function load() {
    if (user?.role === 'super_admin' && !organizationId) {
      setEmployees([]);
      setPagination({ page: 1, limit: 25, total: 0, pages: 0 });
      return;
    }
    try {
      const [response, branchResponse] = await Promise.all([
        api.employees({ organizationId, search, page, limit: 25 }),
        api.branches(organizationId),
      ]);
      setEmployees(response.employees);
      setPagination(response.pagination);
      setBranches(branchResponse.branches);
    } catch (caught) { setError(caught); }
  }

  useEffect(() => { const timer = window.setTimeout(() => void load(), 180); return () => window.clearTimeout(timer); }, [search, page, organizationId, user?.organizationId]);
  const canCreate = user?.role !== 'super_admin' || Boolean(organizationId);

  return <>
    <PageHeader eyebrow="People & permissions" title="Employees" description="Manage the people who operate each branch and relationship." action={<button className="button primary" disabled={!canCreate} onClick={() => setShowCreate(true)}>＋ Add employee</button>} />
    <ErrorNotice error={error} />
    {user?.role === 'super_admin' && !organizationId ? <Panel><EmptyState title="Select an organization" description="Use the organization selector in the sidebar before managing employees." /></Panel> : <><div className="toolbar"><div className="toolbar-left"><div className="search"><span className="search-icon">⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search employees…" /></div></div></div><Panel title={`${pagination.total} employees`}><div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Employee ID</th><th>Role</th><th>Contact</th><th>Status</th><th /></tr></thead><tbody>{employees.length ? employees.map((employee) => <tr key={employee.id}><td><div className="cell-title">{employee.name}</div><div className="cell-sub">{employee.email || 'No email recorded'}</div></td><td><strong>{employee.employeeId}</strong></td><td><StatusPill value={employee.role} /></td><td className="muted">{employee.phone || '—'}</td><td><StatusPill value={employee.isActive ? 'active' : 'inactive'} /></td><td><button className="button text" onClick={() => setSelected(employee)}>Edit</button></td></tr>) : <tr><td colSpan={6}><EmptyState title="No employees found" description="Add a team member to this workspace." /></td></tr>}</tbody></table></div><Pagination pagination={pagination} onChange={setPage} /></Panel></>}
    {showCreate && organizationId && <CreateEmployeeModal organizationId={organizationId} userRole={user?.role} branches={branches} onClose={() => setShowCreate(false)} onSaved={() => { setShowCreate(false); void load(); }} />}
    {selected && <EditEmployeeModal employee={selected} userRole={user?.role} branches={branches} onClose={() => setSelected(null)} onSaved={() => { setSelected(null); void load(); }} />}
  </>;
}

function Pagination({ pagination, onChange }: { pagination: Pagination; onChange: (page: number) => void }) { return <div className="pagination"><span>Page {pagination.page} of {pagination.pages || 1}</span><div className="pagination-actions"><button className="page-button" disabled={pagination.page <= 1} onClick={() => onChange(pagination.page - 1)}>←</button><button className="page-button" disabled={pagination.page >= pagination.pages} onClick={() => onChange(pagination.page + 1)}>→</button></div></div>; }

type EmployeeForm = { employeeId: string; name: string; email: string; phone: string; password: string; role: Role; branchId: string };
function CreateEmployeeModal({ organizationId, userRole, branches, onClose, onSaved }: { organizationId: string; userRole?: Role; branches: Branch[]; onClose: () => void; onSaved: () => void }) { const [form, setForm] = useState<EmployeeForm>({ employeeId: '', name: '', email: '', phone: '', password: '', role: 'employee', branchId: branches[0]?._id || '' }); return <EmployeeFormModal title="Add employee" organizationId={organizationId} userRole={userRole} branches={branches} form={form} setForm={setForm} onClose={onClose} onSaved={onSaved} create />; }
function EditEmployeeModal({ employee, userRole, branches, onClose, onSaved }: { employee: Employee; userRole?: Role; branches: Branch[]; onClose: () => void; onSaved: () => void }) { const [form, setForm] = useState<EmployeeForm>({ employeeId: employee.employeeId, name: employee.name, email: employee.email || '', phone: employee.phone || '', password: '', role: employee.role, branchId: employee.branchId || '' }); return <EmployeeFormModal title={`Edit ${employee.name}`} employeeId={employee.id} userRole={userRole} branches={branches} form={form} setForm={setForm} onClose={onClose} onSaved={onSaved} />; }
function EmployeeFormModal({ title, organizationId, userRole, employeeId, branches, form, setForm, onClose, onSaved, create = false }: { title: string; organizationId?: string; userRole?: Role; employeeId?: string; branches: Branch[]; form: EmployeeForm; setForm: Dispatch<SetStateAction<EmployeeForm>>; onClose: () => void; onSaved: () => void; create?: boolean }) { const [error, setError] = useState<unknown>(null); const [saving, setSaving] = useState(false); const update = (key: keyof EmployeeForm, value: string) => setForm((current) => ({ ...current, [key]: value })); async function submit(event: FormEvent) { event.preventDefault(); setSaving(true); setError(null); try { if (create) await api.createEmployee({ ...form, organizationId }); else { const body: Record<string, unknown> = { name: form.name, email: form.email, phone: form.phone, role: form.role, branchId: form.branchId }; if (form.password) body.password = form.password; await api.updateEmployee(employeeId as string, body); } onSaved(); } catch (caught) { setError(caught); } finally { setSaving(false); } } return <Modal title={title} onClose={onClose}><ErrorNotice error={error} /><form onSubmit={submit}><div className="form-grid">{create && <Field label="Employee ID"><input value={form.employeeId} onChange={(event) => update('employeeId', event.target.value.toUpperCase())} required /></Field>}<Field label="Full name"><input value={form.name} onChange={(event) => update('name', event.target.value)} required /></Field><Field label="Email"><input type="email" value={form.email} onChange={(event) => update('email', event.target.value)} /></Field><Field label="Phone"><input value={form.phone} onChange={(event) => update('phone', event.target.value)} /></Field>{(userRole === 'super_admin' || userRole === 'org_admin') && <Field label="Role"><select className="select" value={form.role} onChange={(event) => update('role', event.target.value)}><option value="employee">Employee</option><option value="branch_manager">Branch manager</option><option value="org_admin">Organization admin</option></select></Field>}{userRole !== 'branch_manager' && <Field label="Branch"><select className="select" value={form.branchId} onChange={(event) => update('branchId', event.target.value)} required={form.role !== 'org_admin'}><option value="">{form.role === 'org_admin' ? 'No branch assignment' : 'Select branch'}</option>{branches.map((branch) => <option key={branch._id} value={branch._id}>{branch.branchName}</option>)}</select></Field>}<Field label={create ? 'Temporary password' : 'New password'} hint={create ? 'Minimum 8 characters' : 'Leave blank to keep current password'}><input type="password" value={form.password} onChange={(event) => update('password', event.target.value)} minLength={create ? 8 : undefined} required={create} /></Field></div><FormActions onCancel={onClose} submitLabel={create ? 'Create employee' : 'Save changes'} submitting={saving} /></form></Modal>; }
