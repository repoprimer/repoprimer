# Decisions

Last updated: 2026-07-13

## D-001 — Position RepoPrimer as a project handoff layer

**Status:** Accepted

RepoPrimer is not marketed or designed as general AI memory. It prepares a
coding agent with fresh project context at the start of work.

**Why:** The general memory category is crowded, while combining existing
project documents with live Git state is a narrower and more understandable job.

## D-002 — Use local Markdown and live Git as source material

**Status:** Accepted

RepoPrimer reads user-owned Markdown and queries current Git state. Generated
context is ephemeral rather than a new authoritative document.

**Why:** Users retain readable, versionable facts without migration to a
proprietary store, while the handoff reflects current repository reality.

## D-003 — Keep MCP runtime read-only

**Status:** Accepted

The four MCP tools may not change project files, the user registry, or Git state.
Explicit CLI setup commands form a separate write boundary.

**Why:** A small trust boundary makes local adoption and security review easier.

## D-004 — Expose exactly four public MCP tools in v0.1

**Status:** Accepted

The surface is `list_projects`, `get_project_context`, `search_project`, and
`get_document`.

**Why:** Project discovery, startup context, targeted search, and document read
cover the core job without overlapping APIs or project-specific tool growth.

## D-005 — Distribute one TypeScript/npm package

**Status:** Accepted

The package is `@repoprimer/mcp`, the CLI is `repoprimer`, supported runtimes are
Node.js 22 and 24, and the implementation uses the stable MCP TypeScript SDK v1.

**Why:** One package provides a low-friction `npx` path and matches the existing
Node prototype without multiplying release formats.

## D-006 — Use Apache License 2.0

**Status:** Accepted

**Why:** It permits commercial and closed-source integration while including an
explicit patent grant and preserving separate trademark control.

## D-007 — Create a clean independent repository

**Status:** Accepted

The planned home is `repoprimer/repoprimer`, owned by a new GitHub organization
rather than a new personal account. VoxPilot-specific history and features will
not be published as RepoPrimer.

**Why:** A clean repository avoids private paths and unrelated product history,
supports future maintainers, and keeps RepoPrimer's scope legible.

## D-008 — Do not publish until the local alpha is verified

**Status:** Accepted

GitHub, npm, and MCP Registry publication follow implementation, tests, artifact
inspection, and a privacy/security audit.

**Why:** Package and registry metadata create durable public expectations. The
first install should demonstrate the intended product, not reserve an empty name.

## D-009 — Migrate local registry data without rewriting legacy state

**Status:** Accepted

RepoPrimer reads the legacy `~/.project-brain/registry.json` when its own
registry is absent. The explicit `repoprimer migrate` command writes a normalized
copy to `~/.repoprimer/registry.json`; it does not modify the legacy file.

**Why:** Existing multi-project users can adopt RepoPrimer without a flag day,
while the public project gains a product-neutral schema and configuration path.

## D-010 — Maintain English and Simplified Chinese public documentation

**Status:** Superseded by D-011

GitHub-facing product documentation, community policies, issue forms, pull
request guidance, and release metadata are maintained in English and Simplified
Chinese. The English Apache-2.0 `LICENSE` remains legally authoritative; the
Chinese license guide is explicitly non-binding. Operational agent files,
schemas, source code, and generated templates are not duplicated by locale.

**Why:** Bilingual onboarding lowers the adoption barrier for both international
and Chinese-speaking users without doubling the runtime context or adding
localization machinery to the v0.1 core.

## D-011 — Use English-first public communication with a Chinese README

**Status:** Accepted

The root `README.md`, GitHub About text, npm metadata, governance documents,
issue forms, pull request template, changelog, license, and architecture use
English as their canonical language. `README.zh-CN.md` is a complete,
maintained Simplified Chinese onboarding path and links back to English.
Chinese issues and feedback remain welcome.

**Why:** A benchmark of mature repositories led by Chinese creators and teams
showed that globally oriented developer infrastructure overwhelmingly defaults
to English and localizes the README or selected product documentation, while
keeping low-frequency governance files single-source. This communicates an
international project identity and reduces translation drift.
