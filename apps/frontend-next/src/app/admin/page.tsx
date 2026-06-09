'use client';

import DashboardOverview from '@/components/DashboardOverview';
import AdminLayout from '@/components/AdminLayout';

/** 管理员后台首页 */
export default function AdminPage() {
  return (
    <AdminLayout>
      <DashboardOverview />
    </AdminLayout>
  );
}
