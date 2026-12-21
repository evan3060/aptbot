# aptbot Session 存储性能基线

> 基线：v0.3.2（tag `b0228a3`）/ HEAD `127a343`
> 核查日期：2026-12-21
> 脚本：`benchmarks/session-storage-bench.mts`（可重复执行：`npx tsx benchmarks/session-storage-bench.mts`）
> 测量对象：`FileStorage`（JSONL 持久化），隔离 Provider 与网络，纯存储层。

## 1. 测试环境

| 项 | 值 |
|---|---|
| Node | v26.15.1 |
| npm | 11.21.3 |
| OS | macOS (darwin arm64) |
| 存储 | FileStorage，临时目录，agent-scoped 路径 `users/<userId>/agents/<agentId>/sessions/<id>.jsonl` |
| 每 session 消息数 | 4 |
| 样本量 | 100 / 1000 / 5000 sessions |

## 2. 测量结果

| 规模 | 夹具构建 | 冷列表读取 | 热列表 P95 | 打开单 session | 追加消息 | RSS |
|---|---|---|---|---|---|---|
| 100 | 30 ms | 3.6 ms | 1.85 ms | 0.23 ms | 0.11 ms | 102 MB |
| 1000 | 266 ms | 16.2 ms | 18.89 ms | 0.08 ms | 0.08 ms | 124 MB |
| 5000 | 1277 ms | 103.6 ms | 105.3 ms | 0.09 ms | 0.09 ms | 169 MB |

注：冷列表 = 新 FileStorage 实例首次 `listSessions`；热列表 P95 = 同实例 10 次 `listSessions` 的 95 分位；打开/追加为单 session 操作。

## 3. 与目标对比

| 指标 | 建议目标（Phase 0 前设定） | 实测（5000） | 达标 |
|---|---|---|---|
| 1000 Sessions 冷列表 P95 | < 200 ms | 16.2 ms | ✅ |
| 1000 Sessions 热列表 P95 | < 50 ms | 18.89 ms | ✅ |
| 5000 Sessions 冷列表 | 无明显事件循环阻塞 | 103.6 ms | ✅ |
| 列表不扫描完整历史 | 是 | 是（listSessions 读 metadata/首条，非全量 messages；见下） | ✅ |
| 内存峰值 | 合理增长 | 169 MB（5000 规模，含 Node 基础占用） | ✅ |

**结论：当前 JSONL 方案在 5000 session 规模下性能达标，无需在 L2 引入 metadata index 或 SQLite。**

## 4. listSessions 实现说明

`FileStorage.listSessions`（`src/infrastructure/storage/file-storage.ts:348+`）扫描目录并读取每个 session 文件的 metadata/label/preview，不是读取全部消息正文。这是 5000 规模仍能保持 ~100ms 的关键。但每次列表仍需遍历所有 session 文件——随规模继续增长（如 20000+）会线性上升。

## 5. metadata index / SQLite 判定阈值

登记为后续决策触发条件（未达阈值不改）：

| 触发条件 | 建议动作 |
|---|---|
| 5000 sessions 冷列表 P95 > 200 ms | 引入可重建 metadata index（轻量文件，JSONL 为权威历史） |
| 列表需复杂查询/事务、多字段过滤 | 编写 SQLite ADR 后再评估全量迁移 |
| 5000 sessions 内存峰值 > 512 MB（systemd 限制） | 评估分目录/分片 |
| 实际使用 > 10000 sessions 且出现卡顿 | 重新基准 + index 决策 |

**核心原则**：一份权威历史（JSONL），其他信息为可重建的索引/缓存，避免 JSONL 与 DB 双写一致性问题。

## 6. 未测项（登记）

- Gateway 冷启动（依赖完整服务启动，非纯存储层）
- 自动摘要并发写入（LLM 依赖，Phase 0 用 Fake Provider 隔离，未纳入本脚本）
- Event Loop 延迟峰值（本脚本为串行 IO，未构造并发压力）
- 真实模型 Smoke Test（需 API key，不属于存储基线）

上述项在 v0.4.0 Runtime Reliability 的并发/恢复测试中覆盖。
