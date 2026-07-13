import fs from 'node:fs'
import path from 'node:path'

import type { DocumentConfig, DocumentRole, ProjectFileConfig } from './types.js'
import { resolveInside } from './paths.js'

export const PROJECT_CONFIG_FILES = ['.repoprimer.json', '.project-brain.json'] as const

export const DEFAULT_DOCUMENTS: DocumentConfig[] = [
  { id: 'state', role: 'state', label: 'Project state', path: 'docs/PROJECT_STATE.md' },
  { id: 'tasks', role: 'tasks', label: 'Tasks', path: 'docs/TASKS.md' },
  { id: 'decisions', role: 'decisions', label: 'Decisions', path: 'docs/DECISIONS.md' },
  { id: 'pitfalls', role: 'pitfalls', label: 'Known pitfalls', path: 'docs/KNOWN_PITFALLS.md' },
  { id: 'agents', role: 'instructions', label: 'Agent instructions', path: 'AGENTS.md' },
  { id: 'claude', role: 'instructions', label: 'Claude instructions', path: 'CLAUDE.md' },
]

const ROLES = new Set<DocumentRole>([
  'state',
  'tasks',
  'decisions',
  'instructions',
  'pitfalls',
  'changelog',
  'other',
])

function parseJson(filePath: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Cannot parse ${filePath}: ${message}`)
  }
}

export function normalizeDocuments(root: string, documents: unknown): DocumentConfig[] {
  const input = Array.isArray(documents) && documents.length > 0 ? documents : DEFAULT_DOCUMENTS
  if (input.length > 32) throw new Error('A project may configure at most 32 documents.')
  const seen = new Set<string>()

  return input.map((raw, index) => {
    if (!raw || typeof raw !== 'object') throw new Error(`Invalid document entry at index ${index}`)
    const value = raw as Record<string, unknown>
    const id = String(value.id ?? '').trim()
    const relativePath = String(value.path ?? '').trim()
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(id) || id.length > 64) {
      throw new Error(`Invalid document id: ${id || '(empty)'}`)
    }
    if (relativePath.length > 512) throw new Error(`Document path is too long: ${id}`)
    if (seen.has(id)) throw new Error(`Duplicate document id: ${id}`)
    seen.add(id)
    resolveInside(root, relativePath)

    const roleValue = String(value.role ?? 'other') as DocumentRole
    const role = ROLES.has(roleValue) ? roleValue : 'other'
    return {
      id,
      path: relativePath,
      role,
      label: (String(value.label ?? id).trim() || id).slice(0, 128),
    }
  })
}

export function readProjectFileConfig(root: string): {
  config: ProjectFileConfig
  configPath?: string
  documents: DocumentConfig[]
} {
  for (const filename of PROJECT_CONFIG_FILES) {
    const configPath = path.join(root, filename)
    if (!fs.existsSync(configPath)) continue
    const parsed = parseJson(configPath)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`Project config must be a JSON object: ${configPath}`)
    }
    const value = parsed as ProjectFileConfig
    if (value.schemaVersion !== undefined && value.schemaVersion !== 1) {
      throw new Error(`Unsupported project config schemaVersion: ${value.schemaVersion}`)
    }
    return {
      config: value,
      configPath,
      documents: normalizeDocuments(root, value.documents),
    }
  }

  return { config: {}, documents: normalizeDocuments(root, undefined) }
}
