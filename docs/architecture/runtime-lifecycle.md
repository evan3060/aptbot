# aptbot 运行时生命周期与执行时序

> 基线：v0.3.2（tag `b0228a3`）/ HEAD `127a343`
> 核查日期：2026-12-21
> 来源：源码审计（`src/core/agent/`、`src/core/provider/`、`src/server.ts`、`src/access/websocket-server.ts`）
> 用途：Phase 0 基线审计交付物，回答 v0.4.0 Runtime Reliability 设计所需问题。

## 1. 核心结论

1. **没有显式 Run 实体**。`runId` 不存在；一次 Run 隐式等于一次 `AgentSession.run()` 调用。只有 `turnId`（每轮）与 `messageId`（每条消息）。这是 v0.4.0 要引入的核心概念。
2. **Session 历史的唯一写入者是 `AgentSession.run()`**；串行化由两层 mutex 保证：进程入口 `runInboundLoop` 的 per-sessionKey 串行 + `AgentSession` 内部 `turnMutex`。
3. **故障转移边界清晰**：MixinProvider 在「未 yield 前」可重试/切换，「已 yield 后」只发 error 事件不切换，避免重复输出。
4. **取消信号是「尽力而为」**：AbortSignal 传到 provider.stream 和 tool.execute，并在每轮迭代开始检查；但工具能否真正中止取决于工具实现，`dual-clock` 用 `source.return()` 清理上游流。
5. **自动摘要是 fire-and-forget**：turn_end 后异步触发，独立 in-flight guard + 快照消息，不与主写入路径共享锁。

## 2. 关键实体与所有权

| 实体 | 标识 | 持有者 | 生命周期 |
|---|---|---|---|
| Session | `sessionId`（UUID） | `AgentSession` + FileStorage(JSONL) | 跨进程持久化 |
| Turn | `turnId`（UUID，每轮生成） | `agentLoop`（无状态） | 单轮内 |
| Message | `messageId`（UUID） | loop/session | 单轮内 |
| Run | **无**（隐式 = 一次 `run()`） | — | — |
| Agent | `slug`（`agent-<6hex>`） | `AgentStorage`（AGENT.md） | 跨进程持久化 |

## 3. 一次 WebUI 消息的完整路径

```
浏览器 WebSocket 发送
  │
  ▼
WebSocketServer.on('message')  [src/access/websocket-server.ts]
  │  鉴权（resolveWsToken: URL ?token= > cookie > sessionStorage）
  │  bindSession(sessionKey → userId/agentId)
  ▼
InMemoryMessageBus.publish(inbound)  [src/bus/message-bus.ts]
  │
  ▼
runInboundLoop  [src/server.ts]
  │  per-sessionKey 串行化（runningTurns Map）
  │  命令分发（slash command）
  ▼
AgentSession.run(userMessage)  [src/core/agent/session.ts]
  │  turnMutex.acquire()  ← 第二层串行化
  │  loadHistory()（首次）
  │  push user message → contextMessages
  │  drainSteeringQueue()
  ▼
agentLoop(config)  [src/core/agent/loop.ts] —— 无状态生成器
  │  for iter < maxIterations(默认10):
  │    agent_before / turn_before / llm_before (hooks)
  │    provider.stream(model, ctx, {signal})  ← AbortSignal 传入
  │      └─ MixinProvider / dual-clock / retry
  │    yield 事件流 → AgentSession 转发 → bus → WebSocket → 浏览器
  │    tool.execute(id, params, signal)
  │    turn_after / turn_end
  │    triggerSessionSummary()（fire-and-forget）
  ▼
yield agent_end → turnMutex.release()
```

## 4. 事件类型（AgentEventEnvelope）

`src/core/agent/events.ts` 定义的 `AgentEvent`：
`agent_start` · `turn_start{turnId}` · `turn_busy{position}` · `user_message` · `message_start{messageId}` · `message_delta` · `reasoning_delta` · `tool_call_start/delta/end` · `tool_result` · `message_end{stopReason}` · `turn_end{turnId}` · `agent_end` · `error{message,retryable}`。

事件顺序契约：`agent_start → 多轮(turn_start → message_start → deltas → message_end → tool_call_* → tool_result → turn_end) → agent_end`，error 可穿插。

## 5. Session 写入串行化与持久化

