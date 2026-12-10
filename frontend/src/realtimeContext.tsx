import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { useWorkspace } from './workspace';
import { realtime, type NotificationPayload, type PresencePayload } from './realtime';

export interface AppNotification extends NotificationPayload {
  id: string;
  receivedAt: number;
}

interface RealtimeContextValue {
  connected: boolean;
  presence: Record<string, PresencePayload>;
  notifications: AppNotification[];
  dismissNotification: (id: string) => void;
  on: typeof realtime.on;
}

const RealtimeContext = createContext<RealtimeContextValue | undefined>(undefined);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { organizationId } = useWorkspace();
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState<Record<string, PresencePayload>>({});
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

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
    const removeNotification = realtime.on('notification:new', (payload) => setNotifications((current) => [
      { ...payload, id: `${Date.now()}-${current.length}`, receivedAt: Date.now() },
      ...current,
    ].slice(0, 20)));
    const removeRevoked = realtime.on('session:revoked', () => setConnected(false));
    return () => {
      removeStatus();
      removeOnline();
      removeOffline();
      removeAvailability();
      removeNotification();
      removeRevoked();
      realtime.disconnect();
    };
  }, [user?.id, organizationId]);

  function dismissNotification(id: string) {
    setNotifications((current) => current.filter((item) => item.id !== id));
  }

  const value = useMemo(
    () => ({ connected, presence, notifications, dismissNotification, on: realtime.on.bind(realtime) }),
    [connected, presence, notifications],
  );
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) throw new Error('useRealtime must be used inside RealtimeProvider');
  return context;
}

export type { PresencePayload };
