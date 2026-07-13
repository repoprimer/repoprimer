import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

import { normalizeDocuments } from '../dist/core/config.js'
import { buildProjectContext, formatProjectContext } from '../dist/core/context.js'
import { countTasks, readDocument, splitMarkdown } from '../dist/core/documents.js'
import { addRegistryProject, loadProjectIndex } from '../dist/core/registry.js'
import { searchProject } from '../dist/core/search.js'

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url))
const cliPath = path.join(repositoryRoot, 'dist', 'cli.js')

function temporaryDirectory(t, prefix = 'repoprimer-test-') {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  return directory
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')
}

function writeJson(filePath, value) {
  writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`)
}

function isolateRegistryEnvironment(t, directory) {
  const values = {
    REPOPRIMER_REGISTRY: path.join(directory, 'home', '.repoprimer', 'registry.json'),
    PROJECT_BRAIN_REGISTRY: path.join(directory, 'home', '.project-brain', 'registry.json'),
    REPOPRIMER_ROOT: undefined,
    PROJECT_BRAIN_ROOT: undefined,
  }
  const original = new Map()
  for (const [key, value] of Object.entries(values)) {
    original.set(key, process.env[key])
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  t.after(() => {
    for (const [key, value] of original) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  return values
}

function childEnvironment(overrides) {
  const environment = {}
  for (const [key, value] of Object.entries({ ...process.env, ...overrides })) {
    if (value !== undefined) environment[key] = String(value)
  }
  return environment
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? repositoryRoot,
    env: options.env ?? process.env,
    encoding: 'utf8',
    windowsHide: true,
  })
  assert.equal(
    result.status,
    0,
    `Command failed: ${command} ${args.join(' ')}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  )
  return result
}

function projectConfig(id, label = id) {
  return {
    schemaVersion: 1,
    id,
    label,
    documents: [
      { id: 'state', role: 'state', label: 'Project state', path: 'docs/PROJECT_STATE.md' },
      { id: 'tasks', role: 'tasks', label: 'Tasks', path: 'docs/TASKS.md' },
      { id: 'decisions', role: 'decisions', label: 'Decisions', path: 'docs/DECISIONS.md' },
    ],
  }
}

function createProject(directory, id = 'sample-project') {
  const root = path.join(directory, id)
  fs.mkdirSync(root, { recursive: true })
  writeJson(path.join(root, '.repoprimer.json'), projectConfig(id, 'Sample Project'))
  writeFile(path.join(root, 'docs', 'PROJECT_STATE.md'), '# Project State\n\n## Current\n\nReady for integration.\n')
  writeFile(path.join(root, 'docs', 'TASKS.md'), '# Tasks\n\n- [ ] Ship the integration.\n- [x] Create the project.\n')
  writeFile(path.join(root, 'docs', 'DECISIONS.md'), '# Decisions\n\nUse Markdown as the source of truth.\n')
  return root
}

function resolvedProject(root, id = 'sample-project') {
  return {
    id,
    label: 'Sample Project',
    root: fs.realpathSync.native(root),
    isDefault: true,
    source: 'registry',
    configPath: path.join(root, '.repoprimer.json'),
    documents: projectConfig(id).documents,
  }
}

test('loads an isolated registry and honors project document configuration', (t) => {
  const sandbox = temporaryDirectory(t)
  const environment = isolateRegistryEnvironment(t, sandbox)
  const root = createProject(sandbox, 'configured-project')
  writeJson(environment.REPOPRIMER_REGISTRY, {
    schemaVersion: 1,
    default: 'configured-project',
    projects: [{ id: 'configured-project', label: 'Registry label', root }],
    discovery: { roots: [], maxDepth: 2 },
  })

  const index = loadProjectIndex({ refresh: true })

  assert.equal(index.legacyRegistry, false)
  assert.equal(index.registryPath, environment.REPOPRIMER_REGISTRY)
  assert.equal(index.defaultProject, 'configured-project')
  assert.equal(index.projects.length, 1)
  assert.equal(index.projects[0].label, 'Registry label')
  assert.equal(index.projects[0].root, fs.realpathSync.native(root))
  assert.deepEqual(index.projects[0].documents.map((document) => document.id), [
    'state',
    'tasks',
    'decisions',
  ])
})

test('falls back to the legacy project-brain registry shape', (t) => {
  const sandbox = temporaryDirectory(t)
  const environment = isolateRegistryEnvironment(t, sandbox)
  const root = createProject(sandbox, 'legacy-project')
  writeJson(environment.PROJECT_BRAIN_REGISTRY, {
    scanRoots: [],
    scanDepth: 3,
    projects: [{ id: 'legacy-project', label: 'Legacy Project', root }],
    default: 'legacy-project',
  })

  const index = loadProjectIndex({ refresh: true })

  assert.equal(index.legacyRegistry, true)
  assert.equal(index.registryPath, environment.PROJECT_BRAIN_REGISTRY)
  assert.equal(index.defaultProject, 'legacy-project')
  assert.equal(index.projects[0].id, 'legacy-project')
  assert.equal(index.projects[0].source, 'registry')
})

