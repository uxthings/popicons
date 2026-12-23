import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { build } from 'esbuild'
import sharp from 'sharp'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { h } from 'vue'
import { renderToString as vue } from 'vue/server-renderer'
import { renderToString as solid } from 'solid-js/web'
import { compile } from 'svelte/compiler'
import { render } from 'svelte/server'
import { transform } from '@astrojs/compiler'
import { experimental_AstroContainer } from 'astro/container'
import * as ReactIcons from '@popicons/react'
import * as VueIcons from '@popicons/vue'
import * as SolidIcons from '@popicons/solid'
import { createIcon, createIcons } from '@popicons/js'
import { install } from '@popicons/jquery'
import { register } from '@popicons/web-components'

process.chdir(import.meta.dirname)
const read = path => readFileSync(path, 'utf8')
const dir = kind => 'node_modules/@popicons/' + kind + '/'
const kinds = readdirSync('node_modules/@popicons')
assert.equal(kinds.length, 11)
for (const kind of kinds) {
  const pkg = JSON.parse(read(dir(kind)+'package.json'))
  assert.equal(pkg.repository.url,'git+https://github.com/uxthings/popicons.git')
  assert.equal(pkg.bugs.url,'https://github.com/uxthings/popicons/issues')
  assert.equal(pkg.homepage, 'https://popicons.cc/'+kind+'/')
  assert.ok(pkg.keywords.includes('popicons'))
  const docs = read(dir(kind)+'README.md')
  assert.ok(docs.includes(pkg.homepage) && docs.includes('npm i '+pkg.name))
  assert.equal(pkg.version, process.argv[2])
  assert.equal(pkg.name, '@popicons/'+kind)
  for (const file of [pkg.main, pkg.types, pkg.jsdelivr].filter(Boolean)) assert.ok(read(dir(kind)+file))
}
const {icons} = JSON.parse(read(dir('svg')+'catalog.json'))
const reactPackage = JSON.parse(read(dir('react')+'package.json'))
const reactModule = await import('./'+dir('react')+reactPackage.module)
const pathData = html => Array.from(JSDOM.fragment(html).querySelectorAll('path'), path => path.getAttribute('d'))
const dom = new JSDOM('<body></body>', {runScripts:'outside-only'})
const w = dom.window
for (const k of ['window','document','HTMLElement','customElements','Node','Element','SVGElement']) globalThis[k]=w[k]
const $ = (await import('jquery')).default
install($)
register()
register()
await import('@angular/compiler')
const { createComponent, provideZonelessChangeDetection } = await import('@angular/core')
const { createApplication } = await import('@angular/platform-browser')
const app = await createApplication({providers:[provideZonelessChangeDetection()]})
const AngularIcons = await import('@popicons/angular')
const astro = await experimental_AstroContainer.create()
const native = await build({absWorkingDir:process.cwd(),entryPoints:[dir('react-native')+'popicons.mjs'],bundle:true,format:'esm',external:['react'],write:false,plugins:[{
  name:'native-boundary',setup(b){
    b.onResolve({filter:/^react-native-svg$/},()=>({path:'svg',namespace:'native'}))
    b.onLoad({filter:/.*/,namespace:'native'},()=>({contents:read(dir('react-native')+'popicons.mjs').split('\n')[1].split('{')[1].split('}')[0].split(',').map(x=>x.trim()).map(x=>'export const '+x+'="'+x.toLowerCase()+'"').join('\n')}))
  }
}]})
writeFileSync('native.mjs',native.outputFiles[0].text)
const NativeIcons = await import('./native.mjs')

// Issue #9 had paths, but gaps in the ATM slot. Check the rendered silhouette.
for (const [kind, lib] of [['React', ReactIcons], ['React Native', NativeIcons]]) {
  // Sample the 20 × 20 viewBox at 4× to avoid antialiasing at the edges.
  const scale = 4
  const size = 20 * scale
  const svg = renderToStaticMarkup(createElement(lib.PopiconsWithdrawalSolid, {width:size, height:size}))
  const alpha = await sharp(Buffer.from(svg)).ensureAlpha().extractChannel('alpha').raw().toBuffer()
  const filled = (x, y) => alpha[y * scale * size + x * scale] > 127
  for (let x = 3; x <= 17; x += 1 / scale) {
    assert.ok(filled(x, 1.75), `${kind} Withdrawal Solid has a gap in the slot at x=${x}`)
  }
  assert.ok(filled(2, 4) && filled(18, 4) && !filled(10, 3), `${kind} Withdrawal Solid slot is malformed`)
  assert.ok(filled(10, 17) && !filled(10, 10), `${kind} Withdrawal Solid needs a card and arrow cutout`)
}

