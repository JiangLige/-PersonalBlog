const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api';

type ApiResponseShape = {
  success?: boolean;
  valid?: boolean;
  message?: string;
  token?: string;
  user?: unknown;
  isAdmin?: boolean;
  debugCode?: string;
  data?: unknown;
};

type PageResult<T> = {
  total: number;
  page: number;
  pageSize: number;
  records: T[];
};

export type AdminSimpleOption = {
  id: number;
  name: string;
  slug: string;
};

export type AdminPostSummary = {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  featuredImage: string | null;
  status: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  isTop: number;
  publishedAt: string | null;
  createdAt: string;
  authorName: string;
  categories: AdminSimpleOption[];
  tags: AdminSimpleOption[];
};

export type AdminPostDetail = {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string | null;
  status: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  isTop: number;
  allowComment: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  categories: AdminSimpleOption[];
  tags: AdminSimpleOption[];
};

export type AdminComment = {
  id: number;
  postId: number;
  parentId: number | null;
  authorName: string;
  authorWebsite: string | null;
  content: string;
  status: string;
  createdAt: string;
};

export type AdminCategory = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  parentId: number | null;
  sortOrder: number;
  createdAt: string;
};

export type AdminTag = {
  id: number;
  name: string;
  slug: string;
  createdAt: string;
};

export type AdminPage = {
  id: number;
  title: string;
  slug: string;
  content: string;
  status: string;
  template: string;
  sortOrder: number;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminLink = {
  id: number;
  name: string;
  url: string;
  logo: string | null;
  description: string | null;
  sortOrder: number;
  target: string;
  status: number;
  createdAt: string;
};

export type AdminSettingRecord = Record<string, string>;

export type AdminDashboard = {
  postCount: number;
  publishedPostCount: number;
  commentCount: number;
  pendingCommentCount: number;
  categoryCount: number;
  tagCount: number;
  visitCount: number;
  latestPosts: AdminPostSummary[];
  latestComments: AdminComment[];
  settings: AdminSettingRecord;
};

export type AdminPostPayload = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage?: string;
  status: string;
  isTop: number;
  allowComment: number;
  publishedAt?: string | null;
  categoryIds: number[];
  tagIds: number[];
};

export type AdminCategoryPayload = {
  name: string;
  slug: string;
  description?: string;
  parentId?: number | null;
  sortOrder?: number;
};

export type AdminTagPayload = {
  name: string;
  slug: string;
};

export type AdminPagePayload = {
  title: string;
  slug: string;
  content: string;
  status: string;
  template?: string;
  sortOrder?: number;
};

export type AdminLinkPayload = {
  name: string;
  url: string;
  logo?: string;
  description?: string;
  sortOrder?: number;
  target?: string;
  status?: number;
};


async function parseApiResponse(response: Response): Promise<ApiResponseShape | null> {
  const rawText = await response.text();

  if (!rawText) {
    return null;
  }

  try {
    return JSON.parse(rawText) as ApiResponseShape;
  } catch {
    if (!response.ok) {
      throw new Error(rawText);
    }

    throw new Error('Invalid JSON response from server');
  }
}

function getAuthHeaders(headers?: HeadersInit) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };
}

function getApiData<T>(response: Response, data: ApiResponseShape | null): T {
  if (!response.ok || !data?.success) {
    throw new Error(data?.message || '请求失败');
  }
  if (data && Object.prototype.hasOwnProperty.call(data, 'data')) {
    return data.data as T;
  }
  return data as T;
}

async function request(method: string, path: string, body?: unknown, headers?: HeadersInit) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...getAuthHeaders(headers),
    },
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = await parseApiResponse(response);
  return { response, data };
}

async function get(path: string, headers?: HeadersInit) {
  return request('GET', path, undefined, headers);
}

async function post(path: string, body?: unknown, headers?: HeadersInit) {
  return request('POST', path, body, headers);
}

async function put(path: string, body?: unknown, headers?: HeadersInit) {
  return request('PUT', path, body, headers);
}

async function del(path: string, headers?: HeadersInit) {
  return request('DELETE', path, undefined, headers);
}

