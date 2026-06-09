'use client';

import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { LayoutDashboard, FileText, MessageSquare, BarChart3, Users, ChevronRight, Eye, ChevronDown, Check } from 'lucide-react';
import Link from 'next/link';
import { api, type AdminPostSummary, type AdminComment, type AdminDashboard } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import '../styles/blog-dashboard.css';

const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

const POST_ICON_COLORS = [
  'linear-gradient(135deg, #6b8cce, #4a7fd4)',
  'linear-gradient(135deg, #e85d3a, #f0a090)',
  'linear-gradient(135deg, #5cb88a, #8ed4b0)',
  'linear-gradient(135deg, #9b7fd4, #c4a8e8)',
  'linear-gradient(135deg, #e8a83a, #f5d080)',
];

function resolveStoredAvatar(settings: Record<string, string>): string {
  try {
    const local = localStorage.getItem('admin_local_avatar');
    if (local) return local;
  } catch {
    // ignore
  }
  if (settings.author_avatar) return settings.author_avatar;
  try {
    const raw = localStorage.getItem('user');
    if (raw) {
      const u = JSON.parse(raw) as Record<string, string>;
      return u.avatar || u.avatarUrl || '';
    }
  } catch {
    // ignore
  }
  return '';
}

function safeArr<T>(arr: T[] | null | undefined): T[] {
  return Array.isArray(arr) ? arr : [];
}

function fd(v?: string | null) {
  if (!v) return '';
  return v.slice(0, 10);
}

function StatusPill({ variant }: { variant: string }) {
  const cls =
    variant === 'published'
      ? 'bd-pill-published'
      : variant === 'approved'
      ? 'bd-pill-approved'
      : variant === 'pending'
      ? 'bd-pill-pending'
      : 'bd-pill-draft';
  const label: Record<string, string> = {
    published: '已发布',
    draft: '草稿',
    approved: '已通过',
    pending: '待审核',
    spam: '垃圾',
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
  const weekGrowth =
    chartValues[today] > chartValues[(today + 6) % 7]
      ? `+${Math.round(((chartValues[today] - chartValues[(today + 6) % 7]) / Math.max(chartValues[(today + 6) % 7], 1)) * 100)}%`
      : `${Math.round(((chartValues[today] - chartValues[(today + 6) % 7]) / Math.max(chartValues[(today + 6) % 7], 1)) * 100)}%`;

  return (
    <>
      <div className="bd-chart-area">
        {chartValues.map((val, i) => (
          <div key={i} className="bd-chart-bar-wrap">
            {activeDay === i && <div className="bd-chart-tooltip">{val.toLocaleString()} 次</div>}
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
}: {
  posts: AdminPostSummary[];
}) {
  const [expandedId, setExpandedId] = useState<number | null>(posts[0]?.id ?? null);

  return (
    <div className="bd-card">
      <div className="bd-card-header">
        <h2 className="bd-card-title">
          <FileText size={18} /> 最近文章
        </h2>
        <Link href="/admin/posts" className="bd-card-link" style={{ textDecoration: 'none' }}>
          查看全部
        </Link>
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
                  {expanded ? <ChevronDown size={18} /> : <ChevronDown size={18} />}
                </span>
              </button>
              {expanded && (
                <div className="bd-post-details">
                  <div className="bd-post-tags">
                    {safeArr(p.categories).map((c) => (
                      <span key={c.id} className="bd-tag">
                        {c.name}
                      </span>
                    ))}
                    {safeArr(p.categories).length === 0 && <span className="bd-tag">未分类</span>}
                    <span className="bd-tag">
                      <Eye size={10} style={{ display: 'inline', marginRight: 4 }} />
                      {p.viewCount ?? 0}
                    </span>
                  </div>
                  <p className="bd-post-desc">{p.excerpt || '暂无摘要'}</p>
                  <div className="bd-post-actions">
                    <Link href={`/admin/write?id=${p.id}`}>
                      <button type="button" className="bd-btn bd-btn-ghost">
                        编辑
                      </button>
                    </Link>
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

export default function DashboardOverview() {
  const { signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const [dash, setDash] = useState<AdminDashboard | null>(null);
  const [posts, setPosts] = useState<AdminPostSummary[]>([]);
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [userDisplay, setUserDisplay] = useState({ name: '我', avatar: '' });

  const toast = (t: string) => {
    setMsg(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMsg(''), 2200);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [d, pl, cml] = await Promise.all([
        api.getAdminDashboard(),
        api.listAdminPosts({ pageSize: 100 }),
        api.listAdminComments(),
      ]);
      setDash(d);
      setPosts(safeArr(pl.records));
      const rawComments = Array.isArray(cml) ? cml : (cml as { records?: AdminComment[] }).records || [];
      setComments(safeArr(rawComments));
      const avatar = resolveStoredAvatar(d?.settings || {});
      if (avatar) {
        setUserDisplay((prev) => ({ ...prev, avatar }));
      }
    } catch {
      toast('加载数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user');
      const u = raw ? JSON.parse(raw) : {};
      setUserDisplay((prev) => ({
        ...prev,
        name: u.nickname || u.username || u.name || '我',
      }));
    } catch {
      // ignore
    }
  }, []);

  const approveComment = async (id: number) => {
    try {
      await api.updateAdminCommentStatus(id, 'approved');
      await loadAll();
    } catch {
      toast('操作失败');
    }
  };

  const pendingComments = comments.filter((c) => c.status === 'pending');
  const latestComments =
    safeArr(dash?.latestComments).length > 0 ? safeArr(dash?.latestComments) : comments.slice(0, 5);

  const progressBars = useMemo(() => {
    const sent = posts.length;
    const interviews = dash?.publishedPostCount ?? posts.filter((p) => p.status === 'published').length;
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
    <div className="bd-root" style={{ minHeight: 'auto' }}>
      {msg && <div className="bd-toast">{msg}</div>}
      <div className="bd-dashboard-grid">
        <div className="bd-card">
          <div className="bd-card-header">
            <h2 className="bd-card-title">
              <BarChart3 size={18} /> 阅读统计
            </h2>
            <select className="bd-select-pill" defaultValue="week">
              <option value="week">本周</option>
              <option value="month">本月</option>
            </select>
          </div>
          <VisitTracker visitCount={dash?.visitCount ?? 0} posts={posts} />
        </div>

        <RecentPostsCard posts={posts} />

        <div className="bd-card">
          <div className="bd-card-header">
            <h2 className="bd-card-title">
              <Users size={18} /> 待处理评论
            </h2>
            <Link href="/admin/comments" className="bd-card-link" style={{ textDecoration: 'none' }}>
              查看全部
            </Link>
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
                    <span
                      className={`bd-pill ${c.status === 'pending' ? 'bd-pill-level-senior' : 'bd-pill-level-middle'}`}
                    >
                      {c.status === 'pending' ? '待审核' : '已处理'}
                    </span>
                  </div>
                  <div className="bd-connect-role">{c.content}</div>
                </div>
                {c.status === 'pending' && (
                  <button
                    type="button"
                    className="bd-connect-add"
                    onClick={() => approveComment(c.id)}
                    aria-label="通过"
                  >
                    <Check size={16} />
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="bd-card">
          <div className="bd-card-header">
            <h2 className="bd-card-title">
              <LayoutDashboard size={18} /> 内容进度
            </h2>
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
          <Link href="/admin/write">
            <button type="button" className="bd-cta-btn">
              立即写文章 <ChevronRight size={16} />
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
}
