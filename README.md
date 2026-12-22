# miouu-theme

面向 [CF-Server-Monitor](https://github.com/huilang-me/CF-Server-Monitor) 的**纯白极简风格**第三方前端主题。

## 特性

- **纯白极简视觉**：浅色模式采用纯白画布与细边框卡片，支持跟随后台 `preferred_theme` 切换深色模式以及后台自定义背景图。
- **对齐式顶栏与网格**：
  - 桌面端顶栏搜索框与下方 4 列统计卡、服务器卡片共用 4 列网格对齐，右上角提供设置、深浅色切换与管理入口图标（仅跳 `/admin#/admin`）。
  - 移动端搜索框收起为图标按钮，点击在顶栏下方展开全宽搜索栏。
  - 左上角为透明底线条抽象猫咪图标，统计区仅保留左对齐旗帜区域筛选（白底描边选中态）。
- **单列 20 格色块（延迟 | 丢包）**：
  - 首页每台节点默认 4 列排布，卡片内统一采用单列左右结构（左侧延迟色块 | 右侧丢包色块），兼容 1 ~ 4 条任意数量测速点，左右边缘像素级对齐。
  - 严格区分三态：`false` 隐藏、`null` 显示「超时 / Timeout」且丢包红斜纹、`0` 正常显示（含 `0ms` / `0%`）。
  - 支持按节点区域智能放宽远端（如美西/欧洲）延迟阈值，或在设置中切回上游全局 `80 / 160 / 240ms`。
  - 离线节点使用柔和灰底 + 四边一致红虚线框标识；全站使用统一矢量上下箭头（`NetArrow`）。
- **整洁的详情页**：
  - 4 张概览卡（CPU / 内存 / 硬盘 / 网络）统一 3 行结构，进度条处于同一水平直线，数值字号跨断点统一缩放。
  - 延迟 & 丢包卡片铺满整行；「系统信息」与 6 行展开的「磁盘 IO」等高对齐。
  - 历史监控图表统一 2 列等大排布（`CPU & 内存`、`磁盘 IO`、`网络`、`延迟 / 丢包`、`GPU`），每类图拥有独立过滤的时间轴，避免高频增量推送冲断低频报告级曲线。
- **访客 / 管理员双模式设置弹窗**：
  - 所有访客均可在本地即时切换中英文语言。
  - 管理员登录后额外可调整卡片每行列数（2 / 3 / 4）、延迟数量（1 ~ 4）、历史色块条开关、延迟色阶标准，并通过 `POST /api/theme_options` 持久化到服务端。
- **严格遵守 D1 消耗规则**：
  - 全局仅调用 `/api/config`、`/api/servers`、`/api/server`、`/api/history/all`、`/api/ws`、`/api/theme_options`。
  - `/api/config` 全生命周期只查一次；无 `setInterval` 轮询 REST；首页卡片绝不逐台拉历史。
  - 首页 WS `batchUpdate` 增量合并并节流至最多每秒刷新一次；详情页仅订阅单机 `subscribe=<id>`。
  - 支持 `visibilitychange` 页面隐藏止损、`frontend_ws_timeout_minutes` 超时暂停、指数退避重连及完整 Turnstile 复用流程。

## 目录结构

```text
miouu-theme/
├── .github/workflows/build-pages.yml   # Push v* tag 或手动触发构建并追加提交到 dist 分支
├── scripts/
│   ├── build-github-page.js            # 纯静态构建（注入可选 env 并校验产物仅含 index.html + assets/）
│   ├── csp-utils.js                    # .env 读取、HTML/CSP/背景注入工具
│   ├── dev-mock.js                     # 本地离线 Mock 启动入口
│   └── dev-mock-plugin.js              # 模拟 8 台节点、历史数据与增量 WS 推送
├── src/
│   ├── components/                     # 顶栏、统计条、卡片、色块、图表、箭头、设置与验证弹窗、页脚
│   ├── composables/                    # 全局状态（useAppState）与可见性控制（useVisibilityWs）
│   ├── router/                         # Hash 路由（/#/ 与 /#/server/:id）
│   ├── styles/theme.css                # 浅色 / 深色变量与基础样式
│   ├── utils/                          # 配置、HTTP、API/WS、格式化、延迟计算、图标映射、i18n、Turnstile
│   ├── views/                          # Dashboard.vue / ServerDetail.vue
│   ├── App.vue
│   └── main.js
├── index.html
├── vite.config.js
└── package.json
```

## 使用方式

### 1. 探针后台「自定义主题 URL」（推荐）

由 Cloudflare Worker 同域加载 `dist` 分支，**无需配置跨域 `CORS_ALLOWED_ORIGINS`**，旗帜/系统图标/管理后台全部同源直通：

1. 请确保仓库 **Secrets 留空**（不要填 `API_BASE`、`TITLE`、`BACKGROUND_IMAGE`）。
2. 登录探针后台（`/admin#/admin`）→ **主题商店 / 外观设置** → **自定义主题 URL** 填入：
   ```text
   https://github.com/xctnds/miouu-theme/tree/dist
   ```
   如需锁定具体构建版本，可将 `dist` 替换为对应的 40 位 Commit SHA。
3. 保存后刷新首页即可生效；清空该 URL 可随时切回默认主题。

### 2. 独立纯静态托管（GitHub Pages / Cloudflare Pages）

如需把前端挂在独立域名或聚合多个 Worker：

1. 在仓库 **Settings → Secrets and variables → Actions** 配置 `API_BASE`（必填，多个纯 origin 用英文逗号分隔），以及可选的 `TITLE`、`BACKGROUND_IMAGE`、`BACKGROUND_IMAGE_MOBILE`、`CSP_API`、`CSP_STATIC`。
2. 在 **Settings → Pages** 将 Source 设为 **Deploy from a branch** → 选择 `dist` 分支 `/ (root)`。
3. 在**每个**后端 Worker 的环境变量中添加 `CORS_ALLOWED_ORIGINS`（纯 origin、英文逗号分隔、不带路径和结尾 `/`），例如：
   ```text
   https://xctnds.github.io
   ```

> 注意：配置 `API_BASE` Secret 构建出的 `dist` 分支会把后端地址写入 `index.html`，不适合直接提交到官方主题商店或给他人共用。

### 3. 本地开发

```bash
# 安装依赖
npm install

# 离线 Mock 演示（8 台模拟节点 + 实时 WS 推送）
npm run dev:mock

# 对接真实 Worker（先复制 .env.example 为 .env 并填写 VITE_DEV_PROXY_TARGET）
npm run dev

# 常规主题构建（dist/ 仅含 index.html 和 assets/）
npm run build
```

## 发版与自动构建

[.github/workflows/build-pages.yml](.github/workflows/build-pages.yml) 采用 **Push `v*` 标签** 或 **手动触发（`workflow_dispatch`）** 运行，推送到 `main` 分支不会自动构建：

```bash
git tag -a v0.1.0 -m "v0.1.0: initial release"
git push origin v0.1.0
```

每次构建都会把 `dist/index.html` 与 `dist/assets/` **追加提交**到 `dist` 分支（保留构建历史和标签/源码提交说明，不使用 `force push`）。使用前请确认仓库 **Settings → Actions → General → Workflow permissions** 已开启 `Read and write permissions`（`contents: write`）。
