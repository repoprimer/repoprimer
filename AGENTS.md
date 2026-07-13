# RepoPrimer agent instructions

- At the start of a task, call the available project-brain or RepoPrimer `list_projects` tool with refresh enabled, select project `repoprimer`, then load only the context slice needed for the task.
- Treat `docs/PROJECT_STATE.md`, `docs/TASKS.md`, `docs/DECISIONS.md`, and `docs/CHANGELOG_AGENT.md` as durable project context. Update them after meaningful implementation changes.
- Keep the public MCP runtime read-only and limited to exactly four tools: `list_projects`, `get_project_context`, `search_project`, and `get_document`.
- Do not add cloud sync, model calls, embeddings, telemetry, a database, or VoxPilot-specific knowledge/report features to the v0.1 core.
- Do not create GitHub, npm, domain, or MCP Registry resources without explicit user approval.
- Use Node.js 22 or 24. Run `npm test` and `npm pack --dry-run` before proposing a release.
- Preserve user-owned working-tree changes and never modify the VoxPilot repository while extracting or testing RepoPrimer unless the user explicitly scopes that work.
