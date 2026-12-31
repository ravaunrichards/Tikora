import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('shared mobile shell keeps the main canvas full width', async () => {
  const css = await read('../src/responsive-shell.css')
  assert.match(css, /Final mobile viewport contract/)
  assert.match(css, /\.app-frame,\s*\.app-frame > \.app-main\s*\{[^}]*width:\s*100%\s*!important/s)
  assert.match(css, /\.app-frame:not\(\.tikora-feature-fullscreen\) > \.app-main > \.main-content\s*\{[^}]*width:\s*100%\s*!important/s)
  assert.match(css, /position:\s*fixed\s*!important/)
  assert.match(css, /width:\s*min\(320px, 86vw\)\s*!important/)
})

test('legacy fixed-width mobile sidebar cannot reserve a content column', async () => {
  const css = await read('../src/responsive-shell.css')
  const finalContract = css.slice(css.indexOf('Final mobile viewport contract'))
  assert.match(finalContract, /margin-left:\s*0\s*!important/)
  assert.match(finalContract, /max-width:\s*100%\s*!important/)
})

test('standalone Administrator Centre declares a mobile viewport and full-width shell', async () => {
  const html = await read('../administrator-portal/index.html')
  const css = await read('../administrator-portal/src/style.css')
  assert.match(html, /name="viewport"[^>]*viewport-fit=cover/)
  assert.match(css, /\.app-shell\s*\{[^}]*width:\s*100%/s)
  assert.match(css, /@media\s*\(max-width:\s*760px\)/)
  assert.match(css, /\.app-shell > \.main-area\s*\{[^}]*width:\s*100%/s)
})

test('administrator tables retain intentional local horizontal scrolling', async () => {
  const css = await read('../administrator-portal/src/style.css')
  assert.match(css, /\.app-shell \.table-wrap\s*\{[^}]*overflow-x:\s*auto/s)
})


test('immersive feature workspaces are not forced into the standard mobile shell layout', async () => {
  const css = await read('../src/responsive-shell.css')
  const finalContract = css.slice(css.indexOf('Final mobile viewport contract'))
  assert.match(finalContract, /\\.app-frame:not\\(\\.tikora-feature-fullscreen\\) > \\.app-main\\s*\\{[^}]*display:\\s*flex/s)
  assert.match(finalContract, /\\.app-frame:not\\(\\.tikora-feature-fullscreen\\) > \\.app-main > \\.main-content/)
})
