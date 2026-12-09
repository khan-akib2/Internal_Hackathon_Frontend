'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PanelLeft,
  PanelLeftClose,
  X,
  LogOut,
  LayoutDashboard,
  Users,
  Star,
  Trophy,
  BarChart3,
  SlidersHorizontal
} from 'lucide-react';
import Logo from '@/components/Logo';

export const ADMIN_NAV = [
  { href: '/admin',          label: 'Overview',         icon: LayoutDashboard },
  { href: '/admin/teams',    label: 'Teams',            icon: Users },
  { href: '/admin/judges',   label: 'Judges',           icon: Star },
  { href: '/admin/results',  label: 'Results',          icon: Trophy },
  { href: '/admin/settings', label: 'Scoring & Awards', icon: SlidersHorizontal },
  { href: '/leaderboard',    label: 'Leaderboard',      icon: BarChart3 }
];

function SidebarContent({
  navItems,
  sidebarExtra,
  user,
  roleLabel,
  onLogout,
  homeHref,
  pathname,
  onNavigate,
  onClose,
  isMobile = false
}) {
  return (
    <div className="flex flex-col h-full w-[252px]" style={{ background: 'var(--surface)' }}>
      {/* Brand header */}
      <div
        className="flex items-center justify-between px-4 h-[57px] shrink-0"
        style={{ borderBottom: '1px solid var(--line)' }}
      >
        <Logo size="sm" showText href={homeHref} />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar"
          className="btn-ghost"
          style={{ padding: '6px', border: 'none', color: 'var(--cream-35)' }}
        >
          {isMobile ? <X size={15} strokeWidth={1.5} /> : <PanelLeftClose size={15} strokeWidth={1.5} />}
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.active !== undefined
                ? item.active
                : item.href === '/admin'
                  ? pathname === '/admin'
                  : item.href && pathname.startsWith(item.href);

            const content = (
              <div
                className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer"
                style={
                  isActive
                    ? {
                        background: 'var(--card)',
                        color: 'var(--cream)',
                        border: '1px solid var(--line-md)',
                        fontWeight: 500
                      }
                    : {
                        background: 'transparent',
                        color: 'var(--cream-60)',
                        border: '1px solid transparent',
                        fontWeight: 400
                      }
                }
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    size={15}
                    strokeWidth={1.5}
                    style={{ color: isActive ? 'var(--accent)' : 'var(--cream-35)', flexShrink: 0 }}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge !== null && (
                  <span className="tag shrink-0">{item.badge}</span>
                )}
              </div>
            );

            if (item.onClick) {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    item.onClick();
                    onNavigate?.();
                  }}
                  className="w-full text-left"
                >
                  {content}
                </button>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => onNavigate?.()}
                style={{ textDecoration: 'none', display: 'block' }}
              >
                {content}
              </Link>
            );
          })}
        </nav>

        {sidebarExtra && (
          <div className="pt-3" style={{ borderTop: '1px solid var(--line)' }}>
            {typeof sidebarExtra === 'function' ? sidebarExtra(onNavigate) : sidebarExtra}
          </div>
        )}
      </div>

      {/* User & Sign out */}
      <div className="p-3 shrink-0" style={{ borderTop: '1px solid var(--line)' }}>
        <div
          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl"
          style={{ background: 'var(--card)', border: '1px solid var(--line)' }}
        >
          <div className="min-w-0">
            <p className="text-xs font-medium truncate" style={{ color: 'var(--cream)' }}>
              {user?.name || roleLabel}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--cream-35)' }}>
              {roleLabel}
            </p>
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="btn-ghost shrink-0"
              style={{ padding: '6px 8px', border: 'none', color: 'var(--cream-60)' }}
            >
              <LogOut size={14} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SidebarShell({
  navItems = [],
  sidebarExtra = null,
  user = null,
  roleLabel = 'Portal',
  onLogout,
  homeHref = '/',
  title,
  subtitle,
  headerLeft,
  headerRight,
  children
}) {
  const pathname = usePathname();
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const toggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setDesktopOpen((o) => !o);
    } else {
      setMobileOpen((o) => !o);
    }
  };

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg)' }}>
      {/* Desktop collapsible sidebar */}
      <aside
        className="hidden lg:flex flex-col shrink-0 sticky top-0 h-screen overflow-hidden transition-[width] duration-200 ease-out"
        style={{
          width: desktopOpen ? '252px' : '0px',
          borderRight: desktopOpen ? '1px solid var(--line)' : 'none',
          background: 'var(--surface)'
        }}
      >
        <SidebarContent
          navItems={navItems}
          sidebarExtra={sidebarExtra}
          user={user}
          roleLabel={roleLabel}
          onLogout={onLogout}
          homeHref={homeHref}
          pathname={pathname}
          onClose={() => setDesktopOpen(false)}
        />
      </aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden flex"
            style={{ background: 'rgba(6,6,6,0.78)', backdropFilter: 'blur(4px)' }}
            onClick={(e) => e.target === e.currentTarget && setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="h-full"
              style={{ borderRight: '1px solid var(--line-md)' }}
            >
              <SidebarContent
                navItems={navItems}
                sidebarExtra={sidebarExtra}
                user={user}
                roleLabel={roleLabel}
                onLogout={onLogout}
                homeHref={homeHref}
                pathname={pathname}
                onNavigate={() => setMobileOpen(false)}
                onClose={() => setMobileOpen(false)}
                isMobile
              />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <header
          className="sticky top-0 z-30 px-4 sm:px-6 h-[57px] flex items-center justify-between gap-3 shrink-0"
          style={{ background: 'var(--surface)', borderBottom: '1px solid var(--line)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
              className="btn-ghost shrink-0"
              style={{ padding: '7px 9px', borderColor: 'var(--line)' }}
            >
              <PanelLeft size={15} strokeWidth={1.5} />
            </button>

            {headerLeft}

            {(title || subtitle) && (
              <div className="min-w-0">
                {title && (
                  <p className="text-sm font-semibold truncate" style={{ color: 'var(--cream)', letterSpacing: '-0.01em' }}>
                    {title}
                  </p>
                )}
                {subtitle && (
                  <p className="text-xs truncate" style={{ color: 'var(--cream-35)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
            )}
          </div>

          {headerRight && (
            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
            </div>
          )}
        </header>

        <main className="flex-1 min-w-0 flex flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}
