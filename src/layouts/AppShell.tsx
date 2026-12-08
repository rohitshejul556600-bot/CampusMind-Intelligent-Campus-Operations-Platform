import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, Menu, PlusCircle, RefreshCw, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type { ActiveView, OperationalNotification } from '../types/campus';

interface NavItem {
  id: ActiveView;
  index: string;
  shortLabel: string;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', index: '01', shortLabel: 'Overview', label: 'Overview' },
  { id: 'report', index: '02', shortLabel: 'Report', label: 'Report Issue' },
  { id: 'issues', index: '03', shortLabel: 'Issues', label: 'Issue Management' },
  { id: 'departments', index: '04', shortLabel: 'Teams', label: 'Department Operations' },
  { id: 'analytics', index: '05', shortLabel: 'Analytics', label: 'Campus Analytics' },
  { id: 'intelligence', index: '06', shortLabel: 'AI Intel', label: 'AI Intelligence' },
  { id: 'settings', index: '07', shortLabel: 'Settings', label: 'Settings' },
];

interface AppShellProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onRefresh: () => void;
  refreshing: boolean;
  notifications: OperationalNotification[];
  onDismissNotification: (id: string) => void;
  onInspectIssueById?: (issueId: string) => void;
  children: ReactNode;
}

export function AppShell({
  activeView,
  onNavigate,
  onRefresh,
  refreshing,
  notifications,
  onDismissNotification,
  onInspectIssueById,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const notifButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
  }, []);

  useFocusTrap({
    active: mobileMenuOpen,
    containerRef: mobileDrawerRef,
    onClose: closeMobileMenu,
    restoreFocusRef: mobileTriggerRef,
    lockScroll: true,
  });

  useEffect(() => {
    if (!notifOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        notifButtonRef.current?.focus();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, [notifOpen]);

  const activeItem = NAV_ITEMS.find((item) => item.id === activeView) ?? NAV_ITEMS[0];
  const unreadNotifs = notifications.filter((n) => !n.read);

  return (
    <div className="min-h-screen campus-backdrop text-[#161816] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 blueprint-btn-primary px-4 py-2 font-mono-data text-[11px] uppercase tracking-[0.1em]"
      >
        Skip to main content
      </a>
      <div className="sr-only" aria-live="polite">
        Active workspace section: {activeItem.label}
      </div>

      {/* Technical Top Bar */}
      <header className="sticky top-0 z-40 blueprint-rail bg-[#F7F7F5]/95 backdrop-blur-xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-6">
          {/* Left Zone: 32x32 Forest Green square mark + wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              ref={mobileTriggerRef}
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Open navigation menu"
              className="lg:hidden blueprint-btn p-1.5 cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#1A3C2B]"
            >
              <span
                className="w-8 h-8 bg-[#1A3C2B] text-[#FFFFFF] flex items-center justify-center shrink-0 rounded-none"
                aria-hidden="true"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <rect x="2" y="2" width="5" height="5" stroke="currentColor" strokeWidth="1.5" />
                  <rect x="9" y="2" width="5" height="5" fill="currentColor" />
                  <rect x="2" y="9" width="5" height="5" fill="currentColor" />
                  <rect x="9" y="9" width="5" height="5" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </span>
              <span className="font-display text-base font-bold tracking-tight text-[#1A3C2B]">
                CampusMind
              </span>
            </button>
          </div>

          {/* Center Zone: Indexed JetBrains Mono Nav Links */}
          <nav
            className="hidden lg:flex items-center gap-5 min-w-0"
            aria-label="Primary modules"
          >
            {NAV_ITEMS.map(({ id, index, shortLabel, label }) => {
              const isActive = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={label}
                  onClick={() => onNavigate(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`font-mono-data text-[10px] uppercase tracking-[0.1em] py-1.5 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[#1A3C2B] text-[#1A3C2B] font-semibold'
                      : 'border-transparent text-[#4A4A46] hover:text-[#1A3C2B] hover:border-[#3A3A38]/40'
                  }`}
                >
                  {index}. {shortLabel}
                </button>
              );
            })}
          </nav>

          {/* Right Zone: Ghost button + Alerts + Solid Forest Green CTA */}
          <div ref={notifContainerRef} className="flex items-center gap-2.5 shrink-0 relative">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              aria-label="Refresh workspace data"
              className="blueprint-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.1em] cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              ref={notifButtonRef}
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-expanded={notifOpen}
              aria-haspopup="true"
              aria-controls="notifications-popover"
              aria-label={`Operational notifications (${unreadNotifs.length} unread)`}
              className="blueprint-btn relative inline-flex items-center gap-1.5 px-2.5 py-1.5 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              {unreadNotifs.length > 0 && (
                <span className="font-mono-data text-[10px] font-semibold text-[#1A3C2B]">
                  {unreadNotifs.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="blueprint-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Report Issue</span>
            </button>

            {notifOpen && (
              <section
                id="notifications-popover"
                aria-label="Operational Notifications"
                className="absolute right-0 top-11 z-40 w-80 sm:w-96 bg-[#F7F7F5] border border-[#3A3A38]/30 rounded-[2px] p-4 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#3A3A38]/20 pb-2">
                  <span className="font-mono-data text-[10px] uppercase tracking-[0.1em] font-semibold text-[#1A3C2B]">
                    Operational Alerts ({unreadNotifs.length} unread)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      notifButtonRef.current?.focus();
                    }}
                    className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46] hover:text-[#1A3C2B] cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {notifications.length === 0 ? (
                  <p className="font-mono-data text-xs text-[#4A4A46] py-3">
                    No notifications logged.
                  </p>
                ) : (
                  <ul className="space-y-2 max-h-72 overflow-y-auto">
                    {notifications.slice(0, 8).map((n) => (
                      <li
                        key={n.id}
                        className={`rounded-[2px] p-2.5 text-xs border ${
                          n.read
                            ? 'bg-[#F7F7F5] border-[#3A3A38]/15 text-[#4A4A46]'
                            : 'bg-[#FFFFFF] border-[#1A3C2B]/40 text-[#161816]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              onInspectIssueById?.(n.issueId);
                            }}
                            className="font-semibold text-left hover:text-[#1A3C2B] underline-offset-2 hover:underline cursor-pointer"
                          >
                            {n.title}
                          </button>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => onDismissNotification(n.id)}
                              className="font-mono-data text-[10px] uppercase tracking-[0.08em] font-semibold text-[#1A3C2B] hover:underline shrink-0 cursor-pointer"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                        <p className="mt-1 leading-relaxed text-[#4A4A46]">{n.message}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#161816]/40"
          />
          <div
            ref={mobileDrawerRef}
            className="relative z-10 w-72 max-w-[85vw] h-full bg-[#F7F7F5] border-r border-[#3A3A38]/30 p-5 flex flex-col justify-between"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#3A3A38]/20 pb-3">
                <span className="font-display font-bold text-base text-[#1A3C2B]">CampusMind</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="blueprint-btn p-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <nav className="space-y-1" aria-label="Mobile modules">
                {NAV_ITEMS.map(({ id, index, label }) => {
                  const isActive = activeView === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => {
                        onNavigate(id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 border text-left font-mono-data text-[11px] uppercase tracking-[0.08em] cursor-pointer rounded-[2px] ${
                        isActive
                          ? 'bg-[#1A3C2B] border-[#1A3C2B] text-[#F7F7F5] font-semibold'
                          : 'bg-[#FFFFFF] border-[#3A3A38]/15 text-[#161816] hover:border-[#1A3C2B]'
                      }`}
                    >
                      <span>{index}. {label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="border border-[#3A3A38]/20 bg-[#FFFFFF] p-3 font-mono-data text-[10px] text-[#4A4A46] leading-relaxed">
              OPEN DEMO ACCESS ENABLED WITHOUT LOGIN. SAMPLE RECORDS ARE LABELED SEPARATELY FROM USER SUBMISSIONS.
            </div>
          </div>
        </div>
      )}

      {/* Active Section Banner & Workspace */}
      <div className="border-b border-[#3A3A38]/20 bg-[#F7F7F5]/85">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-[#4A4A46]">
              CAMPUSMIND // {activeItem.index} · {activeItem.label}
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight leading-[1.05] text-[#1A3C2B] mt-1">
              {activeItem.label}
            </h1>
          </div>
          <span className="font-mono-data text-[10px] uppercase tracking-[0.1em] text-[#4A4A46] whitespace-nowrap">
            OPEN OPERATIONS WORKSPACE
          </span>
        </div>
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-12 max-w-[1440px] w-full mx-auto focus:outline-none"
      >
        {children}
      </main>

      <footer className="border-t border-[#3A3A38]/20 bg-[#F7F7F5]/95">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono-data text-[10px] uppercase tracking-[0.08em] text-[#4A4A46]">
          <span>CampusMind // Open Campus Operations &amp; Triage</span>
          <span>Firestore Enterprise · Human-Verified Workflows</span>
        </div>
      </footer>
    </div>
  );
}
