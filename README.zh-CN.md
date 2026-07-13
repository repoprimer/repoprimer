# RepoPrimer

[English](README.md) · **简体中文**

**让每个编码 Agent 开工时，都拿到最新的项目上下文。**

RepoPrimer 是一个 local-first、运行时只读的项目交接层。它把项目已有的
Markdown 文档与实时 Git 状态组合成紧凑的开工简报，并通过 MCP 提供给 Codex、
Claude、Cursor 等编码 Agent。

<p align="center">
  <img src="https://raw.githubusercontent.com/repoprimer/repoprimer/main/.github/assets/demo.svg" alt="repoprimer context 输出：包含项目状态、任务、决策与实时 Git 状态的紧凑简报" width="720">
</p>

一次 `repoprimer context` 调用即返回一份有界的开工简报——项目状态、未完成
任务、既定决策与实时 Git 状态。以本仓库实测，紧凑简报约 3 KB（≈800 token，
默认预算上限 6,000 字符），替代多轮冷启动探索。

> 当前状态：早期开发。npm 包尚未公开发布。下文中的包命令是计划中的公共接口；
> 本地开发阶段请使用源码流程。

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

### 公开包

当前发布为预发布版本，位于 `alpha` dist-tag 下，因此安装时用 `@alpha` 而非
`@latest`。

显式初始化或注册当前项目：

```sh
npx -y @repoprimer/mcp@alpha init
npx -y @repoprimer/mcp@alpha context
```

添加到 Codex：

```sh
codex mcp add repoprimer -- npx -y @repoprimer/mcp@alpha serve
```

长期使用时，建议把 MCP 配置固定在经过验证的具体版本，而不是一直跟随移动的
dist-tag。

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

当前设计与进度见 [架构（英文）](docs/ARCHITECTURE.md)、
[决策（英文）](docs/DECISIONS.md) 和 [任务（英文）](docs/TASKS.md)。

## 常见问题

### 为什么不直接让 Agent 自己探索仓库？

当然可以，RepoPrimer 也不阻止这样做。区别在第一轮：探索在每个会话、每个
Agent 中都要重跑一遍，结果因运行而异，还要消耗上下文窗口 token 做重复发现。
RepoPrimer 让第一轮变得确定且有界——所有 Agent 从同一份固定预算内的简报
出发，需要深入时仍可通过 `get_document` 与 `search_project` 继续读取。

### 它和 CLAUDE.md、AGENTS.md 是什么关系？

互补关系。那些文件承载单个仓库的持久指令，由支持它们的 Agent 各自读取。
RepoPrimer 补充静态文件做不到的部分：实时 Git 状态、多项目注册表、有界
响应，以及一份被所有 MCP 兼容 Agent 共享的上下文来源。项目配置可以把
`CLAUDE.md` 或 `AGENTS.md` 直接映射进 RepoPrimer 提供的文档集。

## 参与贡献

RepoPrimer 正在被整理为独立开源项目。提交修改前请阅读
[贡献指南（英文）](CONTRIBUTING.md)，并遵守
[社区行为准则（英文）](CODE_OF_CONDUCT.md)。安全问题请按照
[安全策略（英文）](SECURITY.md) 私下报告，不要提交公开 Issue。

仓库默认使用英文进行公共协作，以便服务全球开发者；中文 Issue 和反馈同样欢迎。

## 许可证

采用 [Apache License 2.0](LICENSE)。
