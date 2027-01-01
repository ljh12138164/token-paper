# Token Paper

[在线工作台](https://token.ljhboard.cn) · [接入 MCP](https://token.ljhboard.cn/mcp-guide) · [模型目录](https://token.ljhboard.cn/api/models)

浏览器内使用 o200k_base 和固定版本的 DeepSeek 词表分词，支持长提示词拆分和上下文预算。Gemini 仅在用户主动提交时远程计数。历史快照供复现，纯文本计数不含对话协议或工具定义开销。

## 本地运行

使用 Node.js 22、pnpm 9.12.3、Python 3.11+ 和 Go 1.27.4。执行 pnpm install --frozen-lockfile，随后 pnpm --dir apps/web dev。静态导出使用 pnpm build。网页内置已验证的模型目录，离线时保留此快照。

进入 apps/mcp 执行 go test ./... 和 go run .。Go 仅监听 127.0.0.1:18083。将 /mcp 和 /api/models 转发到该地址，代理应发送本地上游 Host，配置请求限流并将网页来源替换为自己的域名。模型服务每 15 分钟从公开目录拉取一次元数据，自托管时可在 main.go 修改来源。服务不转发 MCP 文本至第三方。

## Agent 调用

Streamable HTTP 地址为 https://token.ljhboard.cn/mcp 。工具为 list_models、context_budget 和 count_tokens。计数支持 o200k_base 纯文本，最多 32 KiB，不要发送秘密。服务不提供模型推理。客户端配置示例

```json
{"mcpServers":{"token-paper":{"url":"https://token.ljhboard.cn/mcp"}}}
```

## 目录同步

公开仓库标准 Ubuntu runner 每 6 小时采集 OpenAI 精选模型、DeepSeek 定价页与官方词表。运行 python3 scripts/sync_models.py collect 可单独生成候选文件。对新编码家族须先补充样本和映射。发布时 Worker 用合成文本验证 Gemini countTokens，检查窗口、重复记录和异常下架。更新写入 KV，保留上版，读回不一致时按版本回滚。无变化不写入。定期检查 Actions 的失败通知及计划任务状态。

独立部署请替换 apps/api/wrangler.jsonc 的 KV 标识和来源，以及网页 API 地址、Go 服务来源、同步脚本目标和工作流仓库条件。GEMINI_API_KEY 只存 Worker。为 Worker 与同步工作流单独设置同一个随机 CATALOG_SYNC_KEY。修改配置后在 apps/api 执行 pnpm exec wrangler types --env-interface CloudflareBindings 重新生成类型。开源版不含生产部署权限、私有配置或个人历史。

MIT 许可仅适用于本项目代码。第三方库和按需下载的模型词表适用各自许可证。
