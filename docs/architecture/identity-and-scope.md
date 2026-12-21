# aptbot 身份与作用域矩阵

> 基线：v0.3.2（tag `b0228a3`）/ HEAD `127a343`
> 核查日期：2026-12-21
> 来源：源码审计（`agent-profile.ts`、`agent-storage.ts`、`memory/*`、`user-storage.ts`、`websocket-server.ts`）
> 用途：Phase 0 基线审计交付物，为 v0.4.1 Workspace & Tool Policy 与 v0.4.4 OAuth 提供身份模型输入。

## 1. 核心结论

1. **身份模型是「用户 → Agent → Session」三层**，但缺少 Workspace 这一层（当前 userId 同时充当事实上的 workspace 边界）。
2. **Session 所有权有显式检查**：`?session=` 连接时校验 owner，不匹配返回 `session_ownership_mismatch` / HTTP 403；agent 共享 session 会强制转移给当前登录用户。
3. **MEMORY.md 是 agent 级共享**：同一 agent 的跨 session 注入；工具硬编码当前 agent 路径，禁止跨 agent 访问；仅 professional agent 注入（default 永不注入）。
4. **共享记忆的信任边界靠提示词约束 + 工具硬编码路径，不是 OS 级隔离**——这是安全边界的性质说明，不是缺陷。
5. **Skills 当前为单一来源加载**，无 workspace / user / built-in 多来源区分（v0.4.4 之外，本阶段不扩展）。

## 2. 身份与作用域矩阵

| 资源 | 标识 | 归属层级 | 共享范围 | 隔离机制 |
|---|---|---|---|---|
| User | `userId`（UUID） | 用户 | — | UserStorage，用户名/密码 |
| Agent | `slug`（`agent-<6hex>`） | 用户 | 仅所属用户（findAgentOwner + 403） | 路径含 userId；AGENT_SLUG_REGEX + USER_ID_REGEX |
| Session | `sessionId`（UUID） | 用户 + agent | agent 共享 session 可转移 owner；普通 session 严格 owner | claimSession + getSessionOwner；`?session=` 校验 |
| MEMORY.md | 文件路径 | **agent 级** | 同一 agent 跨 session 共享 | 工具硬编码当前 agent 路径；提示词禁止跨 agent；professional only |
| Working Memory | session entry | session 级 | 可跨 session 继承（passedSessions 计数） | 存于 session JSONL |
| Skills | `SKILL.md` | 单一来源 | 全局 | loader 单层扫描 |
| Conversation History | session JSONL | 用户 + agent | 同 session 多端同步 | 路径含 userId/agentId |

## 3. 用户级 vs Agent 级共享

- **用户级**：User 账户、Agent 列表（每用户独立），session 所有权（userId）。
- **Agent 级**：MEMORY.md（同 agent 所有 session 共享，注入 system prompt）、agent personality（AGENT.md）。
- **Session 级**：对话历史、working memory、label、compaction。

关键判断：`userId` 与「workspace」概念尚未分离。v0.4.1 要引入显式 Workspace 时，需要决定 session/agent/memory 如何关联到 workspace，而非直接复用 userId。

## 4. 所有权检查的具体实现

- WebSocket `?session=` 连接（`websocket-server.ts:755-796`）：
  - 若 sessionStorage + userStorage 都提供且显式指定 session → 校验 owner。
  - agent 共享 session（agentId 匹配）→ 强制转移 owner 给当前用户。
  - 普通 session → owner 不匹配则 `session_ownership_mismatch` 拒绝。
  - 未 claim → 自动 claim；并发 claim 失败则二次校验 owner。
- HTTP 端点 `/api/agents/:slug`（`:1306-1350`）：`getSessionOwner` 校验，不匹配 403。
- Agent 路径遍历防护：`USER_ID_REGEX`（UUID）+ `AGENT_SLUG_REGEX`（`[a-z0-9-]{3,64}`），所有路径拼接前校验。

## 5. 多用户隔离的绕过面审计

| 向量 | 现状 | 风险判断 |
|---|---|---|
| Session 跨用户 | owner 校验 + 403 | 有防护；agent 共享 session 的 owner 转移是设计行为，需确认符合预期 |
| MEMORY.md 跨 agent | 工具硬编码路径 + 提示词约束 | 非 OS 隔离；若 agent 能调用任意文件工具则仍可能读其他文件（取决于工具集） |
| Skills 跨用户 | 单一来源全局加载 | 无用户隔离；workspace skills 未实现 |
| 工具执行 | 依工具实现 | 文件工具 path-guard 校验；shell 工具无 workspace 约束（v0.4.1 要补） |
| OAuth | 未实现 | v0.4.4 引入，需复用此身份模型 |

**发现（登记，不在本阶段修复）**：
- 缺少显式 Workspace 层，userId 隐式承担 workspace 边界；v0.4.1 需明确三者关系。
- MEMORY.md 的跨 agent 隔离依赖提示词 + 工具路径硬编码，不是系统级沙箱；v0.4.1 Tool Policy 需明确文件工具边界。
- Skills 无 workspace/user 来源区分；v0.4.4 前不扩展。

## 6. OAuth / MCP 基线输入（v0.4.4）

- **OAuth**：现有 `UserStorage`（`src/infrastructure/user-storage.ts`）为用户名/密码 + `userId: randomUUID()`。OAuth 需复用同一 userId 抽象，新增第三方身份绑定表；不引入组织/角色体系。
- **MCP**：现有 `ToolRegistry.getDefinitions()` + `tool.execute(id, params, signal)` 是统一工具接口；MCP Adapter 需产出兼容 `ToolDefinition` 并复用 Tool Policy 边界。

## 7. Phase 0 验收问题回答

| 问题 | 答案 |
|---|---|
| 哪些是用户级共享？ | User 账户、Agent 列表、Session 所有权 |
| 哪些是 Agent 级共享？ | MEMORY.md（跨 session 注入）、agent personality |
| 用户隔离能否被绕过？ | session/agent 有显式 403 校验；MEMORY.md 与 skills 依赖工具/提示词约束，非系统级隔离；shell 工具无 workspace 约束 |
