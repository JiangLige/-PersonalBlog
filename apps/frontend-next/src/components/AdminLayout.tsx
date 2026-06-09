'use client';

import React from 'react';
import AdminSidebar from './AdminSidebar';
import '../styles/admin-layout.css';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-layout">
      <AdminSidebar />
      <main className="admin-main">{children}</main>
    </div>
  );
}
