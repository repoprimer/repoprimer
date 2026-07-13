import { spawnSync } from 'node:child_process'

import type { GitStatus } from './types.js'

const TIMEOUT_MS = 5_000
const MAX_BUFFER = 1024 * 1024

function runGit(root: string, args: string[]): { ok: boolean; stdout: string; error?: string } {
  const result = spawnSync('git', ['-C', root, ...args], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: TIMEOUT_MS,
    maxBuffer: MAX_BUFFER,
  })
  if (result.error) return { ok: false, stdout: '', error: result.error.message }
  if (result.status !== 0) {
    const message = (result.stderr || result.stdout || `git exited ${result.status}`).trim()
    return { ok: false, stdout: result.stdout || '', error: message }
  }
  return { ok: true, stdout: result.stdout.trimEnd() }
}

export function getGitStatus(root: string): GitStatus {
  const inside = runGit(root, ['rev-parse', '--is-inside-work-tree'])
  if (!inside.ok || inside.stdout.trim() !== 'true') {
    const status: GitStatus = {
      available: false,
      dirtyCount: 0,
      changedFiles: [],
    }
    status.warning = inside.error || 'Not a Git work tree.'
    return status
  }

  const porcelain = runGit(root, ['status', '--porcelain=v1', '-z', '--untracked-files=normal'])
  const symbolicBranch = runGit(root, ['symbolic-ref', '--short', '-q', 'HEAD'])
  const log = runGit(root, ['log', '-1', '--format=%h%x1f%s%x1f%aI'])
  const records = porcelain.ok ? porcelain.stdout.split('\0').filter(Boolean) : []
  const changedFiles: string[] = []
  for (let index = 0; index < records.length; index += 1) {
    const record = records[index]
    if (!record || record.length < 4) continue
    const statusCode = record.slice(0, 2)
    changedFiles.push(record.slice(3))
    if (/[RC]/.test(statusCode)) index += 1
  }
  const status: GitStatus = {
    available: true,
    dirtyCount: changedFiles.length,
    changedFiles: changedFiles.slice(0, 20),
  }
  status.branch = symbolicBranch.ok && symbolicBranch.stdout.trim()
    ? symbolicBranch.stdout.trim()
    : '(detached)'
  if (!porcelain.ok && porcelain.error) status.warning = porcelain.error
  if (log.ok && log.stdout) {
    const [hash, subject, authoredAt] = log.stdout.split('\x1f')
    if (hash && subject && authoredAt) status.lastCommit = { hash, subject, authoredAt }
  }
  return status
}