- **唯一写入者**：只有 `AgentSession.run()` 调用 `storage.appendSession()`。
- **两层串行化**：
  - 进程入口：`runInboundLoop` 的 `runningTurns` Map（per-sessionKey），不同 sessionKey 并行，同 key 串行。
  - Session 内：`turnMutex`（async-mutex），第二个 `run()` 阻塞到第一个完成。
- **turn 原子性**：`turn_hasError` 标记；`turn_end` 时仅在无 error 时 flush `bufferedEntries`；`agent_end` 兜底 flush（保证 user message 落盘 → 刷新可恢复）。
- **存储路径**：`data/users/<userId>/agents/<agentId>/sessions/<sessionId>.jsonl`（有 agent scope 时），否则 legacy `data/<sessionId>.jsonl`。

## 6. 故障转移语义（MixinProvider）

源码：`src/core/provider/mixin-provider.ts`

| 阶段 | 行为 |
|---|---|
| 选择 | `priority` 串联，sessions[0] 为主；`springBackMs` 默认 300000ms（5 分钟）后弹回主 |
| 重试 | retryable 错误重试 `maxRetries`（默认 3）次，仍失败切下一个 provider |
| fatal | `isFatal`（retryable=false）立即抛出，不 fallback |
| **已 yield 后出错** | 不切 provider，yield `{type:'error'}` 后 return——**避免拼接两个模型的输出** |
| 全部失败 | 抛 `AggregateError` |
| 属性广播 | systemPrompt/tools/temperature/maxTokens/reasoningEffort/thinkingType/thinkingBudgetTokens 广播到所有子 provider |

错误分类（`retry.ts`）：429/500/502/503/504/ECONNRESET/ETIMEDOUT = retryable；400/401/403 = fatal；未知默认 fatal。退避 1s/2s/4s。

## 7. 取消与超时语义

- **AbortSignal 传播**：`agentLoop` 配置 `signal` → `provider.stream(ctx,{signal})`、`tool.execute(id,params,signal)`；每轮迭代开始 `if (signal.aborted) break`。
- **双时钟**（`dual-clock.ts`）：TTFB 5000ms + chunk 间隔 1500ms，超时抛 `StreamTimeoutError(retryable:true)`；abort 时 100ms 内停止 yield，并调用 `source.return()` 清理上游 fetch，防连接泄漏。
- **注意**：`session.run()` 当前**不接受** signal——取消信号通过 steering 队列 / 上层机制间接传递，而非直接注入 Run。这是 v0.4.0 要补的链路。
- **工具取消**：取决于各工具实现（bash 工具 30s 硬超时 SIGTERM→SIGKILL）。

## 8. 自动摘要并发关系（`session-summary.ts`）

- turn_end 后由 `agentLoop` 以 `void triggerSessionSummary(...).catch(...)` fire-and-forget 触发。
- `inFlight` Set 保证同 session 同时只有一个摘要任务。
- 消息快照 `[...contextMessages]` 避免后续 turn 修改导致竞态。
- LLM 失败/超时（10s）静默放弃，保留默认 label；用户手动 `/label` 后永久跳过。
- 写入经 `storage.updateSessionLabel`；不持有 `turnMutex`，与主消息写入路径独立。

## 9. Phase 0 验收问题回答

| 问题 | 答案 |
|---|---|
| 一个 Run 在哪里开始、在哪里结束？ | 隐式：`AgentSession.run()` 调用开始，`yield agent_end` + `turnMutex.release()` 结束；无显式 runId |
| Session 写入由谁串行化？ | `AgentSession.run()` 唯一写入；`runInboundLoop` per-sessionKey Map + session 内 `turnMutex` 两层串行 |
| 故障转移发生在哪个阶段？ | MixinProvider.stream 内、未 yield 前；已 yield 后只发 error 不切换 |
| 取消信号能传递到什么位置？ | provider.stream、tool.execute、每轮迭代检查；未注入 session.run() |
| 哪些是用户级共享、哪些是 Agent 级共享？ | 见 `identity-and-scope.md` |
| 1000 Sessions 性能？ | 见 `benchmarks/session-storage-baseline.md` |

## 10. 发现的待决项（登记，不在本阶段修复）

1. 无显式 Run 实体 → v0.4.0 引入 runId + 状态机 + 终态。
2. `session.run()` 不接受 signal → v0.4.0 打通取消链路。
3. 同 Session 并发提交 10 条消息无队列上限可见状态 → v0.4.0 Queue 与并发控制。
