import { useState } from 'react';
import {
  Bell,
  Compass,
  LogOut,
  Menu,
  MessageSquare,
  Newspaper,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { NavTab, PublicProfile } from '../types/peoplehub';
import { BRAND_ASSETS } from '../utils/media';
import { Avatar } from './Avatar';

interface AppShellProps {
  currentUser: PublicProfile;
  isAdmin: boolean;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  unreadNotifications: number;
  pendingRequestsCount: number;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export function AppShell({
  currentUser,
  isAdmin,
  activeTab,
  onSelectTab,
  unreadNotifications,
  pendingRequestsCount,
  searchQuery,
  onSearchChange,
  onSignOut,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
    adminOnly?: boolean;
  }> = [
    { id: 'feed', label: 'News Feed', icon: Newspaper },
    { id: 'friends', label: 'Friends', icon: Users, badgeCount: pendingRequestsCount },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'videos', label: 'Videos', icon: Video },
    { id: 'communities', label: 'Groups & Pages', icon: Compass },
    { id: 'marketplace', label: 'Marketplace', icon: ShoppingBag },
    { id: 'notifications', label: 'Notifications', icon: Bell, badgeCount: unreadNotifications },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'ecosystem', label: 'Creator & Ads Hub', icon: Sparkles },
    ...(isAdmin ? [{ id: 'admin' as NavTab, label: 'Admin Dashboard', icon: Shield, adminOnly: true }] : []),
  ];

  function handleNav(tab: NavTab) {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar: Clean 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('feed')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src={BRAND_ASSETS.emblem}
            alt="PeopleHub"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-slate-200"
          />
          <span className="font-display text-lg font-bold tracking-tight text-purple-950">
            PeopleHub
          </span>
        </button>

        {/* Zone 2: Global Search */}
        <div className="flex-1 max-w-md hidden sm:block">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search posts, people, groups, marketplace..."
              className="w-full h-9 pl-9 pr-4 rounded-xl bg-slate-100 border border-transparent focus:bg-white focus:border-teal-500 focus:outline-none text-sm text-slate-900 placeholder:text-slate-500"
            />
          </div>
        </div>

        {/* Zone 3: Single Account Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('profile')}
            className="flex items-center gap-2.5 py-1 px-2 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Avatar name={currentUser.displayName} src={currentUser.avatarUrl} size="xs" />
            <span className="hidden md:inline text-sm font-medium text-slate-800 max-w-[130px] truncate whitespace-nowrap">
              {currentUser.displayName}
            </span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Open menu"
            className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-14 bottom-16 z-40 bg-white border-b border-slate-200 overflow-y-auto p-4 space-y-2">
          <div className="pb-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search PeopleHub..."
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-purple-900 text-white'
                    : item.adminOnly
                      ? 'text-purple-900 bg-purple-50 hover:bg-purple-100'
                      : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badgeCount && item.badgeCount > 0 ? (
                  <span className="font-mono tabular-nums text-xs font-semibold text-teal-500">
                    {item.badgeCount}
                  </span>
                ) : null}
              </button>
            );
          })}
          <div className="pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Responsive Workspace */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 pb-24 lg:pb-8 flex gap-6 items-start">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:flex flex-col w-60 shrink-0 sticky top-20 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full min-h-[42px] px-3.5 rounded-xl flex items-center justify-between text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-purple-900 text-white shadow-sm'
                    : item.adminOnly
                      ? 'text-purple-900 hover:bg-purple-50'
                      : 'text-slate-700 hover:bg-white hover:text-purple-950'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-300' : ''}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badgeCount && item.badgeCount > 0 ? (
                  <span
                    className={`font-mono tabular-nums text-xs font-semibold ${
                      active ? 'text-teal-300' : 'text-teal-700'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                ) : null}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-200 px-3.5 text-xs text-slate-500">
            <p className="font-medium text-slate-700 truncate">{currentUser.displayName}</p>
            <p className="truncate">@{currentUser.handle}</p>
          </div>
        </aside>

        {/* Active Page Content */}
        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {/* Mobile Bottom Thumb Navigation (<= 15% mobile sticky cap, >= 44px touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center"
      >
        {[
          { id: 'feed' as NavTab, label: 'Feed', icon: Newspaper },
          { id: 'friends' as NavTab, label: 'Friends', icon: Users, count: pendingRequestsCount },
          { id: 'messages' as NavTab, label: 'Chats', icon: MessageSquare },
          { id: 'videos' as NavTab, label: 'Videos', icon: Video },
          { id: 'marketplace' as NavTab, label: 'Shop', icon: ShoppingBag },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer relative ${
                active ? 'text-purple-900' : 'text-slate-500'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-teal-600' : ''}`} />
              <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
              {item.count && item.count > 0 ? (
                <span className="absolute top-1.5 right-3 text-[10px] font-mono font-bold text-teal-700">
                  {item.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
