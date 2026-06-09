'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api, type AdminComment } from '@/services/api';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface CommentTreeNode {
  comment: AdminComment;
  children: CommentTreeNode[];
  depth: number;
}

interface CommentLikeState {
  liked: boolean;
  count: number;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/** 将扁平的评论列表按 parentId 组装成树 */
function buildCommentTree(comments: AdminComment[]): CommentTreeNode[] {
  const map = new Map<number, CommentTreeNode>();
  const roots: CommentTreeNode[] = [];

  // 先创建所有节点
  for (const c of comments) {
    map.set(c.id, { comment: c, children: [], depth: 0 });
  }

  // 建立父子关系
  for (const node of map.values()) {
    const parentId = node.comment.parentId;
    if (parentId != null && map.has(parentId)) {
      const parent = map.get(parentId)!;
      node.depth = parent.depth + 1;
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

/** localStorage 键名：每个评论的赞数 */
function likeCountKey(commentId: number) {
  return `comment_like_count_${commentId}`;
}

/** localStorage 键名：当前用户是否已赞 */
function likeUserKey(commentId: number, userId: string) {
  return `comment_like_user_${commentId}_${userId}`;
}

function getStoredLikeState(commentId: number, userId: string): CommentLikeState {
  if (typeof window === 'undefined') return { liked: false, count: 0 };
  const count = parseInt(localStorage.getItem(likeCountKey(commentId)) || '0', 10);
  const liked = localStorage.getItem(likeUserKey(commentId, userId)) === '1';
  return { liked, count: isNaN(count) ? 0 : count };
}

function toggleLike(commentId: number, userId: string): CommentLikeState {
  const prev = getStoredLikeState(commentId, userId);
  if (prev.liked) {
    const newCount = Math.max(0, prev.count - 1);
    localStorage.setItem(likeCountKey(commentId), String(newCount));
    localStorage.removeItem(likeUserKey(commentId, userId));
    return { liked: false, count: newCount };
  } else {
    const newCount = prev.count + 1;
    localStorage.setItem(likeCountKey(commentId), String(newCount));
    localStorage.setItem(likeUserKey(commentId, userId), '1');
    return { liked: true, count: newCount };
  }
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function SkeletonComment() {
  return (
    <div style={{ display: 'flex', gap: 10, padding: '14px 0', borderBottom: '1px solid #f0f0f0' }}>
      <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#e5e5ea', flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div style={{ width: 80, height: 12, background: '#e5e5ea', borderRadius: 4, marginBottom: 8 }} />
        <div style={{ width: '60%', height: 10, background: '#f0f0f0', borderRadius: 4, marginBottom: 4 }} />
        <div style={{ width: '40%', height: 10, background: '#f0f0f0', borderRadius: 4 }} />
      </div>
    </div>
  );
}

function EmptyComments() {
  return (
    <div style={{ textAlign: 'center', padding: '2rem 0', color: '#86868b', fontSize: '0.85rem' }}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        style={{ width: 40, height: 40, margin: '0 auto 12px', opacity: 0.3 }}
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      <p style={{ margin: 0 }}>暂无评论，来说点什么吧</p>
    </div>
  );
}

function ErrorComments({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div style={{ textAlign: 'center', padding: '2rem 0', color: '#c73a3a', fontSize: '0.85rem' }}>
      <p style={{ margin: '0 0 8px' }}>加载评论失败：{message}</p>
      <button
        onClick={onRetry}
        style={{
          background: 'none',
          border: '1px solid #c73a3a',
          borderRadius: 6,
          padding: '4px 14px',
          color: '#c73a3a',
          cursor: 'pointer',
          fontSize: '0.8rem',
          fontFamily: 'inherit',
        }}
      >
        重试
      </button>
    </div>
  );
}

function LoginPrompt() {
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '1.5rem 1rem',
        background: '#f9f9fb',
        borderRadius: 10,
        border: '1px dashed #d2d2d7',
      }}
    >
      <p style={{ margin: '0 0 6px', fontSize: '0.85rem', color: '#86868b' }}>
        请登录后发表评论
      </p>
      <a
        href="/login"
        style={{
          fontSize: '0.82rem',
          color: '#5856d6',
          textDecoration: 'none',
          fontWeight: 500,
        }}
      >
        去登录 →
      </a>
    </div>
  );
}

function CommentAvatar({ name }: { name: string }) {
  const initial = (name || '匿').charAt(0).toUpperCase();
  const colors = ['#5856d6', '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#ffeaa7', '#dfe6e9', '#fd79a8'];
  const colorIndex = (name || '?').charCodeAt(0) % colors.length;

  return (
    <div
      style={{
        width: 32,
        height: 32,
        borderRadius: '50%',
        background: colors[colorIndex],
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '0.8rem',
        fontWeight: 600,
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      {initial}
    </div>
  );
}

function LikeButton({
  commentId,
  userId,
}: {
  commentId: number;
  userId: string;
}) {
  const [state, setState] = useState<CommentLikeState>(() => getStoredLikeState(commentId, userId));

  const handleToggle = () => {
    const next = toggleLike(commentId, userId);
    setState(next);
  };

  return (
    <button
      onClick={handleToggle}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        padding: '2px 6px',
        borderRadius: 6,
        fontSize: '0.75rem',
        color: state.liked ? '#ff6b6b' : '#b0b0b0',
        transition: 'color 0.15s, transform 0.15s',
        fontFamily: 'inherit',
      }}
      title={state.liked ? '取消点赞' : '点赞'}
    >
      <svg
        viewBox="0 0 24 24"
        fill={state.liked ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        style={{ width: 14, height: 14, transition: 'transform 0.15s' }}
        className={state.liked ? 'like-icon-active' : ''}
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
      {state.count > 0 && <span>{state.count}</span>}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  Comment item (recursive)                                           */
/* ------------------------------------------------------------------ */

function CommentItem({
  node,
  userId,
  onReplyClick,
  replyingTo,
  onCancelReply,
  replyForm,
}: {
  node: CommentTreeNode;
  userId: string;
  onReplyClick: (id: number) => void;
  replyingTo: number | null;
  onCancelReply: () => void;
  replyForm: React.ReactNode;
}) {
  const { comment, children, depth } = node;
  const maxDepth = 3; // 最多嵌套 3 层，超出后平铺

  return (
    <div style={{ marginLeft: depth > 0 ? 0 : 0 }}>
      <div
        style={{
          display: 'flex',
          gap: 10,
          padding: '12px 0',
          borderBottom: '1px solid #f0f0f0',
        }}
      >
        <CommentAvatar name={comment.authorName} />
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* 头部：用户名 + 时间 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontWeight: 600, fontSize: '0.84rem', color: '#1d1d1f' }}>
              {comment.authorName || '匿名'}
            </span>
            {comment.authorWebsite ? (
              <a
                href={comment.authorWebsite}
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: '0.7rem', color: '#5856d6', textDecoration: 'none' }}
              >
                🔗
              </a>
            ) : null}
            <span style={{ fontSize: '0.7rem', color: '#b0b0b0' }}>
              {comment.createdAt?.slice(0, 16).replace('T', ' ')}
            </span>
          </div>

          {/* 评论内容 */}
          <p
            style={{
              fontSize: '0.85rem',
              color: '#1d1d1f',
              margin: '0 0 6px',
              lineHeight: 1.6,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {comment.content}
          </p>

          {/* 操作栏 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <LikeButton commentId={comment.id} userId={userId} />
            {depth < maxDepth && userId && (
              <button
                onClick={() => onReplyClick(comment.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '2px 6px',
                  borderRadius: 6,
                  fontSize: '0.75rem',
                  color: replyingTo === comment.id ? '#5856d6' : '#b0b0b0',
                  fontFamily: 'inherit',
                }}
              >
                {replyingTo === comment.id ? '取消回复' : '回复'}
              </button>
            )}
          </div>

          {/* 回复表单 */}
          {replyingTo === comment.id && replyForm}
        </div>
      </div>

      {/* 子评论 */}
      {children.length > 0 && (
        <div
          style={{
            marginLeft: depth < maxDepth ? 36 : 0,
            paddingLeft: depth < maxDepth ? 16 : 0,
            borderLeft: depth < maxDepth ? '2px solid #e5e5ea' : 'none',
          }}
        >
          {children.map((child) => (
            <CommentItem
              key={child.comment.id}
              node={child}
              userId={userId}
              onReplyClick={onReplyClick}
              replyingTo={replyingTo}
              onCancelReply={onCancelReply}
              replyForm={replyForm}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

interface CommentSectionProps {
  postId: number;
}

export default function CommentSection({ postId }: CommentSectionProps) {
  const { user, userData, loading: authLoading } = useAuth();
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyingTo, setReplyingTo] = useState<number | null>(null);

  const userId = user?.uid || userData?.uid || 'anonymous';
  const displayName = userData?.displayName || user?.displayName || '';

  const fetchComments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPublicComments(postId);
      setComments(data || []);
    } catch (e: any) {
      setError(e?.message || '加载评论失败');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handleSubmit = async () => {
    const text = commentText.trim();
    if (!text) return;

    setSubmitting(true);
    try {
      await api.createPublicComment({
        postId,
        content: text,
        authorName: displayName || '匿名用户',
      });
      setCommentText('');
      await fetchComments();
    } catch (e: any) {
      // 后端可能返回了中文错误消息
      const msg = e?.message || '评论提交失败';
      if (typeof window !== 'undefined') {
        // 简单提示
        alert(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (parentId: number) => {
    const text = replyText.trim();
    if (!text) return;

    setSubmitting(true);
    try {
      await api.createPublicComment({
        postId,
        content: text,
        parentId,
        authorName: displayName || '匿名用户',
      });
      setReplyText('');
      setReplyingTo(null);
      await fetchComments();
    } catch (e: any) {
      alert(e?.message || '回复提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplyClick = (id: number) => {
    if (replyingTo === id) {
      setReplyingTo(null);
      setReplyText('');
    } else {
      setReplyingTo(id);
      setReplyText('');
    }
  };

  const tree = buildCommentTree(comments);
  const isLoggedIn = !authLoading && !!(user?.uid || userData?.uid);

  /* ---- render ---- */

  return (
    <div className="comment-section">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#1d1d1f' }}>
          评论 {comments.length > 0 ? `(${comments.length})` : ''}
        </span>
      </div>

      {/* 评论列表 */}
      <div style={{ marginBottom: 20 }}>
        {loading && (
          <div>
            <SkeletonComment />
            <SkeletonComment />
          </div>
        )}
        {!loading && error && <ErrorComments message={error} onRetry={fetchComments} />}
        {!loading && !error && tree.length === 0 && <EmptyComments />}
        {!loading &&
          !error &&
          tree.map((node) => (
            <CommentItem
              key={node.comment.id}
              node={node}
              userId={userId}
              onReplyClick={handleReplyClick}
              replyingTo={replyingTo}
              onCancelReply={() => {
                setReplyingTo(null);
                setReplyText('');
              }}
              replyForm={
                <div style={{ marginTop: 8 }}>
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`回复 ${node.comment.authorName || '匿名'}...`}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid #d2d2d7',
                      fontSize: '0.82rem',
                      minHeight: 50,
                      outline: 'none',
                      resize: 'vertical',
                      boxSizing: 'border-box',
                      fontFamily: 'inherit',
                    }}
                  />
                  <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                    <button
                      disabled={!replyText.trim() || submitting}
                      onClick={() => handleReply(node.comment.id)}
                      style={{
                        padding: '5px 16px',
                        borderRadius: 8,
                        border: 'none',
                        background: replyText.trim() ? '#5856d6' : '#d2d2d7',
                        color: '#fff',
                        fontSize: '0.78rem',
                        cursor: replyText.trim() ? 'pointer' : 'default',
                        fontFamily: 'inherit',
                      }}
                    >
                      {submitting ? '提交中...' : '回复'}
                    </button>
                    <button
                      onClick={() => {
                        setReplyingTo(null);
                        setReplyText('');
                      }}
                      style={{
                        padding: '5px 16px',
                        borderRadius: 8,
                        border: '1px solid #d2d2d7',
                        background: '#fff',
                        color: '#86868b',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      取消
                    </button>
                  </div>
                </div>
              }
            />
          ))}
      </div>

      {/* 发表评论区域 */}
      <div
        style={{
          padding: '16px 0 0',
          borderTop: '1px solid #e5e5ea',
        }}
      >
        {isLoggedIn ? (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <CommentAvatar name={displayName} />
              <span style={{ fontSize: '0.82rem', fontWeight: 500, color: '#1d1d1f' }}>
                {displayName || '用户'}
              </span>
            </div>
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="写下你的想法..."
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 10,
                border: '1px solid #d2d2d7',
                fontSize: '0.85rem',
                minHeight: 72,
                outline: 'none',
                resize: 'vertical',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
                transition: 'border-color 0.15s',
              }}
              onFocus={(e) => (e.target.style.borderColor = '#5856d6')}
              onBlur={(e) => (e.target.style.borderColor = '#d2d2d7')}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
              <button
                disabled={!commentText.trim() || submitting}
                onClick={handleSubmit}
                style={{
                  padding: '8px 28px',
                  borderRadius: 10,
                  border: 'none',
                  background: commentText.trim() ? '#5856d6' : '#d2d2d7',
                  color: '#fff',
                  fontSize: '0.84rem',
                  fontWeight: 500,
                  cursor: commentText.trim() ? 'pointer' : 'default',
                  fontFamily: 'inherit',
                  transition: 'background 0.15s',
                }}
              >
                {submitting ? '提交中...' : '发表评论'}
              </button>
            </div>
          </div>
        ) : (
          <LoginPrompt />
        )}
      </div>
    </div>
  );
}
