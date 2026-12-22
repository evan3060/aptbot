import { readFile, stat } from 'node:fs/promises';
import {
  type AptbotConfig,
  type ProviderConfig,
  type Api,
  validateConfig,
  defaultConfig,
} from './config-types.js';

export const DEFAULT_CONFIG_PATH = './config/aptbot.json';

/**
 * 模型相关环境变量名。当 APTBOT_MODEL_BASE_URL 设置时，provider/model 配置
 * 完全由这些 env 构建，不依赖 config/*.json 中的硬编码值——便于调整模型只需改 .env。
 * 未设置 APTBOT_MODEL_BASE_URL 时走 config/*.json（兼容 clone 用户与既有部署）。
 */
export const MODEL_ENV = {
  providerId: 'APTBOT_MODEL_PROVIDER_ID',
  name: 'APTBOT_MODEL_NAME',
  baseUrl: 'APTBOT_MODEL_BASE_URL',
  modelId: 'APTBOT_MODEL_ID',
  api: 'APTBOT_MODEL_API',
  contextWindow: 'APTBOT_MODEL_CONTEXT_WINDOW',
  maxTokens: 'APTBOT_MODEL_MAX_TOKENS',
  defaultModel: 'APTBOT_DEFAULT_MODEL',
  keyEnv: 'APTBOT_MODEL_KEY_ENV',
} as const;

const VALID_APIS: readonly Api[] = ['anthropic-messages', 'openai-responses', 'openai-completions'];

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`[aptbot] ${name} is required when ${MODEL_ENV.baseUrl} is set`);
  }
  return value;
}

function parsePositiveIntEnv(name: string): number {
  const raw = requireEnv(name);
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`[aptbot] ${name} must be a positive integer, got: ${raw}`);
  }
  return n;
}

/**
 * 用 env 覆盖模型的 provider/model 配置。
 * - 未设置 APTBOT_MODEL_BASE_URL → 原样返回（config/*.json 生效）
 * - 已设置 → 必需项缺失/非法时抛错；最终配置经 zod 校验
 * - 仅替换 providers 与 defaultModel；dataDir/deploy/landingPage 等仍来自 config/*.json
 */
export function applyModelEnvOverrides(config: AptbotConfig): AptbotConfig {
  if (!process.env[MODEL_ENV.baseUrl]) return config;

  const modelId = requireEnv(MODEL_ENV.modelId);
  const apiRaw = requireEnv(MODEL_ENV.api);
  if (!VALID_APIS.includes(apiRaw as Api)) {
    throw new Error(`[aptbot] ${MODEL_ENV.api} must be one of ${VALID_APIS.join(', ')}, got: ${apiRaw}`);
  }

  const provider: ProviderConfig = {
    id: process.env[MODEL_ENV.providerId] ?? 'custom',
    name: process.env[MODEL_ENV.name] ?? 'Custom API',
    baseUrl: requireEnv(MODEL_ENV.baseUrl),
    auth: { envVar: process.env[MODEL_ENV.keyEnv] ?? 'CUSTOM_API_KEY' },
    models: [
      {
        id: modelId,
        api: apiRaw as Api,
        contextWindow: parsePositiveIntEnv(MODEL_ENV.contextWindow),
        maxTokens: parsePositiveIntEnv(MODEL_ENV.maxTokens),
      },
    ],
  };

  const merged: AptbotConfig = {
    ...config,
    providers: [provider],
    defaultModel: process.env[MODEL_ENV.defaultModel] ?? modelId,
  };

  const validation = validateConfig(merged);
  if (!validation.success) {
    throw new Error(
      `config validation failed after env override:\n${validation.errors.map((e) => `  - ${e}`).join('\n')}`,
    );
  }
  return validation.data;
}

/**
 * §10.8 loadConfig: 优先读取 APTBOT_CONFIG 环境变量，否则用 DEFAULT_CONFIG_PATH。
 * 读取 JSON → validateConfig 校验 → 与 defaultConfig 浅合并 → 返回。
 * 文件缺失 / JSON 非法 / 校验失败时抛错并打印 stderr 退出码 1。
 */
