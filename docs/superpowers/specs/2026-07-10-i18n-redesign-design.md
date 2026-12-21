# aptblog i18n 全局语言切换重设计

> **来源：** 基于 aptbot 项目（`https://github.com/evan3060/aptbot`）落地页语言切换风格，适配 Hexo 静态站点。修复 aptblog v0.1.0 初始 i18n 实现的缺陷：中英文混合显示、无语言切换按钮、语言代码不匹配主题语言文件。
>
> **状态：** 设计已确认，待 writing-plans 生成实施计划。

## 1. 范围与目标

### 1.1 本次覆盖

1. **修复语言代码**：`_config.yml` 的 `language` 配置从 `[zh, en]` 改为 `[zh-CN, en]`，匹配 hexo-theme-next 的 `zh-CN.yml` 语言文件
2. **URL 结构重构**：中文路径无前缀（`/`），英文路径加 `/en/` 前缀，对齐主题 `i18n_path()` helper 的期望
3. **语言切换器**：在顶部导航栏注入 aptbot 风格的 pill 胶囊按钮，显示「另一种语言」缩写（中文时显示 EN，英文时显示中）
4. **首页/归档/分类/标签页双语分离**：默认页面仅显示中文文章，`/en/` 前缀页面仅显示英文文章
5. **关于页双语**：`source/about/index.md`（中文）+ `source/en/about/index.md`（英文）
6. **文章 frontmatter 调整**：迁移脚本输出符合新 URL 结构的 frontmatter
7. **首次访问语言探测**：URL 路径 > localStorage > navigator.language > 默认中文

### 1.2 不在本次范围

- **搜索功能双语**：`hexo-generator-searchdb` 生成的 `search.xml` 暂不分离中英文，后续优化
- **sitemap 双语分离**：sitemap.xml 保持单一文件
- **子域名方案**：不采用独立子域名（如 en.blog.aptbot.de），运维成本过高
- **Cookie 持久化**：不使用 cookie，仅用 localStorage（与 aptbot 一致）

### 1.3 成功标准

- 访问 `https://blog.aptbot.de/` 显示全中文站点（菜单、侧边栏、文章列表、页脚均为中文）
- 访问 `https://blog.aptbot.de/en/` 显示全英文站点
- 顶部导航栏有 pill 胶囊语言切换按钮，视觉风格与 aptbot 一致
- 点击切换按钮跳转到当前页面的对应语言版本
- 切换后浏览站内其他页面，保持当前语言（链接自动指向同语言页面）
- 首次访问时根据浏览器语言自动探测（可被 URL/localStorage 覆盖）
- 所有 18 篇文章中英文版本均可访问，URL 稳定

## 2. 现状问题分析

### 2.1 当前配置缺陷

| 问题 | 当前值 | 正确值 | 影响 |
|---|---|---|---|
| `language` 配置 | `[zh, en]` | `[zh-CN, en]` | 主题找不到 `zh.yml`，中文 UI 文案从未加载，菜单显示 key 名而非翻译 |
| `permalink` | `:lang/:slug.html` | `:slug.html` | 中文文章 URL 为 `/zh/xxx.html`，但主题 `i18n_path()` 期望默认语言无前缀 |
| `language_switcher` | 未配置 | `true`（主题页脚） | 无任何语言切换 UI |
| 首页生成 | 单一首页，混合中英文文章 | 分离生成中英文首页 | 首页中英文文章混合显示 |
| 归档/分类/标签 | 单一页面 | 分离生成中英文页面 | 列表页混合显示 |

### 2.2 hexo-theme-next 原生 i18n 能力

主题已内置完整的 i18n 支持，当前未正确启用：

- **语言文件**：`node_modules/hexo-theme-next/languages/` 含 24 种语言，包括 `zh-CN.yml`（103 行）和 `en.yml`（120 行），覆盖菜单、侧边栏、文章元信息、页脚、搜索等全部 UI 文案
- **语言切换器**：`layout/_partials/languages.njk` 是原生 `<select>` 下拉菜单，位于页脚，通过 `_config.next.yml` 的 `language_switcher: true` 启用
- **i18n_path() helper**：`scripts/helpers/engine.js` 第 107-111 行，根据 `page.lang` 和 `languages` 数组计算当前页面对应其他语言的 URL 路径。默认语言（数组第一个）无前缀，其他语言加 `/{lang}/` 前缀
- **language_name() helper**：第 116-118 行，从语言文件读取 `name` 字段（zh-CN.yml 的 `name: 简体中文`，en.yml 的 `name: English`）
- **template_locals filter**：`scripts/filters/locals.js` 第 18-21 行，向所有模板注入 `languages` 数组和 `page.lang`

### 2.3 aptbot 语言切换设计参考

