// Next.js names the prefetch data of dynamic routes like `__next.tours.$d$slug.__PAGE__.txt`.
// Cloudflare's asset server redirects `$` to `%24` and browsers turn it back into `$`,
// so the request loops. Rename those files to use `_`; worker/index.ts maps requests to them.
import { readdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

let count = 0
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (name.includes('$')) {
      renameSync(path, join(dir, name.replaceAll('$', '_')))
      count++
    }
  }
}
walk('out')
console.log(`Renamed ${count} file(s) containing "$".`)
