import { useRealtime } from '../realtimeContext';

export function RealtimeConnectionStatus() {
  const { connected } = useRealtime();
  return <span className={`realtime-status ${connected ? 'connected' : 'disconnected'}`} title={connected ? 'Live updates connected' : 'Live updates reconnecting'}><span className="realtime-dot" /> {connected ? 'Live updates' : 'Reconnecting'}</span>;
}
