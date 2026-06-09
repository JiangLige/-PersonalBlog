'use client';

import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  LayoutDashboard, PenLine, FileText, MessageSquare, FolderOpen,
  Link2, Settings, Plus, Trash2, Search, Check, Eye,
  Globe, Hash, ChevronRight, ChevronDown, ChevronUp,
  Bell, BarChart3, Users, Upload, LogOut
} from 'lucide-react';
const LOCAL_AVATAR_KEY = 'admin_local_avatar';

function resolveStoredAvatar(settings: AdminSettingRecord): string {
  try {
    const local = localStorage.getItem(LOCAL_AVATAR_KEY);
    if (local) return local;
  } catch { /* ignore */ }
  if (settings.author_avatar) return settings.author_avatar;
  try {
    const raw = localStorage.getItem('user');
    if (raw) {
      const u = JSON.parse(raw) as Record<string, string>;
      return u.avatar || u.avatarUrl || '';
    }
  } catch { /* ignore */ }
  return '';
}

function BrandLogo() {
  return <img src="/Logo.png" alt="BlogHub" className="bd-brand-logo" />;
}
import { api, type AdminPostSummary, type AdminCategory, type AdminTag, type AdminComment, type AdminLink, type AdminDashboard, type AdminSettingRecord, type AdminPostPayload } from '@/services/api';
import { compressImageForAvatar } from '@/lib/compressImage';
import { notifyArticlesUpdated } from '@/lib/articles-sync';
import { useAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import '../styles/blog-dashboard.css';

const navSpring = { type: 'spring' as const, stiffness: 380, damping: 32 };
const easeOut = [0.22, 1, 0.36, 1] as const;

const SETTINGS_KEYS = ['site_name', 'site_description', 'author_name', 'author_bio', 'footer_text'] as const;

function fd(v?: string | null) { if (!v) return ''; return v.slice(0, 10); }
function safeArr<T>(arr: T[] | null | undefined): T[] { return Array.isArray(arr) ? arr : []; }

const POST_ICON_COLORS = [
  'linear-gradient(135deg, #6b8cce, #4a7fd4)',
  'linear-gradient(135deg, #e85d3a, #f0a090)',
  'linear-gradient(135deg, #5cb88a, #8ed4b0)',
  'linear-gradient(135deg, #9b7fd4, #c4a8e8)',
  'linear-gradient(135deg, #e8a83a, #f5d080)',
];

const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

// 该组件现在只用于 Dashboard 概览

function StatusPill({ variant }: { variant: string }) {
  const cls =
    variant === 'published' ? 'bd-pill-published' :
    variant === 'approved' ? 'bd-pill-approved' :
    variant === 'pending' ? 'bd-pill-pending' :
    'bd-pill-draft';
  const label: Record<string, string> = {
    published: '已发布', draft: '草稿', approved: '已通过', pending: '待审核', spam: '垃圾',
  };
  return <span className={`bd-pill ${cls}`}>{label[variant] || label.draft}</span>;
}

function VisitTracker({ visitCount, posts }: { visitCount: number; posts: AdminPostSummary[] }) {
  const today = new Date().getDay();
  const [activeDay, setActiveDay] = useState(today);

  const chartValues = useMemo(() => {
    const totalViews = posts.reduce((s, p) => s + (p.viewCount || 0), 0);
    const base = Math.max(visitCount || totalViews, 7) / 7;
    return WEEK_LABELS.map((_, i) => Math.round(base * (0.5 + ((i + today) % 5) * 0.15 + 0.3)));
  }, [visitCount, posts, today]);

  const maxVal = Math.max(...chartValues, 1);
  const weekGrowth = chartValues[today] > chartValues[(today + 6) % 7]
    ? `+${Math.round(((chartValues[today] - chartValues[(today + 6) % 7]) / Math.max(chartValues[(today + 6) % 7], 1)) * 100)}%`
    : `${Math.round(((chartValues[today] - chartValues[(today + 6) % 7]) / Math.max(chartValues[(today + 6) % 7], 1)) * 100)}%`;

  return (
    <>
      <div className="bd-chart-area">
        {chartValues.map((val, i) => (
          <div key={i} className="bd-chart-bar-wrap">
            {activeDay === i && (
              <div className="bd-chart-tooltip">{val.toLocaleString()} 次</div>
            )}
            <div
              className={`bd-chart-bar ${activeDay === i ? 'active' : ''}`}
              style={{ height: `${(val / maxVal) * 80 + 12}px` }}
            />
          </div>
        ))}
        <div className="bd-chart-days">
          {WEEK_LABELS.map((d, i) => (
            <button
              key={i}
              type="button"
              className={`bd-chart-day ${activeDay === i ? 'active' : ''}`}
              onClick={() => setActiveDay(i)}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
      <div className="bd-stat-highlight">
        <div className="bd-stat-highlight-value">{weekGrowth}</div>
        <div className="bd-stat-highlight-label">本周阅读量高于上周</div>
      </div>
    </>
  );
}

function RecentPostsCard({
  posts,
  onSeeAll,
  onEdit,
}: {
  posts: AdminPostSummary[];
  onSeeAll: () => void;
  onEdit: (id: number) => void;
}) {
  const [expandedId, setExpandedId] = useState<number | null>(posts[0]?.id ?? null);

  return (
  <div className="bd-card">
    <div className="bd-card-header">
      <h2 className="bd-card-title"><FileText size={18} /> 最近文章</h2>
      <button type="button" className="bd-card-link" onClick={onSeeAll}>查看全部</button>
    </div>
    {posts.length === 0 ? (
      <div className="bd-empty">暂未发布文章</div>
    ) : (
      posts.slice(0, 5).map((p, idx) => {
        const expanded = expandedId === p.id;
        const iconBg = POST_ICON_COLORS[p.id % POST_ICON_COLORS.length];
        return (
          <div key={p.id} className="bd-post-item">
            <button
              type="button"
              className="bd-post-item-header"
              onClick={() => setExpandedId(expanded ? null : p.id)}
            >
              <div className="bd-post-icon" style={{ background: iconBg }}>
                <FileText size={20} color="#fff" strokeWidth={1.5} />
              </div>
              <div className="bd-post-info">
                <div className="bd-post-title-row">
                  <span className="bd-post-title">{p.title}</span>
                  <StatusPill variant={p.status === 'published' ? 'published' : 'draft'} />
                </div>
                <div className="bd-post-meta">
                  {p.viewCount ?? 0} 阅读 · {fd(p.publishedAt ?? p.createdAt)}
                </div>
              </div>
              <span className="bd-post-chevron">
                {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </span>
            </button>
            {expanded && (
              <div className="bd-post-details">
                <div className="bd-post-tags">
                  {safeArr(p.categories).map(c => (
                    <span key={c.id} className="bd-tag">{c.name}</span>
                  ))}
                  {safeArr(p.categories).length === 0 && <span className="bd-tag">未分类</span>}
                  <span className="bd-tag"><Eye size={10} style={{ display: 'inline', marginRight: 4 }} />{p.viewCount ?? 0}</span>
                </div>
                <p className="bd-post-desc">{p.excerpt || '暂无摘要'}</p>
                <div className="bd-post-actions">
                  <button type="button" className="bd-btn bd-btn-ghost" onClick={() => onEdit(p.id)}>编辑</button>
                </div>
              </div>
            )}
          </div>
        );
      })
    )}
  </div>
  );
}

export default function BlogDashboard({ brandHref, initialTab }: { brandHref?: string; initialTab?: Tab }) {
  const { signOut } = useAuth();
  const [tab, setTab] = useState<Tab>(initialTab ?? 'overview');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [globalSearch, setGlobalSearch] = useState('');
  const [userDisplay, setUserDisplay] = useState({ name: '我', avatar: '' });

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
  const featuredImageInputRef = useRef<HTMLInputElement>(null);

  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [tagName, setTagName] = useState('');
  const [tagSlug, setTagSlug] = useState('');
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkDesc, setLinkDesc] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [settingsDraft, setSettingsDraft] = useState<AdminSettingRecord>({});

  const toast = (t: string) => { setMsg(t); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setMsg(''), 2200); };

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user');
      const u = raw ? JSON.parse(raw) : {};
      setUserDisplay({
        name: u.nickname || u.username || u.name || '我',
        avatar: resolveStoredAvatar({}),
      });
    } catch { /* ignore */ }
  }, []);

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
      const rawComments = Array.isArray(cml) ? cml : (cml as { records?: AdminComment[] }).records || [];
      setComments(safeArr(rawComments));
      setLinks(safeArr(ll));
      const loadedSettings = sl || {};
      setSettings(loadedSettings);
      const avatar = resolveStoredAvatar(loadedSettings);
      if (avatar) {
        setUserDisplay(prev => ({ ...prev, avatar }));
      }
    } catch { toast('加载数据失败'); }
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
    if (!postTitle.trim()) { toast('请输入文章标题'); return; }
    let slug = postTitle.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9一-鿿-]/g, '').slice(0, 80);
    if (!slug) slug = `post-${Date.now()}`;
    const payload: AdminPostPayload = {
      title: postTitle.trim(), slug, excerpt: postExcerpt, content: postContent, status,
      isTop: 0, allowComment: postAllowComment, categoryIds: postCategoryIds, tagIds: postTagIds,
      ...(postFeaturedImage ? { featuredImage: postFeaturedImage } : {}),
    };
    try {
      if (editId) {
        await api.updateAdminPost(editId, payload);
        toast(payload.status === 'published' ? '已更新，前台已同步' : '已更新');
      } else {
        await api.createAdminPost(payload);
        toast(status === 'published' ? '已发布，前台可见' : '已保存草稿');
        resetWrite();
      }
      await loadAll();
      if (payload.status === 'published') notifyArticlesUpdated();
    } catch { toast('保存失败'); }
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
    } catch { toast('获取详情失败'); }
  };

  const deletePost = async (id: number) => {
    if (!confirm('确定删除这篇文章？')) return;
    try { await api.deleteAdminPost(id); toast('已删除'); await loadAll(); notifyArticlesUpdated(); } catch { toast('删除失败'); }
  };

  const approveComment = async (id: number) => {
    try { await api.updateAdminCommentStatus(id, 'approved'); await loadAll(); } catch { toast('操作失败'); }
  };

  const deleteComment = async (id: number) => {
    if (!confirm('确定删除？')) return;
    try { await api.deleteAdminComment(id); await loadAll(); } catch { toast('删除失败'); }
  };

  const addCategory = async () => {
    if (!catName.trim()) return;
    try {
      await api.createAdminCategory({ name: catName.trim(), slug: catSlug.trim() || catName.trim().toLowerCase().replace(/\s+/g, '-') });
      toast('已添加'); setCatName(''); setCatSlug(''); await loadAll();
    } catch { toast('添加失败'); }
  };

  const deleteCategory = async (id: number) => {
    if (!confirm('确定删除？')) return;
    try { await api.deleteAdminCategory(id); await loadAll(); } catch { toast('删除失败'); }
  };

  const addTag = async () => {
    if (!tagName.trim()) return;
    try {
      await api.createAdminTag({ name: tagName.trim(), slug: tagSlug.trim() || tagName.trim().toLowerCase().replace(/\s+/g, '-') });
      toast('已添加'); setTagName(''); setTagSlug(''); await loadAll();
    } catch { toast('添加失败'); }
  };

  const deleteTag = async (id: number) => {
    if (!confirm('确定删除？')) return;
    try { await api.deleteAdminTag(id); await loadAll(); } catch { toast('删除失败'); }
  };

  const addLink = async () => {
    if (!linkName.trim() || !linkUrl.trim()) return;
    try {
      await api.createAdminLink({ name: linkName.trim(), url: linkUrl.trim(), description: linkDesc, sortOrder: links.length + 1, target: '_blank', status: 1 });
      toast('已添加'); setLinkName(''); setLinkUrl(''); setLinkDesc(''); await loadAll();
    } catch { toast('添加失败'); }
  };

  const deleteLink = async (id: number) => {
    if (!confirm('确定删除？')) return;
    try { await api.deleteAdminLink(id); await loadAll(); } catch { toast('删除失败'); }
  };

  const persistAvatarLocally = (dataUrl: string) => {
    localStorage.setItem(LOCAL_AVATAR_KEY, dataUrl);
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw) as Record<string, unknown>;
        u.avatar = dataUrl;
        localStorage.setItem('user', JSON.stringify(u));
      }
    } catch { /* ignore */ }
    setUserDisplay(prev => ({ ...prev, avatar: dataUrl }));
  };

  const buildSettingsPayload = (): { payload: AdminSettingRecord; avatarSkipped: boolean } => {
    const payload: AdminSettingRecord = {};
    for (const key of SETTINGS_KEYS) {
      const val = settingsDraft[key];
      if (val !== undefined && val !== null) payload[key] = val;
    }
    let avatarSkipped = false;
    const avatar = userDisplay.avatar;
    if (!avatar) {
      payload.author_avatar = '';
    } else if (avatar.startsWith('data:image')) {
      if (avatar.length <= 60000) {
        payload.author_avatar = avatar;
      } else {
        avatarSkipped = true;
      }
    } else {
      payload.author_avatar = avatar;
    }
    return { payload, avatarSkipped };
  };

  const saveSettings = async () => {
    try {
      const { payload, avatarSkipped } = buildSettingsPayload();
      await api.updateAdminSettings(payload);
      if (avatarSkipped) {
        toast('设置已保存；头像过大，请重新上传');
      } else {
        toast('已保存');
      }
      await loadAll();
    } catch {
      toast('保存失败');
    }
  };

  const applyLocalAvatar = (dataUrl: string) => {
    persistAvatarLocally(dataUrl);
    toast('头像已更新');
  };

  const handleFeaturedImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('请选择图片文件'); return; }
    if (file.size > 5 * 1024 * 1024) { toast('图片不能超过 5MB'); return; }
    e.target.value = '';
    try {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setPostFeaturedImage(result);
      };
      reader.readAsDataURL(file);
    } catch {
      toast('图片处理失败，请换一张试试');
    }
  };

  const clearFeaturedImage = () => {
    setPostFeaturedImage('');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('请选择图片文件'); return; }
    if (file.size > 2 * 1024 * 1024) { toast('图片不能超过 2MB'); return; }
    e.target.value = '';
    try {
      const compressed = await compressImageForAvatar(file);
      applyLocalAvatar(compressed);
    } catch {
      toast('图片处理失败，请换一张试试');
    }
  };

  const clearLocalAvatar = () => {
    localStorage.removeItem(LOCAL_AVATAR_KEY);
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw) as Record<string, unknown>;
        delete u.avatar;
        delete u.avatarUrl;
        localStorage.setItem('user', JSON.stringify(u));
      }
    } catch { /* ignore */ }
    setUserDisplay(prev => ({ ...prev, avatar: '' }));
    toast('已恢复默认头像');
  };

  const handleLogout = async () => {
    if (!confirm('确定退出登录？')) return;
    try {
      await signOut();
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/';
    } catch {
      toast('退出失败');
    }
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

  const handleGlobalSearch = (val: string) => {
    setGlobalSearch(val);
    if (val.trim()) {
      setTab('posts');
      handleSearch(val);
    }
  };

  const pendingComments = comments.filter(c => c.status === 'pending');
  const latestComments = safeArr(dash?.latestComments).length > 0
    ? safeArr(dash?.latestComments)
    : comments.slice(0, 5);

  const progressBars = useMemo(() => {
    const sent = posts.length;
    const interviews = dash?.publishedPostCount ?? posts.filter(p => p.status === 'published').length;
    const hires = dash?.commentCount ?? comments.length;
    const max = Math.max(sent, interviews, hires, 1);
    const heights = [
      Math.round((sent / max) * 100),
      Math.round((interviews / max) * 100),
      Math.round((hires / max) * 100),
    ];
    return { sent, interviews, hires, heights };
  }, [posts, dash, comments]);

  if (loading) {
    return <div className="bd-loading">加载中…</div>;
  }

  return (
    <div className="bd-root">
      {msg && <div className="bd-toast">{msg}</div>}

      <motion.header
        className="bd-topnav"
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: easeOut }}
      >
        {brandHref ? (
          <a href={brandHref} className="bd-brand" style={{ textDecoration: 'none', color: 'inherit' }}>
            <BrandLogo />
            <span className="bd-brand-text">BlogHub</span>
          </a>
        ) : (
          <div className="bd-brand">
            <BrandLogo />
            <span className="bd-brand-text">BlogHub</span>
          </div>
        )}

        <nav className="bd-nav-tabs" aria-label="管理导航">
          {tabDefs.map(t => {
            const isActive = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                className={`bd-nav-tab ${isActive ? 'active' : ''}`}
                onClick={() => { setTab(t.key); if (t.key === 'write' && !editId) resetWrite(); }}
              >
                {isActive && (
                  <motion.span
                    className="bd-nav-indicator"
                    layoutId="bd-nav-pill"
                    transition={navSpring}
                  />
                )}
                <span className="bd-nav-tab-inner">
                  <motion.span
                    className="bd-nav-tab-icon"
                    animate={{ scale: isActive ? 1.08 : 1 }}
                    transition={{ duration: 0.22, ease: easeOut }}
                  >
                    <t.Icon size={16} strokeWidth={isActive ? 2 : 1.5} />
                  </motion.span>
                  <span>{t.label}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <motion.div
          className="bd-topnav-actions"
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: easeOut }}
        >
          <div className="bd-search">
            <Search size={16} color="#8b92a5" />
            <input
              value={globalSearch}
              onChange={e => handleGlobalSearch(e.target.value)}
              placeholder="搜索文章…"
            />
          </div>
          <button type="button" className="bd-icon-btn" aria-label="设置" onClick={() => setTab('settings')}>
            <Settings size={18} />
          </button>
          <button type="button" className="bd-icon-btn" aria-label="通知" onClick={() => setTab('comments')}>
            <Bell size={18} />
            {pendingComments.length > 0 && <span className="bd-notify-dot" />}
          </button>
          <div className="bd-avatar">
            {userDisplay.avatar ? (
              <img src={userDisplay.avatar} alt="" />
            ) : (
              userDisplay.name[0]?.toUpperCase()
            )}
          </div>
        </motion.div>
      </motion.header>

      <main className="bd-main">
        <div className="bd-main-inner">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              className="bd-tab-panel"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.32, ease: easeOut }}
            >

          {tab === 'overview' && (
            <div className="bd-dashboard-grid">
              <div className="bd-card">
                <div className="bd-card-header">
                  <h2 className="bd-card-title"><BarChart3 size={18} /> 阅读统计</h2>
                  <select className="bd-select-pill" defaultValue="week">
                    <option value="week">本周</option>
                    <option value="month">本月</option>
                  </select>
                </div>
                <VisitTracker visitCount={dash?.visitCount ?? 0} posts={posts} />
              </div>

              <RecentPostsCard
                posts={posts}
                onSeeAll={() => setTab('posts')}
                onEdit={editPost}
              />

              <div className="bd-card">
                <div className="bd-card-header">
                  <h2 className="bd-card-title"><Users size={18} /> 待处理评论</h2>
                  <button type="button" className="bd-card-link" onClick={() => setTab('comments')}>查看全部</button>
                </div>
                {latestComments.length === 0 ? (
                  <div className="bd-empty">暂无评论</div>
                ) : (
                  latestComments.slice(0, 4).map((c, i) => (
                    <div key={c.id} className="bd-connect-item">
                      <div className="bd-connect-avatar">{(c.authorName || '匿')[0]}</div>
                      <div className="bd-connect-info">
                        <div className="bd-connect-name">
                          {c.authorName || '匿名'}
                          <span className={`bd-pill ${c.status === 'pending' ? 'bd-pill-level-senior' : 'bd-pill-level-middle'}`}>
                            {c.status === 'pending' ? '待审核' : '已处理'}
                          </span>
                        </div>
                        <div className="bd-connect-role">{c.content}</div>
                      </div>
                      {c.status === 'pending' && (
                        <button type="button" className="bd-connect-add" onClick={() => approveComment(c.id)} aria-label="通过">
                          <Check size={16} />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="bd-card">
                <div className="bd-card-header">
                  <h2 className="bd-card-title"><LayoutDashboard size={18} /> 内容进度</h2>
                  <select className="bd-select-pill" defaultValue="all">
                    <option value="all">全部时间</option>
                  </select>
                </div>
                <div className="bd-progress-stats">
                  <div>
                    <div className="bd-progress-stat-value">{progressBars.sent}</div>
                    <div className="bd-progress-stat-label">文章总数</div>
                  </div>
                  <div>
                    <div className="bd-progress-stat-value">{progressBars.interviews}</div>
                    <div className="bd-progress-stat-label">已发布</div>
                  </div>
                  <div>
                    <div className="bd-progress-stat-value">{progressBars.hires}</div>
                    <div className="bd-progress-stat-label">评论数</div>
                  </div>
                </div>
                <div className="bd-progress-bars">
                  {progressBars.heights.map((h, i) => (
                    <div
                      key={i}
                      className={`bd-progress-bar ${i === 1 ? 'accent' : ''}`}
                      style={{ height: `${Math.max(h, 12)}%` }}
                    />
                  ))}
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div
                      key={`extra-${i}`}
                      className="bd-progress-bar"
                      style={{ height: `${20 + (i % 5) * 12}%`, opacity: 0.5 }}
                    />
                  ))}
                </div>
              </div>

              <div className="bd-cta-card">
                <div>
                  <h3 className="bd-cta-title">开始创作新内容</h3>
                  <p className="bd-cta-desc">撰写并发布文章，与读者分享你的想法与见解。</p>
                </div>
                <button
                  type="button"
                  className="bd-cta-btn"
                  onClick={() => { resetWrite(); setTab('write'); }}
                >
                  立即写文章 <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}

          {tab === 'write' && (
            <div className="bd-panel">
              <div className="bd-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h1>{editId ? '编辑文章' : '写文章'}</h1>
                  <p>{editId ? '修改已有内容' : '创作新内容'}</p>
                </div>
                {editId && (
                  <button type="button" className="bd-btn bd-btn-secondary" onClick={resetWrite}>新文章</button>
                )}
              </div>
              <div className="bd-form-grid">
                <input
                  className="bd-input bd-title-input"
                  value={postTitle}
                  onChange={e => setPostTitle(e.target.value)}
                  placeholder="文章标题"
                />
                <div style={{ display: 'flex', gap: 16 }}>
                  <input className="bd-input" style={{ flex: 1 }} value={postExcerpt} onChange={e => setPostExcerpt(e.target.value)} placeholder="摘要（可选）" />
                  <select className="bd-input" style={{ width: 120 }} value={postStatus} onChange={e => setPostStatus(e.target.value)}>
                    <option value="draft">草稿</option>
                    <option value="published">发布</option>
                  </select>
                </div>
                <div>
                  <label className="bd-form-label">封面图片</label>
                  <input
                    ref={featuredImageInputRef}
                    type="file"
                    accept="image/*"
                    className="bd-avatar-file-input"
                    onChange={handleFeaturedImageUpload}
                    style={{ display: 'none' }}
                  />
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="bd-btn bd-btn-secondary"
                      onClick={() => featuredImageInputRef.current?.click()}
                    >
                      <Upload size={14} /> 从本地上传
                    </button>
                    {postFeaturedImage && (
                      <button type="button" className="bd-btn bd-btn-ghost" onClick={clearFeaturedImage}>
                        清除图片
                      </button>
                    )}
                  </div>
                  {postFeaturedImage && (
                    <div style={{ marginTop: 12, maxWidth: 300 }}>
                      <img src={postFeaturedImage} alt="封面预览" style={{ width: '100%', borderRadius: 8 }} />
                    </div>
                  )}
                </div>
                <div>
                  <label className="bd-form-label">分类</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                    {categories.map(c => {
                      const sel = postCategoryIds.includes(c.id);
                      return (
                        <button key={c.id} type="button" className={`bd-chip ${sel ? 'selected' : ''}`}
                          onClick={() => sel ? setPostCategoryIds(p => p.filter(x => x !== c.id)) : setPostCategoryIds(p => [...p, c.id])}>
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                  <input className="bd-input" style={{ width: 180, fontSize: 12 }} value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="+ 快速添加分类"
                    onKeyDown={e => {
                      if (e.key === 'Enter' && newCatName.trim()) {
                        api.createAdminCategory({ name: newCatName.trim(), slug: newCatName.trim().toLowerCase().replace(/\s+/g, '-') })
                          .then(c => { setCategories(p => [...p, c]); setNewCatName(''); toast('已添加'); })
                          .catch(() => toast('失败'));
                      }
                    }} />
                </div>
                <div>
                  <label className="bd-form-label">标签</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                    {tags.map(t => {
                      const sel = postTagIds.includes(t.id);
                      return (
                        <button key={t.id} type="button" className={`bd-chip ${sel ? 'selected' : ''}`}
                          onClick={() => sel ? setPostTagIds(p => p.filter(x => x !== t.id)) : setPostTagIds(p => [...p, t.id])}>
                          <Hash size={10} /> {t.name}
                        </button>
                      );
                    })}
                  </div>
                  <input className="bd-input" style={{ width: 180, fontSize: 12 }} value={newTagName} onChange={e => setNewTagName(e.target.value)} placeholder="+ 快速添加标签"
                    onKeyDown={e => {
                      if (e.key === 'Enter' && newTagName.trim()) {
                        api.createAdminTag({ name: newTagName.trim(), slug: newTagName.trim().toLowerCase().replace(/\s+/g, '-') })
                          .then(t => { setTags(p => [...p, t]); setNewTagName(''); toast('已添加'); })
                          .catch(() => toast('失败'));
                      }
                    }} />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--bd-muted)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={postAllowComment === 1} onChange={e => setPostAllowComment(e.target.checked ? 1 : 0)} />
                  允许评论
                </label>
                <div>
                  <label className="bd-form-label">正文</label>
                  <textarea className="bd-input bd-textarea" value={postContent} onChange={e => setPostContent(e.target.value)} placeholder="开始写作…" />
                </div>
                <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingTop: 8 }}>
                  <button type="button" className="bd-btn bd-btn-secondary" onClick={() => savePost('draft')}>保存草稿</button>
                  <button type="button" className="bd-btn bd-btn-primary" onClick={() => savePost('published')}>发布文章</button>
                </div>
              </div>
            </div>
          )}

          {tab === 'posts' && (
            <div className="bd-panel">
              <div className="bd-panel-toolbar">
                <div className="bd-panel-header" style={{ marginBottom: 0 }}>
                  <h1>文章管理</h1>
                  <p>{posts.length} 篇文章</p>
                </div>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div className="bd-search" style={{ minWidth: 160 }}>
                    <Search size={14} />
                    <input value={searchKeyword} onChange={e => handleSearch(e.target.value)} placeholder="搜索…" style={{ width: 100 }} />
                  </div>
                  <button type="button" className="bd-btn bd-btn-primary" onClick={() => { resetWrite(); setTab('write'); }}>
                    <Plus size={14} /> 新建
                  </button>
                </div>
              </div>
              {posts.length === 0 ? (
                <div className="bd-empty">暂无文章</div>
              ) : (
                <div className="bd-table-wrap">
                  <table className="bd-table">
                    <thead>
                      <tr>
                        {['标题', '状态', '分类', '阅读', '日期', '操作'].map(h => (
                          <th key={h} style={{ textAlign: h === '操作' ? 'right' : 'left' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {posts.map(p => (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 500, maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</td>
                          <td><StatusPill variant={p.status === 'published' ? 'published' : 'draft'} /></td>
                          <td style={{ color: 'var(--bd-muted)', fontSize: 12 }}>{safeArr(p.categories).map(c => c.name).join(', ') || '—'}</td>
                          <td style={{ color: 'var(--bd-faint)', fontSize: 12 }}>{p.viewCount || 0}</td>
                          <td style={{ color: 'var(--bd-faint)', fontSize: 12 }}>{fd(p.publishedAt ?? p.createdAt)}</td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                              <button type="button" className="bd-btn bd-btn-ghost" onClick={() => editPost(p.id)}>编辑</button>
                              <button type="button" className="bd-btn bd-btn-ghost bd-btn-danger" onClick={() => deletePost(p.id)}><Trash2 size={12} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'comments' && (
            <div className="bd-panel">
              <div className="bd-panel-header">
                <h1>评论管理</h1>
                <p>{comments.length} 条评论 · {pendingComments.length} 条待审核</p>
              </div>
              {comments.length === 0 ? (
                <div className="bd-empty">暂无评论</div>
              ) : (
                comments.map(c => (
                  <div key={c.id} className="bd-comment-row">
                    <div className="bd-connect-avatar">{(c.authorName || '匿')[0]}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span style={{ fontWeight: 600, fontSize: 14 }}>{c.authorName || '匿名'}</span>
                        <StatusPill variant={c.status === 'approved' ? 'approved' : c.status === 'pending' ? 'pending' : 'spam'} />
                        <span style={{ fontSize: 11, color: 'var(--bd-faint)' }}>{fd(c.createdAt)}</span>
                      </div>
                      <p style={{ fontSize: 13, margin: 0, lineHeight: 1.6 }}>{c.content}</p>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {c.status !== 'approved' && (
                        <button type="button" className="bd-btn bd-btn-ghost" onClick={() => approveComment(c.id)}>
                          <Check size={12} /> 通过
                        </button>
                      )}
                      <button type="button" className="bd-btn bd-btn-ghost bd-btn-danger" onClick={() => deleteComment(c.id)}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'categories' && (
            <div className="bd-panel">
              <div className="bd-panel-header">
                <h1>分类管理</h1>
                <p>{categories.length} 个分类</p>
              </div>
              <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
                <input className="bd-input" style={{ flex: 1 }} value={catName} onChange={e => setCatName(e.target.value)} placeholder="名称" />
                <input className="bd-input" style={{ flex: 1 }} value={catSlug} onChange={e => setCatSlug(e.target.value)} placeholder="slug" />
                <button type="button" className="bd-btn bd-btn-primary" onClick={addCategory}><Plus size={14} /> 添加</button>
              </div>
              <div className="bd-category-grid">
                {categories.length === 0 ? (
                  <div className="bd-empty" style={{ gridColumn: '1 / -1' }}>暂无分类</div>
                ) : (
                  categories.map(c => (
                    <div key={c.id} className="bd-category-card">
                      <div>
                        <div style={{ fontWeight: 500, fontSize: 14 }}>{c.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--bd-faint)' }}>{c.slug}</div>
                      </div>
                      <button type="button" className="bd-btn bd-btn-ghost bd-btn-danger" onClick={() => deleteCategory(c.id)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'links' && (
            <div className="bd-panel">
              <div className="bd-panel-header">
                <h1>友链管理</h1>
                <p>{links.length} 个链接</p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                <div style={{ display: 'flex', gap: 12 }}>
                  <input className="bd-input" style={{ flex: 1 }} value={linkName} onChange={e => setLinkName(e.target.value)} placeholder="名称" />
                  <input className="bd-input" style={{ flex: 2 }} value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="URL" />
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <input className="bd-input" style={{ flex: 1 }} value={linkDesc} onChange={e => setLinkDesc(e.target.value)} placeholder="描述（可选）" />
                  <button type="button" className="bd-btn bd-btn-primary" onClick={addLink}><Plus size={14} /> 添加</button>
                </div>
              </div>
              {links.length === 0 ? (
                <div className="bd-empty">暂无友链</div>
              ) : (
                links.map(l => (
                  <div key={l.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--bd-border)' }}>
                    <div>
                      <div style={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Globe size={12} color="var(--bd-faint)" /> {l.name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--bd-faint)', marginTop: 2 }}>{l.url}</div>
                    </div>
                    <button type="button" className="bd-btn bd-btn-ghost bd-btn-danger" onClick={() => deleteLink(l.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'settings' && (
            <div className="bd-panel" style={{ maxWidth: 560 }}>
              <div className="bd-panel-header">
                <h1>博客设置</h1>
                <p>自定义博客展示信息</p>
              </div>
              <div className="bd-form-grid">
                <div>
                  <label className="bd-form-label">管理员头像</label>
                  <div className="bd-avatar-settings">
                    <div className="bd-avatar bd-avatar--large">
                      {userDisplay.avatar ? (
                        <img src={userDisplay.avatar} alt="" />
                      ) : (
                        userDisplay.name[0]?.toUpperCase()
                      )}
                    </div>
                    <div className="bd-avatar-settings-actions">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        className="bd-avatar-file-input"
                        onChange={handleAvatarUpload}
                      />
                      <button
                        type="button"
                        className="bd-btn bd-btn-secondary"
                        onClick={() => avatarInputRef.current?.click()}
                      >
                        <Upload size={14} /> 从本地上传
                      </button>
                      {userDisplay.avatar && (
                        <button type="button" className="bd-btn bd-btn-ghost" onClick={clearLocalAvatar}>
                          恢复默认
                        </button>
                      )}
                      <p className="bd-avatar-settings-hint">支持 JPG、PNG、GIF，最大 2MB（上传后自动压缩）。点击「保存设置」同步到服务器。</p>
                    </div>
                  </div>
                </div>
                {SETTINGS_KEYS.map(key => {
                  const labels: Record<string, string> = { site_name: '站点名称', site_description: '站点描述', author_name: '作者', author_bio: '作者简介', footer_text: '页脚文字' };
                  return (
                    <div key={key}>
                      <label className="bd-form-label">{labels[key]}</label>
                      {key === 'author_bio'
                        ? <textarea className="bd-input bd-textarea" style={{ minHeight: 80 }} value={settingsDraft[key] || ''} onChange={e => setSettingsDraft(p => ({ ...p, [key]: e.target.value }))} rows={3} />
                        : <input className="bd-input" style={{ width: '100%' }} value={settingsDraft[key] || ''} onChange={e => setSettingsDraft(p => ({ ...p, [key]: e.target.value }))} />
                      }
                    </div>
                  );
                })}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                  <button type="button" className="bd-btn bd-btn-ghost bd-btn-danger" onClick={handleLogout}>
                    <LogOut size={14} /> 退出登录
                  </button>
                  <button type="button" className="bd-btn bd-btn-primary" onClick={saveSettings}>保存设置</button>
                </div>
              </div>
            </div>
          )}

            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
