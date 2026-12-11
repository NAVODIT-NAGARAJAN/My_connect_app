import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { ErrorNotice, Field, FormActions, Modal } from '../components';
import type { TelephonyConfig } from '../types';

const providers: TelephonyConfig['provider'][] = ['none', 'twilio', 'plivo', 'messagebird', 'other'];

type Props = { isOpen: boolean; onClose: () => void; organizationId: string };

export function TelephonyConfigModal({ isOpen, onClose, organizationId }: Props) {
  const [config, setConfig] = useState<TelephonyConfig | null>(null);
  const [provider, setProvider] = useState<TelephonyConfig['provider']>('none');
  const [incomingNumber, setIncomingNumber] = useState('');
  const [outgoingNumber, setOutgoingNumber] = useState('');
  const [isEnabled, setIsEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!isOpen || !organizationId) return;
    let active = true;
    api.telephonyConfig(organizationId).then(({ telephonyConfig: next }) => {
      if (!active) return;
      setConfig(next);
      setProvider(next.provider);
      setIncomingNumber(next.incomingNumber || '');
      setOutgoingNumber(next.outgoingNumber || '');
      setIsEnabled(Boolean(next.isEnabled));
    }).catch((caught) => { if (active) setError(caught); });
    return () => { active = false; };
  }, [isOpen, organizationId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await api.updateTelephonyConfig({ organizationId, provider, incomingNumber, outgoingNumber, isEnabled });
      setConfig(response.telephonyConfig);
      onClose();
    } catch (caught) {
      setError(caught);
    } finally {
      setSaving(false);
    }
  }

  if (!isOpen) return null;
  return <Modal title="Telephony configuration" onClose={onClose}>
    <ErrorNotice error={error} />
    <form onSubmit={submit}>
      <div className="form-grid">
        <Field label="Provider"><select className="select" value={provider} onChange={(event) => setProvider(event.target.value as TelephonyConfig['provider'])}>{providers.map((item) => <option key={item} value={item}>{item}</option>)}</select></Field>
        <Field label="Incoming number"><input value={incomingNumber} onChange={(event) => setIncomingNumber(event.target.value)} /></Field>
        <Field label="Outgoing number"><input value={outgoingNumber} onChange={(event) => setOutgoingNumber(event.target.value)} /></Field>
        <Field label="Enabled"><select className="select" value={isEnabled ? 'true' : 'false'} onChange={(event) => setIsEnabled(event.target.value === 'true')}><option value="false">Disabled</option><option value="true">Enabled</option></select></Field>
      </div>
      {config?.provider === 'none' && <p className="muted">No telephony provider configured — calls are disabled.</p>}
      <FormActions onCancel={onClose} submitLabel="Save" submitting={saving} />
    </form>
  </Modal>;
}
