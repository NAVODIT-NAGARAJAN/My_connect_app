import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { useWorkspace } from './workspace';
import { realtime, type PresencePayload } from './realtime';

interface RealtimeContextValue {
  connected: boolean;
  presence: Record<string, PresencePayload>;
  on: typeof realtime.on;
}

const RealtimeContext = createContext<RealtimeContextValue | undefined>(undefined);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { organizationId } = useWorkspace();
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState<Record<string, PresencePayload>>({});

  useEffect(() => {
    if (!user) {
      realtime.disconnect();
      setConnected(false);
      setPresence({});
      return;
    }
    realtime.connect();
    realtime.joinWorkspace(organizationId);
    const removeStatus = realtime.onStatus(setConnected);
    const removeOnline = realtime.on('employee:online', (payload) => setPresence((current) => ({ ...current, [payload.employeeId]: payload })));
    const removeOffline = realtime.on('employee:offline', (payload) => setPresence((current) => ({ ...current, [payload.employeeId]: payload })));
    const removeAvailability = realtime.on('employee:availability_changed', (payload) => setPresence((current) => ({ ...current, [payload.employeeId]: payload })));
    return () => {
      removeStatus();
      removeOnline();
      removeOffline();
      removeAvailability();
      realtime.disconnect();
    };
  }, [user?.id, organizationId]);

  const value = useMemo(() => ({ connected, presence, on: realtime.on.bind(realtime) }), [connected, presence]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) throw new Error('useRealtime must be used inside RealtimeProvider');
  return context;
}

export type { PresencePayload };
