# Agent Changelog

## 2026-07-13

- Published `@repoprimer/mcp@0.1.0-alpha.0` to npm under the `alpha` dist-tag
  (prerelease may not occupy `latest`); switched README install commands from
  `@latest` to `@alpha` accordingly. The 2FA-gated publish was completed from
  the maintainer's own terminal.
- Published `repoprimer/repoprimer` on GitHub with private vulnerability
  reporting, topics, README demo, measured brief size, and FAQ.
- Fixed the root identity check that misfired on aliased ancestor paths
  (macOS `/private/var`, Windows 8.3 names), which broke first CI on the
  macOS and Windows runners; added an aliased-ancestor regression test.
- Created the initial local Git commit on `main` after verifying the configured
  GitHub noreply author identity and the complete test suite.
- Established RepoPrimer's English and Simplified Chinese public README.
- Added Apache-2.0 licensing and initial changelog.
- Added contribution, security, and community-conduct policies.
- Documented architecture, durable project state, tasks, and accepted decisions.
- Added cross-platform Node.js 22/24 CI and npm package dry-run verification.
- Added GitHub issue forms, pull request guidance, and dependency update policy.
- Implemented the project registry, opt-in discovery, legacy migration, and
  explicit project identity handling.
- Implemented configured Markdown reads, live Git status, bounded context
  assembly, task counting, and CJK/English section search.
- Implemented the `repoprimer` CLI and exactly four read-only MCP tools using
  MCP TypeScript SDK v1.
- Added thirteen automated tests covering registry compatibility and versioning,
  stable project identity, path and symlink containment, full-document search,
  budget-independent task counts, live Git context, CLI initialization, bounded
  output, and a real stdio MCP handshake.
- Verified `npm pack` output by installing the generated artifact in an empty
  temporary directory and executing its CLI.
- Hardened registry writes against duplicate-root identity drift and unsupported
  future schemas; added stable-root checks for link/junction replacement.
- Made task counts independent of excerpt budgets, searched the full allowed
  document, bounded final context/list responses, validated CLI numeric options,
  and switched Git status parsing to NUL-delimited porcelain records.
- Extended CI to install the real tarball and complete a packed MCP handshake.
- Migrated the local registry to `~/.repoprimer/registry.json` and registered
  RepoPrimer while keeping the legacy registry unchanged.
- Registered the local stdio server as Codex MCP `repoprimer` and verified a
  real, ephemeral, read-only Codex run could list 16 projects and load fresh
  context for `repoprimer` through the two expected tool calls.
- Re-ran the privacy/path scan and npm audit after hardening; no personal paths,
  private machine identifiers, high-severity findings, or dependency
  vulnerabilities were found.
- Kept repository and npm publication explicitly pending at that checkpoint.
- Added paired English and Simplified Chinese README, architecture, changelog,
  contribution, security, conduct, license-guide, and translation-policy files.
- Added separate English and Simplified Chinese issue forms, a bilingual pull
  request template, bilingual package metadata, and an automated public-doc
  coverage test; the suite now contains fourteen passing tests.
- Benchmarked more than a dozen popular repositories led by Chinese creators
  or teams.
  Before publication, simplified the initial full-pair translation approach to
  an English-first repository with one complete Simplified Chinese README;
  governance, metadata, issue forms, pull request guidance, changelog, license,
  and architecture now retain a single English canonical source.
- Created the `repoprimer` GitHub organization, skipped the optional member
  invitation step, and verified the organization homepage at
  `https://github.com/repoprimer`; repository publication remains pending.
