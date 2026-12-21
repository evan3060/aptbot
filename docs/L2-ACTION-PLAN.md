# aptbot L2 全面行动计划（Reliable Personal Agent）

> 制定日期：2026-12-21
> 基线：v0.3.2（tag）/ HEAD `127a343`
> 顾问咨询：arena.ai `gpt-6.3-astra-medium`（新会话，2026-12-21）
> 用户确认：2026-12-21（范围、优先级、blog 策略）
> 本计划为 L2 总体协调文档。阶段级设计与实施计划按 `docs/superpowers/specs → plans` 工作流滚动创建。
> **Phase 0 状态：✅ 已完成（2026-12-21）**，交付物见 `docs/architecture/`、`benchmarks/`，结论见下方「Phase 0 审计结论」。

## Phase 0 审计结论（2026-12-21）

- 基线固定：HEAD `127a343`，v0.3.2 tag `b0228a3`，两者唯一差异为模型配置切换。
- 健康检查：tsc / build 全绿；**`npm test` 失败**（55/1784，5 个访问层测试文件；两类根因：Node 26 下 localhost fetch ECONNRESET、happy-dom footerEl 缺失）——属基线既有问题，已登记为待决项，审计阶段未修复。
- 能力核实：AgentLoop/Session 串行化/故障转移/摘要 in-flight 均有测试支撑；无显式 Run 实体、无 Workspace 层、无 OAuth/MCP。
- 性能基线：5000 sessions 冷列表 103.6ms、热 P95 105.3ms、RSS 169MB——**达标，L2 无需引入 SQLite/metadata index**。
- blog：dev-process 19/20/21 已独立提交；Track 1 第 12 篇判定为编号空缺（merged/skipped），不补写。
- 产出文档：`docs/architecture/runtime-lifecycle.md`、`identity-and-scope.md`、`baseline-audit-findings.md`、`reliability-scenarios.md`、`benchmarks/session-storage-baseline.md`；`docs/L2-ACTION-PLAN.md`、3 个 spec/plan、3 个 editorial 文件已建立。

### 登记的后续任务（不在 Phase 0 修复）

| 待决项 | 归属 | 说明 |
|---|---|---|
| `npm test` 55 失败 | 独立维护任务 / v0.4.0 前 | Node 20/22 复核是否全绿；修复 happy-dom footerEl 夹具。当前机器仅 Node 26 |
| Run 实体 + 状态机 | **v0.4.0** | 引入 runId、统一终态、队列、取消、恢复 |
| session.run() 注入 signal | **v0.4.0** | 打通取消链路 |
| Workspace 层 | **v0.4.1** | 显式 workspace，userId 不再隐式承担 |
| 文件工具 workspace 约束 | **v0.4.1** | Tool Policy 边界 |
| Telegram 占位注释清理 | v0.4.1 或 v0.4.4 前 | `src/bus/types.ts` 两处注释 |
| OAuth / MCP | **v0.4.4** | 复用 UserStorage / Tool 接口 |
| 飞书 Channel | **v0.4.5** | 受 M2 门槛约束 |

## 0. 本轮关键决策（用户已确认）

| 决策项 | 结论 |
|---|---|
| L2 定位 | Reliable Personal Agent（可靠的个人智能体） |
| L2 范围 | **不新增 Agent 能力**（不引入 subagent / 多 Agent / Session 分支 / 自主等） |
| 首个用户可感知里程碑 | v0.4.0：可排队、可取消、可恢复的 Agent Run（先做用户看不见的底层能力） |
| **纳入 L2** | **OAuth（身份）+ MCP Client（工具扩展）** —— 作为基础设施/扩展能力，不算 Agent 能力 |
| **延后** | Telegram、其他外部 IM、Subagent、多 Agent 协作、AgentHarness、Session 分支、Dream、向量数据库、SQLite 全量迁移、Cloudflare Pages 独立部署、四窗格工作台 |
| 飞书（Feishu） | **延后**：L2 最后一个功能阶段，受 M2 核心稳定门槛约束；若核心不稳则顺延 L3 |
| Memory v2 | 提前至 v0.4.2，作为核心能力而非后续增强 |
| blog 写作计划 | **重新设计，不修订旧计划**；历史计划冻结为版本记录 |
| blog 语言策略 | **仅中文**（新文章只写中文，不再产出英文版；历史英文文章保留但不维护） |
| blog 内容组织 | **标题/分配可调整、可重新编号**；用户将全部重新发布，可能发布到新网站 |
| blog 定位 | 独立维护、工程驱动的技术学习知识库（现有品牌名 aptblog 不变；若迁移新网站另行评估） |
| 工程与写作 | 工程主线、写作伴随；独立发布、共享里程碑 |

