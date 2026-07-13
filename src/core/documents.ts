import fs from 'node:fs'
import path from 'node:path'

import { comparablePath, resolveInside } from './paths.js'
import type {
  DocumentConfig,
  DocumentMeta,
  ResolvedProject,
  TaskCounts,
} from './types.js'

export const MAX_DOCUMENT_BYTES = 2 * 1024 * 1024

export interface MarkdownSection {
  heading: string
  level: number
  body: string
}

function documentConfig(project: ResolvedProject, id: string): DocumentConfig {
  const config = project.documents.find((document) => document.id === id)
  if (!config) throw new Error(`Unknown document id "${id}" for project ${project.id}`)
  return config
}

export function listDocumentMeta(project: ResolvedProject): DocumentMeta[] {
  return project.documents.map((document) => {
    const target = resolveInside(project.root, document.path)
    let stat: fs.Stats | undefined
    try {
      stat = fs.statSync(target)
    } catch {
      stat = undefined
    }
    const meta: DocumentMeta = {
      id: document.id,
      label: document.label || document.id,
      role: document.role || 'other',
      path: target,
      relativePath: path.relative(project.root, target).replaceAll('\\', '/'),
      exists: Boolean(stat?.isFile()),
      size: stat?.isFile() ? stat.size : 0,
    }
    if (stat?.isFile()) meta.modifiedAt = stat.mtime.toISOString()
    return meta
  })
}

export function readDocument(
  project: ResolvedProject,
  id: string,
  options: { maxChars?: number } = {},
): { meta: DocumentMeta; text: string; truncated: boolean } {
  const config = documentConfig(project, id)
  const target = resolveInside(project.root, config.path)
  const meta = listDocumentMeta(project).find((entry) => entry.id === id)
  if (!meta || !meta.exists) throw new Error(`Document does not exist: ${config.path}`)
  if (meta.size > MAX_DOCUMENT_BYTES) {
    throw new Error(`Document exceeds ${MAX_DOCUMENT_BYTES} bytes: ${config.path}`)
  }
  if (path.extname(target).toLowerCase() !== '.md') {
    throw new Error(`Only Markdown documents are supported: ${config.path}`)
  }
  const handle = fs.openSync(target, 'r')
  let raw: string
  try {
    const stableTarget = resolveInside(project.root, config.path)
    if (comparablePath(stableTarget) !== comparablePath(target)) {
      throw new Error(`Document identity changed during read: ${config.path}`)
    }
    const openedStat = fs.fstatSync(handle)
    if (!openedStat.isFile()) throw new Error(`Document is not a regular file: ${config.path}`)
    if (openedStat.size > MAX_DOCUMENT_BYTES) {
      throw new Error(`Document exceeds ${MAX_DOCUMENT_BYTES} bytes: ${config.path}`)
    }
    raw = fs.readFileSync(handle, 'utf8').replace(/^\uFEFF/, '')
  } finally {
    fs.closeSync(handle)
  }
  const maxChars = Math.max(256, Math.min(MAX_DOCUMENT_BYTES, options.maxChars ?? 20_000))
  const truncated = raw.length > maxChars
  return {
    meta,
    text: truncated ? `${raw.slice(0, maxChars).trimEnd()}\n\n…(truncated)` : raw,
    truncated,
  }
}

export function splitMarkdown(text: string): MarkdownSection[] {
  const lines = text.replaceAll('\r\n', '\n').split('\n')
  const sections: MarkdownSection[] = []
  let current: MarkdownSection = { heading: '(document)', level: 0, body: '' }

  const flush = (): void => {
    if (current.body.trim() || current.heading !== '(document)') {
      sections.push({ ...current, body: current.body.trim() })
    }
  }

  for (const line of lines) {
    const match = /^(#{1,6})\s+(.+?)\s*$/.exec(line)
    if (match) {
      flush()
      current = {
        heading: match[2]?.replace(/\s+#+\s*$/, '').trim() || '(untitled)',
        level: match[1]?.length || 1,
        body: '',
      }
    } else {
      current.body += `${line}\n`
    }
  }
  flush()
  return sections.length > 0 ? sections : [{ heading: '(document)', level: 0, body: text.trim() }]
}

export function countTasks(text: string): TaskCounts {
  let open = 0
  let done = 0
  for (const line of text.replaceAll('\r\n', '\n').split('\n')) {
    if (/^\s*[-*+]\s+\[\s\]\s+/.test(line)) open += 1
    else if (/^\s*[-*+]\s+\[[xX]\]\s+/.test(line)) done += 1
  }
  return { open, done }
}

export function openTaskLines(text: string, limit = 20): string[] {
  return text
    .replaceAll('\r\n', '\n')
    .split('\n')
    .filter((line) => /^\s*[-*+]\s+\[\s\]\s+/.test(line))
    .slice(0, limit)
}
