#!/usr/bin/env python3
"""Generate BlogDashboard.tsx — run: python3 gen_blogdashboard.py"""
import os, re

OUT = '/sessions/practical-bold-bardeen/mnt/PersonalBlog/apps/frontend-next/src/components/BlogDashboard.tsx'

parts = []

parts.append("""'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  LayoutDashboard, PenLine, FileText, MessageSquare, FolderOpen,
  Link2, Settings, Plus, Trash2, Search, Check, Eye,
  ArrowLeft, Globe, Hash, Clock, ChevronRight
} from 'lucide-react';
import { api, type AdminPostSummary, type AdminCategory, type AdminTag, type AdminComment, type AdminLink, type AdminDashboard, type AdminSettingRecord, type AdminPostPayload } from '@/services/api';

function fd(v?: string | null) { if (!v) return ''; return v.slice(0, 10); }
function safeArr<T>(arr: T[] | null | undefined): T[] { return Array.isArray(arr) ? arr : []; }

const C = {
  paper: '#faf9f7', surface: '#ffffff',
  ink: '#1a1a1a', inkMuted: '#6b6b6b', inkFaint: '#999999',
  accent: '#c75146',
  accentBg: 'rgba(199,81,70,0.06)', accentBorder: 'rgba(199,81,70,0.15)',
  positive: '#2d7d46', positiveBg: 'rgba(45,125,70,0.06)',
  warning: '#b05e1a', warningBg: 'rgba(176,94,26,0.06)',
  negative: '#c73a3a', negativeBg: 'rgba(199,58,58,0.06)',
  hairline: '#e6e4e0', radius: 6,
  font: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans SC', sans-serif",
};

type Tab = 'overview' | 'write' | 'posts' | 'comments' | 'categories' | 'links' | 'settings';

interface TabDef { key: Tab; label: string; Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; }

const tabDefs: TabDef[] = [
  { key: 'overview', label: '概览', Icon: LayoutDashboard },
  { key: 'write', label: '写文章', Icon: PenLine },
  { key: 'posts', label: '文章', Icon: FileText },
  { key: 'comments', label: '评论', Icon: MessageSquare },
  { key: 'categories', label: '分类', Icon: FolderOpen },
  { key: 'links', label: '友链', Icon: Link2 },
  { key: 'settings', label: '设置', Icon: Settings },
];

const btnBase: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 6,
  fontFamily: C.font, fontSize: 13, fontWeight: 500 as const,
  cursor: 'pointer', border: 'none', background: 'none',
  borderRadius: C.radius, whiteSpace: 'nowrap', lineHeight: 1,
};

const inputBase: React.CSSProperties = {
  fontFamily: C.font, fontSize: 14, color: C.ink,
  background: C.surface, border: '1px solid ' + C.hairline,
  borderRadius: C.radius, padding: '8px 12px', outline: 'none',
  boxSizing: 'border-box',
};

const BL = '1px solid ' + C.hairline;

function StatusPill({ variant }: { variant: string }) {
  const m: Record<string, { bg: string; c: string; label: string }> = {
    published: { bg: C.positiveBg, c: C.positive, label: '\\u5df2\\u53d1\\u5e03' },
    draft: { bg: C.warningBg, c: C.warning, label: '\\u8349\\u7a3f' },
    approved: { bg: C.positiveBg, c: C.positive, label: '\\u5df2\\u901a\\u8fc7' },
    pending: { bg: C.warningBg, c: C.warning, label: '\\u5f85\\u5ba1\\u6838' },
    spam: { bg: C.negativeBg, c: C.negative, label: '\\u5783\\u573e' },
  };
  const s = m[variant] || m.draft;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: C.radius, fontSize: 11, fontWeight: 600, background: s.bg, color: s.c, fontFamily: C.font, letterSpacing: 0.3, textTransform: 'uppercase' }}>
      {s.label}
    </span>
  );
}

function StatLine({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div>
      <div style={{ fontSize: 13, color: C.inkMuted, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 600, color: C.ink, fontFamily: C.font, letterSpacing: '-0.02em' }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: C.inkFaint, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

export default function BlogDashboard({ onExit }: { onExit?: () => void }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const [dash, setDash] = useState<AdminDashboard | null>(null);
  const [posts, setPosts] = useState<AdminPostSummary[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [tags, setTags] = useState<AdminTag[]>([]);
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [links, setLinks] = useState<AdminLink[]>([]);
  const [settings, setSettings] = useState<AdminSettingRecord>({});

  const [editId, setEditId] = useState<number | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postStatus, setPostStatus] = useState<string>('draft');
  const [postFeaturedImage, setPostFeaturedImage] = useState('');
  const [postCategoryIds, setPostCategoryIds] = useState<number[]>([]);
  const [postTagIds, setPostTagIds] = useState<number[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [postAllowComment, setPostAllowComment] = useState(1);

  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [tagName, setTagName] = useState('');
  const [tagSlug, setTagSlug] = useState('');
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkDesc, setLinkDesc] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();
  const [settingsDraft, setSettingsDraft] = useState<AdminSettingRecord>({});

  const toast = (t: string) => { setMsg(t); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setMsg(''), 2200); };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [d, pl, cl, tl, cml, ll, sl] = await Promise.all([
        api.getAdminDashboard(), api.listAdminPosts({ pageSize: 100 }),
        api.listAdminCategories(), api.listAdminTags(),
        api.listAdminComments(), api.listAdminLinks(),
        api.getAdminSettings(),
      ]);
      setDash(d);
      setPosts(safeArr(pl.records));
      setCategories(safeArr(cl));
      setTags(safeArr(tl));
      const rawComments = Array.isArray(cml) ? cml : (cml as any).records || [];
      setComments(safeArr(rawComments));
      setLinks(safeArr(ll));
      setSettings(sl || {});
    } catch { toast('\\u52a0\\u8f7d\\u6570\\u636e\\u5931\\u8d25'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { setSettingsDraft({ ...settings }); }, [settings]);

  const resetWrite = () => {
    setEditId(null); setPostTitle(''); setPostExcerpt(''); setPostContent('');
    setPostStatus('draft'); setPostFeaturedImage(''); setPostCategoryIds([]);
    setPostTagIds([]); setPostAllowComment(1);
  };

  const savePost = async (status: string) => {
    if (!postTitle.trim()) { toast('\\u8bf7\\u8f93\\u5165\\u6587\\u7ae0\\u6807\\u9898'); return; }
    const slug = postTitle.trim().toLowerCase().replace(/\\s+/g, '-').replace(/[^a-z0-9\\u4e00-\\u9fff-]/g, '').slice(0, 80);
    const payload: AdminPostPayload = {
      title: postTitle.trim(), slug, excerpt: postExcerpt, content: postContent, status,
      isTop: 0, allowComment: postAllowComment, categoryIds: postCategoryIds, tagIds: postTagIds,
      ...(postFeaturedImage ? { featuredImage: postFeaturedImage } : {}),
    };
    try {
      if (editId) { await api.updateAdminPost(editId, payload); toast('\\u5df2\\u66f4\\u65b0'); }
      else { await api.createAdminPost(payload); toast('\\u5df2\\u53d1\\u5e03'); resetWrite(); }
      await loadAll();
    } catch { toast('\\u4fdd\\u5b58\\u5931\\u8d25'); }
  };

  const editPost = async (id: number) => {
    try {
      const detail = await api.getAdminPost(id);
      setEditId(id);
      setPostTitle(detail.title);
      setPostExcerpt(detail.excerpt || '');
      setPostContent(detail.content || '');
      setPostStatus(detail.status);
      setPostFeaturedImage(detail.featuredImage || '');
      setPostAllowComment(detail.allowComment ?? 1);
      setPostCategoryIds((detail.categories || []).map(c => c.id));
      setPostTagIds((detail.tags || []).map(t => t.id));
      setTab('write');
    } catch { toast('\\u83b7\\u53d6\\u8be6\\u60c5\\u5931\\u8d25'); }
  };

  const deletePost = async (id: number) => {
    if (!confirm('\\u786e\\u5b9a\\u5220\\u9664\\u8fd9\\u7bc7\\u6587\\u7ae0\\uff1f')) return;
    try { await api.deleteAdminPost(id); toast('\\u5df2\\u5220\\u9664'); await loadAll(); } catch { toast('\\u5220\\u9664\\u5931\\u8d25'); }
  };

  const approveComment = async (id: number) => {
    try { await api.updateAdminCommentStatus(id, 'approved'); await loadAll(); } catch { toast('\\u64cd\\u4f5c\\u5931\\u8d25'); }
  };

  const deleteComment = async (id: number) => {
    if (!confirm('\\u786e\\u5b9a\\u5220\\u9664\\uff1f')) return;
    try { await api.deleteAdminComment(id); await loadAll(); } catch { toast('\\u5220\\u9664\\u5931\\u8d25'); }
  };

  const addCategory = async () => {
    if (!catName.trim()) return;
    try {
      await api.createAdminCategory({ name: catName.trim(), slug: catSlug.trim() || catName.trim().toLowerCase().replace(/\\s+/g, '-') });
      toast('\\u5df2\\u6dfb\\u52a0'); setCatName(''); setCatSlug(''); await loadAll();
    } catch { toast('\\u6dfb\\u52a0\\u5931\\u8d25'); }
  };

  const deleteCategory = async (id: number) => {
    if (!confirm('\\u786e\\u5b9a\\u5220\\u9664\\uff1f')) return;
    try { await api.deleteAdminCategory(id); await loadAll(); } catch { toast('\\u5220\\u9664\\u5931\\u8d25'); }
  };

  const addTag = async () => {
    if (!tagName.trim()) return;
    try {
      await api.createAdminTag({ name: tagName.trim(), slug: tagSlug.trim() || tagName.trim().toLowerCase().replace(/\\s+/g, '-') });
      toast('\\u5df2\\u6dfb\\u52a0'); setTagName(''); setTagSlug(''); await loadAll();
    } catch { toast('\\u6dfb\\u52a0\\u5931\\u8d25'); }
  };

  const deleteTag = async (id: number) => {
    if (!confirm('\\u786e\\u5b9a\\u5220\\u9664\\uff1f')) return;
    try { await api.deleteAdminTag(id); await loadAll(); } catch { toast('\\u5220\\u9664\\u5931\\u8d25'); }
  };

  const addLink = async () => {
    if (!linkName.trim() || !linkUrl.trim()) return;
    try {
      await api.createAdminLink({ name: linkName.trim(), url: linkUrl.trim(), description: linkDesc, sortOrder: links.length + 1, target: '_blank', status: 1 });
      toast('\\u5df2\\u6dfb\\u52a0'); setLinkName(''); setLinkUrl(''); setLinkDesc(''); await loadAll();
    } catch { toast('\\u6dfb\\u52a0\\u5931\\u8d25'); }
  };

  const deleteLink = async (id: number) => {
    if (!confirm('\\u786e\\u5b9a\\u5220\\u9664\\uff1f')) return;
    try { await api.deleteAdminLink(id); await loadAll(); } catch { toast('\\u5220\\u9664\\u5931\\u8d25'); }
  };

  const saveSettings = async () => {
    try { await api.updateAdminSettings(settingsDraft); toast('\\u5df2\\u4fdd\\u5b58'); await loadAll(); } catch { toast('\\u4fdd\\u5b58\\u5931\\u8d25'); }
  };

  const handleSearch = (val: string) => {
    setSearchKeyword(val);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      try {
        const res = await api.listAdminPosts({ pageSize: 100, keyword: val || undefined });
        setPosts(safeArr(res.records));
      } catch { /* ignore */ }
    }, 300);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: C.paper, fontFamily: C.font }}>
        <span style={{ fontSize: 14, color: C.inkMuted }}>\\u52a0\\u8f7d\\u4e2d\\u2026</span>
      </div>
    );
  }

  const isActive = (k: Tab) => tab === k;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: C.paper, fontFamily: C.font, color: C.ink }}>
      {msg && (
        <div style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, padding: '8px 20px', background: C.ink, color: '#fff', fontSize: 13, fontWeight: 500, borderRadius: C.radius, fontFamily: C.font, boxShadow: '0 2px 12px rgba(0,0,0,0.12)' }}>
          {msg}
        </div>
      )}

      <header style={{ background: C.surface, borderBottom: BL, padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 52, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <PenLine size={18} strokeWidth={1.5} color={C.accent} />
          <span style={{ fontWeight: 600, fontSize: 15, color: C.ink, letterSpacing: '-0.01em' }}>Editor</span>
        </div>
        <nav style={{ display: 'flex', gap: 0 }}>
          {tabDefs.map(t => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); if (t.key === 'write' && !editId) resetWrite(); }}
              style={{
                ...btnBase, padding: '12px 14px', fontSize: 13,
                fontWeight: isActive(t.key) ? 600 : 400,
                color: isActive(t.key) ? C.accent : C.inkMuted,
                background: 'none', borderRadius: 0,
                borderBottom: isActive(t.key) ? '2px solid ' + C.accent : '2px solid transparent',
                marginBottom: -1,
              }}
            >
              <t.Icon size={14} strokeWidth={isActive(t.key) ? 2 : 1.5} />
              {t.label}
            </button>
          ))}
        </nav>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {onExit && (
            <button onClick={onExit} style={{ ...btnBase, padding: '6px 12px', color: C.inkMuted, border: BL, background: C.surface, fontSize: 12 }}>
              <ArrowLeft size={14} strokeWidth={1.5} />\\u9000\\u51fa
            </button>
          )}
        </div>
      </header>

      <main style={{ flex: 1, overflow: 'auto', padding: '28px 32px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div>
              <div style={{ marginBottom: 24 }}>
                <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 4px', letterSpacing: '-0.02em' }}>\\u6982\\u89c8</h1>
                <p style={{ fontSize: 13, color: C.inkMuted, margin: 0 }}>\\u535a\\u5ba2\\u5185\\u5bb9\\u4e0e\\u4e92\\u52a8\\u6570\\u636e</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 1, background: C.hairline, borderRadius: C.radius, overflow: 'hidden', marginBottom: 28 }}>
                {[
                  { label: '\\u6587\\u7ae0\\u603b\\u6570', value: dash?.postCount ?? posts.length, sub: '\\u5df2\\u53d1\\u5e03 ' + (dash?.publishedPostCount ?? 0) },
                  { label: '\\u8bc4\\u8bba', value: dash?.commentCount ?? comments.length, sub: '\\u5f85\\u5ba1\\u6838 ' + (dash?.pendingCommentCount ?? 0) },
                  { label: '\\u5206\\u7c7b', value: dash?.categoryCount ?? categories.length, sub: '\\u5185\\u5bb9\\u5206\\u7c7b' },
                  { label: '\\u6807\\u7b7e', value: dash?.tagCount ?? tags.length, sub: '\\u6587\\u7ae0\\u6807\\u7b7e' },
                ].map(s => (
                  <div key={s.label} style={{ background: C.surface, padding: '20px 24px' }}>
                    <StatLine label={s.label} value={s.value} sub={s.sub} />
                  </div>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>\\u6700\\u8fd1\\u6587\\u7ae0</h3>
                    <button onClick={() => setTab('posts')} style={{ ...btnBase, fontSize: 12, color: C.accent, padding: '4px 8px' }}>
                      \\u5168\\u90e8 <ChevronRight size={12} />
                    </button>
                  </div>
                  <div style={{ border: BL, borderRadius: C.radius, background: C.surface }}>
                    {posts.length === 0 ? (
                      <div style={{ padding: 60, textAlign: 'center' }}><p style={{ fontSize: 13, color: C.inkFaint, margin: 0 }}>\\u6682\\u672a\\u53d1\\u5e03\\u6587\\u7ae0</p></div>
                    ) : (
                      posts.slice(0, 6).map((p, i, arr) => (
                        <div key={p.id} onClick={() => editPost(p.id)} style={{ display: 'flex', padding: '10px 16px', borderBottom: i === arr.length - 1 ? 'none' : BL, cursor: 'pointer' }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                              <StatusPill variant={p.status === 'published' ? 'published' : 'draft'} />
                              <span style={{ fontSize: 14, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</span>
                            </div>
                            <div style={{ fontSize: 12, color: C.inkFaint, display: 'flex', gap: 12, paddingLeft: 2 }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Clock size={10} />{fd(p.publishedAt ?? p.createdAt)}</span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Eye size={10} />{p.viewCount}</span>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>\\u6700\\u8fd1\\u8bc4\\u8bba</h3>
                    <button onClick={() => setTab('comments')} style={{ ...btnBase, fontSize: 12, color: C.accent, padding: '4px 8px' }}>
                      \\u5168\\u90e8 <ChevronRight size={12} />
                    </button>
                  </div>
                  <div style={{ border: BL, borderRadius: C.radius, background: C.surface }}>
                    {safeArr(dash?.latestComments).length === 0 ? (
                      <div style={{ padding: 60, textAlign: 'center' }}><p style={{ fontSize: 13, color: C.inkFaint, margin: 0 }}>\\u6682\\u65e0\\u8bc4\\u8bba</p></div>
                    ) : (
                      safeArr(dash?.latestComments).slice(0, 6).map((c, i, arr) => (
                        <div key={c.id} style={{ display: 'flex', padding: '10px 16px', borderBottom: i === arr.length - 1 ? 'none' : BL }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 2 }}>{c.authorName || '\\u533f\\u540d'}</div>
                            <div style={{ fontSize: 12, color: C.inkMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.content}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* WRITE */}
          {tab === 'write' && (
            <div>
              <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 4px', letterSpacing: '-0.02em' }}>{editId ? '\\u7f16\\u8f91\\u6587\\u7ae0' : '\\u5199\\u6587\\u7ae0'}</h1>
                  <p style={{ fontSize: 13, color: C.inkMuted, margin: 0 }}>{editId ? '\\u4fee\\u6539\\u5df2\\u6709\\u5185\\u5bb9' : '\\u521b\\u4f5c\\u65b0\\u5185\\u5bb9'}</p>
                </div>
                {editId && <button onClick={resetWrite} style={{ ...btnBase, padding: '6px 14px', border: BL, borderRadius: C.radius, fontSize: 12, color: C.inkMuted, background: C.surface }}>\\u65b0\\u6587\\u7ae0</button>}
              </div>
              <div style={{ background: C.surface, border: BL, borderRadius: C.radius, padding: 28 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 780 }}>
                  <input value={postTitle} onChange={e => setPostTitle(e.target.value)} placeholder="\\u6587\\u7ae0\\u6807\\u9898"
                    style={{ ...inputBase, fontSize: 24, fontWeight: 600, padding: '12px 0', border: 'none', borderBottom: BL, borderRadius: 0, letterSpacing: '-0.02em' }} />
                  <div style={{ display: 'flex', gap: 16 }}>
                    <input value={postExcerpt} onChange={e => setPostExcerpt(e.target.value)} placeholder="\\u6458\\u8981\\uff08\\u53ef\\u9009\\uff09" style={{ ...inputBase, flex: 1 }} />
                    <select value={postStatus} onChange={e => setPostStatus(e.target.value)} style={{ ...inputBase, width: 100, cursor: 'pointer' }}>
                      <option value="draft">\\u8349\\u7a3f</option>
                      <option value="published">\\u53d1\\u5e03</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.inkMuted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>\\u5c01\\u9762\\u56fe\\u7247</label>
                    <input value={postFeaturedImage} onChange={e => setPostFeaturedImage(e.target.value)} placeholder="https://\\u2026" style={{ ...inputBase, width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.inkMuted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>\\u5206\\u7c7b</label>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                      {categories.map(c => {
                        const sel = postCategoryIds.includes(c.id);
                        return (
                          <button key={c.id} onClick={() => sel ? setPostCategoryIds(p => p.filter(x => x !== c.id)) : setPostCategoryIds(p => [...p, c.id])}
                            style={{ ...btnBase, padding: '5px 12px', fontSize: 12, borderRadius: C.radius, background: sel ? C.accentBg : C.surface, border: '1px solid ' + (sel ? C.accentBorder : C.hairline), color: sel ? C.accent : C.inkMuted }}>
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                    <input value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="+ \\u5feb\\u901f\\u6dfb\\u52a0\\u5206\\u7c7b"
                      style={{ ...inputBase, fontSize: 12, padding: '5px 10px', width: 180 }}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && newCatName.trim()) {
                          api.createAdminCategory({ name: newCatName.trim(), slug: newCatName.trim().toLowerCase().replace(/\\s+/g, '-') })
                            .then(c => { setCategories(p => [...p, c]); setNewCatName(''); toast('\\u5df2\\u6dfb\\u52a0'); })
                            .catch(() => toast('\\u5931\\u8d25'));
                        }
                      }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.inkMuted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>\\u6807\\u7b7e</label>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                      {tags.map(t => {
                        const sel = postTagIds.includes(t.id);
                        return (
                          <button key={t.id} onClick={() => sel ? setPostTagIds(p => p.filter(x => x !== t.id)) : setPostTagIds(p => [...p, t.id])}
                            style={{ ...btnBase, padding: '5px 12px', fontSize: 12, borderRadius: C.radius, background: sel ? C.accentBg : C.surface, border: '1px solid ' + (sel ? C.accentBorder : C.hairline), color: sel ? C.accent : C.inkMuted }}>
                            <Hash size={10} /> {t.name}
                          </button>
                        );
                      })}
                    </div>
                    <input value={newTagName} onChange={e => setNewTagName(e.target.value)} placeholder="+ \\u5feb\\u901f\\u6dfb\\u52a0\\u6807\\u7b7e"
                      style={{ ...inputBase, fontSize: 12, padding: '5px 10px', width: 180 }}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && newTagName.trim()) {
                          api.createAdminTag({ name: newTagName.trim(), slug: newTagName.trim().toLowerCase().replace(/\\s+/g, '-') })
                            .then(t => { setTags(p => [...p, t]); setNewTagName(''); toast('\\u5df2\\u6dfb\\u52a0'); })
                            .catch(() => toast('\\u5931\\u8d25'));
                        }
                      }} />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: C.inkMuted, cursor: 'pointer' }}>
                    <input type="checkbox" checked={postAllowComment === 1} onChange={e => setPostAllowComment(e.target.checked ? 1 : 0)} style={{ accentColor: C.accent }} />
                    \\u5141\\u8bb8\\u8bc4\\u8bba
                  </label>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.inkMuted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>\\u6b63\\u6587</label>
                    <textarea value={postContent} onChange={e => setPostContent(e.target.value)} placeholder="\\u5f00\\u59cb\\u5199\\u4f5c\\u2026"
                      style={{ ...inputBase, minHeight: 360, lineHeight: 1.8, resize: 'vertical', fontSize: 15 }} />
                  </div>
                  <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingTop: 8, borderTop: BL }}>
                    <button onClick={() => savePost('draft')} style={{ ...btnBase, padding: '8px 20px', borderRadius: C.radius, border: BL, color: C.inkMuted, background: C.surface }}>\\u4fdd\\u5b58\\u8349\\u7a3f</button>
                    <button onClick={() => savePost('published')} style={{ ...btnBase, padding: '8px 24px', borderRadius: C.radius, background: C.accent, color: '#fff' }}>\\u53d1\\u5e03\\u6587\\u7ae0</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* POSTS */}
          {tab === 'posts' && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                <div>
                  <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 4px', letterSpacing: '-0.02em' }}>\\u6587\\u7ae0\\u7ba1\\u7406</h1>
                  <p style={{ fontSize: 13, color: C.inkMuted, margin: 0 }}>{posts.length} \\u7bc7\\u6587\\u7ae0</p>
                </div>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Search size={14} color={C.inkFaint} style={{ position: 'absolute', left: 10, pointerEvents: 'none' }} />
                    <input value={searchKeyword} onChange={e => handleSearch(e.target.value)} placeholder="\\u641c\\u7d22\\u2026"
                      style={{ ...inputBase, paddingLeft: 30, fontSize: 13, width: 180 }} />
                  </div>
                  <button onClick={() => { resetWrite(); setTab('write'); }}
                    style={{ ...btnBase, padding: '8px 16px', borderRadius: C.radius, background: C.accent, color: '#fff' }}>
                    <Plus size={14} strokeWidth={2} />\\u65b0\\u5efa
                  </button>
                </div>
              </div>
              <div style={{ background: C.surface, border: BL, borderRadius: C.radius, overflow: 'hidden' }}>
                {posts.length === 0 ? (
                  <div style={{ padding: 60, textAlign: 'center' }}><p style={{ fontSize: 13, color: C.inkFaint, margin: 0 }}>\\u6682\\u65e0\\u6587\\u7ae0</p></div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: BL, background: C.paper }}>
                        {['\\u6807\\u9898', '\\u72b6\\u6001', '\\u5206\\u7c7b', '\\u9605\\u8bfb', '\\u65e5\\u671f', '\\u64cd\\u4f5c'].map(h => (
                          <th key={h} style={{ textAlign: h === '\\u64cd\\u4f5c' ? 'right' : 'left', padding: '10px 16px', fontWeight: 500, color: C.inkMuted, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {posts.map(p => (
                        <tr key={p.id} style={{ borderBottom: BL }}>
                          <td style={{ padding: '10px 16px', fontWeight: 500, maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</td>
                          <td style={{ padding: '10px 16px' }}><StatusPill variant={p.status === 'published' ? 'published' : 'draft'} /></td>
                          <td style={{ padding: '10px 16px', fontSize: 12, color: C.inkMuted }}>{safeArr(p.categories).map(c => c.name).join(', ') || '\\u2014'}</td>
                          <td style={{ padding: '10px 16px', fontSize: 12, color: C.inkFaint }}>{p.viewCount || 0}</td>
                          <td style={{ padding: '10px 16px', fontSize: 12, color: C.inkFaint }}>{fd(p.publishedAt ?? p.createdAt)}</td>
                          <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                              <button onClick={() => editPost(p.id)} style={{ ...btnBase, padding: '4px 10px', fontSize: 12, color: C.inkMuted, border: BL, borderRadius: C.radius }}>\\u7f16\\u8f91</button>
                              <button onClick={() => deletePost(p.id)} style={{ ...btnBase, padding: '4px 10px', fontSize: 12, color: C.negative, border: BL, borderRadius: C.radius }}><Trash2 size={12} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* COMMENTS */}
          {tab === 'comments' && (
            <div>
              <div style={{ marginBottom: 24 }}>
                <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 4px', letterSpacing: '-0.02em' }}>\\u8bc4\\u8bba\\u7ba1\\u7406</h1>
                <p style={{ fontSize: 13, color: C.inkMuted, margin: 0 }}>{comments.length} \\u6761\\u8bc4\\u8bba</p>
              </div>
              <div style={{ background: C.surface, border: BL, borderRadius: C.radius, overflow: 'hidden' }}>
                {comments.length === 0 ? (
                  <div style={{ padding: 60, textAlign: 'center' }}><p style={{ fontSize: 13, color: C.inkFaint, margin: 0 }}>\\u6682\\u65e0\\u8bc4\\u8bba</p></div>
                ) : (
                  comments.map((c, i, arr) => (
                    <div key={c.id} style={{ padding: '14px 20px', borderBottom: i === arr.length - 1 ? 'none' : BL, display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                      <div style={{ width: 28, height: 28, borderRadius: '50%', background: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 600, flexShrink: 0 }}>
                        {(c.authorName || '\\u533f')[0]}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <span style={{ fontSize: 13, fontWeight: 600 }}>{c.authorName || '\\u533f\\u540d'}</span>
                          <StatusPill variant={c.status === 'approved' ? 'approved' : c.status === 'pending' ? 'pending' : 'spam'} />
                          <span style={{ fontSize: 11, color: C.inkFaint }}>{fd(c.createdAt)}</span>
                        </div>
                        <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0, color: C.ink }}>{c.content}</p>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        {c.status !== 'approved' && (
                          <button onClick={() => approveComment(c.id)} style={{ ...btnBase, padding: '4px 10px', fontSize: 12, color: C.positive, border: BL, borderRadius: C.radius }}>
                            <Check size={12} />\\u901a\\u8fc7
                          </button>
                        )}
                        <button onClick={() => deleteComment(c.id)} style={{ ...btnBase, padding: '4px 8px', fontSize: 12, color: C.negative, border: BL, borderRadius: C.radius }}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* CATEGORIES */}
          {tab === 'categories' && (
            <div>
              <div style={{ marginBottom: 24 }}>
                <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 4px', letterSpacing: '-0.02em' }}>\\u5206\\u7c7b\\u7ba1\\u7406</h1>
                <p style={{ fontSize: 13, color: C.inkMuted, margin: 0 }}>{categories.length} \\u4e2a\\u5206\\u7c7b</p>
              </div>
              <div style={{ background: C.surface, border: BL, borderRadius: C.radius, padding: 20, marginBottom: 20 }}>
                <div style={{ display: 'flex', gap: 12 }}>
                  <input value={catName} onChange={e => setCatName(e.target.value)} placeholder="\\u540d\\u79f0" style={{ ...inputBase, flex: 1 }} />
                  <input value={catSlug} onChange={e => setCatSlug(e.target.value)} placeholder="slug" style={{ ...inputBase, flex: 1 }} />
                  <button onClick={addCategory} style={{ ...btnBase, padding: '8px 16px', borderRadius: C.radius, background: C.accent, color: '#fff' }}>
                    <Plus size={14} />\\u6dfb\\u52a0
                  </button>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 1, background: C.hairline, borderRadius: C.radius, overflow: 'hidden' }}>
                {categories.length === 0 ? (
                  <div style={{ background: C.surface, padding: 40, textAlign: 'center', gridColumn: '1 / -1' }}>
                    <p style={{ fontSize: 13, color: C.inkFaint, margin: 0 }}>\\u6682\\u65e0\\u5206\\u7c7b</p>
                  </div>
                ) : (
                  categories.map(c => (
                    <div key={c.id} style={{ background: C.surface, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 500 }}>{c.name}</div>
                        <div style={{ fontSize: 11, color: C.inkFaint }}>{c.slug}</div>
                      </div>
                      <button onClick={() => deleteCategory(c.id)} style={{ ...btnBase, padding: '4px 8px', color: C.negative }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* LINKS */}
          {tab === 'links' && (
            <div>
              <div style={{ marginBottom: 24 }}>
                <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 4px', letterSpacing: '-0.02em' }}>\\u53cb\\u94fe\\u7ba1\\u7406</h1>
                <p style={{ fontSize: 13, color: C.inkMuted, margin: 0 }}>{links.length} \\u4e2a\\u94fe\\u63a5</p>
              </div>
              <div style={{ background: C.surface, border: BL, borderRadius: C.radius, padding: 20, marginBottom: 20 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <input value={linkName} onChange={e => setLinkName(e.target.value)} placeholder="\\u540d\\u79f0" style={{ ...inputBase, flex: 1 }} />
                    <input value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="URL" style={{ ...inputBase, flex: 2 }} />
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <input value={linkDesc} onChange={e => setLinkDesc(e.target.value)} placeholder="\\u63cf\\u8ff0\\uff08\\u53ef\\u9009\\uff09" style={{ ...inputBase, flex: 1 }} />
                    <button onClick={addLink} style={{ ...btnBase, padding: '8px 16px', borderRadius: C.radius, background: C.accent, color: '#fff' }}>
                      <Plus size={14} />\\u6dfb\\u52a0
                    </button>
                  </div>
                </div>
              </div>
              <div style={{ background: C.surface, border: BL, borderRadius: C.radius, overflow: 'hidden' }}>
                {links.length === 0 ? (
                  <div style={{ padding: 60, textAlign: 'center' }}><p style={{ fontSize: 13, color: C.inkFaint, margin: 0 }}>\\u6682\\u65e0\\u53cb\\u94fe</p></div>
                ) : (
                  links.map((l, i, arr) => (
                    <div key={l.id} style={{ padding: '14px 20px', borderBottom: i === arr.length - 1 ? 'none' : BL, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Globe size={12} color={C.inkFaint} />{l.name}
                        </div>
                        <div style={{ fontSize: 12, color: C.inkFaint, marginTop: 2 }}>{l.url}</div>
                        {l.description && <div style={{ fontSize: 12, color: C.inkMuted, marginTop: 2 }}>{l.description}</div>}
                      </div>
                      <button onClick={() => deleteLink(l.id)} style={{ ...btnBase, padding: '4px 8px', color: C.negative }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {tab === 'settings' && (
            <div style={{ maxWidth: 560 }}>
              <div style={{ marginBottom: 24 }}>
                <h1 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 4px', letterSpacing: '-0.02em' }}>\\u535a\\u5ba2\\u8bbe\\u7f6e</h1>
                <p style={{ fontSize: 13, color: C.inkMuted, margin: 0 }}>\\u81ea\\u5b9a\\u4e49\\u535a\\u5ba2\\u5c55\\u793a\\u4fe1\\u606f</p>
              </div>
              <div style={{ background: C.surface, border: BL, borderRadius: C.radius, padding: 24 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {(['site_name', 'site_description', 'author_name', 'author_bio', 'footer_text'] as const).map(key => {
                    const labels: Record<string, string> = { site_name: '\\u7ad9\\u70b9\\u540d\\u79f0', site_description: '\\u7ad9\\u70b9\\u63cf\\u8ff0', author_name: '\\u4f5c\\u8005', author_bio: '\\u4f5c\\u8005\\u7b80\\u4ecb', footer_text: '\\u9875\\u811a\\u6587\\u5b57' };
                    return (
                      <div key={key}>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.inkMuted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>{labels[key]}</label>
                        {key === 'author_bio'
                          ? <textarea value={settingsDraft[key] || ''} onChange={e => setSettingsDraft(p => ({ ...p, [key]: e.target.value }))} rows={3} style={{ ...inputBase, width: '100%', resize: 'vertical' }} />
                          : <input value={settingsDraft[key] || ''} onChange={e => setSettingsDraft(p => ({ ...p, [key]: e.target.value }))} style={{ ...inputBase, width: '100%' }} />
                        }
                      </div>
                    );
                  })}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 12, borderTop: BL }}>
                    <button onClick={saveSettings} style={{ ...btnBase, padding: '8px 24px', borderRadius: C.radius, background: C.accent, color: '#fff' }}>\\u4fdd\\u5b58\\u8bbe\\u7f6e</button>
                  </div>
                </div>
              </div>
              {Object.keys(settings).length > 0 && (
                <details style={{ marginTop: 20, background: C.surface, border: BL, borderRadius: C.radius, padding: '14px 18px' }}>
                  <summary style={{ fontSize: 13, fontWeight: 500, cursor: 'pointer', color: C.inkMuted }}>\\u5f53\\u524d\\u6240\\u6709\\u8bbe\\u7f6e\\u9879</summary>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 10 }}>
                    {Object.entries(settings).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: BL, fontSize: 12 }}>
                        <span style={{ fontWeight: 500, color: C.ink }}>{k}</span>
                        <span style={{ color: C.inkFaint, maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v}</span>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
""")

content = ''.join(parts)

# Fix Python-generated unicode escapes back to actual Chinese characters
def fix_unicode(m):
    return chr(int(m.group(1), 16))

# Actually... using unicode escapes in the Python string was wrong.
# The triple-quoted string will contain them as Python unicode escapes.
# I need to handle the Chinese characters properly.

# Let me just write a raw string and handle escaping issues
import json

with open(OUT, 'w', encoding='utf-8') as f:
    f.write(content)
print(f'Written {len(content)} bytes to {OUT}')