核心思路变更：从「扩展使用入口」转为「先建立可靠的运行基础，再扩展使用入口」。OAuth/MCP 作为基础与扩展能力纳入 L2，飞书作为外部入口延后到最后。

## 1. aptbot 能力现状（源码核实）

- 已完成：四层架构 + shared/learn；无状态 AgentLoop + AgentSession；类型化 Bus；双轨 Agent（default/professional）+ 共享 MEMORY.md；MixinProvider 故障转移 + 双时钟流控；8 hook 点；config 热重载；Skills + L1 索引；JSONL 持久化 + working memory + compaction + 自动摘要；多端同步；React/Lit WebUI；Ink CLI；learn 19 篇 + feedback；官网/VPS 部署。
- 源码未实现：熔断/FallbackProvider、subagent、MCP、OAuth、session 分支、AgentHarness。Telegram 仅在 `src/bus/types.ts` 有类型占位。
- 成熟度：S2→S3（架构验证完成，长期运行验证未完成）。缺口集中在 Run 生命周期、并发/排队、取消、故障恢复、Workspace 安全、长期记忆。

## 2. L2 工程全面行动计划

### 2.1 路线图

```
v0.3.2 当前基线
  ▼
v0.3.3  Phase 0：Baseline & Architecture Audit
  ▼
v0.4.0  Phase 1：Runtime Reliability ── M1 可靠运行
  ▼
v0.4.1  Phase 2：Workspace & Tool Policy
  ▼
v0.4.2  Phase 3：Memory v2
  ▼
v0.4.3  Phase 4：Session UX & Performance ── M2 核心稳定
  ▼
v0.4.4  Phase 5：OAuth（身份）+ MCP Client（工具扩展）  ← 用户确认纳入
  ▼
v0.4.5  Phase 6：Feishu Integration ── M3 外部可用（延后，受 M2 门槛约束）
  ▼
L2 Exit Review → L3 规划
```

优先级：P0 = L2 必备，未过验收不得进入依赖阶段；P1 = 计划交付，范围可缩；P2 = 机会性优化；Deferred = 推迟至 L3。

| Phase | 版本 | 核心目标 | 优先级 | 工程预算 |
|---|---|---|---|---|
| 0 | v0.3.3 | 基线审计与规划收敛 | P0 | 5% |
| 1 | v0.4.0 | Runtime Reliability | P0 | 28% |
| 2 | v0.4.1 | Workspace & Tool Policy | P0 | 18% |
| 3 | v0.4.2 | Memory v2 | P0 | 18% |
| 4 | v0.4.3 | Session UX & Perf | P0/P1 | 14% |
| 5 | v0.4.4 | OAuth + MCP Client | P1 | 10% |
| 6 | v0.4.5 | Feishu Integration（延后） | P1 | 7% |

核心运行、安全、记忆三阶段合计占 64%；OAuth/MCP 占 10%；飞书占 7%（可顺延 L3）。

### 2.2 各阶段要点

