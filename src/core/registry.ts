import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { PROJECT_CONFIG_FILES, readProjectFileConfig } from './config.js'
import { atomicWrite, comparablePath, realPath, slug } from './paths.js'
import type {
  ProjectIndex,
  RegistryConfig,
  RegistryProject,
  ResolvedProject,
} from './types.js'

const CACHE_TTL_MS = 2_000
const SKIP_DIRECTORIES = new Set([
  '.git',
  '.hg',
  '.svn',
  '.venv',
  'venv',
  'node_modules',
  'dist',
  'build',
  'out',
  'target',
  'coverage',
  '__pycache__',
])
const REPOSITORY_MARKERS = ['.git', 'package.json', 'pyproject.toml', 'Cargo.toml', 'go.mod']

let cached: { at: number; index: ProjectIndex } | undefined

export function newRegistryPath(): string {
  return process.env.REPOPRIMER_REGISTRY || path.join(os.homedir(), '.repoprimer', 'registry.json')
}

export function legacyRegistryPath(): string {
  return process.env.PROJECT_BRAIN_REGISTRY || path.join(os.homedir(), '.project-brain', 'registry.json')
}

export function activeRegistryPath(): { path: string; legacy: boolean } {
  const preferred = newRegistryPath()
  if (fs.existsSync(preferred)) return { path: preferred, legacy: false }
  const legacy = legacyRegistryPath()
  if (fs.existsSync(legacy)) return { path: legacy, legacy: true }
  return { path: preferred, legacy: false }
}