aptbot 落地页的语言切换核心设计（`src/access/landing-page.ts`）：

- **位置**：顶部导航栏 `.nav-actions` 区域，顺序为语言切换 → GitHub 链接 → Demo 按钮
- **样式**：pill 胶囊按钮，`border-radius: 9999px`，`font-size: 14px`，`padding: 6px 14px`，`border: 1px solid var(--border)`
- **交互**：点击即切换，显示「另一种语言」缩写（中文时显示「EN」，英文时显示「中」）
- **持久化**：`localStorage['aptbot.lang']` + URL hash `#zh`/`#en`
- **初始化优先级**：URL hash > localStorage > navigator.language > 默认中文

aptblog 适配差异：aptbot 是动态应用可无刷新切换，aptblog 是静态站点必须跳转切换；aptbot 文章内容服务端渲染，aptblog 文章内容按 URL 路径分离生成静态 HTML。

## 3. 技术方案

### 3.1 URL 结构

| 页面 | 中文（默认，无前缀） | 英文（/en/ 前缀） |
|---|---|---|
| 首页 | `/` | `/en/` |
| 文章 | `/{slug}.html` | `/en/{slug}.html` |
| 归档 | `/archives/` | `/en/archives/` |
| 分类 | `/categories/` | `/en/categories/` |
| 标签 | `/tags/` | `/en/tags/` |
| 关于 | `/about/` | `/en/about/` |

默认语言（zh-CN，`language` 数组第一个）无路径前缀，符合主题 `i18n_path()` 的期望。

### 3.2 配置变更

**_config.yml**：
- `language: [zh-CN, en]`：匹配主题 `zh-CN.yml` 语言文件
- `permalink: :slug.html`：默认语言文章无前缀
- `permalink_defaults: { lang: zh-CN }`
- `i18n_dir: :lang` 保持不变

**_config.next.yml**：
- `language_switcher: false`：禁用主题页脚原生下拉菜单（改用自定义顶部 pill 按钮）
- `custom_file_path.header: source/_data/header.njk`：注入顶部语言切换器
- `custom_file_path.bodyEnd: source/_data/body-end.njk`：注入切换逻辑 JS
- `custom_file_path.style: source/_data/styles.styl`：注入切换器样式

### 3.3 语言切换器设计

**视觉风格**（模仿 aptbot）：
- 位置：顶部导航栏 `.main-menu` 末尾，搜索按钮之后
- 样式：pill 胶囊按钮，`border-radius: 9999px`，`border: 1px solid`，`padding: 6px 14px`，`font-size: 14px`
- 显示：当前中文时显示「EN」，当前英文时显示「中」
- 移动端响应式：`font-size: 12px`，`padding: 4px 10px`

**切换交互**（静态站点适配）：
- 点击时根据 `document.documentElement.lang` 判断当前语言
- 中文 → 英文：跳转到 `/en` + 当前路径
- 英文 → 中文：从路径去掉 `/en` 前缀
- 跳转后写入 `localStorage['aptblog.lang']`

**首次访问语言探测**（仅当 `localStorage['aptblog.lang']` 未设置时触发）：
- 检查 `navigator.language`：zh 开头 → 中文（留在当前 URL），其他 → 英文（若当前不在 `/en/` 则跳转到 `/en/`）
- 默认中文
- 探测后立即写入 `localStorage`，后续访问不再自动探测，完全以 URL 路径为准
- 用户主动切换时更新 `localStorage`，但不以 localStorage 触发自动跳转（避免用户已通过书签进入特定语言页面时被反复跳转）

**实现文件**：
- `source/_data/header.njk`：注入到顶部导航栏的切换器 HTML
- `source/_data/styles.styl`：切换器 CSS 样式
- `source/_data/body-end.njk`：切换逻辑 JS

### 3.4 自定义 Hexo 脚本（scripts/i18n.cjs）

主题的 `i18n_path()` 和原生语言切换器已处理文章级切换，但 Hexo 默认只生成单一首页/归档/分类/标签页。需要自定义脚本生成英文版本：

**英文首页生成器**：
- 注册 `hexo.extend.generator`，生成 `/en/index.html`
- 仅包含 `lang: en` 的文章，按日期倒序分页
- 使用主题 `index.njk` 布局，`page.lang = 'en'`

**默认首页过滤**：
- 通过 `hexo.extend.generator` 覆盖默认 index generator
- 默认 `/` 仅显示 `lang: zh-CN` 或无 lang 字段的文章

**英文归档/分类/标签生成器**：
- 生成 `/en/archives/index.html`、`/en/categories/index.html`、`/en/tags/index.html`
- 这些页面仅统计和显示英文文章

