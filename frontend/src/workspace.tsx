import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import type { Organization } from './types';

interface WorkspaceContextValue {
  organizations: Organization[];
  organizationId: string | undefined;
  loading: boolean;
  selectOrganization: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);
const STORAGE_KEY = 'myconnect.selectedOrganization';

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState<string | undefined>(user?.organizationId || undefined);
  const [loading, setLoading] = useState(user?.role === 'super_admin');

  useEffect(() => {
    let active = true;
    if (!user) {
      setOrganizations([]);
      setOrganizationId(undefined);
      setLoading(false);
      return () => { active = false; };
    }
    if (user.role !== 'super_admin') {
      setOrganizations([]);
      setOrganizationId(user.organizationId || undefined);
      setLoading(false);
      return () => { active = false; };
    }

    setLoading(true);
    api.organizations().then(({ organizations: records }) => {
      if (!active) return;
      setOrganizations(records);
      const stored = localStorage.getItem(STORAGE_KEY);
      const selected = records.find((item) => item._id === stored) || records[0];
      setOrganizationId(selected?._id);
      if (selected) localStorage.setItem(STORAGE_KEY, selected._id);
    }).catch(() => {
      if (active) {
        setOrganizations([]);
        setOrganizationId(undefined);
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [user?.id, user?.role, user?.organizationId]);

  const value = useMemo<WorkspaceContextValue>(() => ({
    organizations,
    organizationId,
    loading,
    selectOrganization: (id: string) => {
      setOrganizationId(id || undefined);
      if (id) localStorage.setItem(STORAGE_KEY, id);
    },
  }), [loading, organizationId, organizations]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return context;
}
