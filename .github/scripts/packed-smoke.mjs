import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const executable = process.argv[2]
if (!executable) throw new Error('Usage: node packed-smoke.mjs <repoprimer executable>')

const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'repoprimer-packed-smoke-'))
try {
  const version = spawnSync(executable, ['version'], { encoding: 'utf8', windowsHide: true })
  assert.equal(version.status, 0, version.stderr)
  assert.match(version.stdout, /^0\.1\.0-alpha\.0\s*$/)

  const project = path.join(sandbox, 'project')
  fs.mkdirSync(path.join(project, 'docs'), { recursive: true })
  fs.writeFileSync(
    path.join(project, '.repoprimer.json'),
    `${JSON.stringify({
      schemaVersion: 1,
      id: 'packed-smoke',
      documents: [{ id: 'state', role: 'state', path: 'docs/PROJECT_STATE.md' }],
    })}\n`,
  )
  fs.writeFileSync(path.join(project, 'docs', 'PROJECT_STATE.md'), '# State\n\nPacked artifact works.\n')
  const registry = path.join(sandbox, 'registry.json')
  fs.writeFileSync(
    registry,
    `${JSON.stringify({
      schemaVersion: 1,
      default: 'packed-smoke',
      projects: [{ id: 'packed-smoke', root: project }],
      discovery: { roots: [] },
    })}\n`,
  )

  const transport = new StdioClientTransport({
    command: executable,
    args: ['serve'],
    env: { ...process.env, REPOPRIMER_REGISTRY: registry, PROJECT_BRAIN_REGISTRY: '' },
    stderr: 'pipe',
  })
  const client = new Client({ name: 'packed-smoke', version: '1.0.0' })
  try {
    await client.connect(transport)
    const tools = await client.listTools()
    assert.deepEqual(
      tools.tools.map((tool) => tool.name).sort(),
      ['get_document', 'get_project_context', 'list_projects', 'search_project'],
    )
    const context = await client.callTool({
      name: 'get_project_context',
      arguments: { project: 'packed-smoke' },
    })
    assert.equal(context.isError, undefined)
    assert.match(context.content[0].text, /Packed artifact works/)
  } finally {
    await client.close()
  }
} finally {
  fs.rmSync(sandbox, { recursive: true, force: true })
}