**菜单链接重写**：
- 当 `page.lang === 'en'` 时，菜单链接自动加 `/en/` 前缀
- 通过 `hexo.extend.filter.register('template_locals')` 注入 `menu_prefix` 变量
- 主题 `menu-item.njk` 渲染时读取 `menu_prefix` 拼接到 `itemURL` 前

### 3.5 迁移脚本变更（tools/migrate-from-aptbot.mjs）

`convertFrontmatter(data, lang)` 输出调整：
- 中文文章：`lang: zh-CN`，**无 permalink 字段**（使用默认 `:slug.html`）
- 英文文章：`lang: en`，`permalink: en/:slug.html`

### 3.6 关于页双语

- `source/about/index.md`：中文，`lang: zh-CN`
- `source/en/about/index.md`：英文，`lang: en`

### 3.7 主题模板适配

**`_config.next.yml` 的 menu 配置保持不变**：menu 的 path 部分保持 `/`、`/archives/` 等（无语言前缀），自定义脚本通过 `template_locals` filter 注入 `menu_prefix` 变量（中文页面为空字符串，英文页面为 `/en`），菜单渲染时拼接。

主题的 `menu-item.njk` 通过 `next_url(itemURL, ...)` 生成菜单链接。需要在 `template_locals` 中注入 `menu_prefix`，并确认 `next_url` helper 或 `menu-item.njk` 能读取该变量。若主题模板不支持读取外部变量，则通过 `hexo.extend.filter.register('theme:menu')` 或直接在 `header.njk` 自定义文件中重写菜单部分。

实施时优先尝试 `template_locals` 注入方案；若主题模板无法读取注入的变量，回退到 `header.njk` 自定义文件重写整个导航栏。

## 4. 数据流

### 4.1 构建时数据流

1. 迁移脚本生成文章（中文无 permalink，英文 `permalink: en/:slug.html`）
2. `hexo generate` 触发自定义 i18n 脚本
3. 自定义脚本注册生成器：
   - 默认 index generator 覆盖：过滤中文文章，生成 `/index.html`
   - 英文 index generator：过滤英文文章，生成 `/en/index.html`
   - 英文 archive generator：生成 `/en/archives/index.html`
   - 英文 category generator：生成 `/en/categories/index.html`
   - 英文 tag generator：生成 `/en/tags/index.html`
4. 主题渲染：根据 `page.lang` 加载对应语言文件（`zh-CN.yml` 或 `en.yml`），翻译所有 UI 文案
5. 菜单链接：根据 `page.lang` 添加 `/en/` 前缀（英文页面）或无前缀（中文页面）
6. 语言切换器：`header.njk` 注入到每页顶部，JS 根据 `page.lang` 设置按钮显示文字

### 4.2 运行时数据流

1. 用户访问任意页面
2. 页面加载，`<html lang="zh-CN">` 或 `<html lang="en">`（由主题 `_layout.njk` 第 2 行设置）
3. `body-end.njk` 的 JS 执行：
   - 读取 `document.documentElement.lang` 确定当前语言
   - 设置切换按钮显示文字（EN 或 中）
   - 若 `localStorage['aptblog.lang']` 未设置，执行首次访问语言探测
4. 用户点击切换按钮：
   - 计算目标 URL（加/去 `/en` 前缀）
   - 写入 `localStorage['aptblog.lang']`
   - `window.location.href` 跳转

## 5. 文件结构变更

### 5.1 新增文件

- `scripts/i18n.cjs`：自定义 Hexo 生成器和 filter
- `source/_data/header.njk`：顶部语言切换器 HTML
- `source/_data/styles.styl`：切换器样式
- `source/_data/body-end.njk`：切换逻辑 JS
- `source/en/about/index.md`：英文关于页
- `tests/i18n.test.mjs`：自定义 i18n 脚本测试

### 5.2 修改文件

- `_config.yml`：language、permalink 配置
- `_config.next.yml`：language_switcher、custom_file_path 配置
- `tools/migrate-from-aptbot.mjs`：`convertFrontmatter` 函数
- `source/about/index.md`：添加 `lang: zh-CN` frontmatter
- `source/categories/index.md`：添加 `lang: zh-CN` frontmatter
- `source/tags/index.md`：添加 `lang: zh-CN` frontmatter
- `source/_posts/*.md`：重新运行迁移脚本生成
- `source/_posts/*.en.md`：重新运行迁移脚本生成
- `tests/migrate-from-aptbot.test.mjs`：更新断言

### 5.3 不变文件

- `tools/migrate-from-aptbot.mjs` 的 `parseArticle`、`rewriteImagePaths`、`buildImageRefMap`、`matchImageToSlug`、`migrateAll`、`parseArgs`、`main` 函数不变
- `.github/workflows/deploy.yml` 不变
- `.agents/skills/publish-post/SKILL.md` 不变（但后续发文时需注意 frontmatter 格式）

