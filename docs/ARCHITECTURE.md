# Architecture

[English](ARCHITECTURE.md) | [简体中文](ARCHITECTURE.zh-CN.md)

RepoPrimer is a local-first project handoff layer, not a general-purpose memory
system. Its architecture keeps project facts inspectable and the runtime trust
boundary small.

## Data flow

```text
user-level registry
        |
        v
registered project root ---> configured Markdown documents
        |                              |
        +--------> live Git state <----+
                         |
                         v
               bounded context builder
                         |
                         v
               four read-only MCP tools
```

The user-level registry maps stable project IDs to canonical roots. A project
configuration selects readable documents and optional labels. Git state is
queried live. The context builder normalizes and bounds both sources before the
MCP layer returns them.

## Component boundaries

### CLI

The CLI owns explicit setup and diagnostics. Commands such as `init`, `add`,
and `remove` may change RepoPrimer configuration or its user-level registry.
`context` and `doctor` make runtime behavior visible without requiring an MCP
client. `serve` starts the stdio MCP server.

### Registry and path validation

The registry is the authority for which project roots the server may access.
Every requested document is resolved from its registered root, canonicalized,
and checked for containment. Arbitrary absolute-path reads are not exposed.
Symlinks and platform-specific path semantics must not allow containment escape.

### Document adapter

The document adapter maps existing project conventions into a small logical
document set. RepoPrimer should work with `PROJECT_STATE.md`, `TASKS.md`, ADRs,
`AGENTS.md`, Memory Bank files, and other Markdown without copying them into a
database.

### Git adapter

The Git adapter runs only bounded, non-interactive, non-mutating operations. It
collects information useful for handoff, such as branch, working-tree summary,
and recent commit metadata. A missing Git executable or non-Git project should
degrade to an explicit partial result rather than prevent document access.

### Context builder

The context builder selects small, useful slices from configured documents and
combines them with live Git state. All outputs have deterministic size limits.
Generated context is ephemeral and is never promoted to a source of truth.

### MCP layer

The stdio server exposes exactly four public tools:

- `list_projects`
- `get_project_context`
- `search_project`
- `get_document`

Tool handlers validate structured inputs, call core services, and return bounded
text or structured errors. Tool count does not grow with the number of projects.

## Trust and side-effect model

The MCP runtime is read-only: tool calls cannot initialize projects, update the
registry, edit documents, stage files, create commits, or contact network
services. Read-only refers to RepoPrimer's behavior, not to what a consuming
agent may do through other tools.

Explicit CLI setup commands are a separate trust boundary. They should preview
or clearly describe writes, use atomic updates where practical, and never be
triggered as a side effect of a read tool.

Core operation has no model API, embeddings, vector database, telemetry, cloud
sync, or account dependency.

## Error model

Expected user and environment problems should produce actionable errors without
exposing unrelated local data. Important cases include:

- unknown project ID;
- missing or malformed registry/configuration;
- configured document not found;
- document outside the canonical project root;
- symlink escape or path traversal;
- project is not a Git repository;
- Git unavailable or timed out;
- document or response exceeds its allowed size.

Partial context should name unavailable sources instead of silently presenting
stale or incomplete data as complete.

## Compatibility targets

- Node.js 22 and 24
- Windows, macOS, and Linux
- English, Chinese, Japanese, and mixed-language Markdown
- paths containing spaces and non-ASCII characters
- MCP clients that support stdio servers

## Test priorities

The highest-value tests cover behavioral boundaries rather than implementation
details:

- registry identity and canonical path deduplication;
- path traversal and symlink escape;
- no MCP-time filesystem or Git mutations;
- output limits and large documents;
- Git missing, timeout, detached HEAD, and dirty trees;
- CJK and case-insensitive text search;
- paths with spaces and non-ASCII characters;
- protocol handshake and all four tool schemas;
- packed npm artifact installation in an empty directory.