test('rejects future registry schemas instead of silently rewriting them', (t) => {
  const sandbox = temporaryDirectory(t)
  const environment = isolateRegistryEnvironment(t, sandbox)
  writeJson(environment.REPOPRIMER_REGISTRY, {
    schemaVersion: 2,
    projects: [],
    futureField: true,
  })

  assert.throws(() => loadProjectIndex({ refresh: true }), /Unsupported registry schemaVersion/)
})

test('does not change identity or default when the same root is added under a new id', (t) => {
  const sandbox = temporaryDirectory(t)
  const environment = isolateRegistryEnvironment(t, sandbox)
  const root = createProject(sandbox, 'stable-project')
  writeJson(environment.REPOPRIMER_REGISTRY, {
    schemaVersion: 1,
    default: 'stable-project',
    projects: [{ id: 'stable-project', root }],
    discovery: { roots: [] },
  })

  assert.throws(
    () => addRegistryProject(root, { id: 'renamed-project', makeDefault: true }),
    /already registered as "stable-project"/,
  )
  const saved = JSON.parse(fs.readFileSync(environment.REPOPRIMER_REGISTRY, 'utf8'))
  assert.equal(saved.default, 'stable-project')
  assert.equal(saved.projects[0].id, 'stable-project')
})

test('rejects absolute and traversing document paths', (t) => {
  const sandbox = temporaryDirectory(t)
  const outside = path.join(sandbox, 'outside.md')
  const root = path.join(sandbox, 'project')
  fs.mkdirSync(root)
  writeFile(outside, 'secret')

  assert.throws(
    () => normalizeDocuments(root, [{ id: 'escape', path: '../outside.md' }]),
    /escapes project root/,
  )
  assert.throws(
    () => normalizeDocuments(root, [{ id: 'absolute', path: outside }]),
    /must be relative/,
  )
})

test('rejects a configured document that escapes through a symlink', (t) => {
  const sandbox = temporaryDirectory(t)
  const root = path.join(sandbox, 'project')
  const outside = path.join(sandbox, 'outside')
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true })
  fs.mkdirSync(outside)
  writeFile(path.join(outside, 'secret.md'), 'secret')

  const link = path.join(root, 'docs', 'linked')
  try {
    fs.symlinkSync(outside, link, process.platform === 'win32' ? 'junction' : 'dir')
  } catch (error) {
    if (error && ['EPERM', 'EACCES', 'ENOSYS'].includes(error.code)) {
      t.skip(`Symlinks are unavailable in this environment: ${error.code}`)
      return
    }
    throw error
  }

  assert.throws(
    () => normalizeDocuments(root, [{ id: 'linked', path: 'docs/linked/secret.md' }]),
    /escapes project root/,
  )
})

test('accepts a project root reached through an aliased ancestor path', (t) => {
  const sandbox = temporaryDirectory(t)
  const real = path.join(sandbox, 'real')
  fs.mkdirSync(path.join(real, 'project', 'docs'), { recursive: true })
  writeFile(path.join(real, 'project', 'docs', 'PROJECT_STATE.md'), '# State\n')

  const alias = path.join(sandbox, 'alias')
  try {
    fs.symlinkSync(real, alias, process.platform === 'win32' ? 'junction' : 'dir')
  } catch (error) {
    if (error && ['EPERM', 'EACCES', 'ENOSYS'].includes(error.code)) {
      t.skip(`Symlinks are unavailable in this environment: ${error.code}`)
      return
    }
    throw error
  }

  // Ancestor aliasing (macOS /var -> /private/var, Windows 8.3 names) must not
  // be mistaken for a root identity change; only a linked root itself is.
  const documents = normalizeDocuments(path.join(alias, 'project'), [
    { id: 'state', role: 'state', path: 'docs/PROJECT_STATE.md' },
  ])
  assert.equal(documents.length, 1)
})

test('rejects reads when a registered root is replaced by a link', (t) => {
  const sandbox = temporaryDirectory(t)
  const root = createProject(sandbox, 'replaceable-project')
  const project = resolvedProject(root, 'replaceable-project')
  const outside = path.join(sandbox, 'replacement')
  fs.mkdirSync(path.join(outside, 'docs'), { recursive: true })
  writeFile(path.join(outside, 'docs', 'PROJECT_STATE.md'), '# Replacement\n')
  fs.rmSync(root, { recursive: true, force: true })
  try {
    fs.symlinkSync(outside, root, process.platform === 'win32' ? 'junction' : 'dir')
  } catch (error) {
    if (error && ['EPERM', 'EACCES', 'ENOSYS'].includes(error.code)) {
      t.skip(`Symlinks are unavailable in this environment: ${error.code}`)
      return
    }
    throw error
  }

  assert.throws(() => readDocument(project, 'state'), /root identity changed/)
})

