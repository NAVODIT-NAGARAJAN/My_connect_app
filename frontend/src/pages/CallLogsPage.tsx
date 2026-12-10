import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useWorkspace } from '../workspace';
import { useRealtime } from '../realtimeContext';
import { ErrorNotice, EmptyState, PageHeader, Panel, Pagination, StatusPill } from '../components';
import type { CallLog, CallStatus, Pagination as PageInfo } from '../types';

const statuses: CallStatus[] = ['initiated', 'ringing', 'answered', 'completed', 'missed', 'busy', 'failed', 'cancelled'];

export function CallLogsPage() {
  const { user } = useAuth();
  const { organizationId } = useWorkspace();
  const { on } = useRealtime();
  const [logs, setLogs] = useState<CallLog[]>([]);
  const [pagination, setPagination] = useState<PageInfo>({ page: 1, limit: 25, total: 0, pages: 0 });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [direction, setDirection] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState<unknown>(null);

  async function load() {
    if (user?.role === 'super_admin' && !organizationId) {
      setLogs([]);
      setPagination({ page: 1, limit: 25, total: 0, pages: 0 });
      return;
    }
    try {
      const response = await api.callLogs({ organizationId, search, status: status || undefined, direction: direction || undefined, page, limit: 25 });
      setLogs(response.callLogs);
      setPagination(response.pagination);
    } catch (caught) { setError(caught); }
  }

  useEffect(() => { const timer = window.setTimeout(() => void load(), 180); return () => window.clearTimeout(timer); }, [search, status, direction, page, organizationId, user?.organizationId]);

  useEffect(() => {
    const removers = [
      on('call:incoming', (payload) => setLogs((current) => [payload.call, ...current.filter((item) => item.id !== payload.call.id)].slice(0, 25))),
      on('call:ringing', (payload) => updateRealtimeLog(payload.call)),
      on('call:answered', (payload) => updateRealtimeLog(payload.call)),
      on('call:completed', (payload) => updateRealtimeLog(payload.call)),
      on('call:missed', (payload) => updateRealtimeLog(payload.call)),
      on('call:failed', (payload) => updateRealtimeLog(payload.call)),
    ];
    return () => removers.forEach((remove) => remove());
    function updateRealtimeLog(call: CallLog) { setLogs((current) => current.map((item) => item.id === call.id ? call : item)); }
  }, [on]);

  return <><PageHeader eyebrow="Telephony activity" title="Call logs" description="Live, tenant-scoped call lifecycle history from configured providers." /><ErrorNotice error={error} />{user?.role === 'super_admin' && !organizationId ? <Panel><EmptyState title="Select an organization" description="Use the organization selector in the sidebar before viewing call logs." /></Panel> : <><div className="toolbar"><div className="toolbar-left"><div className="search"><span className="search-icon">⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search numbers or provider ID…" /></div><select className="select" value={direction} onChange={(event) => { setDirection(event.target.value); setPage(1); }}><option value="">All directions</option><option value="incoming">Incoming</option><option value="outgoing">Outgoing</option></select><select className="select" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></div></div><Panel title={`${pagination.total} calls`}><div className="table-wrap"><table className="data-table"><thead><tr><th>Direction</th><th>Numbers</th><th>Status</th><th>Duration</th><th>Started</th><th>History</th></tr></thead><tbody>{logs.length ? logs.map((call) => <tr key={call.id}><td><StatusPill value={call.direction} /></td><td><div className="cell-title">{call.fromNumber || '—'}</div><div className="cell-sub">to {call.toNumber || '—'}</div></td><td><StatusPill value={call.status} /></td><td>{call.durationSeconds ? `${call.durationSeconds}s` : '—'}</td><td className="muted">{call.startedAt ? new Date(call.startedAt).toLocaleString() : new Date(call.createdAt).toLocaleString()}</td><td className="muted">{call.statusHistory.length} transition{call.statusHistory.length === 1 ? '' : 's'}</td></tr>) : <tr><td colSpan={6}><EmptyState title="No calls found" description="Call activity will appear here after a provider webhook is processed." /></td></tr>}</tbody></table></div><Pagination pagination={pagination} onChange={setPage} /></Panel></>}</>;
}
