import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useWorkspace } from '../workspace';
import { EmptyState, ErrorNotice, Field, FormActions, Modal, PageHeader, Panel, StatusPill } from '../components';
import type { Branch } from '../types';

export function BranchesPage() {
  const { user } = useAuth();
  const { organizationId, organizations, selectOrganization } = useWorkspace();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<Branch | null>(null);
  const [error, setError] = useState<unknown>(null);

  async function load() {
    if (user?.role === 'super_admin' && !organizationId) { setBranches([]); return; }
    try { setBranches((await api.branches(organizationId)).branches); } catch (caught) { setError(caught); }
  }
  useEffect(() => { void load(); }, [organizationId, user?.organizationId]);
  const canManage = user?.role === 'super_admin' || user?.role === 'org_admin';
  const canCreate = canManage && (user?.role !== 'super_admin' || Boolean(organizationId));

  return <>
    <PageHeader eyebrow="Workspace structure" title="Branches" description="Keep each operating location organized and isolated." action={canManage ? <button className="button primary" disabled={!canCreate} onClick={() => setShowCreate(true)}>＋ Add branch</button> : undefined} />
    <ErrorNotice error={error} />
    {user?.role === 'super_admin' && <div className="toolbar"><div className="toolbar-left"><select className="select" value={organizationId || ''} onChange={(event) => selectOrganization(event.target.value)}><option value="">Select organization</option>{organizations.map((organization) => <option key={organization._id} value={organization._id}>{organization.name}</option>)}</select></div></div>}
    <Panel title={`${branches.length} branches`}>
      {user?.role === 'super_admin' && !organizationId ? <EmptyState title="Select an organization" description="Choose a tenant workspace to view its branches." /> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Branch</th><th>Code</th><th>Location</th><th>Status</th><th /></tr></thead><tbody>{branches.length ? branches.map((branch) => <tr key={branch._id}><td><div className="cell-title">{branch.branchName}</div><div className="cell-sub">{branch.address || 'No address recorded'}</div></td><td><strong>{branch.branchId}</strong></td><td>{branch.city}{branch.state ? `, ${branch.state}` : ''}</td><td><StatusPill value={branch.isActive ? 'active' : 'inactive'} /></td><td>{canManage && <button className="button text" onClick={() => setSelected(branch)}>Edit</button>}</td></tr>) : <tr><td colSpan={5}><EmptyState title="No branches found" description="Create a branch to start organizing this workspace." /></td></tr>}</tbody></table></div>}
    </Panel>
    {showCreate && organizationId && <BranchModal organizationId={organizationId} onClose={() => setShowCreate(false)} onSaved={() => { setShowCreate(false); void load(); }} />}
    {selected && <BranchModal branch={selected} organizationId={selected.organizationId} onClose={() => setSelected(null)} onSaved={() => { setSelected(null); void load(); }} />}
  </>;
}

function BranchModal({ branch, organizationId, onClose, onSaved }: { branch?: Branch; organizationId: string; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ branchId: branch?.branchId || '', branchName: branch?.branchName || '', city: branch?.city || '', state: branch?.state || '', address: branch?.address || '', isActive: branch?.isActive ?? true });
  const [error, setError] = useState<unknown>(null); const [saving, setSaving] = useState(false);
  const update = (key: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));
  async function submit(event: FormEvent) { event.preventDefault(); setSaving(true); setError(null); try { if (branch) await api.updateBranch(branch._id, { branchName: form.branchName, city: form.city, state: form.state, address: form.address, isActive: form.isActive }); else await api.createBranch({ ...form, organizationId }); onSaved(); } catch (caught) { setError(caught); } finally { setSaving(false); } }
  return <Modal title={branch ? `Edit ${branch.branchName}` : 'Add branch'} onClose={onClose}><ErrorNotice error={error} /><form onSubmit={submit}><div className="form-grid">{!branch && <Field label="Branch code"><input value={form.branchId} onChange={(event) => update('branchId', event.target.value.toUpperCase())} required /></Field>}<Field label="Branch name"><input value={form.branchName} onChange={(event) => update('branchName', event.target.value)} required /></Field><Field label="City"><input value={form.city} onChange={(event) => update('city', event.target.value)} required /></Field><Field label="State"><input value={form.state} onChange={(event) => update('state', event.target.value)} /></Field><Field label="Address"><input value={form.address} onChange={(event) => update('address', event.target.value)} /></Field>{branch && <Field label="Status"><select className="select" value={form.isActive ? 'active' : 'inactive'} onChange={(event) => update('isActive', event.target.value === 'active')}><option value="active">Active</option><option value="inactive">Inactive</option></select></Field>}</div><FormActions onCancel={onClose} submitLabel={branch ? 'Save changes' : 'Create branch'} submitting={saving} /></form></Modal>;
}
