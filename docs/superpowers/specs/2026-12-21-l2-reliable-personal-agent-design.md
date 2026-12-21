# aptbot L2 总体设计：Reliable Personal Agent

> **状态：** ✅ 已确认（用户 2026-12-21 确认范围与优先级）
> **设计日期：** 2026-12-21
> **基线：** v0.3.2（tag）/ HEAD `127a343`
> **总体计划：** [docs/L2-ACTION-PLAN.md](../../../L2-ACTION-PLAN.md)
> **顾问咨询：** arena.ai `gpt-6.3-astra-medium`（2026-12-21）
> **前置完成：** L1 / v0.2.0 用户系统；v0.2.1 官网；v0.2.2 可靠性；v0.2.3 learn + feedback；v0.3.0 双轨 agent；v0.3.1 移动端；v0.3.2 博客子域名

## 1. Context

aptbot 已完成架构验证与产品化验证，处于 S2→S3（长期运行验证）阶段。已有资产：四层架构 + shared/learn、无状态 AgentLoop + AgentSession、类型化 Bus、双轨 Agent + 共享 MEMORY.md、MixinProvider 故障转移、hook 系统、Skills + L1 索引、JSONL 持久化 + working memory + compaction + 自动摘要、多端同步、WebUI/CLI、learn 系统。

源码核实的能力缺口：熔断/FallbackProvider、subagent、MCP、OAuth、session 分支、AgentHarness 均未实现；Telegram 仅在 `src/bus/types.ts` 有类型占位。

当前缺少的不是功能数量，而是运行时性质的明确答案：并发提交、取消是否真停、故障转移是否重复副作用、进程重启后状态、1000 session 性能、跨用户隔离。

## 2. Goals

- 可靠的执行生命周期：Run 身份、状态机、统一终态、队列、取消、超时、故障恢复
- 安全的 Workspace 与工具边界：用户隔离、工具权限策略、远程入口最小权限
- 可控的长期记忆：作用域分层、显式写入、可查看可编辑、人工确认
- 稳定的 Session 管理：重连状态恢复、性能基线、UX 操作
- **OAuth（身份）+ MCP Client（工具扩展）**：用户确认纳入 L2，作为基础设施/扩展能力（不算 Agent 能力）
- 飞书作为第一个外部 IM，延后到 L2 最后阶段，受 M2 核心稳定门槛约束；仅作为核心架构的外部验证，而非新核心架构

## 3. Non-goals（L2 明确不做）

用户确认：L2 不新增任何 Agent 能力。以下能力延后或排除；**OAuth 与 MCP 已纳入 L2，不再是 Non-goals**。

| 能力 | 决策 |
|---|---|
| Telegram | 退出 L2 |
| 其他外部 IM | L2 不做 |
| 完整 AgentHarness | 延后 |
| Subagent / 多 Agent 协作 | L3 |
| Session 分支 | 延后 |
| Dream / 自主记忆整理 | L3 |
| 向量数据库 | 按召回效果评估 |
| SQLite 全量迁移 | 按性能和数据一致性瓶颈决定 |
| Cloudflare Pages 独立部署 | 暂缓 |
| 四窗格工作台 | 暂缓 |
| aptblog 品牌重构 | 不做 |
| dev-process 集中补译 | 不做（blog 仅中文） |

### 纳入 L2 的边界约束

- **OAuth**：限定单一 Provider，复用现有 UserStorage；不做通用 OAuth 框架、组织、角色、权限组体系。
- **MCP Client**：限定 Client + 单一 transport，复用现有 Tool 接口与 Tool Policy；不做 MCP Server、Marketplace、自动安装、插件分发。
- 两者均不得绕过 Tool Policy 与 Workspace 隔离。若找不到至少两个真实 MCP 使用场景则继续延期。

## 4. Architecture Invariants（必须保持）

- AgentLoop 保持无状态；核心循环保持少量文件可读
- 保留类型化 AgentEventEnvelope 契约
- 保留依赖注入，而非构建变体
- UI 不进入 core
- 用户与 Workspace 作用域显式化
- JSONL 为一份权威历史，其余为可重建索引/缓存
- 双轨 Agent（default / professional）概念不与 Subagent 混淆

