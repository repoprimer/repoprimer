# Tasks

Last updated: 2026-07-13

## Now — local alpha

- [x] Create the initial local Git commit on `main`.
- [x] Implement and test the user-level registry and project identity rules.
- [x] Implement canonical path containment, including traversal and symlink cases.
- [x] Implement Markdown discovery, configured document mapping, and bounded reads.
- [x] Implement live, non-mutating Git status collection with graceful fallback.
- [x] Implement compact project context assembly.
- [x] Implement CJK/English text search with bounded snippets.
- [x] Expose the four read-only MCP tools over stdio using MCP SDK v1.
- [x] Implement explicit CLI setup, diagnostics, context preview, and server startup.
- [x] Verify the packed artifact installs and runs in an empty directory.
- [x] Use English as the default public language and provide a complete
      Simplified Chinese README as the secondary onboarding path.
- [x] Run the test suite on Windows, macOS, and Linux with Node.js 22 and 24.

## Before public release

- [ ] Migrate VoxPilot to consume RepoPrimer as the first real integration.
- [x] Test the registered local MCP end to end with Codex CLI.
- [ ] Test with one additional MCP-compatible client.
- [ ] Recruit 3–5 external testers and validate the two-minute setup flow.
- [x] Audit the repository for secrets, personal paths, and VoxPilot-specific code.
- [x] Reserve or create the `repoprimer` GitHub organization.
- [x] Create `repoprimer/repoprimer` and enable private vulnerability reporting.
- [ ] Configure branch protection and required CI checks.
- [x] Create the `@repoprimer` npm organization/package namespace.
- [ ] Configure npm trusted publishing and provenance after repository creation.
- [x] Publish `0.1.0-alpha.0` under the `alpha` dist-tag after packed-artifact
      verification (2FA web-auth flow completed from the maintainer's own
      terminal).
- [ ] Publish npm `0.1.0` only after packed-artifact verification.
- [ ] Register `io.github.repoprimer/repoprimer` with the MCP Registry only after
      the npm release is verified.

## Later, only with evidence

- [ ] Add adapters for widely used project-context conventions.
- [ ] Evaluate an HTTP transport if real clients require it.
- [ ] Evaluate a thin Codex plugin as an installation wrapper.

## Explicitly out of scope for v0.1

- Conversation capture or autonomous memory writes
- Embeddings, vector databases, and knowledge graphs
- Cloud sync, accounts, teams, or hosted services
- Web UI and IDE-specific extensions
- Model inference, API keys, and telemetry
- Report libraries, voyage logs, inspiration pools, or VoxPilot-specific features
