import { useEffect, useRef, useState } from 'react';
import { useRealtime } from '../realtimeContext';

export function NotificationCenter() {
  const { notifications, dismissNotification } = useRealtime();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (container.current && !container.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  return <div className="notification-center" ref={container}>
    <button className="notification-bell" onClick={() => setOpen((current) => !current)} aria-label="Notifications" aria-expanded={open}>
      <span aria-hidden="true">🔔</span>
      {notifications.length > 0 && <span className="notification-count">{notifications.length}</span>}
    </button>
    {open && <div className="notification-panel" role="region" aria-label="Recent notifications">
      {notifications.length === 0
        ? <div className="notification-empty">No new notifications</div>
        : notifications.map((item) => <div className="notification-item" key={item.id}>
            <div className="notification-item-body">
              <strong>{item.title}</strong>
              <span className="muted">{item.message}</span>
            </div>
            <button className="notification-dismiss" onClick={() => dismissNotification(item.id)} aria-label={`Dismiss ${item.title}`}>✕</button>
          </div>)}
    </div>}
  </div>;
}