test('counts Markdown tasks and searches CJK sections', (t) => {
  const sandbox = temporaryDirectory(t)
  const root = createProject(sandbox)
  const tasks = [
    '# 任务',
    '',
    '## 发布准备',
    '',
    '- [ ] 完成部署检查',
    '* [X] 验证中文搜索',
    '+ [ ] 编写迁移说明',
    '- not a task',
    '',
  ].join('\n')
  writeFile(path.join(root, 'docs', 'TASKS.md'), tasks)

  assert.deepEqual(countTasks(tasks), { open: 2, done: 1 })
  assert.deepEqual(splitMarkdown(tasks).map((section) => section.heading), ['任务', '发布准备'])

  const hits = searchProject(resolvedProject(root), '部署检查')
  assert.equal(hits.length, 1)
  assert.equal(hits[0].documentId, 'tasks')
  assert.equal(hits[0].heading, '发布准备')
  assert.match(hits[0].snippet, /完成部署检查/)
})

test('searches the full allowed document instead of only the first 200k characters', (t) => {
  const sandbox = temporaryDirectory(t)
  const root = createProject(sandbox, 'large-search-project')
  const largeState = `# State\n\n${'filler '.repeat(35_000)}\n\n## 尾部结论\n\n最终关键字-火花。\n`
  writeFile(path.join(root, 'docs', 'PROJECT_STATE.md'), largeState)

  const hits = searchProject(resolvedProject(root, 'large-search-project'), '最终关键字-火花')
  assert.equal(hits.length, 1)
  assert.equal(hits[0].heading, '尾部结论')
})

test('task counts are independent of the compact excerpt budget', (t) => {
  const sandbox = temporaryDirectory(t)
  const root = createProject(sandbox, 'large-task-project')
  const tasks = `# Tasks\n\n${Array.from({ length: 3_000 }, (_, index) => `- [ ] Task ${index}`).join('\n')}\n`
  writeFile(path.join(root, 'docs', 'TASKS.md'), tasks)

  const context = buildProjectContext(resolvedProject(root, 'large-task-project'), { maxChars: 1_500 })
  assert.equal(context.taskCounts.open, 3_000)
  assert.ok(formatProjectContext(context).length <= 1_500)
})

test('builds context from live Git state and current Markdown', (t) => {
  const sandbox = temporaryDirectory(t)
  const root = createProject(sandbox, 'live-project')
  writeFile(
    path.join(root, 'docs', 'TASKS.md'),
    '# Tasks\n\n- [ ] Ship live context.\n- [ ] 编写文档。\n- [x] Initialize Git.\n',
  )
  run('git', ['init', '-b', 'main'], { cwd: root })
  run('git', ['config', 'user.name', 'RepoPrimer Tests'], { cwd: root })
  run('git', ['config', 'user.email', 'tests@repoprimer.invalid'], { cwd: root })
  run('git', ['add', '.'], { cwd: root })
  run('git', ['commit', '-m', 'initial fixture'], { cwd: root })

  writeFile(
    path.join(root, 'docs', 'PROJECT_STATE.md'),
    '# Project State\n\n## Current\n\nLive focus changed after the commit.\n',
  )
  writeFile(path.join(root, 'notes.md'), 'untracked\n')

  const context = buildProjectContext(resolvedProject(root, 'live-project'))

  assert.equal(context.git.available, true)
  assert.equal(context.git.branch, 'main')
  assert.equal(context.git.dirtyCount, 2)
  assert.ok(context.git.changedFiles.includes('docs/PROJECT_STATE.md'))
  assert.ok(context.git.changedFiles.includes('notes.md'))
  assert.equal(context.git.lastCommit.subject, 'initial fixture')
  assert.deepEqual(context.taskCounts, { open: 2, done: 1 })
  assert.match(context.excerpts.state, /Live focus changed after the commit/)
  assert.match(context.excerpts.tasks, /Ship live context/)
  assert.doesNotMatch(context.excerpts.tasks, /Initialize Git/)
})

