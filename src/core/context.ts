import type { DocumentMeta, ProjectContext, ResolvedProject, TaskCounts } from './types.js'
import {
  MAX_DOCUMENT_BYTES,
  countTasks,
  listDocumentMeta,
  openTaskLines,
  readDocument,
  splitMarkdown,
} from './documents.js'
import { getGitStatus } from './git.js'

function clip(text: string, maxChars: number): string {
  const normalized = text.trim()
  if (normalized.length <= maxChars) return normalized
  return `${normalized.slice(0, Math.max(0, maxChars - 14)).trimEnd()}\n…(truncated)`
}

function firstUsefulSection(text: string): string {
  const sections = splitMarkdown(text)
  const useful = sections.find((section) => section.body.trim())
  if (!useful) return text.trim()
  return useful.heading === '(document)'
    ? useful.body
    : `## ${useful.heading}\n\n${useful.body}`
}

function excerptForRole(role: DocumentMeta['role'], text: string, limit: number): string {
  if (role === 'tasks') {
    const open = openTaskLines(text, 30)
    return clip(open.length > 0 ? open.join('\n') : firstUsefulSection(text), limit)
  }
  return clip(firstUsefulSection(text), limit)
}

export function buildProjectContext(
  project: ResolvedProject,
  options: { detail?: 'compact' | 'standard'; maxChars?: number } = {},
): ProjectContext {
  const detail = options.detail ?? 'compact'
  const maxChars = Math.max(1_500, Math.min(50_000, options.maxChars ?? (detail === 'compact' ? 6_000 : 16_000)))
  const documents = listDocumentMeta(project)
  const warnings: string[] = []
  const excerpts: Record<string, string> = {}
  let taskCounts: TaskCounts = { open: 0, done: 0 }
  let remaining = maxChars
  let truncated = false

  const priorities = ['state', 'tasks', 'decisions', 'pitfalls', 'instructions', 'changelog', 'other']
  const existing = documents
    .filter((document) => document.exists)
    .sort((left, right) => priorities.indexOf(left.role) - priorities.indexOf(right.role))

  for (const required of ['state', 'tasks', 'decisions']) {
    if (!documents.some((document) => document.role === required && document.exists)) {
      warnings.push(`No ${required} document is configured and present.`)
    }
  }

  for (const document of existing) {
    try {
      const readLimit = document.role === 'tasks'
        ? MAX_DOCUMENT_BYTES
        : Math.min(200_000, Math.max(2_000, remaining * 2))
      const result = readDocument(project, document.id, { maxChars: readLimit })
      if (document.role === 'tasks') taskCounts = countTasks(result.text)
      if (remaining <= 400) {
        truncated = true
        break
      }
      const perDocument = detail === 'compact' ? Math.min(1_800, remaining) : Math.min(5_000, remaining)
      const excerpt = excerptForRole(document.role, result.text, perDocument)
      if (excerpt) {
        excerpts[document.id] = excerpt
        remaining -= excerpt.length
      }
      truncated ||= result.truncated
    } catch (error) {
      warnings.push(error instanceof Error ? error.message : String(error))
    }
  }

  const git = getGitStatus(project.root)
  if (git.warning) warnings.push(git.warning)
  const boundedWarnings = warnings.slice(0, 20).map((warning) => warning.slice(0, 500))
  if (warnings.length > boundedWarnings.length) {
    boundedWarnings.push(`Additional context warnings omitted: ${warnings.length - boundedWarnings.length}`)
  }
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    detail,
    maxChars,
    project: { id: project.id, label: project.label, root: project.root },
    git,
    taskCounts,
    documents,
    excerpts,
    warnings: boundedWarnings,
    truncated,
  }
}

export function formatProjectContext(context: ProjectContext): string {
  const lines: string[] = [
    `# ${context.project.label}`,
    '',
    `Project: ${context.project.id}`,
    `Root: ${context.project.root}`,
    context.git.available
      ? `Git: ${context.git.branch || '(unknown)'} · ${context.git.dirtyCount} changed · last: ${context.git.lastCommit ? `${context.git.lastCommit.hash} ${context.git.lastCommit.subject}` : '(none)'}`
      : 'Git: unavailable',
    `Tasks: ${context.taskCounts.open} open / ${context.taskCounts.done} done`,
  ]

  for (const document of context.documents) {
    const excerpt = context.excerpts[document.id]
    if (!excerpt) continue
    lines.push('', `## ${document.label}`, '', excerpt)
  }
  if (context.warnings.length > 0) {
    lines.push('', '## Warnings', '', ...context.warnings.map((warning) => `- ${warning}`))
  }
  if (context.truncated) lines.push('', '_Context was truncated to the requested budget._')
  const formatted = lines.join('\n').trim()
  if (formatted.length <= context.maxChars) return formatted
  return `${formatted.slice(0, Math.max(0, context.maxChars - 14)).trimEnd()}\n…(truncated)`
}
