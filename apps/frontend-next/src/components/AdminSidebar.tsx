'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, PenLine, FolderOpen, Settings } from 'lucide-react';
import '../styles/blog-dashboard.css';

const navItems = [
  { key: 'dashboard', label: '概览', href: '/admin/dashboard', icon: LayoutDashboard },
  { key: 'write', label: '写文章', href: '/admin/write', icon: PenLine },
  { key: 'categories', label: '分类', href: '/admin/categories', icon: FolderOpen },
  { key: 'settings', label: '设置', href: '/admin/settings', icon: Settings },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="admin-sidebar">
      <div className="sidebar-brand">
        <Link href="/home" style={{ textDecoration: 'none', color: 'inherit', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <img src="/Logo.png" alt="BlogHub" className="sidebar-logo" />
          <span className="sidebar-title">BlogHub</span>
        </Link>
      </div>
      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.key === 'dashboard' && pathname === '/admin');
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`sidebar-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
