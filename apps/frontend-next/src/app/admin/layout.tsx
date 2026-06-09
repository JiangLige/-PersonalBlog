'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { userData, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      router.replace(`/login?from=${encodeURIComponent(pathname)}`);
      return;
    }
    
    // 检查用户角色是否为管理员
    if (userData?.role !== 'admin') {
      router.replace('/home');
    }
  }, [router, pathname, userData, loading]);

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        height: '100vh', 
        alignItems: 'center', 
        justifyContent: 'center', 
        background: '#f5f5f7', 
        color: '#86868b', 
        fontFamily: 'system-ui, sans-serif' 
      }}>
        正在验证权限...
      </div>
    );
  }

  if (userData?.role !== 'admin') {
    return (
      <div style={{ 
        display: 'flex', 
        height: '100vh', 
        alignItems: 'center', 
        justifyContent: 'center', 
        background: '#f5f5f7', 
        color: '#86868b', 
        fontFamily: 'system-ui, sans-serif',
        flexDirection: 'column',
        gap: '1rem'
      }}>
        <div style={{ fontSize: '2rem' }}>🔒</div>
        <div>您没有权限访问此页面</div>
        <button 
          onClick={() => router.push('/home')}
          style={{
            padding: '10px 24px',
            background: '#7c3aed',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          返回首页
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
