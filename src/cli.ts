#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

import { buildProjectContext, formatProjectContext } from './core/context.js'
import {
  addRegistryProject,
  legacyRegistryPath,
  loadProjectIndex,
  migrateLegacyRegistry,
  newRegistryPath,
  removeRegistryProject,
  resolveProject,
} from './core/registry.js'
import { scaffoldProject } from './core/scaffold.js'
import { serveStdio } from './mcp/server.js'
import { VERSION } from './version.js'

const HELP = `RepoPrimer ${VERSION}

Fresh project context for every coding agent.

Usage:
  repoprimer init [path] [--id <id>] [--label <label>] [--default] [--dry-run]
  repoprimer add <path> [--id <id>] [--label <label>] [--default]
  repoprimer remove <id>
  repoprimer list [--refresh] [--json]
  repoprimer context [id] [--detail compact|standard] [--max-chars <n>] [--json]
  repoprimer doctor [--json]
  repoprimer migrate [--dry-run]
  repoprimer serve
  repoprimer version
`

function flag(args: string[], name: string): boolean {
  return args.includes(`--${name}`)
}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(`--${name}`)
  if (index < 0) return undefined
  const value = args[index + 1]
  if (!value || value.startsWith('--')) throw new Error(`--${name} requires a value`)
  return value
}

function assertFlags(args: string[], allowed: string[]): void {
  const accepted = new Set(allowed.map((name) => `--${name}`))
  for (const value of args.filter((argument) => argument.startsWith('--'))) {
    if (!accepted.has(value)) throw new Error(`Unknown option for this command: ${value}`)
  }
}

function integerOption(args: string[], name: string, minimum: number, maximum: number): number | undefined {
  const value = option(args, name)
  if (value === undefined) return undefined
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`--${name} must be an integer from ${minimum} to ${maximum}`)
  }
  return parsed
}

function positional(args: string[]): string[] {
  const result: string[] = []
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index]
    if (!value) continue
    if (value.startsWith('--')) {
      if (!['--default', '--dry-run', '--refresh', '--json'].includes(value)) index += 1
      continue
    }
    result.push(value)
  }
  return result
}

function output(value: unknown, json: boolean): void {
  if (json) console.log(JSON.stringify(value, null, 2))
  else console.log(String(value))
}

async function main(): Promise<void> {
  const [command = 'help', ...args] = process.argv.slice(2)
  const json = flag(args, 'json')

  switch (command) {
    case 'help':
    case '--help':
    case '-h':
      console.log(HELP)
      return

    case 'version':
    case '--version':
    case '-v':
      console.log(VERSION)
      return

    case 'serve':
      await serveStdio()
      return

    case 'init': {
      assertFlags(args, ['id', 'label', 'default', 'dry-run', 'json'])
      const root = path.resolve(positional(args)[0] || process.cwd())
      const dryRun = flag(args, 'dry-run')
      const id = option(args, 'id')
      const label = option(args, 'label')
      const scaffold = scaffoldProject(root, {
        ...(id ? { id } : {}),
        ...(label ? { label } : {}),
        dryRun,
      })
      if (!dryRun) {
        addRegistryProject(root, {
          id: scaffold.id,
          label: scaffold.label,
          makeDefault: flag(args, 'default'),
        })
      }
      output(
        json
          ? scaffold
          : `${dryRun ? 'Would initialize' : 'Initialized'} ${scaffold.label} (${scaffold.id})\nCreated: ${scaffold.created.join(', ') || '(none)'}\nPreserved: ${scaffold.existing.join(', ') || '(none)'}`,
        json,
      )
      return
    }

    case 'add': {
      assertFlags(args, ['id', 'label', 'default', 'json'])
      const rootValue = positional(args)[0]
      if (!rootValue) throw new Error('Usage: repoprimer add <path>')
      const id = option(args, 'id')
      const label = option(args, 'label')
      const result = addRegistryProject(path.resolve(rootValue), {
        ...(id ? { id } : {}),
        ...(label ? { label } : {}),
        makeDefault: flag(args, 'default'),
      })
      output(json ? result.project : `Registered ${result.project.id}: ${result.project.root}`, json)
      return
    }

    case 'remove': {
      assertFlags(args, ['json'])
      const id = positional(args)[0]
      if (!id) throw new Error('Usage: repoprimer remove <id>')
      const result = removeRegistryProject(id)
      output(json ? result : result.removed ? `Removed ${id} from the registry.` : `Project not found: ${id}`, json)
      return
    }

    case 'list': {
      assertFlags(args, ['refresh', 'json'])
      const index = loadProjectIndex({ refresh: flag(args, 'refresh') })
      if (json) {
        output(index, true)
      } else {
        console.log(`Registry: ${index.registryPath}${index.legacyRegistry ? ' (legacy compatibility)' : ''}`)
        for (const project of index.projects) {
          console.log(`- ${project.id}${project.isDefault ? ' ← default' : ''} · ${project.label} · ${project.root}`)
        }
        for (const warning of index.warnings) console.error(`warning: ${warning}`)
      }
      return
    }

    case 'context': {
      assertFlags(args, ['detail', 'max-chars', 'json'])
      const id = positional(args)[0]
      const detailValue = option(args, 'detail')
      if (detailValue && detailValue !== 'compact' && detailValue !== 'standard') {
        throw new Error('--detail must be compact or standard')
      }
      const detail: 'compact' | 'standard' | undefined =
        detailValue === 'compact' || detailValue === 'standard' ? detailValue : undefined
      const maxChars = integerOption(args, 'max-chars', 1_500, 50_000)
      const index = loadProjectIndex()
      const project = resolveProject(index, id)
      const context = buildProjectContext(project, {
        ...(detail ? { detail } : {}),
        ...(maxChars ? { maxChars } : {}),
      })
      output(json ? context : formatProjectContext(context), json)
      return
    }

    case 'doctor': {
      assertFlags(args, ['json'])
      const index = loadProjectIndex({ refresh: true })
      const gitCheck = spawnSync('git', ['--version'], { encoding: 'utf8', windowsHide: true, timeout: 5_000 })
      const checks = {
        node: process.version,
        nodeSupported: Number(process.versions.node.split('.')[0]) >= 22,
        gitAvailable: gitCheck.status === 0,
        activeRegistry: index.registryPath,
        preferredRegistry: newRegistryPath(),
        legacyRegistry: legacyRegistryPath(),
        preferredRegistryExists: fs.existsSync(newRegistryPath()),
        projects: index.projects.length,
        warnings: index.warnings,
      }
      output(json ? checks : Object.entries(checks).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join('; ') || '(none)' : value}`).join('\n'), json)
      return
    }

    case 'migrate': {
      assertFlags(args, ['dry-run', 'json'])
      const result = migrateLegacyRegistry({ dryRun: flag(args, 'dry-run') })
      output(json ? result : result.migrated ? `Migrated ${result.source} → ${result.destination}` : `No migration performed. Destination: ${result.destination}`, json)
      return
    }

    default:
      throw new Error(`Unknown command: ${command}\n\n${HELP}`)
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
