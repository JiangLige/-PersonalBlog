'use client';

import DashboardOverview from '@/components/DashboardOverview';
import AdminLayout from '@/components/AdminLayout';

/** 管理员后台概览页面 */
export default function AdminDashboardPage() {
  return (
    <AdminLayout>
      <DashboardOverview />
    </AdminLayout>
  );
}
