'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, type AdminPostSummary, type AdminCategory, type AdminLink } from '@/services/api';
import { ARTICLES_REFRESH_EVENT } from '@/lib/articles-sync';

function normalizePosts(list: AdminPostSummary[] | null | undefined): AdminPostSummary[] {
  return Array.isArray(list) ? list : [];
}

export type ArticlesFeedQuery = {
  keyword?: string;
  categoryId?: number;
};

export function useArticlesFeed() {
  const [articles, setArticles] = useState<AdminPostSummary[]>([]);
  const [hotPosts, setHotPosts] = useState<AdminPostSummary[]>([]);
  const [latestPosts, setLatestPosts] = useState<AdminPostSummary[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [links, setLinks] = useState<AdminLink[]>([]);
  const [pages, setPages] = useState<Record<string, { title: string; content: string }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState<ArticlesFeedQuery>({});

  const refresh = useCallback(async (nextQuery?: ArticlesFeedQuery) => {
    const q = nextQuery ?? query;
    setLoading(true);
    setError(null);
    try {
      const [overview, pageResult] = await Promise.all([
        api.getPublicOverview(),
        api.getPublicPosts({
          page: 1,
          pageSize: 50,
          keyword: q.keyword || undefined,
          categoryId: q.categoryId,
        }),
      ]);

      setHotPosts(normalizePosts(overview.hotPosts));
      setLatestPosts(normalizePosts(overview.latestPosts));
      setArticles(normalizePosts(pageResult.records));

      setCategories(
        (overview.categories || []).map(c => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: null,
          parentId: null,
          sortOrder: 0,
          createdAt: '',
        })),
      );
      setLinks(overview.links || []);

      const pm: Record<string, { title: string; content: string }> = {};
      (overview.pages || []).forEach((p: { slug?: string; title?: string; content?: string }) => {
        if (p.slug) pm[p.slug] = { title: p.title || '', content: p.content || '' };
      });
      setPages(pm);

      if (nextQuery) setQuery(q);
    } catch {
      setError('无法加载文章，请确认后端服务已启动');
      setArticles([]);
      setHotPosts([]);
      setLatestPosts([]);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    refresh();
    const onRefresh = () => refresh();
    window.addEventListener(ARTICLES_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(ARTICLES_REFRESH_EVENT, onRefresh);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- 仅挂载时订阅；refresh 由事件触发

  const search = useCallback((keyword: string) => {
    const q = { ...query, keyword: keyword || undefined };
    setQuery(q);
    return refresh(q);
  }, [query, refresh]);

  const filterByCategory = useCallback((categoryId: number | null) => {
    const q: ArticlesFeedQuery = { keyword: query.keyword };
    if (categoryId != null) q.categoryId = categoryId;
    setQuery(q);
    return refresh(q);
  }, [query.keyword, refresh]);

  return {
    articles,
    hotPosts,
    latestPosts,
    categories,
    links,
    pages,
    loading,
    error,
    refresh,
    search,
    filterByCategory,
  };
}
