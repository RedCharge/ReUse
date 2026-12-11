import React from 'react';
import {
  Bell,
  Compass,
  Home,
  MessageCircle,
  Plus,
  ShoppingBag,
  User,
} from 'lucide-react';
import type { MainTab, UserPublicProfile } from '../types';

interface NavigationProps {
  activeTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
  unreadMessages: number;
  unreadNotifications: number;
  profile: UserPublicProfile | null;
  isAdmin: boolean;
  onOpenWanted: () => void;
  onOpenDrop: () => void;
  onOpenAdmin: () => void;
  onOpenAuth: () => void;
  onOpenNotifications?: () => void;
  subMode?: 'wanted' | 'drop' | 'admin' | null;
  hideMobileDock?: boolean;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onChangeTab,
  unreadMessages,
  unreadNotifications,
  profile,
  isAdmin,
  onOpenWanted,
  onOpenDrop,
  onOpenAdmin,
  onOpenAuth,
  onOpenNotifications,
  subMode,
  hideMobileDock = false,
}) => {
  const mobileNavItems: Array<{
    id: MainTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'home', label: 'HOME', icon: <Home className="w-[18px] h-[18px]" /> },
    { id: 'explore', label: 'EXPLORE', icon: <Compass className="w-[18px] h-[18px]" /> },
    { id: 'sell', label: 'SELL', icon: <Plus className="w-[18px] h-[18px]" /> },
    { id: 'inbox', label: 'INBOX', icon: <MessageCircle className="w-[18px] h-[18px]" /> },
    { id: 'profile', label: 'PROFILE', icon: <User className="w-[18px] h-[18px]" /> },
  ];

  const desktopLinks: Array<{
    key: string;
    label: string;
    active: boolean;
    badge?: number;
    onClick: () => void;
  }> = [
    {
      key: 'home',
      label: 'Discover',
      active: activeTab === 'home' && !subMode,
      onClick: () => onChangeTab('home'),
    },
    {
      key: 'explore',
      label: 'Explore',
      active: activeTab === 'explore' && !subMode,
      onClick: () => onChangeTab('explore'),
    },
    {
      key: 'wanted',
      label: 'Wanted',
      active: subMode === 'wanted',
      onClick: onOpenWanted,
    },
    {
      key: 'drop',
      label: 'ReUse Drop',
      active: subMode === 'drop',
      onClick: onOpenDrop,
    },
    {
      key: 'inbox',
      label: 'Inbox',
      active: activeTab === 'inbox' && !subMode,
      badge: unreadMessages > 0 ? unreadMessages : undefined,
      onClick: () => onChangeTab('inbox'),
    },
  ];

  if (isAdmin) {
    desktopLinks.push({
      key: 'admin',
      label: 'Moderation',
      active: subMode === 'admin',
      onClick: onOpenAdmin,
    });
  }

  return (
    <>
      {/* Desktop & Tablet Editorial Top Navigation Bar (Distinct from Mobile) */}
      <header className="hidden md:block sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#ECEEF2]">
        <div className="max-w-[1380px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onChangeTab('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 group focus:outline-none"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FF6320] to-[#FF8A4C] flex items-center justify-center text-white transition-transform group-hover:scale-105 shadow-sm shadow-[#FF6320]/25">
              <ShoppingBag className="w-4 h-4 stroke-[2.4]" />
            </div>
            <span className="font-display font-extrabold text-xl tracking-tight text-[#1C1D20]">
              ReUse
            </span>
          </button>

          {/* Zone 2: Clean Editorial Text Links */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-6 lg:gap-8 overflow-x-auto no-scrollbar"
          >
            {desktopLinks.map((link) => (
              <button
                key={link.key}
                type="button"
                onClick={link.onClick}
                className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 ${
                  link.active
                    ? 'text-[#1C1D20] font-semibold'
                    : 'text-[#6B7280] hover:text-[#1C1D20]'
                }`}
              >
                <span>{link.label}</span>
                {typeof link.badge === 'number' && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FF6320] text-white text-[10px] font-bold leading-none tabular-nums">
                    {link.badge > 9 ? '9+' : link.badge}
                  </span>
                )}
                {link.active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#FF6320] rounded-full"
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Desktop Utility & Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="Open notifications"
                className="relative w-9 h-9 rounded-full bg-[#F7F7F8] hover:bg-[#ECEEF2] flex items-center justify-center text-[#1C1D20] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#FF6320] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>
            )}

            {profile ? (
              <button
                type="button"
                onClick={() => onChangeTab('profile')}
                aria-label="Open profile"
                className={`flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'profile' && !subMode
                    ? 'bg-[#FFF1EB] border border-[#FF6320]/40'
                    : 'bg-[#F7F7F8] hover:bg-[#ECEEF2] border border-transparent'
                }`}
              >
                <div className="w-7 h-7 rounded-full bg-[#1C1D20] text-white text-xs font-bold flex items-center justify-center overflow-hidden shrink-0">
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    profile.displayName.charAt(0).toUpperCase()
                  )}
                </div>
                <span className="text-xs font-semibold text-[#1C1D20] max-w-[100px] truncate hidden lg:inline">
                  {profile.displayName.split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3.5 py-1.5 rounded-full bg-[#F7F7F8] text-xs font-semibold text-[#1C1D20] hover:bg-[#ECEEF2] transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}

            <button
              type="button"
              onClick={() => onChangeTab('sell')}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all inline-flex items-center gap-1.5 shadow-sm ${
                activeTab === 'sell' && !subMode
                  ? 'bg-[#1C1D20] text-white'
                  : 'bg-[#FF6320] text-white hover:brightness-95 shadow-[#FF6320]/25'
              }`}
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Sell item</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile-Only Floating White Pill Dock matching reference UI */}
      {!hideMobileDock && (
        <div className="md:hidden fixed bottom-3 inset-x-4 z-40 pointer-events-none pb-safe">
          <nav
            aria-label="Mobile navigation"
            className="pointer-events-auto max-w-md mx-auto bg-white/96 backdrop-blur-md rounded-full px-2 py-2 shadow-[0_14px_38px_rgba(16,24,40,0.14)] border border-[#ECEEF2] flex items-center justify-between gap-1"
          >
            {mobileNavItems.map((item) => {
              const isActive = activeTab === item.id && !subMode;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  aria-label={item.label}
                  className={`relative h-11 rounded-full flex items-center justify-center transition-all duration-200 ${
                    isActive
                      ? 'bg-[#FFF1EB] pl-1.5 pr-3.5 gap-2 text-[#1C1D20] shrink-0'
                      : 'flex-1 min-w-[44px] text-[#6B7280] hover:text-[#1C1D20]'
                  }`}
                >
                  {isActive ? (
                    <>
                      <span className="w-8 h-8 rounded-full bg-[#FF6320] text-white flex items-center justify-center shadow-sm shadow-[#FF6320]/30 shrink-0">
                        {item.icon}
                      </span>
                      <span className="text-[11px] font-bold tracking-wide text-[#1C1D20] whitespace-nowrap">
                        {item.label}
                      </span>
                    </>
                  ) : (
                    <>
                      {item.icon}
                      {item.id === 'inbox' && unreadMessages > 0 && (
                        <span className="absolute top-1.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#FF6320] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {unreadMessages > 9 ? '9+' : unreadMessages}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </>
  );
};
