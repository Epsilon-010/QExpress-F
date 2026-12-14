// Shared API types.
//   npm run api        copy ../QBackend/openapi.json and regenerate src/shared/api/schema.d.ts
//   npm run api:check  fail when the committed types do not match openapi/openapi.json (what CI runs)
import { execSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SCHEMA = 'openapi/openapi.json'
const TYPES = 'src/shared/api/schema.d.ts'
const BACKEND_SCHEMA = '../QBackend/openapi.json'
// openapi-typescript needs TypeScript 5; the project compiles with TypeScript 7, so it runs isolated.
const GENERATOR = ['-y', '-p', 'typescript@5.9.3', '-p', 'openapi-typescript@7.13.0', 'openapi-typescript']

// npx is a .cmd on Windows, so it needs a shell; every argument is quoted because temp paths may contain spaces.
function generate(output) {
  const args = [...GENERATOR, SCHEMA, '-o', output].map((part) => JSON.stringify(part))
  const command = `npx ${args.join(' ')}`
  execSync(command, { stdio: 'inherit' })
}

const normalized = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n')

if (process.argv[2] === 'check') {
  const directory = mkdtempSync(join(tmpdir(), 'qexpress-api-'))
  const fresh = join(directory, 'schema.d.ts')
  try {
    generate(fresh)
    if (normalized(fresh) !== normalized(TYPES)) {
      console.error(`${TYPES} is stale: run "npm run api" and commit the result`)
      process.exit(1)
    }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
} else {
  if (!existsSync(BACKEND_SCHEMA)) {
    console.error(
      `${BACKEND_SCHEMA} not found: run this next to the QBackend repo, after its "quality.py api"`,
    )
    process.exit(1)
  }
  copyFileSync(BACKEND_SCHEMA, SCHEMA)
  generate(TYPES)
}
