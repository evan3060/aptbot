# aptbot 部署记录（当前状态）

> 更新日期：2026-12-22
> 基线：v0.3.2 / HEAD `83457b0`（模型 env 驱动）
> 说明：本文记录部署事实与操作方式，敏感值（密钥、token）不入库，仅以占位表示。

## 1. 部署架构

```
浏览器 → HTTPS(443) → nginx 反代 → 127.0.0.1:8080 → aptbot(Node.js)
                         ↓
                    certbot TLS 终止
```

- aptbot 以 `aptbot` 用户运行，systemd 管理（`/etc/systemd/system/aptbot.service`，root 拥有）。
- 绑定 `127.0.0.1:8080`（**必须**，否则外部可绕过反代直连）。
- 站点：`https://aptbot.de`（Cloudflare DNS，A 记录指向 VPS，DNS-only）。

## 2. VPS 信息（脱敏）

| 项 | 值 |
|---|---|
| 主机 | RackNerd，主机名 `racknerd-23e300c` |
| IP | `<VPS-IP>`（本地 `DEPLOYMENT-VPS.md` 有真实值，gitignored） |
| OS | Ubuntu 22.04 |
| Node.js | v20.20.2 |
| 部署目录 | `/opt/aptbot`（**非 git 仓库**，文件复制式部署） |
| SSH 部署 | `aptbot@<VPS-IP>`，密钥 `~/.ssh/aptbot_ops`（本地，gitignored） |
| 管理账号 | `evan@<VPS-IP>`，密钥 `~/.ssh/id_ed25519_racknerd` |

## 3. 环境变量（`/opt/aptbot/.env`）

必需的部署键：
```
CUSTOM_API_KEY=<sensenova-key>          # 模型 API key（gitignored）
APTBOT_AUTH_TOKEN=<random-hex-32>       # WebUI 认证 token（gitignored）
HOST=127.0.0.1                          # 安全：仅本地绑定
```

模型参数（env 驱动，见 `config-loader.ts` 的 `MODEL_ENV`）：
```
APTBOT_MODEL_PROVIDER_ID=custom
APTBOT_MODEL_NAME=Custom API
APTBOT_MODEL_BASE_URL=https://token.sensenova.cn/v1
APTBOT_MODEL_ID=sensenova-6.9-flash
APTBOT_MODEL_API=openai-completions
APTBOT_MODEL_CONTEXT_WINDOW=524288
APTBOT_MODEL_MAX_TOKENS=65536
APTBOT_DEFAULT_MODEL=sensenova-6.9-flash
APTBOT_MODEL_KEY_ENV=CUSTOM_API_KEY
```

> 只要设置 `APTBOT_MODEL_BASE_URL`，provider/model 完全由上述 env 构建，
> `config/aptbot.json` 中的 `providers` / `defaultModel` 被忽略（仅作回退）。
> 改完 `.env` 需重启进程生效。

## 4. 部署步骤

本地：
```bash
npm run build
```

同步到 VPS（用部署密钥）：
```bash
rsync -az --delete -e "ssh -i ~/.ssh/aptbot_ops" dist/ aptbot@<VPS-IP>:/opt/aptbot/dist/
scp -i ~/.ssh/aptbot_ops config/aptbot.json aptbot@<VPS-IP>:/opt/aptbot/config/aptbot.json
scp -i ~/.ssh/aptbot_ops .env aptbot@<VPS-IP>:/opt/aptbot/.env
```

重启服务（**需要有 sudo 的账号**，`aptbot` 无 sudo）：
```bash
ssh -i ~/.ssh/id_ed25519_racknerd evan@<VPS-IP>
sudo systemctl restart aptbot
```

## 5. 回滚

VPS 上保留带时间戳的备份（2026-12-22 部署）：
```
/opt/aptbot/.env.bak.20261222-032716
/opt/aptbot/config/aptbot.json.bak.20261222-032716
/opt/aptbot/dist.bak.20261222-032716
```

## 6. 当前验证状态（2026-12-22）

- systemd：active，PID 889751，PPID 1（root systemd 托管）。
- 绑定：`127.0.0.1:8080`（安全）。
- `aptbot.de`：HTTP 200。
- 生效模型：`sensenova-6.9-flash` @ `token.sensenova.cn/v1`，key 已加载。
- 端到端模型调用：通过 aptbot 代码返回 `OK`（SenseNova 可用，原 agnes 429 额度问题已解决）。

## 7. 注意事项

- `aptbot` 用户无 sudo，无法重启 root 拥有的 systemd 服务；需 `evan` + sudo 密码执行重启。
- 覆盖 VPS `.env` 时必须保留 `HOST=127.0.0.1` 与 `APTBOT_AUTH_TOKEN`（曾因覆盖丢失导致绑定 `0.0.0.0` 和认证失效，已修复）。