**Phase 0｜v0.3.3 基线审计**（1–2 天，P0）
- 核实 README 测试数/LOC/文件数；梳理 Session 生命周期、消息全路径、Provider 故障转移语义；审计用户/Agent/Session/Memory/Workspace 作用域；建立 100 与 1000 Session 性能基准；可靠性测试场景清单；区分 v0.3.2 tag 与 HEAD 差异。
- 交付：`docs/architecture/runtime-lifecycle.md`、`identity-and-scope.md`、`benchmarks/session-storage-baseline.md`（目录服从现有规范）。
- 验收：能回答 Run 起止点、Session 写入串行化者、故障转移阶段、取消信号传递范围、用户级/Agent 级共享边界、1000 Session 性能。
- 注意：Runtime 正确性测试用 Fake Provider，基准不依赖在线模型，真实模型仅用于独立 Smoke Test。
- 风险：分析过度。限定时间，不写完整架构白皮书。

**Phase 1｜v0.4.0 Runtime Reliability**（5–8 天，P0，最重要）
- 1A Run 生命周期：runId、状态机、统一终态、运行状态与 Session 历史分离、状态转换测试。
- 1B Queue 与并发：同 Session 串行、不同 Session 有限并行、FIFO 待处理、用户级/全局并发上限、队列容量限制。
- 1C Cancel 与 Timeout：AbortSignal 贯穿 Provider 与工具、请求/工具超时、取消后资源清理、客户端断开不等于取消、识别无法立即中止的工具。
- 1D 故障恢复：统一错误分类、故障转移边界、未正常完成的 Run 标记 interrupted、重启后队列处理语义、避免自动重放有副作用的工具、提供显式 Retry。
- 故障转移边界：请求未建立可换 Provider；未产生可见输出可有限重试；已输出部分文本不透明拼接；工具已产生副作用不自动重放；预算/认证失败分类处理。
- 轻量熔断：连续瞬时失败计数 + 短暂冷却 + 恢复探测 + 重试预算，不做通用框架。
- 验收：同 Session 并发 10 条不重叠执行；不同 Session 独立运行；每个 Run 单一终态；取消后无新请求/工具调用；重启不永久运行中；流中断不重复副作用；无监听器/队列锁泄漏。
- 最大风险：AgentSession 演变为 God Object。

**Phase 2｜v0.4.1 Workspace & Tool Policy**（3–5 天，P0，飞书开放前完成）
- 用户与 Workspace 绑定；现有用户建默认 Workspace；审计所有权检查；文件工具限定允许根目录；跨路径/符号链接/目录解析测试；轻量 Tool Policy（allow / deny / require-confirmation）；区分可信本地入口与远程入口；敏感配置不入模型上下文与日志。
- 验收：用户 A 无法访问用户 B 的 Session/Memory；未授权 Workspace 外文件操作被拒；Agent 不能通过改工具参数提权；远程入口默认不获本地高风险工具；不支持确认交互的 Channel 默认拒绝；现有数据有迁移方案。
- 最大风险：一开始就设计通用权限系统（RBAC/组织/角色/继承）——L2 不需要。

**Phase 3｜v0.4.2 Memory v2**（4–6 天，P0）
- 明确用户级/Agent 级/Workspace 级记忆；兼容现有 MEMORY.md；查看/编辑/删除；显式记忆写入；上下文注入预算；记忆来源标记；Memory Candidate 人工确认后写入。
- 不做：向量数据库、混合检索、知识图谱、自动 wiki、Dream 定时任务、多层自动整合、无人工确认的事实覆盖。
- 最大风险：把自动摘要误认为长期记忆（两者写入机制与生命周期不同）。

**Phase 4｜v0.4.3 Session UX & Performance**（4–7 天，P0/P1）
- UX：运行状态、排队展示、Stop、Retry、重连状态恢复、后台运行与快速切换、排序一致性、搜索/过滤；Edit & Resend 视数据模型成熟度决定（第一版用「从指定消息之前历史创建新 Session」保留原 Session，不做完整 DAG）。
- 性能：基于 Phase 0 基线决策——达标保持 JSONL；列表瓶颈加可重建 metadata index；复杂查询/事务需求明确才写 SQLite ADR 再迁移。建议目标：1000 Sessions 首屏冷读 P95<200ms、热读 P95<50ms、列表不扫描所有完整历史、5000 Sessions 无明显事件循环阻塞。
- 最大风险：为性能维护多份权威数据——坚持一份权威历史，其余为可重建索引/缓存。

