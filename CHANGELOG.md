# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- Project roots reached through benign ancestor aliasing (macOS
  `/var` → `/private/var`, Windows 8.3 short names) are no longer rejected as
  a root identity change; only a root that is itself a link is rejected.

### Added

- TypeScript and Node.js project scaffold using MCP TypeScript SDK v1.
- Read-only MCP surface: `list_projects`, `get_project_context`,
  `search_project`, and `get_document`.
- Local registry, opt-in discovery, legacy registry migration, and explicit CLI
  setup commands.
- Configured Markdown reads, live Git status, bounded context assembly, and
  CJK/English section search.
- Path traversal, symlink escape, registry version, CLI, and real stdio MCP
  integration tests.
- English and Simplified Chinese project documentation.
- Contribution, security, conduct, issue, pull request, and CI foundations.

[Unreleased]: https://github.com/repoprimer/repoprimer/commits/main
