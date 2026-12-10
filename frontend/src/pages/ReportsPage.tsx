import { useEffect, useMemo, useState } from 'react';
import { api, type ReportOverview } from '../api';
import { useAuth } from '../auth';
import { useWorkspace } from '../workspace';
import { useRealtime } from '../realtimeContext';
import { EmptyState, ErrorNotice, PageHeader, Panel } from '../components';

type PresetKey = '7d' | '30d' | '90d';

const PRESETS: { key: PresetKey; label: string; days: number }[] = [
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '30d', label: 'Last 30 days', days: 30 },
  { key: '90d', label: 'Last 90 days', days: 90 },
];

function formatTalkTime(totalSeconds: number | undefined | null): string {
  const seconds = Math.max(0, Math.floor(totalSeconds ?? 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${remaining}s`;
}

function Metric({ label, value, foot }: { label: string; value: string | number; foot: string }) {
  return <div className="metric"><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-foot">{foot}</div></div>;
}

function BarList({ items, labelKey, emptyTitle, emptyDescription }: {
  items: { label: string; count: number }[];
  labelKey: string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  const max = items.reduce((current, item) => Math.max(current, item.count), 0);
  if (!items.length) return <EmptyState title={emptyTitle} description={emptyDescription} />;
  return <div style={{ display: 'grid', gap: 12 }}>
    {items.map((item) => (
      <div key={`${labelKey}-${item.label}`} style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 180px) 1fr 40px', alignItems: 'center', gap: 12, fontSize: 13 }}>
        <span className="cell-title" style={{ textTransform: 'capitalize', overflowWrap: 'anywhere' }}>{item.label.replace(/_/g, ' ')}</span>
        <span style={{ display: 'block', height: 10, background: '#edf1f4', borderRadius: 5, overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${max ? Math.max(4, (item.count / max) * 100) : 0}%`, background: 'var(--teal)', borderRadius: 5 }} />
        </span>
        <span className="muted" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{item.count}</span>
      </div>
    ))}
  </div>;
}

export function ReportsPage() {
  const { user } = useAuth();
  const { organizationId } = useWorkspace();
  const { on } = useRealtime();
  const [preset, setPreset] = useState<PresetKey>('30d');
  const [report, setReport] = useState<ReportOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const selectedOrganizationId = user?.organizationId || organizationId;
  const needsOrganization = user?.role === 'super_admin' && !selectedOrganizationId;

  const range = useMemo(() => {
    const days = PRESETS.find((item) => item.key === preset)?.days ?? 30;
    const to = new Date();
    const from = new Date(to.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
    from.setHours(0, 0, 0, 0);
    return { from: from.toISOString(), to: to.toISOString() };
  }, [preset]);

  useEffect(() => {
    const remove = on('dashboard:metrics_updated', () => setReloadKey((current) => current + 1));
    return () => remove();
  }, [on]);

  useEffect(() => {
    let cancelled = false;
    if (needsOrganization) {
      setReport(null);
      setLoading(false);
      return () => { cancelled = true; };
    }
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const { report: nextReport } = await api.reportsOverview({ organizationId: selectedOrganizationId, from: range.from, to: range.to });
        if (!cancelled) setReport(nextReport);
      } catch (caught) {
        if (!cancelled) setError(caught);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [needsOrganization, selectedOrganizationId, range.from, range.to, reloadKey]);

  const totals = report?.totals;
  const leadsByStatus = (report?.leadsByStatus ?? []).map((item) => ({ label: item.status, count: item.count ?? 0 }));
  const callsByStatus = (report?.callsByStatus ?? []).map((item) => ({ label: item.status, count: item.count ?? 0 }));
  const callsByDay = report?.callsByDay ?? [];
  const leadsByPriority = (report?.leadsByPriority ?? []).map((item) => ({ label: item.priority, count: item.count ?? 0 }));
  const employeePerformance = report?.employeePerformance ?? [];

  if (needsOrganization) {
    return <><PageHeader eyebrow="Reporting" title="Reports" description="Live, tenant-scoped performance and pipeline reporting." /><ErrorNotice error={error} /><Panel><EmptyState title="Select an organization" description="Use the organization selector in the sidebar before viewing reports." /></Panel></>;
  }

  return <>
    <PageHeader eyebrow="Reporting" title="Reports" description="Live, tenant-scoped performance and pipeline reporting." />
    <ErrorNotice error={error} />
    <div className="toolbar">
      <div className="toolbar-left">
        <label className="field" style={{ display: 'inline-grid' }}><span>Range</span><select className="select" value={preset} onChange={(event) => setPreset(event.target.value as PresetKey)}>{PRESETS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
      </div>
      {report && <span className="muted">Generated {new Date(report.generatedAt).toLocaleString()}</span>}
    </div>

    {loading && !report ? <p className="muted">Loading report…</p> : <>
      <div className="metric-grid">
        <Metric label="Open leads" value={totals?.openLeads ?? 0} foot="In selected range" />
        <Metric label="Won leads" value={totals?.wonLeads ?? 0} foot="In selected range" />
        <Metric label="Calls" value={totals?.calls ?? 0} foot="In selected range" />
        <Metric label="Answered" value={totals?.answeredCalls ?? 0} foot="In selected range" />
        <Metric label="Missed" value={totals?.missedCalls ?? 0} foot="In selected range" />
        <Metric label="Talk time" value={formatTalkTime(totals?.talkSeconds)} foot="In selected range" />
        <Metric label="Follow-ups due" value={totals?.followUpsDue ?? 0} foot="Due in scope" />
        <Metric label="Customers" value={totals?.customers ?? 0} foot="Active records" />
      </div>

      <div className="grid-two">
        <Panel title="Leads by status"><BarList labelKey="lead-status" items={leadsByStatus} emptyTitle="No leads" emptyDescription="Lead activity will appear here for the selected range." /></Panel>
        <Panel title="Calls by status"><BarList labelKey="call-status" items={callsByStatus} emptyTitle="No calls" emptyDescription="Call activity will appear here for the selected range." /></Panel>
      </div>

      <Panel title="Leads by priority"><BarList labelKey="lead-priority" items={leadsByPriority} emptyTitle="No leads" emptyDescription="Lead activity will appear here for the selected range." /></Panel>

      <Panel title="Calls per day">
        {callsByDay.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Calls</th><th>Answered</th><th>Missed</th><th>Talk time</th></tr></thead><tbody>{callsByDay.map((day) => <tr key={day.date}><td className="cell-title">{new Date(day.date).toLocaleDateString()}</td><td>{day.calls}</td><td>{day.answered}</td><td>{day.missed}</td><td>{formatTalkTime(day.talkSeconds)}</td></tr>)}</tbody></table></div> : <EmptyState title="No calls" description="Daily call activity will appear here for the selected range." />}
      </Panel>

      <Panel title="Employee performance">
        {employeePerformance.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Calls</th><th>Answered</th><th>Missed</th><th>Talk</th><th>Leads assigned</th><th>Won</th><th>Follow-ups completed</th></tr></thead><tbody>{employeePerformance.map((employee) => <tr key={employee.employeeId}><td><span className="cell-title">{employee.name}</span></td><td>{employee.calls}</td><td>{employee.answered}</td><td>{employee.missed}</td><td>{formatTalkTime(employee.talkSeconds)}</td><td>{employee.leadsAssigned}</td><td>{employee.leadsWon}</td><td>{employee.followUpsCompleted}</td></tr>)}</tbody></table></div> : <EmptyState title="No employee activity" description="Employee performance will appear here for the selected range." />}
      </Panel>
    </>}
  </>;
}