**Phase 5｜v0.4.4 OAuth + MCP Client**（用户确认纳入 L2，P1）
- OAuth（身份）：为本地用户引入第三方登录（GitHub / Google 等），多用户场景下身份统一；复用现有 UserStorage，不引入通用 OAuth 框架/组织/角色体系。与飞书身份绑定共用同一套 user identity 抽象，但 OAuth 本身不依赖飞书。
- MCP Client（工具扩展）：复用现有 Tool 接口，增加 MCP Tool Adapter；使用成熟 TypeScript SDK，按配置连接指定 Server；工具名称/schema 转换；超时、取消与生命周期管理；工具权限继承 Workspace/Tool Policy；按需加载工具描述；先支持一种实际需要的 transport。
- 不做：MCP Server、MCP Marketplace、自动安装、可视化 Server 管理、插件分发体系。若找不到至少两个真实使用场景则继续延期。
- 验收：OAuth 用户可登录且身份与现有用户体系一致；MCP 工具经统一 Tool 边界执行并继承权限；两者均不绕过 Tool Policy 与 Workspace 隔离。
- 最大风险：把 OAuth 做成通用身份平台、把 MCP 做成插件平台——严格限制为单一 Provider / 单一 transport。

**Phase 6｜v0.4.5 Feishu Integration**（延后，3–5 天，P1）
- 准入：M2 核心稳定验收通过才启动；若核心不稳则顺延 L3。前置条件（必须全部满足）：Run 生命周期与队列（v0.4.0）、取消/超时/错误恢复（v0.4.0）、Workspace 与统一权限（v0.4.1）、外部身份记忆隔离（v0.4.2）、Session 恢复与多端一致性（v0.4.3）、Channel Adapter 最小契约（v0.4.3）、M2 稳定性验收（v0.4.3）、OAuth 身份抽象（v0.4.4）。不需要：Subagent、SQLite、其他 IM。
- 架构：Feishu → Feishu Adapter（身份验证/消息转换去重/Session 映射/回复）→ 统一 Channel/Bus/Runtime API → Run Coordinator → AgentSession → AgentLoop。Adapter 不得直接操作 AgentLoop、Memory 文件或底层工具。
- MVP：企业自建应用机器人、长连接事件接收、单聊文本收发、用户白名单、外部身份与 Session 映射、消息去重幂等、断线重连、状态查询/取消、长文本分段（P0）；消息卡片、群聊 @、流式卡片（P1/P2）；文件与多模态、企业多租户、复杂审批（Deferred）。个人 VPS 优先评估官方 SDK 长连接以减少公网回调成本。
- 默认安全：仅白名单；飞书身份显式绑定本地用户；不因同 Agent 默认共享本地 Session；默认独立/受限 Workspace；默认禁用高风险工具；不允许消息自行提权；不自动把群聊写入个人长期记忆。
- 验收：手机飞书完成完整任务；未授权用户无法发起 Run；重复事件不重复执行；断线重连不重复副作用；可查状态/取消；Session 隔离共享规则符合设计；飞书故障不影响 CLI/WebUI；Adapter 可配置关闭。
- Telegram 及其他外部 IM 不再进入 L2。

## 3. blog 学习文档写作计划

### 3.1 决策：重新设计，不修订旧计划
旧计划 `docs/superpowers/plans/2026-07-01-0.2.3-learn-system.md` 保留为历史版本交付记录。理由：归属（aptbot 工程计划 → 独立仓库）、规模（19 篇 → 40 中文主题）、系列（2 → 2+dev-process+专题）、语言（中文 → 仅中文，历史双语文章保留但不维护）、方式（一次性交付 → 持续伴随）、定位（learn 配套 → 知识库）、生命周期（已完成 → 长期维护）均不同。采用「历史冻结 + 新建独立编辑计划 + 工程里程碑关联」。

