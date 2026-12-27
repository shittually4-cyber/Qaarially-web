import { useMemo, useState } from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { AppSection, NotificationCategory } from '../../types';
import { useInstitute } from '../../context/InstituteContext';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  audience: AppSection;
}

const CATEGORIES: Array<'All' | NotificationCategory> = [
  'All',
  'Admission',
  'Class',
  'Attendance',
  'Assessment',
  'Progress',
  'Payment',
  'Announcement',
];

export function NotificationDrawer({ open, onClose, audience }: NotificationDrawerProps) {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useInstitute();
  const [filter, setFilter] = useState<'All' | NotificationCategory>('All');

  const items = useMemo(() => {
    return notifications
      .filter((n) => n.audience.includes(audience))
      .filter((n) => (filter === 'All' ? true : n.category === filter));
  }, [notifications, audience, filter]);

  const unreadCount = notifications.filter((n) => n.audience.includes(audience) && !n.read).length;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print" role="dialog" aria-modal="true" aria-label="Notifications">
      <div className="fixed inset-0 bg-royal-950/40" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl">
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-royal-800" />
            <div>
              <h2 className="text-sm font-semibold text-[#0F1E36]">Notifications</h2>
              <p className="text-xs text-slate-500">
                {unreadCount} unread in this section
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(audience)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-royal-800 hover:bg-royal-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 cursor-pointer"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-6 py-3 border-b border-slate-100 overflow-x-auto">
          <div className="flex items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === cat
                    ? 'bg-royal-800 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700">No notifications here</p>
              <p className="mt-1 text-xs text-slate-500">
                Try selecting a different category filter above.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => markNotificationRead(item.id)}
                className={`w-full text-left px-6 py-4 transition-colors hover:bg-slate-50 cursor-pointer ${
                  item.read ? 'bg-white' : 'bg-royal-50/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-medium text-royal-800">{item.category}</span>
                  <span>
                    {item.timestamp}
                    {!item.read ? ' · Unread' : ''}
                  </span>
                </div>
                <p className={`mt-1 text-sm ${item.read ? 'font-medium text-slate-800' : 'font-semibold text-[#0F1E36]'}`}>
                  {item.title}
                </p>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{item.message}</p>
              </button>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
