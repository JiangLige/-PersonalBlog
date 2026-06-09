-- ============================================================
--  上清界 · 个人博客  数据库初始化脚本
--  Database: personal_blog  (MySQL 8.x / UTF-8)
--  Engine: InnoDB | Charset: utf8mb4
-- ============================================================
--  表结构说明:
--    users          用户账户
--    categories     文章分类（支持父子层级）
--    tags           文章标签
--    posts          博客文章
--    post_categories 文章↔分类 多对多关联
--    post_tags      文章↔标签 多对多关联
--    comments       文章评论（支持嵌套回复）
--    links          友情链接
--    pages          独立页面（关于、友链介绍等）
--    settings       站点全局配置（KV 键值对）
--    visit_logs     访问日志
-- ============================================================

CREATE DATABASE IF NOT EXISTS personal_blog
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE personal_blog;

-- ============================================================
-- 用户表
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id         INT           AUTO_INCREMENT PRIMARY KEY
    COMMENT '用户ID',
  username   VARCHAR(64)   NOT NULL
    COMMENT '用户名',
  email      VARCHAR(128)  NOT NULL
    COMMENT '邮箱（唯一，用于登录）',
  password   VARCHAR(256)  NOT NULL
    COMMENT '加密后的密码（BCrypt）',
  avatar     VARCHAR(512)  DEFAULT NULL
    COMMENT '头像URL',
  bio        VARCHAR(512)  DEFAULT NULL
    COMMENT '个人简介',
  role       VARCHAR(32)   NOT NULL DEFAULT 'user'
    COMMENT '角色: user=普通用户, admin=管理员',
  status     TINYINT       NOT NULL DEFAULT 1
    COMMENT '状态: 0=禁用, 1=正常',
  last_login DATETIME      DEFAULT NULL
    COMMENT '最后登录时间',
  created_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    COMMENT '创建时间',
  updated_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    COMMENT '更新时间',
  UNIQUE KEY uk_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户账户表';

