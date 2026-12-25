'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Compass } from 'lucide-react';

export function Navbar() {
  const broker = usePathname()?.startsWith('/broker');
  return (
    <header className="masthead sticky top-0 z-30 bg-white">
      <div className="container-width flex items-center">
        <Link href="/" className="brand flex items-center">
          <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
            <path fill="#154c4e" d="M2 36V16L18 5v31h-5V15l-6 4v17z"/>
            <path fill="#bc683c" d="M21 36V2l16 11v23h-5V16l-6-4v24z"/>
          </svg>
          HomeMatch
        </Link>
        <span className="agency">Oakline Realty</span>
        <nav className="ml-auto flex" aria-label="Main navigation">
          <Link href="/" aria-current={!broker ? 'page' : undefined}>
            <Compass />Discover Homes
          </Link>
          <Link href="/broker" aria-current={broker ? 'page' : undefined}>
            <LayoutDashboard />Broker Dashboard
          </Link>
        </nav>
        <span className="demo-label">Demo workspace</span>
      </div>
    </header>
  );
}
