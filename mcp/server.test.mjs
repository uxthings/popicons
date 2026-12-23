import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

async function connect(t, ...args) {
  const client = new Client({name:'test',version:'1'})
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:[fileURLToPath(new URL('server.mjs',import.meta.url)), ...args]}))
  t.after(() => client.close())
  return client
}
test('read-only search, preview and examples',async t => {
  const client = await connect(t)
  assert.deepEqual((await client.listTools()).tools.map(x=>x.name).sort(),['get_icon','search_icons'])
  const result = await client.callTool({name:'search_icons',arguments:{query:'residence',limit:1}})
  assert.equal(JSON.parse(result.content[0].text).results[0].slug,'home')
  for (const framework of 'vue angular react react-native astro solid svelte jquery web-components js svg'.split(' ')) {
    for (const style of ['line','solid','duotone']) {
      const {content} = await client.callTool({name:'get_icon',arguments:{slug:'home',framework,style}})
      assert.equal(content[0].data?.slice(0,8),'iVBORw0K')
      assert.ok(content[1].text.startsWith('npm i @popicons/'+framework))
      assert.ok(content[2].text.startsWith('<svg'))
    }
  }
})
test('export is opt-in and exclusive',async t => {
  const dir = await mkdtemp(join(tmpdir(),'popicons-'))
  t.after(()=>rm(dir,{recursive:true}))
  const client = await connect(t,'--output-dir',dir)
  const save = slug => client.callTool({name:'save_svg',arguments:{slug}})
  assert.ok(!(await save('home')).isError)
  assert.match(await readFile(join(dir,'home-line.svg'),'utf8'),/^<svg/)
  for(const name of ['home','../escape','unknown-icon-99']) assert.ok((await save(name)).isError)
})