### 3.2 内容资产盘点
- 40 个中文主题：Track 1 共 12（01–11 + 13，缺 12）、Track 2 共 6、dev-process 共 21、独立文章 1（superpowers-vs-openspec）。
- 历史遗留 18 篇英文版（Track 1 + Track 2 各 12/6）：作为历史资产保留，不删除、不维护、不新增；新文章一律仅中文。
- 3 篇 dev-process（19/20/21）尚未提交。
- 已撰写 / 已提交 / 已构建 / 已发布分别记录，文件存在不等于已上线。

### 3.3 新内容体系：三条系列 + 专题
| 系列 | 定位 | 读者获得 | 语言策略 |
|---|---|---|---|
| Track 1 Agent 体系实践 | 技术原理与架构 | 为什么这样设计 Agent | 仅中文 |
| Track 2 AI 辅助编码实践 | AI 工程方法论 | 如何借助 AI 完成工程 | 仅中文 |
| dev-process | aptbot 开发实录 | 实际如何决策、实现、踩坑 | 仅中文 |
| Topics / Essay | 独立技术专题 | 跨领域比较与思考 | 仅中文 |

所有新文章一律仅中文，不再产出英文版。历史英文文章（18 篇）保留但不维护、不更新、不新增。Hexo 现有 `/en/` 路径与英文导航配置保持不变（站点功能层面），仅写作计划不再要求配套英文内容。

系列边界（以 Runtime Reliability 为例）：Track 1 写原理、Track 2 写方法、dev-process 写真实过程与证据、Topics 写独立观点。同一次工程实践可写四篇，但不能换标题重复写三遍。

### 3.4 历史遗留处理
- Track 1 缺 12：Phase 0 核查原选题与遗漏原因；确有独立价值则补写中文（非阻塞）；若已被覆盖则标记 merged/skipped 保留编号空缺。
- 已有 13 不重编号、不破坏现有 URL。
- dev-process 19–21：审阅、校验、独立提交（Phase 0 优先）。
- 历史 18 篇英文版：保留为历史资产，不维护、不更新、不删除。
- superpowers-vs-openspec 纳入 Topics。
- 过时实现描述：按需加版本说明或更新注释。
- 不为补齐数字强行写第 12 篇，不为英文版集中补译。

### 3.5 仓库组织（blog/docs/editorial/）
```
blog/docs/editorial/
├── strategy.md            # 系列定位、读者、语言策略、质量规范
├── content-inventory.yml  # 文章唯一清单、语言版本、状态、关联工程版本
├── roadmap-l2.md          # L2 选题、工程依赖、发布节奏
└── templates/             # 实践稳定后再建
```
`planned` 是选题状态，不是文章文件——不为规划在 `_posts` 中提前生成空文件。不改 Hexo 现有 URL 与目录结构，优先通过清单管理。

## 4. 工程 × 写作统一行动计划

### 4.1 L2 写作预算（上限，非验收硬指标）
Track 1 新增 8 篇；Track 2 新增 3 篇；dev-process 7 篇；Topics 按需。合计 18 个新主题、18 篇中文文章（均为仅中文，不含可能补写的第 12 篇）。OAuth/MCP 纳入 L2 后相应增加 3 篇。此为预算上限，非硬性指标；编号/标题/分配可调整，全部重新发布时以 slug/主题为唯一标识。

### 4.2 工程 Phase × 文章选题矩阵
| 工程节点 | Track 1 | Track 2 | dev-process |
|---|---|---|---|
| v0.3.3 基线 | 核查/处理第 12 篇 | 08 让 AI 审计真实代码 | 22 一次源码审计后的架构规划调整 |
| v0.4.0 Runtime | 14 Run 生命周期；15 取消/超时/故障恢复 | 09 用 AI 辅助设计状态机与异常测试 | 23 建立可靠的运行时 |
| v0.4.1 Workspace | 16 Workspace 与工具权限边界 | — | 24 给工具执行建立安全边界 |
| v0.4.2 Memory | 17 从上下文压缩到可控长期记忆 | — | 25 重新设计长期记忆 |
| v0.4.3 Session UX | 18 长会话、状态同步与性能治理 | 10 让 AI 辅助跨版本回归与性能验证 | 26 从功能完成到日常可用 |
| v0.4.4 OAuth+MCP | 19 多用户身份：OAuth 与本地用户体系；20 MCP 工具扩展的边界 | — | 27 aptbot v0.4.4：接入身份与工具扩展 |
| v0.4.5 Feishu（延后） | 21 通道适配器：IM 不应侵入核心 | — | 28 接入第一个外部 IM——飞书 |

