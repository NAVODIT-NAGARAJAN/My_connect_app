import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useWorkspace } from '../workspace';
import { EmptyState, ErrorNotice, Field, FormActions, PageHeader, Panel } from '../components';
import type { TelephonyConfig } from '../types';

const providers: TelephonyConfig['provider'][] = ['none', 'twilio', 'plivo', 'messagebird', 'other'];

export function TelephonyConfigPage() {
  const { user } = useAuth();
  const { organizationId } = useWorkspace();
  const [config, setConfig] = useState<TelephonyConfig | null>(null);
  const [form, setForm] = useState({ provider: 'none' as TelephonyConfig['provider'], accountSid: '', defaultRegion: '', incomingNumber: '', outgoingNumber: '', credentials: '', webhookSecret: '', isEnabled: false });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const canEdit = user?.role === 'super_admin' || user?.role === 'org_admin';

  useEffect(() => {
    let active = true;
    if (!organizationId) { setConfig(null); setLoading(false); return () => { active = false; }; }
    setLoading(true);
    api.telephonyConfig(organizationId).then((response) => {
      if (!active) return;
      const next = response.telephonyConfig;
      setConfig(next);
      setForm({ provider: next.provider, accountSid: next.accountSid || '', defaultRegion: next.defaultRegion || '', incomingNumber: next.incomingNumber || '', outgoingNumber: next.outgoingNumber || '', credentials: '', webhookSecret: '', isEnabled: Boolean(next.isEnabled) });
    }).catch((caught) => { if (active) setError(caught); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [organizationId]);

  function update(key: string, value: string | boolean) { setForm((current) => ({ ...current, [key]: value })); }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true); setError(null);
    try {
      const response = await api.updateTelephonyConfig({ organizationId, ...form, ...(form.credentials ? { credentials: form.credentials } : {}), ...(form.webhookSecret ? { webhookSecret: form.webhookSecret } : {}) });
      setConfig(response.telephonyConfig);
      setForm((current) => ({ ...current, credentials: '', webhookSecret: '' }));
    } catch (caught) { setError(caught); } finally { setSaving(false); }
  }

  return <><PageHeader eyebrow="Telephony configuration" title="Calling platform" description="Manage the provider-independent calling boundary for the selected organization." /><ErrorNotice error={error} />{user?.role === 'super_admin' && !organizationId ? <Panel><EmptyState title="Select an organization" description="Use the organization selector in the sidebar before configuring telephony." /></Panel> : <Panel title="Organization telephony"><div className="telephony-notice">{config?.provider === 'none' || !config ? 'No telephony provider configured — calls are disabled.' : config.isEnabled ? 'Provider configured. Calls remain dependent on valid provider credentials and webhooks.' : 'Telephony is configured but disabled.'}</div>{loading ? <div className="loading">Loading configuration…</div> : <form onSubmit={submit}><div className="form-grid"><Field label="Provider"><select className="select" value={form.provider} disabled={!canEdit} onChange={(event) => update('provider', event.target.value)}>{providers.map((provider) => <option key={provider} value={provider}>{provider}</option>)}</select></Field><Field label="Account SID" hint="Stored provider identifiers are never displayed as credentials."><input value={form.accountSid} disabled={!canEdit} onChange={(event) => update('accountSid', event.target.value)} /></Field><Field label="Default region"><input value={form.defaultRegion} disabled={!canEdit} onChange={(event) => update('defaultRegion', event.target.value)} placeholder="e.g. us1" /></Field><Field label="Incoming number" hint="Exactly one organization incoming number."><input value={form.incomingNumber} disabled={!canEdit} onChange={(event) => update('incomingNumber', event.target.value)} /></Field><Field label="Outgoing number" hint="Exactly one organization outgoing number."><input value={form.outgoingNumber} disabled={!canEdit} onChange={(event) => update('outgoingNumber', event.target.value)} /></Field><Field label="Provider credentials" hint={config?.hasCredentials ? 'Credentials configured. Leave blank to keep them.' : 'Write-only field; credentials are encrypted at rest.'}><input type="password" value={form.credentials} disabled={!canEdit} onChange={(event) => update('credentials', event.target.value)} placeholder="Write-only credentials" autoComplete="new-password" /></Field><Field label="Webhook secret" hint={config?.webhookSecretConfigured ? 'A webhook secret is configured. Leave blank to keep it.' : 'Write-only; used to verify provider callbacks.'}><input type="password" value={form.webhookSecret} disabled={!canEdit} onChange={(event) => update('webhookSecret', event.target.value)} placeholder="Write-only secret" autoComplete="new-password" /></Field><Field label="Telephony enabled"><select className="select" value={form.isEnabled ? 'true' : 'false'} disabled={!canEdit} onChange={(event) => update('isEnabled', event.target.value === 'true')}><option value="false">Disabled</option><option value="true">Enabled</option></select></Field></div>{canEdit && <FormActions submitLabel="Save telephony settings" submitting={saving} />}</form>}</Panel>}</>;
}