## 6. 测试策略

### 6.1 迁移脚本单元测试

- `convertFrontmatter(data, 'zh-CN')` 输出含 `lang: zh-CN`，无 `permalink` 字段
- `convertFrontmatter(data, 'en')` 输出含 `lang: en`，`permalink: en/:slug.html`
- 现有 9 个测试用例更新断言后全部通过

### 6.2 自定义 i18n 脚本测试

测试方式：将 `scripts/i18n.cjs` 的核心逻辑（文章过滤函数、生成器路径计算函数）导出为纯函数，用 vitest 测试纯函数逻辑，不依赖完整 Hexo 实例。

- `filterPostsByLang(posts, 'en')` 返回仅含 `lang: en` 的文章
- `filterPostsByLang(posts, 'zh-CN')` 返回含 `lang: zh-CN` 或无 lang 字段的文章
- `buildEnIndexPaths(10, 5)` 返回正确的分页路径数组 `['/en/index.html', '/en/page/2/index.html']`
- `buildEnArchivePath()` 返回 `/en/archives/index.html`

### 6.3 本地站点验证

- `npx hexo generate` 无错误
- `npx hexo server` 启动后：
  - 访问 `/` → 全中文，菜单为「首页/归档/分类/标签/关于」，文章列表全中文
  - 访问 `/en/` → 全英文，菜单为「Home/Archives/Categories/Tags/About」，文章列表全英文
  - 访问 `/01-dev-workflow.html` → 中文文章
  - 访问 `/en/01-dev-workflow.html` → 英文文章
  - 顶部导航栏有 pill 语言切换按钮
  - 点击切换按钮跳转到对应语言版本
  - 切换后浏览站内页面保持当前语言

### 6.4 自动化 UAT

更新 `docs/superpowers/plans/0.1.0-uat-checklist.md`，新增 i18n 相关检查项：
- 中文首页全中文（菜单、侧边栏、文章列表、页脚）
- 英文首页全英文
- 语言切换按钮存在且功能正常
- 文章 URL 符合新结构
- 归档/分类/标签页双语分离

## 7. 错误处理与边界条件

### 7.1 自定义 i18n 脚本

- 文章无 `lang` 字段 → 视为中文（`zh-CN`），出现在默认首页
- 文章 `lang` 字段非 `zh-CN`/`en` → 警告，归入中文
- 英文文章数量为 0 → `/en/index.html` 仍生成（显示空列表 + 英文 UI）
- 分页边界：英文首页分页路径为 `/en/page/N/`

### 7.2 语言切换器

- 切换时 localStorage 写入失败（隐私模式）→ 忽略错误，仍跳转
- URL 无对应语言版本（如某些仅中文的页面）→ 跳转到对应语言首页（`/` 或 `/en/`）
- 浏览器禁用 JS → 切换按钮不工作，但站点仍可访问（默认中文），可通过直接输入 URL 访问英文

### 7.3 主题模板适配

- `custom_file_path.header` 注入失败 → 检查 `source/_data/header.njk` 路径
- 菜单链接未加 `/en/` 前缀 → 检查 `template_locals` filter 是否正确注入，必要时回退到 `header.njk` 重写菜单
- 主题升级覆盖自定义文件 → 自定义文件在 `source/_data/` 不受主题升级影响

## 8. 兼容性与回退

### 8.1 URL 兼容性

- 旧 URL `/zh/xxx.html` → 不存在（旧 permalink 结构废弃）
- 新 URL `/xxx.html` → 中文文章
- 新 URL `/en/xxx.html` → 英文文章
- CI/CD 部署后 VPS 上的旧 `public/` 会被 `rsync --delete` 清除，无残留

### 8.2 搜索引擎

- 旧 URL 若已被索引，返回 404（可接受，站点尚未正式推广）
- 新 URL 结构清晰，利于 SEO
- sitemap.xml 会自动更新为新 URL

## 9. 参考资料

- aptbot 落地页 i18n 实现：`/Users/evan/projects/aptbot/src/access/landing-page.ts`（第 729-741 行切换器 DOM、第 1003-1020 行 applyLang 函数）
- hexo-theme-next 语言文件：`node_modules/hexo-theme-next/languages/zh-CN.yml`、`en.yml`
- hexo-theme-next i18n helpers：`node_modules/hexo-theme-next/scripts/helpers/engine.js`（第 107-118 行）
- hexo-theme-next template_locals filter：`node_modules/hexo-theme-next/scripts/filters/locals.js`
- Hexo 生成器 API：https://hexo.io/api/extend.html#Extend-Generator
- 原始 spec：`docs/superpowers/specs/2026-07-10-migration-and-deployment-design.md`（§3.5 i18n 方案，本次重设计替代该章节）
