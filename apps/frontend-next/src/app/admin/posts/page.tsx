'use client';

import React, { useEffect, useState, useRef } from 'react';
import { FileText, Search, Plus, Trash2 } from 'lucide-react';
import { api, type AdminPostSummary } from '@/services/api';
import AdminLayout from '@/components/AdminLayout';
import Link from 'next/link';
import '@/styles/blog-dashboard.css';

function safeArr<T>(arr: T[] | null | undefined): T[] {
  return Array.isArray(arr) ? arr : [];
}

function StatusPill({ variant }: { variant: string }) {
  const cls = variant === 'published' ? 'bd-pill-published' : 'bd-pill-draft';
  const label = variant === 'published' ? '已发布' : '草稿';
  return <span className={`bd-pill ${cls}`}>{label}</span>;
}

function fd(dateStr?: string | null) {
  if (!dateStr) return '';
  return dateStr.slice(0, 10);
}

export default function AdminPostsPage() {
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState<AdminPostSummary[]>([]);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const toast = (t: string) => {
    setMsg(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMsg(''), 2200);
  };

  const loadPosts = async (keyword?: string) => {
    setLoading(true);
    try {
      const res = await api.listAdminPosts({ pageSize: 100, keyword });
      setPosts(safeArr(res.records));
    } catch {
      toast('加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPosts(searchKeyword || undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  const deletePost = async (id: number) => {
    if (!confirm('确定删除这篇文章？')) return;
    try {
      await api.deleteAdminPost(id);
      toast('已删除');
      await loadPosts(searchKeyword || undefined);
    } catch {
      toast('删除失败');
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="bd-loading">加载中…</div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      {msg && <div className="bd-toast">{msg}</div>}
      <div className="bd-panel">
        <div className="bd-panel-toolbar">
          <div className="bd-panel-header" style={{ marginBottom: 0 }}>
            <h1>文章管理</h1>
            <p>{posts.length} 篇文章</p>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <div className="bd-search" style={{ minWidth: 160 }}>
              <Search size={14} />
              <input
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="搜索…"
                style={{ width: 140 }}
              />
            </div>
            <Link href="/admin/write">
              <button type="button" className="bd-btn bd-btn-primary">
                <Plus size={14} /> 新建
              </button>
            </Link>
          </div>
        </div>
        {posts.length === 0 ? (
          <div className="bd-empty">暂无文章</div>
        ) : (
          <div className="bd-table-wrap">
            <table className="bd-table">
              <thead>
                <tr>
                  {['标题', '状态', '分类', '阅读', '日期', '操作'].map((h) => (
                    <th key={h} style={{ textAlign: h === '操作' ? 'right' : 'left' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {posts.map((p) => (
                  <tr key={p.id}>
                    <td
                      style={{
                        fontWeight: 500,
                        maxWidth: 240,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {p.title}
                    </td>
                    <td>
                      <StatusPill variant={p.status === 'published' ? 'published' : 'draft'} />
                    </td>
                    <td style={{ color: 'var(--bd-muted)', fontSize: 12 }}>
                      {safeArr(p.categories).map((c) => c.name).join(', ') || '—'}
                    </td>
                    <td style={{ color: 'var(--bd-faint)', fontSize: 12 }}>
                      {p.viewCount || 0}
                    </td>
                    <td style={{ color: 'var(--bd-faint)', fontSize: 12 }}>
                      {fd(p.publishedAt ?? p.createdAt)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <Link href={`/admin/write?id=${p.id}`}>
                          <button type="button" className="bd-btn bd-btn-ghost">
                            编辑
                          </button>
                        </Link>
                        <button
                          type="button"
                          className="bd-btn bd-btn-ghost bd-btn-danger"
                          onClick={() => deletePost(p.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
