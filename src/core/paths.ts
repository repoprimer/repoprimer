import fs from 'node:fs'
import path from 'node:path'

export function realPath(input: string): string {
  const resolved = path.resolve(input)
  try {
    return fs.realpathSync.native(resolved)
  } catch {
    return resolved
  }
}

export function comparablePath(input: string): string {
  const normalized = realPath(input).replaceAll('\\', '/')
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized
}

function comparableLexicalPath(input: string): string {
  const normalized = path.resolve(input).replaceAll('\\', '/')
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized
}

function realPathWithMissingTail(input: string): string {
  let cursor = path.resolve(input)
  const tail: string[] = []
  while (!fs.existsSync(cursor)) {
    const parent = path.dirname(cursor)
    if (parent === cursor) break
    tail.unshift(path.basename(cursor))
    cursor = parent
  }
  const existing = realPath(cursor)
  return path.resolve(existing, ...tail)
}

export function resolveInside(root: string, relativePath: string): string {
  if (!relativePath || path.isAbsolute(relativePath)) {
    throw new Error(`Document path must be relative: ${relativePath || '(empty)'}`)
  }

  const declaredRoot = path.resolve(root)
  const rootReal = realPath(declaredRoot)
  if (comparableLexicalPath(declaredRoot) !== comparableLexicalPath(rootReal)) {
    throw new Error(`Project root identity changed after registration: ${declaredRoot}`)
  }
  const target = realPathWithMissingTail(path.resolve(rootReal, relativePath))
  const rel = path.relative(rootReal, target)

  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) return target
  throw new Error(`Document path escapes project root: ${relativePath}`)
}

export function slug(value: string): string {
  const result = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return result || 'project'
}

export function atomicWrite(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(temporary, content, { encoding: 'utf8', flag: 'wx' })
  fs.renameSync(temporary, filePath)
}
