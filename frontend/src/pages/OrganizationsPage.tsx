import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { useWorkspace } from '../workspace';
import { useAuth } from '../auth';
import { ErrorNotice, Field, FormActions, Modal, PageHeader, Panel, StatusPill } from '../components';
import type { Organization, TelephonyConfig } from '../types';
import { TelephonyConfigModal } from '../components/TelephonyConfigModal';

export function OrganizationsPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selected, setSelected] = useState<Organization | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<unknown>(null);
  async function load() { try { setOrganizations((await api.organizations()).organizations); } catch (caught) { setError(caught); } }
  useEffect(() => { void load(); }, []);
  return <><PageHeader eyebrow="Central administration" title="Organizations" description="Manage tenant workspaces and their operating settings." action={<button className="button primary" onClick={() => setShowCreate(true)}>＋ Add organization</button>} /><ErrorNotice error={error} /><Panel title={`${organizations.length} organizations`}><div className="table-wrap"><table className="data-table"><thead><tr><th>Organization</th><th>Code</th><th>Status</th><th>Timezone</th><th /></tr></thead><tbody>{organizations.map((organization) => <tr key={organization._id}><td><div className="cell-title">{organization.name}</div><div className="cell-sub">Created tenant workspace</div></td><td><strong>{organization.code}</strong></td><td><StatusPill value={organization.status} /></td><td className="muted">{organization.settings?.timezone || '—'}</td><td><button className="button text" onClick={() => setSelected(organization)}>Edit</button></td></tr>)}</tbody></table></div></Panel>{selected && <OrganizationModal organization={selected} onClose={() => setSelected(null)} onSaved={() => { setSelected(null); void load(); }} />}{showCreate && <CreateOrganizationModal onClose={() => setShowCreate(false)} onSaved={() => { setShowCreate(false); void load(); }} />}</>;
}

function CreateOrganizationModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [code, setCode] = useState(''); const [name, setName] = useState(''); const [timezone, setTimezone] = useState('Asia/Kolkata'); const [error, setError] = useState<unknown>(null); const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); setSaving(true); setError(null); try { await api.createOrganization({ code, name, timezone }); onSaved(); } catch (caught) { setError(caught); } finally { setSaving(false); } }
  return <Modal title="Add organization" onClose={onClose}><ErrorNotice error={error} /><form onSubmit={submit}><div className="form-grid"><Field label="Organization code" hint="2–32 letters, numbers, underscores or hyphens"><input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} required /></Field><Field label="Organization name"><input value={name} onChange={(event) => setName(event.target.value)} required /></Field><Field label="Timezone"><input value={timezone} onChange={(event) => setTimezone(event.target.value)} required /></Field></div><FormActions onCancel={onClose} submitLabel="Create organization" submitting={saving} /></form></Modal>;
}

function OrganizationModal({ organization, onClose, onSaved }: { organization: Organization; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(organization.name); const [status, setStatus] = useState(organization.status); const [timezone, setTimezone] = useState(organization.settings?.timezone || ''); const [currency, setCurrency] = useState(organization.settings?.currency || ''); const [saving, setSaving] = useState(false); const [error, setError] = useState<unknown>(null);
  async function submit(event: FormEvent) { event.preventDefault(); setSaving(true); setError(null); try { await api.updateOrganization(organization._id, { name, status, timezone, currency }); onSaved(); } catch (caught) { setError(caught); } finally { setSaving(false); } }
  return <Modal title={`Edit ${organization.code}`} onClose={onClose}><ErrorNotice error={error} /><form onSubmit={submit}><div className="form-grid"><Field label="Organization name"><input value={name} onChange={(event) => setName(event.target.value)} required /></Field><Field label="Status"><select className="select" value={status} onChange={(event) => setStatus(event.target.value as Organization['status'])}><option value="active">Active</option><option value="suspended">Suspended</option></select></Field><Field label="Timezone"><input value={timezone} onChange={(event) => setTimezone(event.target.value)} /></Field><Field label="Currency"><input value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} maxLength={3} /></Field></div><FormActions onCancel={onClose} submitting={saving} /></form></Modal>;
}
