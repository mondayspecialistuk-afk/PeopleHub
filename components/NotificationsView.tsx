import { Bell, CheckCheck, Heart, MessageCircle, MessageSquare, Shield, UserPlus } from 'lucide-react';
import { markNotificationRead } from '../services/peoplehubService';
import type { NavTab, NotificationItem } from '../types/peoplehub';
import { formatRelativeTime } from '../utils/media';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onNavigateTab: (tab: NavTab) => void;
}

export function NotificationsView({ notifications, onNavigateTab }: NotificationsViewProps) {
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  async function handleOpen(item: NotificationItem) {
    if (!item.isRead) {
      await markNotificationRead(item.id);
    }
    onNavigateTab(item.targetTab || 'feed');
  }

  async function handleMarkAllRead() {
    await Promise.all(
      notifications.filter((n) => !n.isRead).map((n) => markNotificationRead(n.id)),
    );
  }

  function renderIcon(type: NotificationItem['type']) {
    switch (type) {
      case 'friend_request':
      case 'friend_accept':
        return <UserPlus className="w-4 h-4 text-purple-800" />;
      case 'like':
        return <Heart className="w-4 h-4 text-rose-600" />;
      case 'comment':
        return <MessageCircle className="w-4 h-4 text-teal-700" />;
      case 'message':
        return <MessageSquare className="w-4 h-4 text-teal-700" />;
      case 'admin_notice':
        return <Shield className="w-4 h-4 text-amber-700" />;
      default:
        return <Bell className="w-4 h-4 text-slate-600" />;
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500">
            Activity across your friends, posts, messages, and account status.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-teal-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="p-10 text-center">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <Bell className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-900">You&apos;re all caught up</p>
          <p className="mt-1 text-xs text-slate-500">
            Friend requests, likes, comments, and private messages will appear here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleOpen(item)}
              className={`w-full p-4 sm:px-6 flex items-start gap-3.5 text-left transition-colors cursor-pointer ${
                item.isRead ? 'bg-white hover:bg-slate-50' : 'bg-purple-50/60 hover:bg-purple-50'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                {renderIcon(item.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-sm truncate ${
                      item.isRead ? 'font-medium text-slate-800' : 'font-semibold text-slate-950'
                    }`}
                  >
                    {item.title}
                  </p>
                  <span className="text-xs text-slate-400 shrink-0">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>
                {item.body && <p className="mt-0.5 text-xs text-slate-600 truncate">{item.body}</p>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
