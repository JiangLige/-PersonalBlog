'use client';

import React, { useEffect, useState, useRef } from 'react';
import { FolderOpen, Plus, Trash2 } from 'lucide-react';
import { api, type AdminCategory } from '@/services/api';
import AdminLayout from '@/components/AdminLayout';
import '@/styles/blog-dashboard.css';

function safeArr<T>(arr: T[] | null | undefined): T[] {
  return Array.isArray(arr) ? arr : [];
}

export default function AdminCategoriesPage() {
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const toast = (t: string) => {
    setMsg(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMsg(''), 2200);
  };

  const loadCategories = async () => {
    setLoading(true);
    try {
      const res = await api.listAdminCategories();
      setCategories(safeArr(res));
    } catch {
      toast('加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const addCategory = async () => {
    if (!catName.trim()) return;
    try {
      const newCat = await api.createAdminCategory({
        name: catName.trim(),
        slug: catSlug.trim() || catName.trim().toLowerCase().replace(/\s+/g, '-'),
      });
      toast('已添加');
      setCatName('');
      setCatSlug('');
      await loadCategories();
    } catch {
      toast('添加失败');
    }
  };

  const deleteCategory = async (id: number) => {
    if (!confirm('确定删除？')) return;
    try {
      await api.deleteAdminCategory(id);
      toast('已删除');
      await loadCategories();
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
          <h1>分类管理</h1>
          <p>{categories.length} 个分类</p>
        </div>
        <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
          <input
            className="bd-input"
            style={{ flex: 1 }}
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="名称"
          />
          <input
            className="bd-input"
            style={{ flex: 1 }}
            value={catSlug}
            onChange={(e) => setCatSlug(e.target.value)}
            placeholder="slug"
          />
          <button type="button" className="bd-btn bd-btn-primary" onClick={addCategory}>
            <Plus size={14} /> 添加
          </button>
        </div>
        <div className="bd-category-grid">
          {categories.length === 0 ? (
            <div className="bd-empty" style={{ gridColumn: '1 / -1' }}>
              暂无分类
            </div>
          ) : (
            categories.map((c) => (
              <div key={c.id} className="bd-category-card">
                <div>
                  <div style={{ fontWeight: 500, fontSize: 14 }}>{c.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--bd-faint)' }}>{c.slug}</div>
                </div>
                <button
                  type="button"
                  className="bd-btn bd-btn-ghost bd-btn-danger"
                  onClick={() => deleteCategory(c.id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
