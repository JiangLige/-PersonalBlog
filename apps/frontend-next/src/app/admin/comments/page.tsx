'use client';

import React, { useEffect, useState, useRef } from 'react';
import { MessageSquare, Check, Trash2 } from 'lucide-react';
import { api, type AdminComment } from '@/services/api';
import AdminLayout from '@/components/AdminLayout';
import '@/styles/blog-dashboard.css';

function safeArr<T>(arr: T[] | null | undefined): T[] {
  return Array.isArray(arr) ? arr : [];
}

function StatusPill({ variant }: { variant: string }) {
  const cls =
    variant === 'approved' ? 'bd-pill-approved' : variant === 'pending' ? 'bd-pill-pending' : 'bd-pill-draft';
  const label: Record<string, string> = { approved: '已通过', pending: '待审核', spam: '垃圾' };
  return <span className={`bd-pill ${cls}`}>{label[variant] || variant}</span>;
}

function fd(dateStr?: string | null) {
  if (!dateStr) return '';
  return dateStr.slice(0, 10);
}

export default function AdminCommentsPage() {
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const toast = (t: string) => {
    setMsg(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMsg(''), 2200);
  };

  const loadComments = async () => {
    setLoading(true);
    try {
      const res = await api.listAdminComments();
      // 处理 API 返回的可能是分页结果
      const rawComments = Array.isArray(res) ? res : (res as { records?: AdminComment[] }).records || [];
      setComments(safeArr(rawComments));
    } catch {
      toast('加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComments();
  }, []);

  const approveComment = async (id: number) => {
    try {
      await api.updateAdminCommentStatus(id, 'approved');
      toast('已通过');
      await loadComments();
    } catch {
      toast('操作失败');
    }
  };

  const deleteComment = async (id: number) => {
    if (!confirm('确定删除？')) return;
    try {
      await api.deleteAdminComment(id);
      toast('已删除');
      await loadComments();
    } catch {
      toast('删除失败');
    }
  };

  const pendingCount = comments.filter((c) => c.status === 'pending').length;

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
        <div className="bd-panel-header">
          <h1>评论管理</h1>
          <p>{comments.length} 条评论 · {pendingCount} 条待审核</p>
        </div>
        {comments.length === 0 ? (
          <div className="bd-empty">暂无评论</div>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="bd-comment-row">
              <div className="bd-connect-avatar">{(c.authorName || '匿')[0]}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, fontSize: 14 }}>{c.authorName || '匿名'}</span>
                  <StatusPill variant={c.status} />
                  <span style={{ fontSize: 11, color: 'var(--bd-faint)' }}>{fd(c.createdAt)}</span>
                </div>
                <p style={{ fontSize: 13, margin: 0, lineHeight: 1.7 }}>{c.content}</p>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {c.status !== 'approved' && (
                  <button
                    type="button"
                    className="bd-btn bd-btn-ghost"
                    onClick={() => approveComment(c.id)}
                  >
                    <Check size={12} /> 通过
                  </button>
                )}
                <button
                  type="button"
                  className="bd-btn bd-btn-ghost bd-btn-danger"
                  onClick={() => deleteComment(c.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </AdminLayout>
  );
}