-- ============================================================
-- 文章分类表（支持父子层级，如：技术 > 前端开发）
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id          INT           AUTO_INCREMENT PRIMARY KEY
    COMMENT '分类ID',
  name        VARCHAR(64)   NOT NULL
    COMMENT '分类名称（如：前端开发）',
  slug        VARCHAR(128)  NOT NULL
    COMMENT 'URL别名（如：frontend）',
  description VARCHAR(512)  DEFAULT NULL
    COMMENT '分类简介',
  parent_id   INT           DEFAULT NULL
    COMMENT '父分类ID（NULL=顶级分类）',
  sort_order  INT           NOT NULL DEFAULT 0
    COMMENT '排序权重（越小越靠前）',
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    COMMENT '创建时间',
  UNIQUE KEY uk_slug (slug),
  INDEX idx_parent (parent_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文章分类表';

-- ============================================================
-- 标签表
-- ============================================================
CREATE TABLE IF NOT EXISTS tags (
  id         INT           AUTO_INCREMENT PRIMARY KEY
    COMMENT '标签ID',
  name       VARCHAR(64)   NOT NULL
    COMMENT '标签名称（如：React, TypeScript）',
  slug       VARCHAR(128)  NOT NULL
    COMMENT 'URL别名（如：react）',
  created_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    COMMENT '创建时间',
  UNIQUE KEY uk_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文章标签表';

-- ============================================================
-- 文章表
-- ============================================================
CREATE TABLE IF NOT EXISTS posts (
  id             INT           AUTO_INCREMENT PRIMARY KEY
    COMMENT '文章ID',
  title          VARCHAR(256)  NOT NULL
    COMMENT '文章标题',
  slug           VARCHAR(256)  NOT NULL
    COMMENT 'URL别名（自动生成或手动指定）',
  excerpt        TEXT          DEFAULT NULL
    COMMENT '文章摘要（用于列表展示）',
  content        LONGTEXT      DEFAULT NULL
    COMMENT '文章正文（Markdown/HTML）',
  featured_image VARCHAR(512)  DEFAULT NULL
    COMMENT '头图/封面图片URL',
  status         VARCHAR(16)   NOT NULL DEFAULT 'draft'
    COMMENT '状态: draft=草稿, published=已发布',
  view_count     INT           NOT NULL DEFAULT 0
    COMMENT '浏览量',
  like_count     INT           NOT NULL DEFAULT 0
    COMMENT '点赞数',
  comment_count  INT           NOT NULL DEFAULT 0
    COMMENT '评论数（冗余缓存）',
  is_top         TINYINT       NOT NULL DEFAULT 0
    COMMENT '是否置顶: 0=否, 1=是',
  allow_comment  TINYINT       NOT NULL DEFAULT 1
    COMMENT '允许评论: 0=关闭, 1=开启',
  published_at   DATETIME      DEFAULT NULL
    COMMENT '发布时间（NULL=未发布）',
  created_by     INT           DEFAULT NULL
    COMMENT '作者ID（关联users.id）',
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    COMMENT '创建时间',
  updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    COMMENT '更新时间',
  UNIQUE KEY uk_slug (slug),
  INDEX idx_status (status),
  INDEX idx_published (published_at),
  INDEX idx_author (created_by),
  INDEX idx_top_time (is_top, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='博客文章表';

-- ============================================================
-- 文章 ↔ 分类 关联表
-- ============================================================
CREATE TABLE IF NOT EXISTS post_categories (
  post_id     INT NOT NULL COMMENT '文章ID',
  category_id INT NOT NULL COMMENT '分类ID',
  PRIMARY KEY (post_id, category_id),
  INDEX idx_category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文章-分类关联表';

-- ============================================================
-- 文章 ↔ 标签 关联表
-- ============================================================
CREATE TABLE IF NOT EXISTS post_tags (
  post_id INT NOT NULL COMMENT '文章ID',
  tag_id  INT NOT NULL COMMENT '标签ID',
  PRIMARY KEY (post_id, tag_id),
  INDEX idx_tag (tag_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文章-标签关联表';

-- ============================================================
-- 评论表（支持嵌套回复）
-- ============================================================
CREATE TABLE IF NOT EXISTS comments (
  id             INT           AUTO_INCREMENT PRIMARY KEY
    COMMENT '评论ID',
  post_id        INT           NOT NULL
    COMMENT '所属文章ID',
  user_id        INT           DEFAULT NULL
    COMMENT '评论者用户ID（NULL=匿名）',
  author_name    VARCHAR(64)   NOT NULL
    COMMENT '评论者昵称',
  author_email   VARCHAR(128)  DEFAULT NULL
    COMMENT '评论者邮箱（不公开）',
  author_website VARCHAR(256)  DEFAULT NULL
    COMMENT '评论者网站',
  content        TEXT          NOT NULL
    COMMENT '评论内容',
  parent_id      INT           DEFAULT NULL
    COMMENT '父评论ID（NULL=顶级评论，非NULL=回复）',
  status         VARCHAR(16)   NOT NULL DEFAULT 'pending'
    COMMENT '审核状态: pending=待审核, approved=已通过, rejected=已拒绝',
  ip_address     VARCHAR(64)   DEFAULT NULL
    COMMENT '评论者IP地址',
  user_agent     VARCHAR(512)  DEFAULT NULL
    COMMENT '评论者浏览器UA',
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    COMMENT '评论时间',
  INDEX idx_post (post_id),
  INDEX idx_status (status),
  INDEX idx_parent (parent_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文章评论表';

-- ============================================================
-- 友情链接表
-- ============================================================
CREATE TABLE IF NOT EXISTS links (
  id          INT           AUTO_INCREMENT PRIMARY KEY
    COMMENT '友链ID',
  name        VARCHAR(128)  NOT NULL
    COMMENT '网站名称',
  url         VARCHAR(512)  NOT NULL
    COMMENT '链接地址',
  logo        VARCHAR(512)  DEFAULT NULL
    COMMENT 'Logo图片URL',
  description VARCHAR(512)  DEFAULT NULL
    COMMENT '简介描述',
  sort_order  INT           NOT NULL DEFAULT 0
    COMMENT '排序权重（越小越靠前）',
  target      VARCHAR(16)   NOT NULL DEFAULT '_blank'
    COMMENT '打开方式: _blank=新窗口, _self=当前窗口',
  status      TINYINT       NOT NULL DEFAULT 1
    COMMENT '状态: 0=隐藏, 1=显示',
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    COMMENT '创建时间',
  INDEX idx_status_sort (status, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='友情链接表';

-- ============================================================
-- 独立页面表（关于页、友链介绍等）
-- ============================================================
CREATE TABLE IF NOT EXISTS pages (
  id         INT           AUTO_INCREMENT PRIMARY KEY
    COMMENT '页面ID',
  title      VARCHAR(256)  NOT NULL
    COMMENT '页面标题',
  slug       VARCHAR(256)  NOT NULL
    COMMENT 'URL别名（如: about, links-intro）',
  content    LONGTEXT      DEFAULT NULL
    COMMENT '页面内容（Markdown/HTML）',
  status     VARCHAR(16)   NOT NULL DEFAULT 'draft'
    COMMENT '状态: draft=草稿, published=已发布',
  template   VARCHAR(64)   DEFAULT NULL
    COMMENT '模板名称（NULL=默认模板）',
  sort_order INT           NOT NULL DEFAULT 0
    COMMENT '导航排序权重',
  created_by INT           DEFAULT NULL
    COMMENT '创建者ID',
  created_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    COMMENT '创建时间',
  updated_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    COMMENT '更新时间',
  UNIQUE KEY uk_slug (slug),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='独立页面表';

-- ============================================================
-- 站点设置表（KV 键值对）
-- ============================================================
CREATE TABLE IF NOT EXISTS settings (
  id           INT           AUTO_INCREMENT PRIMARY KEY
    COMMENT '设置ID',
  setting_key   VARCHAR(128)  NOT NULL
    COMMENT '设置键名（如: site_name, site_description）',
  setting_value TEXT          DEFAULT NULL
    COMMENT '设置值',
  type         VARCHAR(32)   DEFAULT 'string'
    COMMENT '值类型: string, number, boolean, json',
  description  VARCHAR(256)  DEFAULT NULL
    COMMENT '说明备注',
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    COMMENT '创建时间',
  updated_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    COMMENT '更新时间',
  UNIQUE KEY uk_key (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='站点全局设置表';

-- ============================================================
-- 访问日志表
-- ============================================================
CREATE TABLE IF NOT EXISTS visit_logs (
  id         BIGINT        AUTO_INCREMENT PRIMARY KEY
    COMMENT '日志ID',
  page_url   VARCHAR(512)  DEFAULT NULL
    COMMENT '访问页面URL',
  referer    VARCHAR(512)  DEFAULT NULL
    COMMENT '来源页面（HTTP Referer）',
  ip_address VARCHAR(64)   DEFAULT NULL
    COMMENT '访问者IP',
  user_agent VARCHAR(512)  DEFAULT NULL
    COMMENT '浏览器User-Agent',
  visit_time DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    COMMENT '访问时间',
  INDEX idx_time (visit_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='访问日志表';

-- ============================================================
-- 默认站点设置数据
-- ============================================================
INSERT IGNORE INTO settings (setting_key, setting_value, type, description) VALUES
  ('site_name',        '上清界 · 个人博客', 'string', '站点名称'),
  ('site_description', '分享技术与生活',     'string', '站点描述'),
  ('site_keywords',    '博客,技术,生活',     'string', 'SEO关键词'),
  ('footer_text',      '© 2026 上清界. All rights reserved.', 'string', '页脚文本');
