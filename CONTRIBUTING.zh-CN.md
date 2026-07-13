[English](CONTRIBUTING.md) | [简体中文](CONTRIBUTING.zh-CN.md)

# 为 RepoPrimer 做贡献

感谢你参与构建这个小巧、可靠的编码 Agent 项目交接层。项目仍处于早期开发阶段，因此在进行大规模改动之前，先提交一个范围明确的 Issue 尤其有帮助。

## 开始之前

- 公共仓库创建后，请先搜索已有的 Issue 和 Pull Request。
- 修复 Bug 时，请提供最小复现和预期行为。
- 提议新功能时，请说明它为何属于项目交接这一明确且有限的范围。
- 在实现涉及 API、Schema、存储或安全性的大改动前，请先进行讨论。
- 切勿在示例、Fixture、日志或截图中包含私有仓库内容、凭据或特定机器上的路径。

## 开发环境

要求：

- Node.js 22 或 24
- npm
- Git

```sh
npm install
npm test
npm pack --dry-run
```

`npm test` 应当构建 TypeScript 项目并运行 Node 测试套件。提交 Pull Request 前，如果条件允许，还应手动验证受改动影响的 CLI 或 MCP 流程。

## 设计约束

除非项目已经通过文档记录了新的决策，否则贡献内容应当维持以下边界：

- MCP 运行时工具只读且具有幂等性。
- 文件系统访问仅限已注册的项目根目录和已配置的文档；API 不接受任意绝对路径。
- 响应大小必须受限，以保护客户端的上下文窗口。
- 项目 Markdown 文档和实时 Git 状态仍是上下文的原始材料。
- 核心功能不依赖云服务、模型 API、遥测、Embedding、数据库或后台守护进程。
- 对外公开的 MCP 接口保持精简。新增行为通常应当纳入现有四个工具，或属于明确划定给 CLI 的设置功能。

## Pull Request

改动应便于审查，不要混入无关的格式调整或重构。Pull Request 应包含：

- 对问题和解决方案的简要说明；
- 针对行为变更的测试，包括失败情况和边界情况；
- 面向用户的行为或契约发生变化时，对应更新文档；
- 影响用户的改动需要添加 Changelog 条目；
- 确认 `npm test` 和 `npm pack --dry-run` 均通过。

跨平台行为很重要。如果改动影响路径处理，应在 Windows、macOS 和 Linux 上测试。相关情况下，还应覆盖包含空格、非 ASCII 文本、路径穿越和符号链接边界的场景。

## 提交与许可

请使用清晰的祈使句编写 Commit Message。提交贡献即表示你同意按照 [LICENSE](LICENSE) 中说明的 Apache License 2.0 授权该贡献。请勿提交你无权贡献的代码或内容。

## 行为规范与安全

参与本项目须遵守 [CODE_OF_CONDUCT.zh-CN.md](CODE_OF_CONDUCT.zh-CN.md)。发现漏洞时，请按照 [SECURITY.zh-CN.md](SECURITY.zh-CN.md) 的说明私下报告，不要提交到公开 Issue。
