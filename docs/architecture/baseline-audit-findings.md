# aptbot 基线审计 Findings

> 基线：v0.3.2（tag `b0228a3`）/ HEAD `127a343`
> 核查日期：2026-12-21
> 环境：Node v26.15.1 / npm 11.21.3 / macOS (darwin arm64)
> 用途：Phase 0 Task 1 交付物，记录基线事实与文档-代码差异。

## 1. Git 基线

- HEAD：`127a34391e07e2e2b166d4430234b6d5637d461d`
- v0.3.2 tag：`b0228a333636383e40af78cebcbfbfce8ca3aa47`
- `v0.3.2..HEAD` 差异：仅 2 个文件（`config/aptbot.json`、`config/aptbot.uat.json`），10 增 10 删，内容为自定义 provider 从 `opencode.ai/zen` 的 `deepseek-v4-flash-free` 切换到 `api.agnes-ai.cn` 的 `agnes-3.0-flash`（contextWindow 64000→524288，maxTokens 4096→65536）。**确认唯一差异为模型配置切换，无产品功能改动。**
- 工作区改动：均为 Phase 0/规划文档与 blog 目录（见 git status），无源码改动。

## 2. 构建与健康检查

| 检查 | 结果 |
|---|---|
| `npx tsc --noEmit` | ✅ 通过（exit 0） |
| `npm run build` | ✅ 通过（vite 1800 modules，exit 0） |
| `npm test` | ❌ **失败**：106 测试文件中 5 失败 / 101 通过；1784 测试中 55 失败 / 1729 通过；2 errors |

## 3. README 数据差异（已核实）

| 来源 | 数字 | 核实结论 |
|---|---|---|
| README 徽章 | 1770 passed | 与实际 1784 total / 1729 passed 均不符，为历史数据 |
| README 正文 | 66 files, 687 tests | 严重过时 |
| 实际测试文件 | 114 个（test/spec .ts/.tsx） | 另：`find tests -type f` 含 fixtures 更多 |
| 实际测试总数 | 1784（1729 passed / 55 failed） | 本次 `npm test` 实测 |
| 实际源码 | 96 个 .ts + 18 个 .tsx = 114 文件；约 27370 行 | `find src` 统计 |

README 的「1770 / 687 / 66 files / ~8000 LOC」三处数字均与实际不符，建议 Phase 0 交接时更新 README（Task 8 范围）。

## 4. 测试失败分析（登记，不在审计阶段修复）

**失败分布**（5 个文件 55 个测试）：
- `tests/access/chat-page-token.spec.ts`：26/26 失败
- `tests/access/chat-page-session.spec.ts`：19/19 失败
- `tests/access/auth-api.spec.ts`：8/30 失败
- `tests/access/websocket-server.spec.ts`：1/32 失败
- `tests/access/websocket-history-replay.spec.ts`：1/22 失败

**两类根因**：
1. `fetch failed` / `ECONNRESET`（auth-api、websocket-server）：测试启动真实本地 HTTP server 后用 `fetch('http://localhost:PORT')` 请求。在 Node v26.15.1 下即使关闭沙箱仍 `ECONNRESET`，疑似 Node 26 undici 对 localhost 短连接的兼容性问题（项目仅声明 `engines: node >=20`，实际只装了 v26）。
2. `Cannot set properties of null (setting 'model')` at `src/webui/index.ts:447`：`queryElements()` 返回 `footerEl=null`，happy-dom 环境未注入对应 DOM 结构；属测试夹具/DOM 初始化问题。

**判断**：这两类失败均发生在访问层测试，核心层（core/agent、provider、tool、memory）测试通过。属基线既有问题，不是本次规划引入。审计阶段遵守"不新增产品功能/不顺手修复"约束，**登记为后续任务**：
- 待决项 A：确认 Node 20/22 下 `npm test` 是否全绿（当前机器只有 Node 26，需安装 Node 20 LTS 复核）。
- 待决项 B：修复 happy-dom 测试夹具的 footerEl 缺失（v0.4.0 前或独立维护任务）。

## 5. Telegram 占位核查

`src/bus/types.ts` 中 Telegram 仅出现在两处注释：
- L66: `IM channel（Telegram bot chat、Discord channel）实现此接口`
- L70: `传输类型标识：'websocket' | 'telegram' | 'discord' | ...`

无运行时代码、无类型枚举值、无依赖。**登记**：v0.4.1 或 v0.4.4 前清理这两处注释（用户已确认 Telegram 退出 L2、飞书延后），不提前实现 Feishu。

## 6. 能力状态矩阵（Phase 0 核查）

| 能力 | 状态 | 依据 |
|---|---|---|
| AgentLoop 无状态生成器 | 已实现且有测试 | `loop.ts` + `loop.spec.ts` |
| AgentSession + turnMutex | 已实现且有测试 | `session.ts` + `session.spec.ts`（含并发串行测试） |
| 类型化事件 | 已实现且有测试 | `events.ts` + 多测试 |
| MixinProvider 故障转移 | 已实现且有测试 | `mixin-provider.ts` + provider tests |
| 自动摘要 | 已实现且有测试 | `session-summary.ts` + `session-summary.spec.ts` |
| 双轨 Agent + MEMORY.md | 已实现且有测试 | `agent-profile.ts` 等 |
| 多用户隔离 | 部分实现 | session/agent 有 403；MEMORY/skills 依赖工具约束 |
| 显式 Run 实体 | 未实现 | 无 runId；v0.4.0 引入 |
| Workspace 层 | 未实现 | userId 隐式承担；v0.4.1 引入 |
| OAuth | 未实现 | v0.4.4 引入 |
| MCP Client | 未实现 | v0.4.4 引入 |
| 飞书 Channel | 占位（仅注释） | v0.4.5 延后 |
| 熔断/FallbackProvider | 未实现 | 延后 |
| Subagent | 未实现 | L3 |
