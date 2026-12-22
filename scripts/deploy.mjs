// Publishes dist/ to the gh-pages branch, which GitHub Pages serves.
// Run through `npm run deploy`, which tests and builds first.
// It uses its own git index, so your working files, staged changes and branch are untouched.
import { execFileSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

if (!existsSync('dist/index.html')) throw new Error('No build found. Run "npm run deploy".')

const index = join(tmpdir(), `plain-bond-deploy-${process.pid}`)
const git = (args, env = {}) =>
  execFileSync('git', args, { encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }).trim()

try {
  const env = { GIT_INDEX_FILE: index }
  git(['--work-tree=dist', 'add', '--all', '--force', '.'], env)
  const tree = git(['write-tree'], env)
  const live = git(['ls-remote', 'origin', 'refs/heads/gh-pages']).split(/\s/)[0]
  if (live) git(['fetch', '--quiet', 'origin', 'gh-pages'])
  const source = git(['rev-parse', '--short', 'HEAD'])
  const commit = git(['commit-tree', tree, ...(live ? ['-p', live] : []), '-m', `Publish ${source}`])
  git(['push', '--quiet', 'origin', `${commit}:refs/heads/gh-pages`])
  console.log(`Published ${source} to gh-pages. The site updates in a minute or two.`)
} finally {
  rmSync(index, { force: true })
}
