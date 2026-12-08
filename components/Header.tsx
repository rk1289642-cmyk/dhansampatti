'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ThemeToggle from './ThemeToggle';
import BrandLogo from './BrandLogo';
import UserAvatar from './UserAvatar';
import type { UserRole } from './lead-types';

interface HeaderProps {
  role: UserRole;
  userName: string;
  userId?: string;
  avatarVersion?: number | null;
}

type OpenMenu = 'users' | 'leads' | 'comments' | 'profile' | null;

export default function Header({ role, userName, userId, avatarVersion }: HeaderProps) {
  const router = useRouter();
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setLogoutConfirm(false);
        setDrawerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    if (!logoutConfirm) return;
    function h(e: MouseEvent) {
      if (confirmRef.current && !confirmRef.current.contains(e.target as Node)) {
        setLogoutConfirm(false);
      }
    }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [logoutConfirm]);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawerOpen]);

  async function confirmLogout() {
    setLoggingOut(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const base =
    role === 'admin'
      ? '/dashboard/admin'
      : role === 'user'
        ? '/dashboard/user'
        : role === 'sub_dsa'
          ? '/dashboard/sub-dsa'
          : '/dashboard/cp';

  const roleLabel =
    role === 'admin'
      ? 'Admin'
      : role === 'user'
        ? 'User'
        : role === 'sub_dsa'
          ? 'Sub-DSA'
          : 'Channel Partner';

  const usersItems =
    role === 'admin'
      ? [
          { label: 'Users', href: '/dashboard/admin/users' },
          { label: 'Channel Partners', href: '/dashboard/admin/channel-partners' },
          { label: 'Sub-DSAs', href: '/dashboard/admin/sub-dsas' },
        ]
      : role === 'user'
        ? [{ label: 'Channel Partners', href: '/dashboard/user/users' }]
        : role === 'channel_partner'
          ? [{ label: 'Users', href: '/dashboard/cp/users' }]
          : [];

  const leadsItems =
    role === 'channel_partner'
      ? [
          { label: 'All Leads', href: `${base}/leads` },
          { label: 'Scheduled Leads', href: `${base}/scheduled-leads` },
        ]
      : [
          { label: 'All Leads', href: `${base}/leads` },
          { label: 'My Leads', href: `${base}/my-leads` },
          { label: 'Scheduled Leads', href: `${base}/scheduled-leads` },
        ];

  const commentsItems = [
    { label: 'All Comments', href: `${base}/all-comments` },
    { label: 'My Comments', href: `${base}/my-comments` },
  ];

  return (
    <>
      <header className="crm-header">
        <div className="crm-header-inner" ref={navRef}>
          <Link href={base} className="brand-link" onClick={() => setOpenMenu(null)}>
            <div className="brand-mark">
              <BrandLogo size={18} />
            </div>
            <span className="brand-name">Dhansampatti</span>
            <span className="brand-tag">{roleLabel}</span>
          </Link>

          <div className="header-right">
            <nav className="desktop-nav">
              {usersItems.length > 0 && (
                <div className="nav-item-wrap">
                  <button
                    type="button"
                    className={`nav-btn${openMenu === 'users' ? ' active' : ''}`}
                    onClick={() => setOpenMenu((m) => (m === 'users' ? null : 'users'))}
                  >
                    Users
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><polyline points="6 9 12 15 18 9" /></svg>
                  </button>
                  {openMenu === 'users' && (
                    <div className="dropdown-menu left">
                      {usersItems.map((item) => (
                        <Link key={item.href} href={item.href} className="dropdown-item" onClick={() => setOpenMenu(null)}>
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="nav-item-wrap">
                <button
                  type="button"
                  className={`nav-btn${openMenu === 'leads' ? ' active' : ''}`}
                  onClick={() => setOpenMenu((m) => (m === 'leads' ? null : 'leads'))}
                >
                  Leads
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><polyline points="6 9 12 15 18 9" /></svg>
                </button>
                {openMenu === 'leads' && (
                  <div className="dropdown-menu left">
                    {leadsItems.map((item) => (
                      <Link key={item.href} href={item.href} className="dropdown-item" onClick={() => setOpenMenu(null)}>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="nav-item-wrap">
                <button
                  type="button"
                  className={`nav-btn${openMenu === 'comments' ? ' active' : ''}`}
                  onClick={() => setOpenMenu((m) => (m === 'comments' ? null : 'comments'))}
                >
                  Comments
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><polyline points="6 9 12 15 18 9" /></svg>
                </button>
                {openMenu === 'comments' && (
                  <div className="dropdown-menu left">
                    {commentsItems.map((item) => (
                      <Link key={item.href} href={item.href} className="dropdown-item" onClick={() => setOpenMenu(null)}>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </nav>

            <ThemeToggle />

            <div className="nav-item-wrap">
              <button
                type="button"
                className="avatar-btn"
                onClick={() => setOpenMenu((m) => (m === 'profile' ? null : 'profile'))}
                aria-label="Profile menu"
              >
                <UserAvatar userId={userId} name={userName} avatarVersion={avatarVersion} size={32} />
              </button>
              {openMenu === 'profile' && (
                <div className="dropdown-menu">
                  <div className="dropdown-header">
                    <strong>{userName}</strong>
                    <span>{roleLabel}</span>
                  </div>
                  <Link href={`${base}/profile`} className="dropdown-item" onClick={() => setOpenMenu(null)}>
                    Profile
                  </Link>
                  <button
                    type="button"
                    className="dropdown-item danger"
                    onClick={() => {
                      setOpenMenu(null);
                      setLogoutConfirm(true);
                    }}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="hamburger-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <span /><span /><span />
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div className="drawer-overlay" onClick={() => setDrawerOpen(false)}>
          <nav className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="avatar-btn" style={{ cursor: 'default' }}>
                  <UserAvatar userId={userId} name={userName} avatarVersion={avatarVersion} size={32} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{userName}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{roleLabel}</div>
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setDrawerOpen(false)} aria-label="Close">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <div className="drawer-links">
              <Link href={base} className="drawer-link" onClick={() => setDrawerOpen(false)}>Dashboard</Link>

              {usersItems.length > 0 && (
                <>
                  <div className="drawer-section">Users</div>
                  {usersItems.map((item) => (
                    <Link key={item.href} href={item.href} className="drawer-link" onClick={() => setDrawerOpen(false)}>
                      {item.label}
                    </Link>
                  ))}
                </>
              )}

              <div className="drawer-section">Leads</div>
              {leadsItems.map((item) => (
                <Link key={item.href} href={item.href} className="drawer-link" onClick={() => setDrawerOpen(false)}>
                  {item.label}
                </Link>
              ))}

              <div className="drawer-section">Comments</div>
              {commentsItems.map((item) => (
                <Link key={item.href} href={item.href} className="drawer-link" onClick={() => setDrawerOpen(false)}>
                  {item.label}
                </Link>
              ))}

              <div className="drawer-section">Account</div>
              <Link href={`${base}/profile`} className="drawer-link" onClick={() => setDrawerOpen(false)}>Profile</Link>
            </div>
            <div className="drawer-footer">
              <button
                type="button"
                className="btn btn-danger-soft"
                style={{ width: '100%' }}
                onClick={() => {
                  setDrawerOpen(false);
                  setLogoutConfirm(true);
                }}
              >
                Logout
              </button>
            </div>
          </nav>
        </div>
      )}

      {logoutConfirm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel" style={{ width: 360 }} ref={confirmRef}>
            <div className="modal-header">
              <h3 className="modal-title">Confirm Logout</h3>
            </div>
            <div className="modal-body">
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.84375rem' }}>
                Are you sure you want to log out of your account?
              </p>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLogoutConfirm(false)} disabled={loggingOut}>
                  Cancel
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={confirmLogout} disabled={loggingOut}>
                  {loggingOut ? <span className="spinner" /> : 'Logout'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
