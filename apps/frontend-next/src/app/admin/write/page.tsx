'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { PenLine, Plus, Upload } from 'lucide-react';
import { api, type AdminCategory, type AdminTag, type AdminPostDetail, type AdminPostPayload } from '@/services/api';
import { compressImageForAvatar } from '@/lib/compressImage';
import { notifyArticlesUpdated } from '@/lib/articles-sync';
import AdminLayout from '@/components/AdminLayout';
import '@/styles/blog-dashboard.css';

function safeArr<T>(arr: T[] | null | undefined): T[] {
  return Array.isArray(arr) ? arr : [];
}

export default function AdminWritePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const editId = searchParams.get('id') ? parseInt(searchParams.get('id')!) : null;
  
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [tags, setTags] = useState<AdminTag[]>([]);
  
  const [postTitle, setPostTitle] = useState('');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postStatus, setPostStatus] = useState<string>('draft');
  const [postFeaturedImage, setPostFeaturedImage] = useState('');
  const [postCategoryIds, setPostCategoryIds] = useState<number[]>([]);
  const [postTagIds, setPostTagIds] = useState<number[]>([]);
  const [postAllowComment, setPostAllowComment] = useState(1);
  
  const [newCatName, setNewCatName] = useState('');
  const [newTagName, setNewTagName] = useState('');
  
  const [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const featuredImageInputRef = useRef<HTMLInputElement>(null);

  const toast = (t: string) => {
    setMsg(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMsg(''), 2200);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [cats, tgs] = await Promise.all([api.listAdminCategories(), api.listAdminTags()]);
      setCategories(safeArr(cats));
      setTags(safeArr(tgs));
      
      if (editId) {
        const detail = await api.getAdminPost(editId);
        setPostTitle(detail.title);
        setPostExcerpt(detail.excerpt || '');
        setPostContent(detail.content || '');
        setPostStatus(detail.status);
        setPostFeaturedImage(detail.featuredImage || '');
        setPostCategoryIds((detail.categories || []).map((c) => c.id));
        setPostTagIds((detail.tags || []).map((t) => t.id));
        setPostAllowComment(detail.allowComment ?? 1);
      }
    } catch {
      toast('加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [editId]);

  const resetWrite = () => {
    setPostTitle('');
    setPostExcerpt('');
    setPostContent('');
    setPostStatus('draft');
    setPostFeaturedImage('');
    setPostCategoryIds([]);
    setPostTagIds([]);
    setPostAllowComment(1);
    router.push('/admin/write');
  };

  const savePost = async (status: string) => {
    if (!postTitle.trim()) {
      toast('请输入文章标题');
      return;
    }
    let slug = postTitle.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9一-鿿-]/g, '').slice(0, 80);
    if (!slug) slug = `post-${Date.now()}`;
    const payload: AdminPostPayload = {
      title: postTitle.trim(),
      slug,
      excerpt: postExcerpt,
      content: postContent,
      status,
      isTop: 0,
      allowComment: postAllowComment,
      categoryIds: postCategoryIds,
      tagIds: postTagIds,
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
      await loadData();
      if (payload.status === 'published') notifyArticlesUpdated();
    } catch {
      toast('保存失败');
    }
  };

  const handleFeaturedImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('请选择图片文件');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('图片不能超过 5MB');
      return;
    }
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
        <div className="bd-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1>{editId ? '编辑文章' : '写文章'}</h1>
            <p>{editId ? '修改已有内容' : '创作新内容'}</p>
          </div>
          {editId && (
            <button type="button" className="bd-btn bd-btn-secondary" onClick={resetWrite}>
              新文章
            </button>
          )}
        </div>
        <div className="bd-form-grid">
          <input
            className="bd-input bd-title-input"
            value={postTitle}
            onChange={(e) => setPostTitle(e.target.value)}
            placeholder="文章标题"
          />
          <div style={{ display: 'flex', gap: 16 }}>
            <input
              className="bd-input"
              style={{ flex: 1 }}
              value={postExcerpt}
              onChange={(e) => setPostExcerpt(e.target.value)}
              placeholder="摘要（可选）"
            />
            <select
              className="bd-input"
              style={{ width: 120 }}
              value={postStatus}
              onChange={(e) => setPostStatus(e.target.value)}
            >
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
                <img
                  src={postFeaturedImage}
                  alt="封面预览"
                  style={{ width: '100%', borderRadius: 8 }}
                />
              </div>
            )}
          </div>
          <div>
            <label className="bd-form-label">分类</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {categories.map((c) => {
                const sel = postCategoryIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`bd-chip ${sel ? 'selected' : ''}`}
                    onClick={() =>
                      sel
                        ? setPostCategoryIds((p) => p.filter((x) => x !== c.id))
                        : setPostCategoryIds((p) => [...p, c.id])
                    }
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
            <input
              className="bd-input"
              style={{ width: 180, fontSize: 12 }}
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="+ 快速添加分类"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newCatName.trim()) {
                  api
                    .createAdminCategory({
                      name: newCatName.trim(),
                      slug: newCatName.trim().toLowerCase().replace(/\s+/g, '-'),
                    })
                    .then((c) => {
                      setCategories((p) => [...p, c]);
                      setNewCatName('');
                      toast('已添加');
                    })
                    .catch(() => toast('失败'));
                }
              }}
            />
          </div>
          <div>
            <label className="bd-form-label">标签</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {tags.map((t) => {
                const sel = postTagIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`bd-chip ${sel ? 'selected' : ''}`}
                    onClick={() =>
                      sel
                        ? setPostTagIds((p) => p.filter((x) => x !== t.id))
                        : setPostTagIds((p) => [...p, t.id])
                    }
                  >
                    <Plus size={10} /> {t.name}
                  </button>
                );
              })}
            </div>
            <input
              className="bd-input"
              style={{ width: 180, fontSize: 12 }}
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="+ 快速添加标签"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newTagName.trim()) {
                  api
                    .createAdminTag({
                      name: newTagName.trim(),
                      slug: newTagName.trim().toLowerCase().replace(/\s+/g, '-'),
                    })
                    .then((t) => {
                      setTags((p) => [...p, t]);
                      setNewTagName('');
                      toast('已添加');
                    })
                    .catch(() => toast('失败'));
                }
              }}
            />
          </div>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              color: 'var(--bd-muted)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={postAllowComment === 1}
              onChange={(e) => setPostAllowComment(e.target.checked ? 1 : 0)}
            />
            允许评论
          </label>
          <div>
            <label className="bd-form-label">正文</label>
            <textarea
              className="bd-input bd-textarea"
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="开始写作…"
            />
          </div>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingTop: 8 }}>
            <button type="button" className="bd-btn bd-btn-secondary" onClick={() => savePost('draft')}>
              保存草稿
            </button>
            <button type="button" className="bd-btn bd-btn-primary" onClick={() => savePost('published')}>
              发布文章
            </button>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
