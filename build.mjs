// Run node build.mjs to generate an offline Classic preview in dist/.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { classic } from './src/classic.mjs'
const path = name => new URL(name, import.meta.url)
const json = async name => JSON.parse(await readFile(path(name), 'utf8'))
const theme = await json('skins/classic/theme.json')
const data = await json('fixtures/classic.json')
const html = `<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Метеостанция · Classic · Демонстрация</title>
<style>
*{box-sizing:border-box}
body{margin:0;display:grid;place-items:center;min-height:100svh;background:#010204}
main{width:min(98vw,176svh);padding:1.6%;background:radial-gradient(ellipse at 50% 35%,#0a141b,${theme.background} 75%);border-radius:3vw;box-shadow:inset 0 0 0 1px #15212b}
svg{display:block;width:100%;height:auto}
@media (max-aspect-ratio: 1/1){
  main{width:min(99vw,55svh);padding:1%}
  .day2,.day3{transform:translate(-600px,286px)}
  .outside{transform:translate(0,568px)}
  .clock{transform:translate(0,898px)}
  .inside{transform:translate(300px,898px)}
}
</style>
<main>${classic(data, theme)}</main>
<script>
const portrait = matchMedia('(max-aspect-ratio: 1/1)')
function layout() {
  document.querySelector('svg').setAttribute('viewBox',portrait.matches ? '0 0 600 1240' : '0 0 1200 644')
}
portrait.addEventListener('change', layout)
layout()
</script>
</html>`
await mkdir(path('dist'), {recursive:true})
await writeFile(path('dist/classic.html'), html)