export const api = {
  async sendRegisterCode(email: string) {
    const { response, data } = await post('/user/send-register-code', { email });

    if (!response.ok || !data?.success) {
      throw new Error(data?.message || '发送验证码失败');
    }

    return data;
  },

  async verifyRegisterCode(email: string, code: string) {
    const { response, data } = await post('/user/verify-register-code', { email, code });

    if (!response.ok || !data?.success) {
      throw new Error(data?.message || '验证码校验失败');
    }

    return data;
  },

  async login(email: string, password: string) {
    const { response, data } = await post('/user/login', { email, password });

    if (!response.ok || !data?.success) {
      throw new Error(data?.message || '登录失败');
    }

    return data;
  },

  async sendLoginCode(email: string) {
    const { response, data } = await post('/user/send-login-code', { email });
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || '发送验证码失败');
    }
    return data;
  },

  async verifyLoginCode(email: string, code: string) {
    const { response, data } = await post('/user/verify-login-code', { email, code });
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || '验证码校验失败');
    }
    return data;
  },

  async loginByCode(email: string, code: string) {
    const { response, data } = await post('/user/login-by-code', { email, code });
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || '登录失败');
    }
    return data;
  },

  async register(username: string, email: string, password: string, code: string) {
    const { response, data } = await post('/user/register', { username, email, password, code });

    if (!response.ok || !data?.success) {
      throw new Error(data?.message || '注册失败');
    }

    return data;
  },

  async forgotPassword(email: string) {
    const { data } = await post('/user/forgot-password', { email });
    return data;
  },

  async verifyCode(email: string, code: string) {
    const { data } = await post('/user/verify-code', { email, code });
    return data;
  },

  async resetPassword(email: string, password: string) {
    const { data } = await post('/user/reset-password', { email, password });
    return data;
  },

  async validateToken() {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      throw new Error('未登录');
    }

    const { response, data } = await post('/user/validate-token', undefined, {
      Authorization: `Bearer ${token}`,
    });

    if (!response.ok || !data?.valid) {
      throw new Error(data?.message || '登录状态已失效');
    }

    return data;
  },

  async adminStatus() {
    const { response, data } = await get('/user/admin-status');
    return getApiData<{ success: boolean; isAdmin: boolean }>(response, data);
  },

  async getAdminDashboard() {
    const { response, data } = await get('/admin/dashboard');
    return getApiData<AdminDashboard>(response, data);
  },

  async listAdminPosts(query?: { page?: number; pageSize?: number; status?: string; keyword?: string }) {
    const search = new URLSearchParams();
    if (query?.page) search.set('page', String(query.page));
    if (query?.pageSize) search.set('pageSize', String(query.pageSize));
    if (query?.status) search.set('status', query.status);
    if (query?.keyword) search.set('keyword', query.keyword);
    const suffix = search.toString() ? `?${search.toString()}` : '';
    const { response, data } = await get(`/admin/posts${suffix}`);
    return getApiData<PageResult<AdminPostSummary>>(response, data);
  },

  async getAdminPost(id: number) {
    const { response, data } = await get(`/admin/posts/${id}`);
    return getApiData<AdminPostDetail>(response, data);
  },

  async createAdminPost(payload: AdminPostPayload) {
    const { response, data } = await post('/admin/posts', payload);
    return getApiData<AdminPostDetail>(response, data);
  },

  async updateAdminPost(id: number, payload: AdminPostPayload) {
    const { response, data } = await put(`/admin/posts/${id}`, payload);
    return getApiData<AdminPostDetail>(response, data);
  },

  async deleteAdminPost(id: number) {
    const { response, data } = await del(`/admin/posts/${id}`);
    return getApiData<null>(response, data);
  },

  async listAdminComments(status?: string) {
    const suffix = status ? `?status=${encodeURIComponent(status)}` : '';
    const { response, data } = await get(`/admin/comments${suffix}`);
    return getApiData<PageResult<AdminComment>>(response, data);
  },

  async updateAdminCommentStatus(id: number, status: string) {
    const { response, data } = await put(`/admin/comments/${id}/status`, { status });
    return getApiData<null>(response, data);
  },

  async deleteAdminComment(id: number) {
    const { response, data } = await del(`/admin/comments/${id}`);
    return getApiData<null>(response, data);
  },

  async listAdminCategories() {
    const { response, data } = await get('/admin/categories');
    return getApiData<AdminCategory[]>(response, data);
  },

  async createAdminCategory(payload: AdminCategoryPayload) {
    const { response, data } = await post('/admin/categories', payload);
    return getApiData<AdminCategory>(response, data);
  },

  async updateAdminCategory(id: number, payload: AdminCategoryPayload) {
    const { response, data } = await put(`/admin/categories/${id}`, payload);
    return getApiData<AdminCategory>(response, data);
  },

  async deleteAdminCategory(id: number) {
    const { response, data } = await del(`/admin/categories/${id}`);
    return getApiData<null>(response, data);
  },

  async listAdminTags() {
    const { response, data } = await get('/admin/tags');
    return getApiData<AdminTag[]>(response, data);
  },

  async createAdminTag(payload: AdminTagPayload) {
    const { response, data } = await post('/admin/tags', payload);
    return getApiData<AdminTag>(response, data);
  },

  async updateAdminTag(id: number, payload: AdminTagPayload) {
    const { response, data } = await put(`/admin/tags/${id}`, payload);
    return getApiData<AdminTag>(response, data);
  },

  async deleteAdminTag(id: number) {
    const { response, data } = await del(`/admin/tags/${id}`);
    return getApiData<null>(response, data);
  },

  async listAdminPages() {
    const { response, data } = await get('/admin/pages');
    return getApiData<AdminPage[]>(response, data);
  },

  async createAdminPage(payload: AdminPagePayload) {
    const { response, data } = await post('/admin/pages', payload);
    return getApiData<AdminPage>(response, data);
  },

  async updateAdminPage(id: number, payload: AdminPagePayload) {
    const { response, data } = await put(`/admin/pages/${id}`, payload);
    return getApiData<AdminPage>(response, data);
  },

  async deleteAdminPage(id: number) {
    const { response, data } = await del(`/admin/pages/${id}`);
    return getApiData<null>(response, data);
  },

  async listAdminLinks() {
    const { response, data } = await get('/admin/links');
    return getApiData<AdminLink[]>(response, data);
  },

  async createAdminLink(payload: AdminLinkPayload) {
    const { response, data } = await post('/admin/links', payload);
    return getApiData<AdminLink>(response, data);
  },

  async updateAdminLink(id: number, payload: AdminLinkPayload) {
    const { response, data } = await put(`/admin/links/${id}`, payload);
    return getApiData<AdminLink>(response, data);
  },

  async deleteAdminLink(id: number) {
    const { response, data } = await del(`/admin/links/${id}`);
    return getApiData<null>(response, data);
  },

  async getAdminSettings() {
    const { response, data } = await get('/admin/settings');
    return getApiData<AdminSettingRecord>(response, data);
  },

  async updateAdminSettings(settings: AdminSettingRecord) {
    const { response, data } = await put('/admin/settings', { settings });
    return getApiData<Array<{ id: number; settingKey: string; settingValue: string; type: string; description?: string }>>(response, data);
  },

  async recordVisit(pageUrl: string) {
    const { response, data } = await post('/public/visit', { pageUrl });
    return getApiData<null>(response, data);
  },

  // ── Public Articles API（发表 → 前台展示） ──
  async getPublicOverview() {
    const { response, data } = await get('/public/overview');
    return getApiData<{
      settings: AdminSettingRecord;
      latestPosts: AdminPostSummary[];
      hotPosts: AdminPostSummary[];
      categories: AdminSimpleOption[];
      tags: AdminSimpleOption[];
      links: AdminLink[];
      pages: AdminPage[];
    }>(response, data);
  },

  async getPublicPosts(query?: { page?: number; pageSize?: number; keyword?: string; categoryId?: number }) {
    const search = new URLSearchParams();
    search.set('page', String(query?.page ?? 1));
    search.set('pageSize', String(query?.pageSize ?? 20));
    if (query?.keyword) search.set('keyword', query.keyword);
    if (query?.categoryId != null) search.set('categoryId', String(query.categoryId));
    const suffix = `?${search.toString()}`;
    const { response, data } = await get(`/public/posts${suffix}`);
    return getApiData<PageResult<AdminPostSummary>>(response, data);
  },

  async getPublicPost(slug: string) {
    const { response, data } = await get(`/public/posts/${encodeURIComponent(slug)}`);
    return getApiData<AdminPostDetail>(response, data);
  },

  async getPublicComments(postId: number) {
    const { response, data } = await get(`/public/comments?postId=${postId}`);
    return getApiData<AdminComment[]>(response, data);
  },

  async createPublicComment(payload: { postId: number; content: string; parentId?: number; authorName: string; authorEmail?: string; authorWebsite?: string }) {
    const { response, data } = await post('/public/comments', payload);
    return getApiData<null>(response, data);
  },
};