function parseRegistry(filePath: string): RegistryConfig {
  if (!fs.existsSync(filePath)) return { schemaVersion: 1, projects: [], discovery: { roots: [] } }
  let raw: unknown
  try {
    raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Cannot parse registry ${filePath}: ${message}`)
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`Registry must be a JSON object: ${filePath}`)
  }

  const value = raw as Record<string, unknown>
  const legacyShape =
    value.schemaVersion === undefined &&
    (value.scanRoots !== undefined || value.scanDepth !== undefined || filePath === legacyRegistryPath())
  if (!legacyShape && value.schemaVersion !== 1) {
    throw new Error(`Unsupported registry schemaVersion: ${String(value.schemaVersion ?? '(missing)')}`)
  }
  if (!legacyShape) {
    const allowed = new Set(['schemaVersion', 'default', 'projects', 'discovery'])
    const unknown = Object.keys(value).filter((key) => !allowed.has(key))
    if (unknown.length > 0) {
      throw new Error(`Unknown registry fields would be lost on write: ${unknown.join(', ')}`)
    }
  }
  if (Array.isArray(value.projects) && value.projects.length > 500) {
    throw new Error('A registry may contain at most 500 explicit projects.')
  }
  const projects = Array.isArray(value.projects)
    ? value.projects.map((entry, index) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          throw new Error(`Invalid registry project at index ${index}`)
        }
        const item = entry as Record<string, unknown>
        const root = String(item.root ?? '').trim()
        if (!root) throw new Error(`Registry project ${index} is missing root`)
        if (root.length > 4096) throw new Error(`Registry project ${index} root is too long`)
        const project: RegistryProject = { root }
        if (item.id !== undefined) project.id = String(item.id).slice(0, 64)
        if (item.label !== undefined) project.label = String(item.label).slice(0, 256)
        return project
      })
    : []

  const discoveryValue =
    value.discovery && typeof value.discovery === 'object' && !Array.isArray(value.discovery)
      ? (value.discovery as Record<string, unknown>)
      : {}
  const rootsRaw = Array.isArray(discoveryValue.roots)
    ? discoveryValue.roots
    : Array.isArray(value.scanRoots)
      ? value.scanRoots
      : []
  if (rootsRaw.length > 64) throw new Error('A registry may contain at most 64 discovery roots.')
  const depthRaw = discoveryValue.maxDepth ?? value.scanDepth ?? 2
  const maxDepth = Math.max(0, Math.min(8, Number(depthRaw) || 0))
  const config: RegistryConfig = {
    schemaVersion: 1,
    projects,
    discovery: {
      roots: rootsRaw.map((root) => String(root)).filter(Boolean),
      maxDepth,
    },
  }
  if (value.default !== undefined && String(value.default).trim()) {
    config.default = String(value.default).trim()
  }
  return config
}

function hasMarker(directory: string, markers: readonly string[]): boolean {
  return markers.some((marker) => fs.existsSync(path.join(directory, marker)))
}

function isBrainDirectory(directory: string): boolean {
  return (
    hasMarker(directory, PROJECT_CONFIG_FILES) ||
    fs.existsSync(path.join(directory, 'docs', 'PROJECT_STATE.md'))
  )
}

function isRepository(directory: string): boolean {
  return hasMarker(directory, REPOSITORY_MARKERS)
}

function discover(root: string, maxDepth: number, warnings: string[]): string[] {
  const start = realPath(root)
  if (!fs.existsSync(start) || !fs.statSync(start).isDirectory()) {
    warnings.push(`Discovery root does not exist: ${root}`)
    return []
  }
  const found: string[] = []
  const queue: Array<{ directory: string; depth: number }> = [{ directory: start, depth: 0 }]

  while (queue.length > 0) {
    const current = queue.shift()
    if (!current) break
    const brain = isBrainDirectory(current.directory)
    if (brain) found.push(current.directory)
    if (current.depth >= maxDepth) continue

    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(current.directory, { withFileTypes: true })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      warnings.push(`Cannot scan ${current.directory}: ${message}`)
      continue
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || SKIP_DIRECTORIES.has(entry.name)) continue
      const child = path.join(current.directory, entry.name)
      queue.push({ directory: child, depth: current.depth + 1 })
    }

    // A real repository is a useful terminal by default. A marker-only container
    // continues to be scanned so legacy workspace roots do not hide child repos.
    if (brain && isRepository(current.directory)) {
      for (let index = queue.length - 1; index >= 0; index -= 1) {
        const candidate = queue[index]
        if (candidate && path.dirname(candidate.directory) === current.directory) queue.splice(index, 1)
      }
    }
  }

  return found
}

function createResolvedProject(
  rootInput: string,
  source: ResolvedProject['source'],
  overrides: { id?: string; label?: string },
): ResolvedProject {
  const root = realPath(rootInput)
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`Project root does not exist: ${rootInput}`)
  }
  const projectFile = readProjectFileConfig(root)
  const directoryName = path.basename(root)
  const id = slug(overrides.id || projectFile.config.id || directoryName)
  const label = (overrides.label || projectFile.config.label || directoryName).trim()
  const project: ResolvedProject = {
    id,
    label: label || id,
    root,
    isDefault: false,
    source,
    documents: projectFile.documents,
  }
  if (projectFile.configPath) project.configPath = projectFile.configPath
  return project
}

export function loadProjectIndex(options: { refresh?: boolean } = {}): ProjectIndex {
  if (!options.refresh && cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.index

  const active = activeRegistryPath()
  const registry = parseRegistry(active.path)
  const warnings: string[] = []
  const projects: ResolvedProject[] = []
  const roots = new Map<string, ResolvedProject>()
  const ids = new Map<string, ResolvedProject>()

  const add = (project: ResolvedProject, explicit: boolean): void => {
    const rootKey = comparablePath(project.root)
    if (roots.has(rootKey)) return
    const idKey = project.id.toLowerCase()
    const conflicting = ids.get(idKey)
    if (conflicting) {
      const message = `Project id "${project.id}" maps to both ${conflicting.root} and ${project.root}`
      if (explicit) throw new Error(message)
      warnings.push(`${message}; skipped discovered project.`)
      return
    }
    roots.set(rootKey, project)
    ids.set(idKey, project)
    projects.push(project)
  }

  for (const entry of registry.projects) {
    try {
      add(createResolvedProject(entry.root, 'registry', entry), true)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      warnings.push(message)
    }
  }

  const environmentRoot = process.env.REPOPRIMER_ROOT || process.env.PROJECT_BRAIN_ROOT
  if (environmentRoot) {
    try {
      add(createResolvedProject(environmentRoot, 'environment', {}), true)
    } catch (error) {
      warnings.push(error instanceof Error ? error.message : String(error))
    }
  }

  const discoveryRoots = registry.discovery?.roots ?? []
  const maxDepth = registry.discovery?.maxDepth ?? 2
  for (const root of discoveryRoots) {
    for (const discovered of discover(root, maxDepth, warnings)) {
      try {
        add(createResolvedProject(discovered, 'discovery', {}), false)
      } catch (error) {
        warnings.push(error instanceof Error ? error.message : String(error))
      }
    }
  }

  projects.sort((left, right) => left.id.localeCompare(right.id))
  const fallbackDefault = registry.default || projects[0]?.id
  if (fallbackDefault && !projects.some((project) => project.id === fallbackDefault)) {
    warnings.push(`Default project is not registered: ${fallbackDefault}`)
  }
  for (const project of projects) project.isDefault = project.id === fallbackDefault

  const boundedWarnings = warnings.slice(0, 100).map((warning) => warning.slice(0, 500))
  if (warnings.length > boundedWarnings.length) {
    boundedWarnings.push(`Additional registry warnings omitted: ${warnings.length - boundedWarnings.length}`)
  }
  const index: ProjectIndex = {
    registryPath: active.path,
    legacyRegistry: active.legacy,
    projects,
    warnings: boundedWarnings,
  }
  if (fallbackDefault) index.defaultProject = fallbackDefault
  cached = { at: Date.now(), index }
  return index
}

export function resolveProject(index: ProjectIndex, requested?: string): ResolvedProject {
  const selection = requested?.trim() || index.defaultProject
  if (!selection) {
    if (index.projects.length === 1 && index.projects[0]) return index.projects[0]
    throw new Error('No default project is configured. Call list_projects and pass a project id.')
  }
  const byId = index.projects.find((project) => project.id.toLowerCase() === selection.toLowerCase())
  if (byId) return byId
  const requestedPath = comparablePath(selection)
  const byPath = index.projects.find((project) => comparablePath(project.root) === requestedPath)
  if (byPath) return byPath
  throw new Error(`Unknown or unregistered project: ${selection}`)
}

export function loadWritableRegistry(): RegistryConfig {
  const preferred = newRegistryPath()
  if (fs.existsSync(preferred)) return parseRegistry(preferred)
  const legacy = legacyRegistryPath()
  return fs.existsSync(legacy) ? parseRegistry(legacy) : parseRegistry(preferred)
}

export function saveRegistry(registry: RegistryConfig): string {
  const destination = newRegistryPath()
  atomicWrite(destination, `${JSON.stringify(registry, null, 2)}\n`)
  cached = undefined
  return destination
}

export function addRegistryProject(
  rootInput: string,
  options: { id?: string; label?: string; makeDefault?: boolean } = {},
): { registry: RegistryConfig; project: ResolvedProject } {
  const registry = loadWritableRegistry()
  const project = createResolvedProject(rootInput, 'registry', options)
  const rootKey = comparablePath(project.root)
  const existing = registry.projects.find((entry) => comparablePath(entry.root) === rootKey)
  let canonical = project
  if (existing) {
    canonical = createResolvedProject(existing.root, 'registry', existing)
    if (options.id && slug(options.id) !== canonical.id) {
      throw new Error(
        `Project root is already registered as "${canonical.id}". Remove it before changing its id.`,
      )
    }
    existing.id = canonical.id
    if (options.label) {
      existing.label = options.label
      canonical.label = options.label
    } else if (!existing.label) {
      existing.label = canonical.label
    }
  } else {
    if (registry.projects.some((entry) => (entry.id || '').toLowerCase() === project.id.toLowerCase())) {
      throw new Error(`Project id already exists: ${project.id}`)
    }
    registry.projects.push({ id: project.id, label: project.label, root: project.root })
  }
  if (options.makeDefault || !registry.default) registry.default = canonical.id
  saveRegistry(registry)
  return { registry, project: canonical }
}

export function removeRegistryProject(id: string): { registry: RegistryConfig; removed: boolean } {
  const registry = loadWritableRegistry()
  const normalizedId = id.toLowerCase()
  const before = registry.projects.length
  registry.projects = registry.projects.filter((entry) => {
    try {
      return createResolvedProject(entry.root, 'registry', entry).id.toLowerCase() !== normalizedId
    } catch {
      return (entry.id || slug(path.basename(entry.root))).toLowerCase() !== normalizedId
    }
  })
  const removed = registry.projects.length !== before
  if (!removed) return { registry, removed: false }
  if (registry.default?.toLowerCase() === normalizedId) {
    const replacement = registry.projects[0]?.id
    if (replacement) registry.default = replacement
    else delete registry.default
  }
  saveRegistry(registry)
  return { registry, removed }
}

export function migrateLegacyRegistry(options: { dryRun?: boolean } = {}): {
  source: string
  destination: string
  migrated: boolean
} {
  const source = legacyRegistryPath()
  const destination = newRegistryPath()
  if (fs.existsSync(destination)) return { source, destination, migrated: false }
  if (!fs.existsSync(source)) throw new Error(`Legacy registry not found: ${source}`)
  const normalized = parseRegistry(source)
  if (!options.dryRun) saveRegistry(normalized)
  return { source, destination, migrated: !options.dryRun }
}
