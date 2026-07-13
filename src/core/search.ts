import type { ResolvedProject, SearchHit } from './types.js'
import { MAX_DOCUMENT_BYTES, listDocumentMeta, readDocument, splitMarkdown } from './documents.js'

function normalize(value: string): string {
  return value.toLocaleLowerCase().normalize('NFKC')
}

function snippet(body: string, query: string, maxChars = 500): string {
  const compact = body.replace(/\s+/g, ' ').trim()
  if (compact.length <= maxChars) return compact
  const index = normalize(compact).indexOf(normalize(query))
  const start = Math.max(0, index >= 0 ? index - Math.floor(maxChars / 3) : 0)
  const prefix = start > 0 ? '…' : ''
  const suffix = start + maxChars < compact.length ? '…' : ''
  return `${prefix}${compact.slice(start, start + maxChars).trim()}${suffix}`
}

function scoreSection(heading: string, body: string, query: string): number {
  const phrase = normalize(query.trim())
  const haystack = normalize(`${heading}\n${body}`)
  if (!phrase || !haystack.includes(phrase) && !phrase.split(/\s+/).every((term) => haystack.includes(term))) {
    return 0
  }
  let score = haystack.includes(phrase) ? 10 : 0
  const headingNormalized = normalize(heading)
  if (headingNormalized.includes(phrase)) score += 8
  for (const term of phrase.split(/\s+/).filter(Boolean)) {
    if (headingNormalized.includes(term)) score += 3
    const matches = haystack.split(term).length - 1
    score += Math.min(matches, 5)
  }
  return score
}

export function searchProject(
  project: ResolvedProject,
  query: string,
  options: { limit?: number } = {},
): SearchHit[] {
  const trimmed = query.trim()
  if (!trimmed) throw new Error('Search query must not be empty.')
  const limit = Math.max(1, Math.min(50, options.limit ?? 8))
  const hits: SearchHit[] = []

  for (const meta of listDocumentMeta(project).filter((document) => document.exists)) {
    try {
      const document = readDocument(project, meta.id, { maxChars: MAX_DOCUMENT_BYTES })
      for (const section of splitMarkdown(document.text)) {
        const score = scoreSection(section.heading, section.body, trimmed)
        if (score <= 0) continue
        hits.push({
          projectId: project.id,
          documentId: meta.id,
          heading: section.heading,
          snippet: snippet(section.body || section.heading, trimmed),
          relativePath: meta.relativePath,
          score,
        })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(`Cannot search ${project.id}/${meta.id}: ${message}`)
    }
  }

  return hits
    .sort((left, right) => right.score - left.score || left.relativePath.localeCompare(right.relativePath))
    .slice(0, limit)
}

export function searchProjects(
  projects: ResolvedProject[],
  query: string,
  options: { limit?: number } = {},
): SearchHit[] {
  const limit = Math.max(1, Math.min(50, options.limit ?? 8))
  return projects
    .flatMap((project) => searchProject(project, query, { limit }))
    .sort((left, right) => right.score - left.score || left.projectId.localeCompare(right.projectId))
    .slice(0, limit)
}
