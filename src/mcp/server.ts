import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

import { buildProjectContext, formatProjectContext } from '../core/context.js'
import { countTasks, listDocumentMeta, readDocument } from '../core/documents.js'
import { loadProjectIndex, resolveProject } from '../core/registry.js'
import { searchProject, searchProjects } from '../core/search.js'
import type { DocumentMeta, ProjectContext, ProjectIndex, ResolvedProject } from '../core/types.js'
import { VERSION } from '../version.js'

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const

function success(text: string, structuredContent: Record<string, unknown>) {
  return {
    content: [{ type: 'text' as const, text }],
    structuredContent,
  }
}

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return {
    isError: true,
    content: [{ type: 'text' as const, text: message }],
  }
}

function publicDocumentMeta(document: DocumentMeta) {
  const { path: _absolutePath, ...publicMeta } = document
  return publicMeta
}

function publicContext(context: ProjectContext): Record<string, unknown> {
  return {
    ...context,
    documents: context.documents.map(publicDocumentMeta),
  }
}

function taskCounts(project: ResolvedProject) {
  const tasks = listDocumentMeta(project).find((document) => document.role === 'tasks' && document.exists)
  if (!tasks) return { open: 0, done: 0 }
  try {
    return countTasks(readDocument(project, tasks.id, { maxChars: 200_000 }).text)
  } catch {
    return { open: 0, done: 0 }
  }
}

function listData(index: ProjectIndex, verbose: boolean, limit = 100) {
  const selected = index.projects.slice(0, limit)
  return {
    schemaVersion: 1,
    registryPath: index.registryPath,
    legacyRegistry: index.legacyRegistry,
    defaultProject: index.defaultProject ?? null,
    projects: selected.map((project) => {
      const documents = listDocumentMeta(project)
      const item: Record<string, unknown> = {
        id: project.id,
        label: project.label,
        root: project.root,
        default: project.isDefault,
        source: project.source,
        documentsPresent: documents.filter((document) => document.exists).length,
        documentsConfigured: documents.length,
        taskCounts: taskCounts(project),
      }
      if (verbose) item.documents = documents.slice(0, 32).map(publicDocumentMeta)
      return item
    }),
    truncated: selected.length < index.projects.length,
    warnings:
      selected.length < index.projects.length
        ? [...index.warnings, `Project list truncated at ${limit} of ${index.projects.length}.`]
        : index.warnings,
  }
}

function formatProjectList(data: ReturnType<typeof listData>): string {
  const lines = [
    `Registry: ${data.registryPath}${data.legacyRegistry ? ' (legacy compatibility)' : ''}`,
    `Projects (${data.projects.length}):`,
  ]
  for (const project of data.projects) {
    const counts = project.taskCounts as { open: number; done: number }
    lines.push(
      `- ${project.id}${project.default ? ' ← default' : ''} · ${project.label} · docs ${project.documentsPresent}/${project.documentsConfigured} · tasks ${counts.open}/${counts.done} · ${project.root}`,
    )
  }
  if (data.warnings.length > 0) lines.push('', 'Warnings:', ...data.warnings.map((warning) => `- ${warning}`))
  return lines.join('\n')
}

export function createRepoPrimerServer(): McpServer {
  const server = new McpServer(
    { name: 'repoprimer', version: VERSION },
    {
      instructions:
        'RepoPrimer provides read-only project handoff context. Start with list_projects, then call get_project_context for the selected project. Use search_project and get_document only when deeper evidence is needed.',
    },
  )

  server.registerTool(
    'list_projects',
    {
      title: 'List registered projects',
      description:
        'List registered RepoPrimer projects and their compact document/task coverage. Call this first in a new session. Set refresh=true to rescan configured discovery roots.',
      inputSchema: {
        refresh: z.boolean().optional().describe('Refresh registry and opt-in discovery roots.'),
        verbose: z.boolean().optional().describe('Include the document catalog for each project.'),
        limit: z.number().int().min(1).max(200).optional().describe('Maximum projects to return.'),
      },
      annotations: READ_ONLY,
    },
    async ({ refresh, verbose, limit }) => {
      try {
        const data = listData(
          loadProjectIndex({ ...(refresh === undefined ? {} : { refresh }) }),
          Boolean(verbose),
          limit ?? 100,
        )
        return success(formatProjectList(data), data)
      } catch (error) {
        return failure(error)
      }
    },
  )

  server.registerTool(
    'get_project_context',
    {
      title: 'Get fresh project context',
      description:
        'Build a fresh project handoff from live Git status and configured Markdown. Compact mode is the default startup view; standard mode includes longer excerpts.',
      inputSchema: {
        project: z.string().optional().describe('Registered project id. Omit to use the default.'),
        detail: z.enum(['compact', 'standard']).optional(),
        maxChars: z.number().int().min(1500).max(50000).optional(),
      },
      annotations: READ_ONLY,
    },
    async ({ project, detail, maxChars }) => {
      try {
        const resolved = resolveProject(loadProjectIndex(), project)
        const context = buildProjectContext(resolved, {
          ...(detail ? { detail } : {}),
          ...(maxChars ? { maxChars } : {}),
        })
        return success(formatProjectContext(context), publicContext(context))
      } catch (error) {
        return failure(error)
      }
    },
  )

  server.registerTool(
    'search_project',
    {
      title: 'Search project context',
      description:
        'Search configured Markdown by heading and section. Pass project="*" to search all registered projects with a global result limit.',
      inputSchema: {
        project: z.string().optional().describe('Registered project id, or "*" for all projects.'),
        query: z.string().min(1),
        limit: z.number().int().min(1).max(50).optional(),
      },
      annotations: READ_ONLY,
    },
    async ({ project, query, limit }) => {
      try {
        const index = loadProjectIndex()
        const hits = project === '*'
          ? searchProjects(index.projects, query, { ...(limit ? { limit } : {}) })
          : searchProject(resolveProject(index, project), query, { ...(limit ? { limit } : {}) })
        const text = hits.length === 0
          ? `No project context matches "${query}".`
          : hits
              .map(
                (hit, index) =>
                  `### ${index + 1}. [${hit.projectId}/${hit.documentId}] ${hit.heading}\n${hit.snippet}\n_Source: ${hit.relativePath} · score ${hit.score}_`,
              )
              .join('\n\n')
        return success(text, { schemaVersion: 1, query, hits })
      } catch (error) {
        return failure(error)
      }
    },
  )

  server.registerTool(
    'get_document',
    {
      title: 'Read a configured document',
      description:
        'Read one configured Markdown document by id. Arbitrary file paths are not accepted.',
      inputSchema: {
        project: z.string().optional().describe('Registered project id. Omit to use the default.'),
        id: z.string().min(1).describe('Document id returned in get_project_context.'),
        maxChars: z.number().int().min(256).max(200000).optional(),
      },
      annotations: READ_ONLY,
    },
    async ({ project, id, maxChars }) => {
      try {
        const resolved = resolveProject(loadProjectIndex(), project)
        const document = readDocument(resolved, id, { ...(maxChars ? { maxChars } : {}) })
        const text = `# ${document.meta.label}\n\n_Project: ${resolved.id} · Source: ${document.meta.relativePath}_\n\n${document.text}`
        return success(text, {
          schemaVersion: 1,
          project: resolved.id,
          document: publicDocumentMeta(document.meta),
          text: document.text,
          truncated: document.truncated,
        })
      } catch (error) {
        return failure(error)
      }
    },
  )

  return server
}

export async function serveStdio(): Promise<void> {
  const server = createRepoPrimerServer()
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error(`[repoprimer] ready · version=${VERSION} · transport=stdio`)
}
