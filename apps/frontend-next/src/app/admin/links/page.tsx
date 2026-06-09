'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Link2, Plus, Trash2, Globe } from 'lucide-react';
import { api, type AdminLink } from '@/services/api';
import AdminLayout from '@/components/AdminLayout';
import '@/styles/blog-dashboard.css';

function safeArr<T>(arr: T[] | null | undefined): T[] {
  return Array.isArray(arr) ? arr : [];
}

export default function AdminLinksPage() {
  const [loading, setLoading] = useState(true);
  const [links, setLinks] = useState<AdminLink[]>([]);
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkDesc, setLinkDesc] = useState('');
  const [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const toast = (t: string) => {
    setMsg(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMsg(''), 2200);
  };

  const loadLinks = async () => {
    setLoading(true);
    try {
      const res = await api.listAdminLinks();
      setLinks(safeArr(res));
    } catch {
      toast('加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLinks();
  }, []);

  const addLink = async () => {
    if (!linkName.trim() || !linkUrl.trim()) return;
    try {
      await api.createAdminLink({
        name: linkName.trim(),
        url: linkUrl.trim(),
        description: linkDesc,
        sortOrder: links.length + 1,
        target: '_blank',
        status: 1,
      });
      toast('已添加');
      setLinkName('');
      setLinkUrl('');
      setLinkDesc('');
      await loadLinks();
    } catch {
      toast('添加失败');
    }
  };

  const deleteLink = async (id: number) => {
    if (!confirm('确定删除？')) return;
    try {
      await api.deleteAdminLink(id);
      toast('已删除');
      await loadLinks();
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
        <div className="bd-panel-header">
          <h1>友链管理</h1>
          <p>{links.length} 个链接</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
          <div style={{ display: 'flex', gap: 12 }}>
            <input
              className="bd-input"
              style={{ flex: 1 }}
              value={linkName}
              onChange={(e) => setLinkName(e.target.value)}
              placeholder="名称"
            />
            <input
              className="bd-input"
              style={{ flex: 2 }}
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="URL"
            />
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <input
              className="bd-input"
              style={{ flex: 1 }}
              value={linkDesc}
              onChange={(e) => setLinkDesc(e.target.value)}
              placeholder="描述（可选）"
            />
            <button type="button" className="bd-btn bd-btn-primary" onClick={addLink}>
              <Plus size={14} /> 添加
            </button>
          </div>
        </div>
        {links.length === 0 ? (
          <div className="bd-empty">暂无友链</div>
        ) : (
          links.map((l) => (
            <div
              key={l.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 0',
                borderBottom: '1px solid var(--bd-border)',
              }}
            >
              <div>
                <div
                  style={{
                    fontWeight: 500,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Globe size={12} color="var(--bd-faint)" /> {l.name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--bd-faint)', marginTop: 2 }}>
                  {l.url}
                </div>
              </div>
              <button
                type="button"
                className="bd-btn bd-btn-ghost bd-btn-danger"
                onClick={() => deleteLink(l.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))
        )}
      </div>
    </AdminLayout>
  );
}
