import React from 'react';
import {
  Bell,
  Calendar,
  CheckCheck,
  Heart,
  Link2,
  MessageCircle,
  Star,
  Tag,
  TrendingDown,
  X,
} from 'lucide-react';
import type { AppNotification } from '../types';
import { formatRelativeTime } from '../utils/marketplaceLogic';

interface NotificationsDrawerProps {
  isOpen: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigate: (notification: AppNotification) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
}) => {
  if (!isOpen) return null;

  const getIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'message':
        return <MessageCircle className="w-4 h-4 text-[#FF6320]" />;
      case 'wanted_match':
      case 'listing_match':
        return <Link2 className="w-4 h-4 text-[#FF6320]" />;
      case 'price_drop':
        return <TrendingDown className="w-4 h-4 text-emerald-600" />;
      case 'offer':
        return <Tag className="w-4 h-4 text-[#202124]" />;
      case 'meeting_reminder':
      case 'exchange_confirmed':
        return <Calendar className="w-4 h-4 text-[#FF6320]" />;
      case 'review':
        return <Star className="w-4 h-4 text-amber-500" />;
      default:
        return <Heart className="w-4 h-4 text-[#202124]" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-[#E8EAED] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#202124]" />
            <h2 className="text-base font-bold text-[#202124]">Notifications</h2>
          </div>
          <div className="flex items-center gap-2">
            {notifications.some((n) => !n.read) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-xs font-semibold text-[#FF6320] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full hover:bg-[#F7F7F7]"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="w-10 h-10 rounded-full bg-[#F7F7F7] flex items-center justify-center text-[#202124]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F1F3F4]">
          {notifications.length === 0 ? (
            <div className="p-10 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#F7F7F7] flex items-center justify-center mx-auto mb-3 text-[#6B7280]">
                <Bell className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[#202124]">
                You are all caught up
              </p>
              <p className="text-xs text-[#6B7280] mt-1">
                Matches, price drops, offers, and chat messages appear here.
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (!n.read) onMarkRead(n.id);
                  onNavigate(n);
                  onClose();
                }}
                className={`w-full text-left px-5 py-4 flex items-start gap-3.5 hover:bg-[#F7F7F7] transition-colors ${
                  !n.read ? 'bg-[#FF6320]/[0.04]' : ''
                }`}
              >
                <div className="w-9 h-9 rounded-2xl bg-[#F7F7F7] flex items-center justify-center shrink-0 mt-0.5">
                  {getIcon(n.type)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#202124] truncate">
                      {n.title}
                    </p>
                    <span className="text-[11px] text-[#6B7280] shrink-0">
                      {formatRelativeTime(n.createdAtMs)}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B7280] mt-0.5 line-clamp-2">
                    {n.body}
                  </p>
                </div>
                {!n.read && (
                  <span className="w-2 h-2 rounded-full bg-[#FF6320] shrink-0 mt-2" />
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
