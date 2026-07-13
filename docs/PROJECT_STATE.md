# Project State

Last updated: 2026-07-13

## Summary

RepoPrimer is being extracted as an independent, local-first project handoff
layer for AI coding agents. It turns existing project Markdown and live Git
state into compact, read-only MCP context.

## Current phase

Published alpha. `repoprimer/repoprimer` is public with a green CI matrix, and
`@repoprimer/mcp@0.1.0-alpha.0` is on npm under the `alpha` dist-tag.

## Confirmed identity

- Product: RepoPrimer
- GitHub organization: `repoprimer` (created 2026-07-13)
- Repository: `repoprimer/repoprimer` (public since 2026-07-13)
- npm package: `@repoprimer/mcp` (`0.1.0-alpha.0` on the `alpha` dist-tag)
- CLI command: `repoprimer`
- MCP server ID: `io.github.repoprimer/repoprimer`
- License: Apache-2.0
- Runtime: Node.js 22 and 24, TypeScript, MCP SDK v1

## Product boundary

The v0.1 runtime exposes four read-only tools:

- `list_projects`
- `get_project_context`
- `search_project`
- `get_document`

Core operation is local, Markdown-native, and independent of model APIs,
embeddings, cloud services, telemetry, and a database.

## Repository status

- Independent local Git repository created for the extraction work.
- Initial local commit created on `main`; the worktree is clean.
- Core registry, document, Git, context, search, CLI, and MCP implementations compile.
- The public MCP surface contains exactly four read-only tools.
- Fifteen automated tests pass, including a real stdio MCP client handshake,
  full-document CJK search, legacy registry compatibility, bounded context,
  stable project identity, symlink escape rejection, aliased-ancestor root
  acceptance, and the English-first README language entry.
- A packed artifact installs and runs successfully in an empty temporary directory.
- `~/.repoprimer/registry.json` was migrated locally from the legacy registry,
  and RepoPrimer is explicitly registered without changing the legacy source file.
- The local stdio server is registered in Codex as `repoprimer`; an ephemeral,
  read-only Codex CLI run successfully called `list_projects` and
  `get_project_context` and selected project `repoprimer` from 16 projects.
- GitHub and npm metadata, governance files, contribution templates, and
  architecture documentation use English as the canonical language. A complete
  Simplified Chinese README provides the secondary onboarding path. CI
  foundations are present.
- The public repository lives at `https://github.com/repoprimer/repoprimer`
  with private vulnerability reporting enabled, topics set, and the CI matrix
  (Ubuntu/macOS/Windows × Node 22/24 plus a packed smoke test) green.
- `@repoprimer/mcp@0.1.0-alpha.0` is published to npm under the `alpha`
  dist-tag; README install commands reference `@alpha`.
- MCP Registry entry has not been created.

## Next milestone

Verify the published package end to end via `npx @repoprimer/mcp@alpha`,
connect one additional MCP client, and begin the compatibility migration that
lets VoxPilot consume RepoPrimer core.