> 文章编号/标题/分配可调整，也可重新编号；用户将全部重新发布，可能发布到新网站。上表编号仅作当前规划参考，不是不可变约束。

刻意安排：Runtime 分两篇（生命周期与故障恢复是独立知识主题）；Track 2 不要求每版本都写；飞书只安排一篇原理 + 一篇实录，不做 SDK 教程主线。

### 4.3 同步节奏：Spec → Evidence → Release → Article
- Spec：明确问题架构非目标 / 确认选题记录设计问题
- Plan：拆解任务验收 / 确定需保留的实验与对比材料
- Implementation：编码测试调试 / 收集真实失败案例、决策、关键代码
- Verification：集成验证性能 / 整理数据、截图、前后对比
- Release：发布版本记录变更 / 完成 dev-process 中文实录
- Post-release：修复实际使用问题 / 完成 Track 1/2 中文文章

允许文章落后工程一个 Phase，但不允许工程证据记录落后。

### 4.4 防拖累机制
1. 工程完成条件只要求证据，不要求正式文章。每个 Phase 的 DoD 附 `Learning Evidence`：本阶段真实问题、至少一个重要设计取舍、实际异常/失败案例、可复现验证结果、关键代码或 commit 引用、值得讨论的限制。
2. 时间预算：工程实施与验证 75% / 设计与复盘 15% / 正式文章写作 10%。AI 可辅助整理翻译润色，技术事实须来自已验证工程材料。
3. 写作积压降级顺序：停 Topics → 合并相近 Track 2 → 缩短 dev-process → 保留最重要 Track 1。工程证据始终保留。
4. 篇幅参考：Track 1 2500–4500 字；Track 2 1800–3000 字；dev-process 1000–2000 字；Topics 按内容。不再是验收标准。

## 5. 文档工作流映射

双仓库职责：aptbot 管工程架构/版本规格/实施计划/验收证据（工程版本事实来源）；blog 管内容策略/资产清单/写作路线图/草稿（内容发布事实来源）。通过版本号、Phase ID、文章 ID、commit 引用关联，不需 Git Submodule。

**立即创建（首批 6 个，先评审 Spec 再生成 Plan）：**
- aptbot：`docs/superpowers/specs/YYYY-MM-DD-l2-reliable-personal-agent-design.md`（L2 目标/约束/6 Phase/3 里程碑/非目标/飞书准入）、`docs/superpowers/specs/YYYY-MM-DD-0.3.3-baseline-audit-design.md`（审计范围/能力状态/基线指标/交付物）、`docs/superpowers/plans/YYYY-MM-DD-0.3.3-baseline-audit.md`（可执行任务/源码核查/测试/文档修正/验收）。
- blog：`blog/docs/editorial/strategy.md`、`content-inventory.yml`、`roadmap-l2.md`。

**Phase 0 审计后更新：** `docs/design-notes.md`（L2/L3 边界、Telegram→Feishu、Runtime 优先级）、`docs/spec.md`（区分当前/规划能力）、`docs/comparison-pi-nanobot-ga.md`（过时内容标核查时间）、`src/bus/types.ts`（核查 Telegram 占位，不提前实现 Feishu）。历史 `0.2.3-learn-system.md` 保留不重写。

文档权威层次：已实现能力（源码+测试+版本）→ 当前产品规格 spec → L2 总体方向 umbrella spec → 阶段设计 version spec → 执行任务 version plan → 知识传播 aptblog。

## 6. 主要坑与取舍