export async function loadConfig(path?: string): Promise<AptbotConfig> {
  const resolvedPath = process.env.APTBOT_CONFIG ?? path ?? DEFAULT_CONFIG_PATH;
  let raw: string;
  try {
    raw = await readFile(resolvedPath, 'utf-8');
  } catch (err) {
    const msg = `config file not found: ${resolvedPath} (${(err as Error).message})`;
    process.stderr.write(`[aptbot] ${msg}\n`);
    throw new Error(msg);
  }

  try {
    return parseAptbotConfig(raw);
  } catch (err) {
    process.stderr.write(`[aptbot] ${(err as Error).message}\n`);
    throw err;
  }
}

/**
 * §12.2 parseAptbotConfig：解析 + 校验 + 合并默认值。
 * 提取为独立函数供 ConfigLoader 复用，避免与 loadConfig 的文件读取逻辑耦合。
 * JSON 非法或校验失败时抛错。
 */
export function parseAptbotConfig(raw: string): AptbotConfig {
  const parsed = JSON.parse(raw);
  const result = validateConfig(parsed);
  if (!result.success) {
    throw new Error(
      `config validation failed:\n${result.errors.map((e) => `  - ${e}`).join('\n')}`,
    );
  }
  return applyModelEnvOverrides(mergeWithDefaults(result.data));
}

/**
 * 与 defaultConfig 浅合并：未提供 dataDir/deploy 时回退到默认值。
 */
function mergeWithDefaults(config: AptbotConfig): AptbotConfig {
  return {
    ...defaultConfig,
    ...config,
    dataDir: config.dataDir ?? defaultConfig.dataDir,
    deploy: config.deploy ?? defaultConfig.deploy,
  };
}

/**
 * §10.8 resolveApiKey 优先级：provider.auth.apiKey → process.env[provider.auth.envVar] → undefined
 */
export function resolveApiKey(provider: ProviderConfig): string | undefined {
  if (provider.auth.apiKey) return provider.auth.apiKey;
  if (provider.auth.envVar) return process.env[provider.auth.envVar];
  return undefined;
}

/**
 * §12.2 ConfigLoader 加载结果。
 * - data：当前配置（校验失败时为旧缓存）
 * - changed：本次 load 是否触发了实际重载（mtimeNs 变化或 force/invalidate）
 * - error：校验/读取失败时的错误信息；存在表示已降级到旧配置
 */
export interface ConfigLoadResult<T> {
  data: T;
  changed: boolean;
  error?: string;
}

/**
 * §12.2 ConfigLoader：基于 mtimeNs 的懒加载热重载。
 *
 * 设计要点：
 * - 不使用 fs.watch，每次 load() 时 stat 文件比较 mtimeNs（BigInt 纳秒精度）
 * - 校验/读取失败时降级到旧缓存 + 返回 error 字段（不抛错中断服务）
 * - 首次加载无缓存时仍抛错（启动阶段必须有有效配置）
 * - invalidate() 强制下次视为变更（UI 手动刷新用）
 * - stop() 清空缓存释放资源（懒加载模式下无 fs.watch 句柄需关闭）
 *
 * 调用方负责快照语义：当前 turn 用旧 data 引用，下个 turn 用新 load() 返回的 data。
 */
export class ConfigLoader<T> {
  private cache: { mtimeNs: bigint | null; data: T | null } = { mtimeNs: null, data: null };

  constructor(
    private readonly path: string,
    private readonly parse: (raw: string) => T,
  ) {}

  async load(force = false): Promise<ConfigLoadResult<T>> {
    try {
      const stats = await stat(this.path, { bigint: true });
      const mtimeNs = stats.mtimeNs;

      if (!force && this.cache.mtimeNs === mtimeNs && this.cache.data !== null) {
        return { data: this.cache.data, changed: false };
      }

      const raw = await readFile(this.path, 'utf-8');
      const data = this.parse(raw);

      this.cache = { mtimeNs, data };
      return { data, changed: true };
    } catch (e) {
      // 校验/读取失败 → 降级到旧配置
      if (this.cache.data !== null) {
        return { data: this.cache.data, changed: false, error: (e as Error).message };
      }
      throw e;
    }
  }

  /**
   * 强制下次 load() 视为变更（mtimeNs 置 null，但保留 data 作为降级兜底）。
   */
  invalidate(): void {
    this.cache.mtimeNs = null;
  }

  /**
   * 清理资源：清空缓存，使 loader 不再持有旧 data 引用。
   * 懒加载模式下无 fs.watch 句柄需关闭；stop() 后 loader 可继续使用（重新 load 全量读取）。
   */
  stop(): void {
    this.cache = { mtimeNs: null, data: null };
  }
}
