# 可靠性关键场景测试覆盖清单

> 基线：v0.3.2（tag `b0228a3`）/ HEAD `127a343`
> 核查日期：2026-12-21
> 用途：Phase 0 Task 6 交付物。核对 5 个关键异常场景的现有测试覆盖，未覆盖项登记为 v0.4.0 任务，本阶段不实现。

## 1. 覆盖矩阵

| 场景 | 现有覆盖 | 测试位置 | 状态 |
|---|---|---|---|
| 同 Session 并发提交多条消息 | ✅ 有 | `tests/core/agent/session.spec.ts:255`（串行化）；`tests/server/inbound-serialization.spec.ts`（per-sessionKey 串行 + 不同 key 并行） | 已覆盖 |
| 取消后是否继续产生模型请求/工具调用 | ⚠️ 部分 | `tests/core/agent/loop.spec.ts`（abort 后 agent_end；generator.return 清理）；`tests/core/provider/dual-clock.spec.ts`（abort 100ms 停 yield） | 部分：未验证「取消后工具调用是否真的停止」 |
| Provider 流中断是否重复执行有副作用工具 | ⚠️ 部分 | `tests/core/provider/mixin-provider.spec.ts`（fatal 不 fallback、已 yield 后不切、重试后 fallback） | 部分：未覆盖「流式 yield 中途失败 + 工具已执行」的组合场景 |
| 进程重启后 Session 状态显示 | ⚠️ 部分 | `session.spec.ts` 有 loadHistory 测试；`tests/core/agent/agent-migration.spec.ts` 有 legacy 迁移 | 部分：未覆盖「进程被杀 → 重启 → 未完成任务状态」语义 |
| 自动摘要与新消息写入并发 | ✅ 有 | `tests/core/agent/session-summary.spec.ts:267`（in-flight guard）、`:338`（/label 期间并发保护） | 已覆盖 |

## 2. 已覆盖场景详情

1. **同 Session 并发**：`session.spec.ts` 的 turnMutex 测试 + `inbound-serialization.spec.ts` 的 6 项（同 key 串行、不同 key 并行、runningTurns 清理、slash 命令串行、sessionKey 传播、单 turn 失败不阻塞）。
2. **摘要并发**：in-flight guard 防重复 LLM 调用；LLM 返回后复检 hasCustomLabel 防覆盖用户手动 label；消息快照避免竞态。

## 3. 部分覆盖（登记为 v0.4.0 任务）

- **Cancel 真停验证**：现有测试只断言 abort 后事件流结束，未验证「工具已开始执行时取消是否真正中止、是否释放执行锁」。v0.4.0 需补：`AbortSignal` 贯穿 provider/tool/memory/session 各层的端到端断言。
- **故障转移副作用边界**：MixinProvider 已实现「已 yield 后不切 provider」，但缺「工具已产生外部副作用时 provider 重试不重放」的端到端测试。v0.4.0 需补状态机 + 终态测试。
- **进程重启恢复**：缺「未正常完成的 Run 标记 interrupted、重启后不永久显示 running」的测试。v0.4.0 需补 Run 状态持久化与恢复语义。

## 4. 未覆盖场景（登记）

- 队列容量上限与可见状态（v0.4.0 Queue 概念，当前无队列）。
- 用户级/全局并发上限（当前无限制）。
- 取消后队列消息移除（当前无队列）。

## 5. 本阶段结论

按 Global Constraints「审计阶段不新增产品功能、发现的问题登记为后续 Phase 任务」，以上部分覆盖/未覆盖项**不在 Phase 0 实现**，全部登记为 v0.4.0 Runtime Reliability 的测试任务。核心层（core/agent、provider、tool、memory）测试整体通过，可靠性基础（串行化、turn 原子性、故障转移边界、摘要 in-flight）已有测试支撑。
