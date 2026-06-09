# PersonalBlog

个人博客 monorepo：

- `apps/backend`: Java 26 + Spring Boot 4.0.6 + MyBatis-Plus + HikariCP + MySQL
- `apps/frontend`: 从 `PersonalBlog_Frontend` 融合进来的 React + TypeScript + Vite 前端

## 目录结构

```text
PersonalBlog/
|- apps/
|  |- backend/
|  `- frontend/
|- package.json
|- pnpm-workspace.yaml
|- pom.xml
`- personalblog.sql
```

## 数据库

1. 创建数据库 `personal_blog`
2. 导入 [personalblog.sql](D:/ChangGuiQ/Documents/Test_5/PersonalBlog/personalblog.sql)
3. 按本机环境修改 [application.yml](D:/ChangGuiQ/Documents/Test_5/PersonalBlog/apps/backend/src/main/resources/application.yml)

默认数据库连接配置：

- host: `localhost:3306`
- db: `personal_blog`
- user: `root`
- password: `root`

## 启动

前提：

- JDK 26
- Maven 3.9+
- Node.js 24+

前端：

```bash
cd PersonalBlog
npm run build:frontend
npm run dev:frontend
```

后端：

```bash
cd PersonalBlog/apps/backend
mvn spring-boot:run
```

## 已实现接口

- 兼容前端现有调用：
  - `/api/user/login`
  - `/api/user/register`
  - `/api/user/validate-token`
  - `/api/user/forgot-password`
  - `/api/user/verify-code`
  - `/api/user/reset-password`
  - `/api/admin/status`
- 博客公开接口：
  - `/api/public/overview`
  - `/api/public/posts`
  - `/api/public/posts/{slug}`
  - `/api/public/comments`
  - `/api/public/pages/{slug}`
  - `/api/public/visit`
- 后台管理接口：
  - 文章、分类、标签、评论、友链、页面、设置、仪表盘

## 开发说明

- 根脚本使用 `corepack pnpm`，不要求全局安装 `pnpm`
- 忘记密码流程为本地开发版，默认验证码固定为 `123456`
- 本仓库中的前端位于 `apps/frontend`，原始 `PersonalBlog_Frontend` 目录未被改写
