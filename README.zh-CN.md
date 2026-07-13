# RepoPrimer

[English](README.md) | [简体中文](README.zh-CN.md)

**让每个编码 Agent 开工时，都拿到最新的项目上下文。**

RepoPrimer 是一个 local-first、运行时只读的项目交接层。它把项目已有的
Markdown 文档与实时 Git 状态组合成紧凑的开工简报，并通过 MCP 提供给 Codex、
Claude、Cursor 等编码 Agent。

> 当前状态：早期开发。GitHub 仓库与 npm 包尚未公开发布。下文中的包命令是
> 计划中的公共接口；本地开发阶段请使用源码流程。

## 为什么做 RepoPrimer

编码 Agent 经常重复确认同一批信息：项目是做什么的、最近改了什么、当前任务
是什么、哪些决策不应被反复推翻。通用 AI Memory 解决的是更大的问题，而
RepoPrimer 只专注于一件事：

> Agent 开工前，用尽可能少的上下文告诉它：这个项目现在在哪里。

设计原则：

- **本地优先：** 项目文件和注册表留在用户电脑上。
- **运行时只读：** MCP 工具不会修改项目文件或 Git 状态。
- **Markdown 原生：** 不依赖数据库、向量检索或私有存储格式。
- **状态新鲜：** 简报包含当前 Git 状态，而不只是缓存笔记。
- **接口克制：** 只有四个 MCP 工具，响应有边界，不依赖模型 API。
- **跨 Agent：** 同一份项目上下文可供多个 MCP 客户端使用。

## 工作方式

```text
已有 Markdown 文档 + 实时 Git 状态
                 |
                 v
          紧凑的项目开工上下文
                 |
                 v
     Codex / Claude / Cursor / 其他 MCP 客户端
```

RepoPrimer 不记录所有对话，也不试图取代知识库。它只读取用户明确注册的项目
事实，并按 Agent 的请求返回必要上下文。

## 四个 MCP 工具

| 工具 | 用途 |
| --- | --- |
| `list_projects` | 列出已注册项目及其基本状态。 |
| `get_project_context` | 根据项目文档与实时 Git 状态生成紧凑交接简报。 |
| `search_project` | 搜索项目 Markdown，返回有大小限制的命中片段。 |
| `get_document` | 读取一份允许访问的项目文档，可限制返回长度。 |

工具接收项目 ID，而不是任意文件系统路径。RepoPrimer 会先通过本机注册表解析
并验证路径，再执行读取。

## 快速开始

### 首个公开版本发布后

显式初始化或注册当前项目：

```sh
npx -y @repoprimer/mcp@latest init
npx -y @repoprimer/mcp@latest context
```

添加到 Codex：

```sh
codex mcp add repoprimer -- npx -y @repoprimer/mcp@latest serve
```

长期使用时，建议把 MCP 配置固定在经过验证的版本，而不是一直使用 `latest`。

### 本地开发

RepoPrimer 需要 Node.js 22 或 24。

```sh
git clone https://github.com/repoprimer/repoprimer.git
cd repoprimer
npm install
npm test
node dist/cli.js doctor
node dist/cli.js serve
```

上述仓库地址是为计划中的公开仓库预留的；仓库创建前无法访问。

## 项目文档

RepoPrimer 可以直接适配已有 Markdown 约定。最小项目可以使用：

```text
docs/
|-- PROJECT_STATE.md
|-- TASKS.md
`-- DECISIONS.md
```

用户不必采用固定文件名。项目配置可以把 `AGENTS.md`、`CLAUDE.md`、ADR 或
Memory Bank 等已有文件映射为 RepoPrimer 允许读取的文档。

项目简报按需生成，不会成为另一份权威事实源。

## 只读与隐私边界

MCP Server：

- 只读取已注册项目和配置允许的文档；
- 通过有边界、无副作用的命令读取 Git 元数据；
- 不写入项目文件，不修改工作树；
- 不调用模型 API，不上传内容，不采集遥测；
- 不要求后台数据库或云账号。

CLI 有独立且显式的设置边界：`init`、`add`、`remove` 等命令可以修改
RepoPrimer 配置或用户级注册表，但 MCP 只读工具不会隐式调用这些命令。

## v0.1 范围

首版只关注项目发现、实时上下文、文档读取和文本搜索，明确不做：

- 自动抓取对话或自主写入记忆；
- embeddings、向量数据库和知识图谱；
- 云同步、账号、团队或托管服务；
- Web UI 或特定 IDE 扩展；
- 源码索引和自主仓库分析；
- 模型推理、API Key 或遥测。

当前设计与进度见 [架构](docs/ARCHITECTURE.zh-CN.md)、[决策](docs/DECISIONS.md) 和
[任务](docs/TASKS.md)。

## 参与贡献

RepoPrimer 正在被整理为独立开源项目。提交修改前请阅读
[贡献指南](CONTRIBUTING.zh-CN.md)，并遵守
[社区行为准则](CODE_OF_CONDUCT.zh-CN.md)。安全问题请按照
[安全策略](SECURITY.zh-CN.md) 私下报告，不要提交公开 Issue。

面向 GitHub 用户的内容同时维护英文和简体中文版本，具体约定见
[翻译维护规则](docs/I18N.zh-CN.md)。

## 许可证

采用 [Apache License 2.0](LICENSE)。中文理解指南见
[Apache License 2.0 中文说明](LICENSE.zh-CN.md)，法律效力以英文许可证为准。
