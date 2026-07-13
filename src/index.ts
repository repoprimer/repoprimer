export { buildProjectContext, formatProjectContext } from './core/context.js'
export { listDocumentMeta, readDocument, splitMarkdown } from './core/documents.js'
export { getGitStatus } from './core/git.js'
export {
  addRegistryProject,
  loadProjectIndex,
  migrateLegacyRegistry,
  removeRegistryProject,
  resolveProject,
} from './core/registry.js'
export { searchProject, searchProjects } from './core/search.js'
export { createRepoPrimerServer, serveStdio } from './mcp/server.js'
export type * from './core/types.js'
