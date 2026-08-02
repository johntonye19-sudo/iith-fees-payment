'use client';

/**
 * @file components/Header.tsx
 * @description IITH branded portal header with navigation and user menu.
 */

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { LogOut, User, FileText, LayoutDashboard, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { tokenStorage } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isLoggedIn, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-brand-navy text-white shadow-md">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        {/* Logo + Institution Name */}
        <Link href="/" className="flex items-center gap-3 hover:opacity-90">
          <div className="relative h-10 w-10 overflow-hidden rounded-full bg-white p-1">
            {/* Fallback text logo if image not available */}
            <span className="flex h-full w-full items-center justify-center text-xs font-bold text-brand-navy">
              IITH
            </span>
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-bold leading-tight">IITH Yenagoa</p>
            <p className="text-xs text-blue-200">Fees Payment Portal</p>
          </div>
        </Link>

        {/* Desktop Nav */}
        {isLoggedIn && (
          <nav className="hidden items-center gap-6 md:flex">
            <Link
              href="/dashboard"
              className="flex items-center gap-1.5 text-sm text-blue-100 hover:text-white"
            >
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </Link>
            <Link
              href="/invoices"
              className="flex items-center gap-1.5 text-sm text-blue-100 hover:text-white"
            >
              <FileText className="h-4 w-4" />
              Invoices
            </Link>
            <Link
              href="/profile"
              className="flex items-center gap-1.5 text-sm text-blue-100 hover:text-white"
            >
              <User className="h-4 w-4" />
              Profile
            </Link>
          </nav>
        )}

        {/* User menu */}
        <div className="flex items-center gap-3">
          {isLoggedIn ? (
            <div className="flex items-center gap-2">
              <span className="hidden text-xs text-blue-200 sm:block">
                {user?.email}
              </span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-md border border-blue-400/30 px-3 py-1.5 text-sm text-white hover:bg-white/10"
                aria-label="Log out"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-md bg-brand-gold px-4 py-1.5 text-sm font-semibold text-white hover:bg-yellow-600"
            >
              Sign In
            </Link>
          )}

          {/* Mobile menu toggle */}
          <button
            className="rounded-md p-1 md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Dropdown */}
      {mobileOpen && isLoggedIn && (
        <div className="border-t border-blue-700 bg-brand-navy px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-3">
            {[
              { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { href: '/invoices', label: 'Invoices', icon: FileText },
              { href: '/profile', label: 'Profile', icon: User },
            ].map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 text-sm text-blue-100 hover:text-white"
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
