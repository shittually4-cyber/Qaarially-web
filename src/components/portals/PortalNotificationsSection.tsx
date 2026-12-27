import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import type { PortalNotificationItem } from '../../types/stage9';
import { fetchPortalNotifications, markPortalNotificationRead } from '../../utils/stage9Api';

export function PortalNotificationsSection({ token }: { token: string }) {
  const [items, setItems] = useState<PortalNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const res = await fetchPortalNotifications(token);
    if (res.ok) {
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    }
    setLoaded(true);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (id: string) => {
    const res = await markPortalNotificationRead(token, id);
    if (res.ok) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  };

  if (!loaded || items.length === 0) return null;

  return (
    <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36] flex items-center gap-2">
          <Bell className="w-4 h-4 text-royal-800" />
          Institute Announcements ({items.length})
        </h2>
        {unreadCount > 0 && (
          <span className="text-[11px] font-semibold text-gold-700">{unreadCount} unread</span>
        )}
      </div>

      <ul className="divide-y divide-slate-100">
        {items.slice(0, 6).map((item) => (
          <li key={item.id} className="py-3 space-y-1.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-royal-800">
                  {item.category} · {item.referenceCode}
                </p>
                <p className="font-semibold text-[#0F1E36] text-sm">{item.title}</p>
              </div>
              {item.read ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-800 font-medium">
                  <CheckCheck className="w-3.5 h-3.5" />
                  Read
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleMarkRead(item.id)}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-royal-900 text-white rounded hover:bg-royal-800 cursor-pointer"
                >
                  Mark as Read
                </button>
              )}
            </div>
            <p className="text-slate-600 leading-relaxed whitespace-pre-line">{item.message}</p>
            <p className="text-[10px] font-mono text-slate-400">
              {new Date(item.publishedAt).toLocaleString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
