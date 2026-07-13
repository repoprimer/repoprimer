[English](CONTRIBUTING.md) | [简体中文](CONTRIBUTING.zh-CN.md)

# Contributing to RepoPrimer

Thank you for helping build a small, reliable project handoff layer for coding
agents. The project is in early development, so a focused issue before a large
change is especially valuable.

## Before you start

- Search existing issues and pull requests once the public repository exists.
- For a bug fix, include a minimal reproduction and expected behavior.
- For a feature, explain why it belongs in the narrow project-handoff scope.
- Discuss large API, schema, storage, or security changes before implementation.
- Never include private repository content, credentials, or machine-specific
  paths in examples, fixtures, logs, or screenshots.

## Development setup

Requirements:

- Node.js 22 or 24
- npm
- Git

```sh
npm install
npm test
npm pack --dry-run
```

`npm test` is expected to build the TypeScript project and run the Node test
suite. Before opening a pull request, also exercise the affected CLI or MCP
flow manually when practical.

## Design constraints

Contributions should preserve these boundaries unless a documented project
decision changes them:

- MCP runtime tools are read-only and idempotent.
- Filesystem access is restricted to registered project roots and configured
  documents; arbitrary absolute paths are not an API.
- Responses are bounded to protect clients' context windows.
- Project Markdown and live Git state remain the source material.
- Core operation requires no cloud service, model API, telemetry, embeddings,
  database, or background daemon.
- The public MCP surface stays small. New behavior should usually fit the four
  existing tools or the explicit CLI setup boundary.

## Pull requests

Keep changes reviewable and avoid unrelated formatting or refactors. A pull
request should include:

- a concise explanation of the problem and solution;
- tests for changed behavior, including failure and boundary cases;
- documentation for user-visible behavior or contract changes;
- a changelog entry when the change affects users;
- confirmation that `npm test` and `npm pack --dry-run` pass.

Cross-platform behavior matters. Path handling should be tested on Windows,
macOS, and Linux when affected. Include coverage for spaces, non-ASCII text,
path traversal, and symlink boundaries where relevant.

## Commits and licensing

Use clear, imperative commit messages. By submitting a contribution, you agree
that it is licensed under the Apache License 2.0, as described in [LICENSE](LICENSE).
Do not submit code or content you do not have the right to contribute.

## Conduct and security

Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Report
vulnerabilities privately as described in [SECURITY.md](SECURITY.md), not in a
public issue.
