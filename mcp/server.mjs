import { readdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { Resvg } from '@resvg/resvg-js'
import { z } from 'zod'

const dir = new URL('../catalog/', import.meta.url)
const file = (await readdir(dir)).filter(f => /^\d+\.\d+\.\d+\.json$/.test(f))
  .sort((a,b) => a.localeCompare(b,'en',{numeric:true})).at(-1)
const {version, icons} = JSON.parse(await readFile(new URL(file, dir), 'utf8'))
const searchable = icons.filter(icon => !('replacement' in icon))
const byName = new Map(icons.map(icon => [icon.slug, icon]))
const server = new McpServer({name:'popicons', version:'0.1.0'})
const readonly = {readOnlyHint:true, openWorldHint:false}
const plain = text => ({type:'text', text})
const fields = {
  slug:z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(90).refine(s => byName.has(s),'Unknown icon. Use search_icons first.'),
  style:z.enum(['line','solid','duotone']).default('line')
}
const packages = ['react','react-native','vue','angular','svelte','astro','solid','js','jquery','web-components','svg']

server.registerTool('search_icons', {
  description:'Search the local popicons catalog by name, category or keyword.',
  inputSchema:{query:z.string().trim().min(1).max(100), limit:z.number().int().min(1).max(30).default(8)},
  annotations:readonly
}, ({query,limit}) => {
  const q = query.toLowerCase().replace(/\s+/g,'-')
  const results = searchable.map(({slug,category,tags}) => {
    const terms = [slug,category,...tags].join(' ').toLowerCase()
    const rank = slug === q ? 4 : tags.includes(q) ? 3 : slug.startsWith(q) ? 2 :
      q.split('-').filter(Boolean).every(w => terms.includes(w)) ? 1 : 0
    return {slug,category,rank}
  }).filter(i => i.rank).sort((a,b) => b.rank-a.rank).slice(0,limit)
    .map(({slug,category}) => ({slug,category,url:'https://popicons.cc/icons/'+slug+'/'}))
  return {content:[plain(JSON.stringify({version,results}))]}
})

function example(kind,slug,style) {
  const key = slug+'-'+style
  const name = 'Popicons'+key.split('-').map(w => w[0].toUpperCase()+w.slice(1)).join('')
  const pkg = '@popicons/'+kind
  const dep = {'react-native':' react-native-svg',jquery:' jquery'}[kind] || ''
  const imp = "import { "+name+" } from '"+pkg+"'"
  const tag = '<'+name+' />'
  const code = {
    vue:'<script setup>\n'+imp+'\n</script>\n<template>'+tag+'</template>',
    svelte:'<script>\n'+imp+'\n</script>\n'+tag,
    astro:'---\n'+imp+'\n---\n'+tag,
    angular:"import { Component } from '@angular/core'\n"+imp+"\n@Component({selector:'app-example', imports:["+name+"], template:'<popicons-"+key+" />'})\nexport class Example {}",
    js:"import { createIcon } from '@popicons/js'\ndocument.body.append(createIcon('"+key+"'))",
    jquery:"import $ from 'jquery'\nimport { install } from '@popicons/jquery'\ninstall($)\n$('<span>').appendTo('body').popicons('"+key+"')",
    'web-components':"import { register } from '@popicons/web-components'\nregister()\nconst icon = document.createElement('pop-icon')\nicon.setAttribute('name', '"+key+"')\ndocument.body.append(icon)",
    svg:"import url from '@popicons/svg/"+style+"/"+slug+".svg'"
  }[kind] || imp+'\nexport function Icon() { return '+tag+' }'
  return ['npm i '+pkg+dep,code,'https://popicons.cc/icons/'+slug+'/?package='+kind+'&style='+style].join('\n\n')
}

server.registerTool('get_icon', {
  description:'Preview one icon as PNG and get its original SVG, official npm command and usage example.',
  inputSchema:{...fields, framework:z.enum(packages).default('svg')}, annotations:readonly
}, ({slug,style,framework}) => {
  const svg = byName.get(slug).styles[style]
  const png = new Resvg(svg.replaceAll('currentColor','#201f29'), {
    fitTo:{mode:'width',value:160},background:'white',font:{loadSystemFonts:false}
  }).render().asPng()
  return {content:[{type:'image',mimeType:'image/png',data:png.toString('base64')},
    plain(example(framework,slug,style)),plain(svg)]}
})

const args = process.argv.slice(2)
if (args.length) {
  if (args.length !== 2 || args[0] !== '--output-dir' || !isAbsolute(args[1]))
    throw new Error('Expected --output-dir /absolute/path/to/existing/icons')
  const dest = await realpath(args[1])
  server.registerTool('save_svg', {
    description:'Create one SVG in the configured project directory. Never overwrites an existing file.',
    inputSchema:fields, annotations:{readOnlyHint:false, destructiveHint:false, openWorldHint:false}
  }, async ({slug,style}) => {
    const filename = slug+'-'+style+'.svg'
    await writeFile(join(dest,filename),byName.get(slug).styles[style],{flag:'wx'})
    return {content:[plain('Created '+filename)]}
  })
}
await server.connect(new StdioServerTransport())