test('CLI init dry-run writes nothing and real init preserves existing files', (t) => {
  const sandbox = temporaryDirectory(t)
  const projectRoot = path.join(sandbox, 'cli-project')
  const registry = path.join(sandbox, 'registry', 'registry.json')
  const legacy = path.join(sandbox, 'legacy', 'registry.json')
  fs.mkdirSync(projectRoot)
  const env = childEnvironment({
    REPOPRIMER_REGISTRY: registry,
    PROJECT_BRAIN_REGISTRY: legacy,
    REPOPRIMER_ROOT: '',
    PROJECT_BRAIN_ROOT: '',
  })

  const dryRun = run(process.execPath, [cliPath, 'init', projectRoot, '--dry-run', '--json'], { env })
  const dryRunResult = JSON.parse(dryRun.stdout)
  assert.equal(dryRunResult.dryRun, true)
  assert.deepEqual(dryRunResult.existing, [])
  assert.equal(fs.existsSync(path.join(projectRoot, '.repoprimer.json')), false)
  assert.equal(fs.existsSync(path.join(projectRoot, 'docs')), false)
  assert.equal(fs.existsSync(registry), false)

  const sentinel = '# Hand-written state\n\nDo not replace this file.\n'
  writeFile(path.join(projectRoot, 'docs', 'PROJECT_STATE.md'), sentinel)
  const initialized = run(process.execPath, [cliPath, 'init', projectRoot, '--id', 'cli-project', '--json'], { env })
  const result = JSON.parse(initialized.stdout)

  assert.ok(result.existing.includes('docs/PROJECT_STATE.md'))
  assert.ok(result.created.includes('.repoprimer.json'))
  assert.ok(result.created.includes('docs/TASKS.md'))
  assert.equal(fs.readFileSync(path.join(projectRoot, 'docs', 'PROJECT_STATE.md'), 'utf8'), sentinel)
  assert.equal(JSON.parse(fs.readFileSync(registry, 'utf8')).projects[0].id, 'cli-project')

  const invalid = spawnSync(process.execPath, [cliPath, 'context', 'cli-project', '--max-chars', 'not-a-number'], {
    cwd: repositoryRoot,
    env,
    encoding: 'utf8',
    windowsHide: true,
  })
  assert.notEqual(invalid.status, 0)
  assert.match(invalid.stderr, /--max-chars must be an integer/)
})

test('stdio MCP server completes initialization, tools/list, and tools/call', async (t) => {
  const sandbox = temporaryDirectory(t)
  const root = createProject(sandbox, 'mcp-project')
  const registry = path.join(sandbox, 'registry.json')
  const legacy = path.join(sandbox, 'legacy-registry.json')
  writeJson(registry, {
    schemaVersion: 1,
    default: 'mcp-project',
    projects: [{ id: 'mcp-project', root }],
    discovery: { roots: [] },
  })

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cliPath, 'serve'],
    cwd: repositoryRoot,
    env: childEnvironment({
      REPOPRIMER_REGISTRY: registry,
      PROJECT_BRAIN_REGISTRY: legacy,
      REPOPRIMER_ROOT: '',
      PROJECT_BRAIN_ROOT: '',
    }),
    stderr: 'pipe',
  })
  let stderr = ''
  transport.stderr?.on('data', (chunk) => {
    stderr += chunk.toString()
  })
  const client = new Client({ name: 'repoprimer-test', version: '1.0.0' })

  try {
    await client.connect(transport)
    assert.equal(client.getServerVersion().name, 'repoprimer')

    const listed = await client.listTools()
    assert.deepEqual(
      listed.tools.map((tool) => tool.name).sort(),
      ['get_document', 'get_project_context', 'list_projects', 'search_project'],
    )
    for (const tool of listed.tools) {
      assert.equal(tool.annotations?.readOnlyHint, true)
      assert.equal(tool.annotations?.destructiveHint, false)
      assert.equal(tool.annotations?.idempotentHint, true)
      assert.equal(tool.annotations?.openWorldHint, false)
    }

    const called = await client.callTool({
      name: 'list_projects',
      arguments: { refresh: true, verbose: true },
    })
    assert.equal(called.isError, undefined, stderr)
    assert.equal(called.structuredContent.projects.length, 1)
    assert.equal(called.structuredContent.projects[0].id, 'mcp-project')
    assert.match(called.content[0].text, /mcp-project/)
  } finally {
    await client.close()
  }
})

test('uses English-first metadata with a Simplified Chinese README entry', () => {
  const english = fs.readFileSync(path.join(repositoryRoot, 'README.md'), 'utf8')
  const chinese = fs.readFileSync(path.join(repositoryRoot, 'README.zh-CN.md'), 'utf8')
  const packageJson = JSON.parse(fs.readFileSync(path.join(repositoryRoot, 'package.json'), 'utf8'))

  assert.match(english, /\*\*English\*\* · \[简体中文\]\(README\.zh-CN\.md\)/)
  assert.match(chinese, /\[English\]\(README\.md\) · \*\*简体中文\*\*/)
  assert.doesNotMatch(packageJson.description, /[\u4e00-\u9fff]/)
  assert.ok(packageJson.files.includes('README.zh-CN.md'))
})
