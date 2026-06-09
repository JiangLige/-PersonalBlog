'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/services/api';

export default function RootPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/signup');
      return;
    }

    api.validateToken()
      .then(() => {
        // 有效 token，直接进首页
        router.replace('/home');
      })
      .catch(() => {
        // token 过期或无效，清除并跳注册
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.replace('/signup');
      })
      .finally(() => setChecking(false));
  }, [router]);

  if (checking) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: '#f5f5f7', color: '#86868b', fontFamily: 'system-ui, sans-serif' }}>
        验证登录状态...
      </div>
    );
  }

  return null;
}