const variants = ['line','solid','duotone']
const count = icons.length*variants.length
const components = [ReactIcons,NativeIcons,VueIcons,SolidIcons,AngularIcons]
for (const lib of components) assert.equal(Object.keys(lib).filter(k=>k.startsWith('Popicons')).length,count)
for (const kind of ['astro','svelte']) assert.equal(readdirSync(dir(kind)+'icons').length,count)
const title = s => s.replace(/(^|-)([a-z0-9])/g,(_,p,c)=>c.toUpperCase())
const names = new Set()
for (const {slug} of icons) for (const style of variants) {
  const name = 'Popicons'+title(slug)+title(style)
  const key = slug+'-'+style
  names.add(name)
  for(const lib of components) assert.equal(typeof lib[name],'function',name)
  const source = read(dir('svg')+style+'/'+slug+'.svg')
  assert.ok(source.includes('<svg'))
  const expectedPaths = pathData(source)
  // Issue #8 shipped only the filament. Check the source as well as both React builds.
  if (key === 'bulb-line') assert.ok(expectedPaths.length >= 3, 'Bulb Line needs its base, outline and filament')
  for (const [entry, lib] of [['main', ReactIcons], ['module', reactModule]]) {
    const markup = renderToStaticMarkup(createElement(lib[name]))
    assert.deepEqual(pathData(markup), expectedPaths, `React ${entry} ${name} paths differ from ${key}.svg`)
  }
  assert.ok(createIcon(key).childElementCount)
  if (!['home','rocket','face-smile'].includes(slug)) continue
  function verify(kind, html) {
    const svg = JSDOM.fragment(html).querySelector('svg')
    assert.ok(svg?.querySelector('path,circle,ellipse'),kind+' '+name+' '+html.slice(0,160))
    assert.equal(svg.getAttribute('width'),'24',kind)
    assert.equal(svg.getAttribute('height'),'24',kind)
  }
  for(const lib of [ReactIcons, NativeIcons]) verify('react',renderToStaticMarkup(createElement(lib[name],{width:24,height:24})))
  verify('vue',await vue(h(VueIcons[name],{size:24})))
  verify('solid',solid(()=>SolidIcons[name]({size:24})))
  const ref = createComponent(AngularIcons[name],{environmentInjector:app.injector})
  ref.setInput('size',24)
  ref.changeDetectorRef.detectChanges()
  verify('angular',ref.location.nativeElement.innerHTML)
  ref.destroy()
  const src = kind=>read(dir(kind)+'icons/'+name+'.'+kind)
  writeFileSync(name+'.mjs',compile(src('svelte'),{generate:'server'}).js.code)
  verify('svelte',render((await import('./'+name+'.mjs')).default,{props:{size:24}}).body)
  const result = await transform(src('astro'),{internalURL:'astro/compiler-runtime',resolvePath:async id=>id})
  writeFileSync(name+'.astro.mjs',result.code)
  verify('astro',await astro.renderToString((await import('./'+name+'.astro.mjs')).default,{props:{size:24}}))
  document.body.innerHTML='<i data-size="24" data-popicons="'+key+'"></i>'
  createIcons()
  verify('js',document.body.innerHTML)
  const el=document.createElement('pop-icon')
  el.setAttribute('size','24')
  el.setAttribute('name',key)
  verify('web-components',el.shadowRoot.innerHTML)
  verify('jquery',$('<span>').popicons(key,{size:24}).html())
}
app.destroy()
for (const kind of ['svelte','astro']) {
  const barrel = read(dir(kind)+'index.js')
  for(const name of names) assert.ok(barrel.includes('as '+name+' } from "./icons/'+name+'.'+kind+'"'))
}
w.jQuery=$
for(const kind of ['js','jquery','web-components']) w.eval(read(dir(kind)+'browser.js'))
assert.equal(w.popicons.createIcon('home-line').localName,'svg')
assert.throws(()=>createIcon('__proto__'))
console.log('Passed 11 packages, '+count+' variants, 9 render cases per adapter. Native SVG host components simulated.')