## 5. 版本路线与里程碑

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
v0.4.4  Phase 5：OAuth + MCP Client（用户确认纳入）
  ▼
v0.4.5  Phase 6：Feishu Integration ── M3 外部可用（延后）
  ▼
L2 Exit Review → L3 规划
```

| Phase | 版本 | 核心目标 | 优先级 | 工程预算 |
|---|---|---|---|---|
| 0 | v0.3.3 | 基线审计与规划收敛 | P0 | 5% |
| 1 | v0.4.0 | Runtime Reliability | P0 | 28% |
| 2 | v0.4.1 | Workspace & Tool Policy | P0 | 18% |
| 3 | v0.4.2 | Memory v2 | P0 | 18% |
| 4 | v0.4.3 | Session UX & Perf | P0/P1 | 14% |
| 5 | v0.4.4 | OAuth + MCP Client | P1 | 10% |
| 6 | v0.4.5 | Feishu Integration（延后） | P1 | 7% |

优先级：P0 = L2 必备，未过验收不得进入依赖阶段；P1 = 计划交付，范围可缩；P2 = 机会性优化；Deferred = 推迟至 L3。

## 6. 飞书准入条件（Feishu Gate）

飞书延后到 v0.4.5（L2 最后一个功能阶段），受 M2 核心稳定门槛约束；若核心不稳则顺延 L3。接入前必须全部满足：

| 前置条件 | 来源 | 必须 |
|---|---|---|
| Run 生命周期与队列 | v0.4.0 | 是 |
| 取消、超时、错误恢复 | v0.4.0 | 是 |
| Workspace 与统一权限策略 | v0.4.1 | 是 |
| 外部身份对应的记忆隔离 | v0.4.2 | 是 |
| Session 恢复与多端一致性 | v0.4.3 | 是 |
| Channel Adapter 最小契约 | v0.4.3 | 是 |
| M2 稳定性验收 | v0.4.3 | 是 |
| OAuth 身份抽象 | v0.4.4 | 是 |
| Subagent | L3 | 否 |
| SQLite | 后续评估 | 否 |

飞书 Adapter 不得直接操作 AgentLoop、Memory 文件或底层工具，只经统一 Channel / Bus / Runtime API 接入。

## 7. Acceptance Criteria（L2 完成标准）

不以「接入了飞书」或版本号/测试数/渠道数为标志。实际场景：

1. 用户在 CLI、WebUI 或手机飞书发起任务，aptbot 在明确权限范围内可靠执行
2. 支持排队、取消、故障恢复
3. 正确使用跨会话记忆
4. 运行中断后状态可理解、可追溯
5. 连续多日作为个人工作助手使用，无需频繁手动修复运行状态

各 Phase 的详细验收见对应 version spec。

## 8. Risks and Trade-offs

- Runtime 不演化成庞大 AgentHarness：只建最小 Run Coordinator
- 不重复建设 Provider 重试：统一重试预算，复用 MixinProvider
- 取消必须贯穿底层执行链，而非仅停止 UI 流
- 恢复默认识别中断、显式重试，不自动重放有副作用工具
- Workspace 不等于系统沙箱，明确隔离限制
- Memory v2 优先作用域、冲突处理、可编辑性，不做 RAG 平台
- 共享 MEMORY.md 共享规则显式化、分域管理
- 不为未来十几个 IM 提前建抽象，先 CLI/WebUI 再用飞书验证
- 飞书保持单用户、单应用、单聊文本优先

## 9. 文档权威层次

```
已实现能力：源码 + 测试 + 对应版本
  ↓
当前产品规格：docs/spec.md
  ↓
L2 总体方向：本 spec
  ↓
阶段设计：version spec
  ↓
执行任务：version plan
  ↓
知识传播：aptblog（仅中文）
```

避免同一份详细规划在多个文档重复维护。Phase 0 审计后同步更新 `docs/design-notes.md`、`docs/spec.md`、`docs/comparison-pi-nanobot-ga.md`；历史 `0.2.3-learn-system.md` 保留不重写。
