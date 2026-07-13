import fs from 'node:fs'
import path from 'node:path'

import { atomicWrite, resolveInside, slug } from './paths.js'

export interface ScaffoldResult {
  root: string
  id: string
  label: string
  created: string[]
  existing: string[]
  dryRun: boolean
}

const TEMPLATES: Record<string, string> = {
  'docs/PROJECT_STATE.md': `# Project State

## Identity

Describe what this project is and who it serves.

## Current State

Describe what works today and the current focus.

## Next Milestone

Describe the next concrete outcome.
`,
  'docs/TASKS.md': `# Tasks

## Active

- [ ] Define the first active task.

## Next

- [ ] Add the next task.

## Done
`,
  'docs/DECISIONS.md': `# Decisions

Record durable decisions with a date, decision, reason, and consequence.
`,
}

export function scaffoldProject(
  rootInput: string,
  options: { id?: string; label?: string; dryRun?: boolean } = {},
): ScaffoldResult {
  const root = path.resolve(rootInput)
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`Project directory does not exist: ${root}`)
  }
  const id = slug(options.id || path.basename(root))
  const label = (options.label || path.basename(root)).trim() || id
  const config = {
    $schema: 'https://raw.githubusercontent.com/repoprimer/repoprimer/main/schemas/project.schema.json',
    schemaVersion: 1,
    id,
    label,
    documents: [
      { id: 'state', role: 'state', label: 'Project state', path: 'docs/PROJECT_STATE.md' },
      { id: 'tasks', role: 'tasks', label: 'Tasks', path: 'docs/TASKS.md' },
      { id: 'decisions', role: 'decisions', label: 'Decisions', path: 'docs/DECISIONS.md' },
      { id: 'agents', role: 'instructions', label: 'Agent instructions', path: 'AGENTS.md' },
    ],
  }
  const files: Record<string, string> = {
    '.repoprimer.json': `${JSON.stringify(config, null, 2)}\n`,
    ...TEMPLATES,
  }
  const created: string[] = []
  const existing: string[] = []

  for (const [relativePath, content] of Object.entries(files)) {
    const target = resolveInside(root, relativePath)
    if (fs.existsSync(target)) {
      existing.push(relativePath)
      continue
    }
    created.push(relativePath)
    if (!options.dryRun) atomicWrite(target, content)
  }
  return { root, id, label, created, existing, dryRun: Boolean(options.dryRun) }
}
