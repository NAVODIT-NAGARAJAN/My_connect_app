import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useWorkspace } from '../workspace';
import { useRealtime } from '../realtimeContext';
import { ErrorNotice, PageHeader, Panel, StatusPill } from '../components';
import type { FollowUp, Lead, Organization } from '../types';

export function OverviewPage() {
  const { user } = useAuth();
  const { organizationId } = useWorkspace();
  const { on } = useRealtime();
  const [counts, setCounts] = useState({ customers: 0, leads: 0, followUps: 0, branches: 0 });
  const [leads, setLeads] = useState<Lead[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [error, setError] = useState<unknown>(null);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const events = ['lead:created', 'lead:updated', 'lead:assigned', 'customer:created', 'customer:updated', 'followup:created', 'followup:updated', 'followup:completed', 'followup:reminder', 'dashboard:metrics_updated'] as const;
    const removers = events.map((event) => on(event, () => setReloadKey((current) => current + 1)));
    return () => removers.forEach((remove) => remove());
  }, [on]);

  useEffect(() => {
    let active = true;
    async function load() {
      const selectedOrganizationId = user?.organizationId || organizationId;
      if (user?.role === 'super_admin' && !selectedOrganizationId) {
        if (active) {
          setCounts({ customers: 0, leads: 0, followUps: 0, branches: 0 });
          setLeads([]);
          setFollowUps([]);
          setOrganization(null);
        }
        return;
      }
      try {
        const [customers, leadResponse, followUpResponse, branches] = await Promise.all([
          api.customers({ organizationId: selectedOrganizationId, limit: 1 }),
          api.leads({ organizationId: selectedOrganizationId, limit: 5 }),
          api.followUps({ organizationId: selectedOrganizationId, status: 'scheduled', limit: 5 }),
          api.branches(selectedOrganizationId),
        ]);
        let currentOrg: Organization | null = null;
        const organizationRecords = await api.organizations();
        currentOrg = organizationRecords.organizations.find((item) => item._id === selectedOrganizationId) || null;
        if (active) {
          setCounts({ customers: customers.pagination.total, leads: leadResponse.pagination.total, followUps: followUpResponse.pagination.total, branches: branches.branches.length });
          setLeads(leadResponse.leads);
          setFollowUps(followUpResponse.followUps);
          setOrganization(currentOrg);
        }
      } catch (caught) { if (active) setError(caught); }
    }
    void load();
    return () => { active = false; };
  }, [organizationId, user?.organizationId, reloadKey]);

  return <><PageHeader eyebrow="Workspace overview" title={organization?.name || (user?.role === 'super_admin' ? 'Central operations' : 'Your workspace')} description="A live view of your customer relationships and team activity." />
    <ErrorNotice error={error} />
    <div className="metric-grid"><Metric label="Customers" value={counts.customers} foot="Active records" /><Metric label="Open leads" value={counts.leads} foot="Across your scope" /><Metric label="Follow-ups" value={counts.followUps} foot="Scheduled next" /><Metric label="Branches" value={counts.branches} foot="Active locations" /></div>
    <div className="grid-two"><Panel title="Recent pipeline" action={<a className="button text" href="/leads">View all →</a>}><div className="table-wrap"><table className="data-table"><thead><tr><th>Opportunity</th><th>Priority</th><th>Status</th><th>Created</th></tr></thead><tbody>{leads.length ? leads.map((lead) => <tr key={lead._id}><td><div className="cell-title">{lead.title}</div><div className="cell-sub">{lead.source.replace('_', ' ')}</div></td><td><StatusPill value={lead.priority} /></td><td><StatusPill value={lead.status} /></td><td className="muted">{new Date(lead.createdAt).toLocaleDateString()}</td></tr>) : <tr><td colSpan={4}><div className="empty-state"><strong>No leads yet</strong><span className="muted">Create your first lead to see the pipeline.</span></div></td></tr>}</tbody></table></div></Panel>
      <Panel title="Upcoming follow-ups"><div className="followup-list">{followUps.length ? followUps.map((item) => <div className="followup-item" key={item._id}><div className="avatar">{item.channel[0].toUpperCase()}</div><div><div className="cell-title">{item.subject}</div><div className="cell-sub">{new Date(item.scheduledAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</div></div><StatusPill value={item.status} /></div>) : <div className="empty-state"><strong>Clear schedule</strong><span className="muted">No follow-ups are scheduled.</span></div>}</div></Panel></div>
  </>;
}

function Metric({ label, value, foot }: { label: string; value: number; foot: string }) { return <div className="metric"><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-foot">{foot}</div></div>; }
