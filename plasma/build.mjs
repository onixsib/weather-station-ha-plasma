// npm run build:plasma creates a self-contained .plasmoid archive in dist/.
import { build } from 'esbuild'
import { cp, mkdir, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const path = name => fileURLToPath(new URL(name,import.meta.url))
const output = path('../dist/plasma')
const archive = path('../dist/weather-station.plasmoid')
await mkdir(output,{recursive:true})
await cp(path('package'),output,{recursive:true})
await build({
  entryPoints:[path('client.mjs')],platform:'node',target:'node22',bundle:true,
  format:'esm',outfile:path('../dist/plasma/contents/code/client.mjs')
})
await rm(archive,{force:true})
execFileSync('zip',['-q','-r',archive,'metadata.json','contents'],{cwd:output})
