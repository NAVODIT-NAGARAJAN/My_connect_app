import { io, type Socket } from 'socket.io-client';
import type { CallLog, Customer, FollowUp, Lead } from './types';

type EventMap = {
  'call:incoming': { call: CallLog };
  'call:ringing': { call: CallLog };
  'call:answered': { call: CallLog };
  'call:completed': { call: CallLog };
  'call:missed': { call: CallLog };
  'call:failed': { call: CallLog };
  'lead:created': { lead: Lead };
  'lead:updated': { lead: Lead };
  'lead:assigned': { lead: Lead };
  'customer:created': { customer: Customer };
  'customer:updated': { customer: Customer };
  'followup:created': { followUp: FollowUp };
  'followup:reminder': { followUp: FollowUp; remindAt: string };
  'followup:updated': { followUp: FollowUp };
  'followup:completed': { followUp: FollowUp };
  'employee:online': PresencePayload;
  'employee:offline': PresencePayload;
  'employee:availability_changed': PresencePayload;
  'dashboard:metrics_updated': { metrics: DashboardMetrics };
  'notification:new': NotificationPayload;
  'session:revoked': { code: string };
};

export interface DashboardMetrics {
  organizationId: string;
  customers: number;
  leads: number;
  openLeads: number;
  followUpsDue: number;
  callsToday: number;
  generatedAt: string;
}

export interface NotificationPayload {
  title: string;
  message: string;
  type?: string;
}

export interface PresencePayload {
  employeeId: string;
  employeeCode: string;
  name: string;
  organizationId: string | null;
  branchId: string | null;
  availability: 'online' | 'away' | 'busy' | 'offline';
}

type Listener<K extends keyof EventMap> = (payload: EventMap[K]) => void;

class RealtimeClient {
  private socket: Socket | null = null;
  private listeners = new Map<string, Set<(payload: unknown) => void>>();
  private statusListeners = new Set<(connected: boolean) => void>();
  private workspaceOrganizationId: string | undefined;

  connect() {
    const token = localStorage.getItem('myconnect.accessToken');
    if (!token) return;
    if (this.socket) {
      this.socket.auth = { token };
      if (!this.socket.connected) this.socket.connect();
      return;
    }
    this.socket = io('/', {
      auth: { token },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 10000,
      transports: ['websocket', 'polling'],
    });
    this.socket.on('connect', () => {
      this.notifyStatus(true);
      if (this.workspaceOrganizationId) this.socket?.emit('workspace:join', this.workspaceOrganizationId);
    });
    this.socket.on('disconnect', () => this.notifyStatus(false));
    this.socket.on('connect_error', () => this.notifyStatus(false));
    this.listeners.forEach((callbacks, event) => {
      callbacks.forEach((callback) => this.socket?.on(event, callback));
    });
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
    this.notifyStatus(false);
  }

  on<K extends keyof EventMap>(event: K, listener: Listener<K>) {
    const callbacks = this.listeners.get(event) || new Set();
    callbacks.add(listener as (payload: unknown) => void);
    this.listeners.set(event, callbacks);
    const callback = listener as (...args: any[]) => void;
    this.socket?.on(event as any, callback);
    return () => {
      callbacks.delete(listener as (payload: unknown) => void);
      this.socket?.off(event as any, callback);
    };
  }

  onStatus(listener: (connected: boolean) => void) {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  setAvailability(value: PresencePayload['availability']) {
    this.socket?.emit('availability:set', value);
  }

  joinWorkspace(organizationId?: string) {
    if (this.workspaceOrganizationId && this.workspaceOrganizationId !== organizationId) {
      this.socket?.emit('workspace:leave', this.workspaceOrganizationId);
    }
    this.workspaceOrganizationId = organizationId;
    if (organizationId) this.socket?.emit('workspace:join', organizationId);
  }

  private notifyStatus(connected: boolean) {
    this.statusListeners.forEach((listener) => listener(connected));
  }
}

export const realtime = new RealtimeClient();