| 风险 | 后果 | 决策 |
|---|---|---|
| Runtime 演化成庞大 AgentHarness | 重构周期失控 | 只建最小 Run Coordinator |
| 重复建设 Provider 重试 | 多层重试、重复计费、错误放大 | 统一重试预算，复用 MixinProvider |
| 取消 = 停止 UI 流 | 后台任务继续执行 | AbortSignal 贯穿底层，独立验证 |
| 恢复 = 自动重执行 | 文件写入等副作用重复 | 识别中断，显式重试 |
| Workspace 当系统沙箱 | 外部通道放大安全问题 | 明确隔离限制，默认限制危险工具 |
| Memory v2 变 RAG 平台 | 存储检索复杂度爆炸 | 优先作用域、冲突处理、可编辑性 |
| 共享 MEMORY.md 无限扩张 | Agent 与项目相互污染 | 共享规则显式化、分域管理 |
| 提前为十几个 IM 建抽象 | 设计脱离真实需求 | 先 CLI/WebUI，再用飞书验证 |
| 飞书范围扩张为企业平台 | L2 无法收尾 | 单用户、单应用、单聊文本优先 |
| 每 Phase 强制写三类文章 | 工程速度下降 | 证据强制，文章可合并或延迟 |
| 仍按旧习惯为每篇配套英文 | 写作积压 | 仅中文写作，历史英文版不维护 |
| 为原计划完整性重写历史 | 真实演进被破坏 | 历史冻结，新计划接管 |
| 文档系统过度工程化 | 维护计划比写内容费时 | 三个编辑管理文件起步，不建 CMS |

## 7. L2 明确不做（写入 umbrella spec 的 Non-goals）

Telegram、其他外部 IM、完整 AgentHarness、Subagent、多 Agent 协作、Session 分支、Dream/自主记忆整理、向量数据库、SQLite 全量迁移、Cloudflare Pages 独立部署、四窗格工作台、aptblog 品牌重构、dev-process 集中补译、自建文章管理系统。

**已纳入 L2（不再是 Non-goals）**：OAuth（身份）、MCP Client（工具扩展）；飞书为延后阶段而非直接排除。注意 OAuth 限定为单一 Provider、不做通用 OAuth 框架/组织/角色体系；MCP 限定为 Client + 单一 transport，不做 Server/Marketplace/插件分发。

## 8. 立即执行顺序

1. **规划收敛**：确认 L2 路线与 Non-goals → 创建 L2 umbrella spec → 创建 v0.3.3 audit spec → 评审后创建 audit plan → blog 建三个编辑管理文件。
2. **清理历史**：审阅并提交 dev-process 19/20/21 → 核查 Track 1 第 12 篇 → 完成 40 个中文主题内容清单（历史 18 篇英文版标注为遗留不维护） → 记录实际发布状态 → 纳入 15 个 L2 候选选题。
3. **执行 Phase 0**：源码与设计文档能力矩阵 → Runtime/Memory/Workspace 行为基线 → 关键异常场景测试 → 更新工程文档 → 整理 dev-process 22 证据 → 验收后启动 v0.4.0 Runtime Reliability Spec。
4. **核心建设**：Runtime Reliability → Workspace & Tool Policy → Memory v2 → Session UX & Perf → M2 稳定性门 → OAuth + MCP Client → Feishu Integration（延后，M2 不过则顺延 L3）。

## 9. L2 完成标准

不以「接入了飞书」或版本号/测试数/渠道数为标志。实际场景：用户在 CLI、WebUI 或手机飞书发起任务，aptbot 在明确权限范围内可靠执行，支持排队、取消、故障恢复，正确使用跨会话记忆，运行中断后状态可理解可追溯，连续多日作为个人工作助手使用而无需频繁手动修复。同时 aptblog 能回答：Agent 为什么这样设计（Track 1）、如何借助 AI 完成工程（Track 2）、aptbot 实际经历哪些决策失败演化（dev-process）。

工程以可靠性为主线，飞书作为核心架构的外部验证；写作以真实工程证据为原料，aptblog 作为长期知识资产。两者共享实践过程，但不互相绑定发布节奏。
