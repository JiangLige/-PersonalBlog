/** 管理端发表/更新文章后通知首页 Articles 模块刷新 */
export const ARTICLES_REFRESH_EVENT = 'blog:articles-refresh';

export function notifyArticlesUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ARTICLES_REFRESH_EVENT));
  }
}
