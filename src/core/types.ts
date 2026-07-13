export type DocumentRole =
  | 'state'
  | 'tasks'
  | 'decisions'
  | 'instructions'
  | 'pitfalls'
  | 'changelog'
  | 'other'

export interface DocumentConfig {
  id: string
  path: string
  role?: DocumentRole
  label?: string
}

export interface ProjectFileConfig {
  schemaVersion?: 1
  id?: string
  label?: string
  documents?: DocumentConfig[]
}

export interface RegistryProject {
  id?: string
  label?: string
  root: string
}

export interface RegistryConfig {
  schemaVersion: 1
  default?: string
  projects: RegistryProject[]
  discovery?: {
    roots?: string[]
    maxDepth?: number
  }
}

export interface ResolvedProject {
  id: string
  label: string
  root: string
  isDefault: boolean
  source: 'registry' | 'discovery' | 'environment'
  configPath?: string
  documents: DocumentConfig[]
}

export interface ProjectIndex {
  registryPath: string
  legacyRegistry: boolean
  defaultProject?: string
  projects: ResolvedProject[]
  warnings: string[]
}

export interface DocumentMeta {
  id: string
  label: string
  role: DocumentRole
  path: string
  relativePath: string
  exists: boolean
  size: number
  modifiedAt?: string
}

export interface GitStatus {
  available: boolean
  branch?: string
  dirtyCount: number
  changedFiles: string[]
  lastCommit?: {
    hash: string
    subject: string
    authoredAt: string
  }
  warning?: string
}

export interface TaskCounts {
  open: number
  done: number
}

export interface ProjectContext {
  schemaVersion: 1
  generatedAt: string
  detail: 'compact' | 'standard'
  maxChars: number
  project: {
    id: string
    label: string
    root: string
  }
  git: GitStatus
  taskCounts: TaskCounts
  documents: DocumentMeta[]
  excerpts: Record<string, string>
  warnings: string[]
  truncated: boolean
}

export interface SearchHit {
  projectId: string
  documentId: string
  heading: string
  snippet: string
  relativePath: string
  score: number
}
