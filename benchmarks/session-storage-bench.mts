/**
 * Session 存储性能基线（Phase 0 / Task 5）
 * 基线：v0.3.2 / HEAD 127a343
 *
 * 用 FileStorage 真实读写 JSONL 文件，测量 listSessions / readSession / appendSession。
 * 隔离模型与网络：不使用 Provider，纯存储层。
 * 运行：npx tsx benchmarks/session-storage-bench.mts
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileStorage } from '../src/infrastructure/storage/file-storage.js';
import { createMessage } from '../src/core/memory/agent-message.js';
import type { SessionEntry } from '../src/core/memory/types.js';

const SCALES = [100, 1000, 5000] as const;
const MSGS_PER_SESSION = 4;
const USER_ID = '00000000-0000-4000-8000-000000000000';
const AGENT_ID = 'default';

function now(): number {
  return Number(process.hrtime.bigint() / 1000n) / 1000; // ms
}
function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
}

async function buildFixture(dataDir: string, count: number): Promise<FileStorage> {
  const storage = new FileStorage(dataDir);
  for (let i = 0; i < count; i++) {
    const id = `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
    for (let m = 0; m < MSGS_PER_SESSION; m++) {
      const msg = createMessage(m % 2 === 0 ? 'user' : 'assistant', `message ${m} for session ${i}`);
      const entry: SessionEntry = {
        type: 'message',
        id: msg.id,
        message: msg,
        timestamp: msg.timestamp,
      };
      await storage.appendSession(id, USER_ID, AGENT_ID, entry);
    }
  }
  return storage;
}

async function benchScale(count: number): Promise<void> {
  const dataDir = mkdtempSync(join(tmpdir(), `aptbot-bench-${count}-`));
  const buildStart = now();
  const storage = await buildFixture(dataDir, count);
  const buildMs = now() - buildStart;

  // 冷读取：新实例首屏列表
  const coldStorage = new FileStorage(dataDir);
  const coldStart = now();
  const coldList = await coldStorage.listSessions(USER_ID, AGENT_ID);
  const coldListMs = now() - coldStart;

  // 热读取：同一实例重复列表（取多次 p95）
  const hotSamples: number[] = [];
  for (let i = 0; i < 10; i++) {
    const t = now();
    await coldStorage.listSessions(USER_ID, AGENT_ID);
    hotSamples.push(now() - t);
  }

  // 打开单个 session（readSession）
  const sampleId = `00000000-0000-4000-8000-${String(Math.floor(count / 2)).padStart(12, '0')}`;
  const readStart = now();
  const entries = await coldStorage.readSession(sampleId, USER_ID, AGENT_ID);
  const readMs = now() - readStart;

  // 追加一条消息
  const appendMsg = createMessage('user', 'append benchmark');
  const appendStart = now();
  await coldStorage.appendSession(sampleId, USER_ID, AGENT_ID, {
    type: 'message', id: appendMsg.id, message: appendMsg, timestamp: appendMsg.timestamp,
  } as SessionEntry);
  const appendMs = now() - appendStart;

  const rssMB = Math.round(process.memoryUsage().rss / 1024 / 1024);

  console.log(JSON.stringify({
    scale: count,
    fixtureBuildMs: +buildMs.toFixed(1),
    coldListMs: +coldListMs.toFixed(1),
    hotListP95Ms: +p95(hotSamples).toFixed(2),
    openSessionMs: +readMs.toFixed(2),
    appendMs: +appendMs.toFixed(2),
    listed: coldList.length,
    sampleEntries: entries.length,
    rssMB,
  }));

  rmSync(dataDir, { recursive: true, force: true });
}

for (const scale of SCALES) {
  await benchScale(scale);
}
