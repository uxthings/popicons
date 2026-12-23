// Exercise the real release planner with fake registry data and an isolated npm executable.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { realpathSync, mkdtempSync, writeFileSync, readFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

test('partial uploads resume safely and conflicting tarballs stop every upload', t=>{
  const root=mkdtempSync(join(realpathSync(tmpdir()),'popicons-retry-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const dir=join(root,'scripts/frameworks')
  const packs=join(dir,'out/0.0.29')
  mkdirSync(packs,{recursive:true})
  mkdirSync(join(root,'catalog'))
  writeFileSync(join(root,'catalog/0.0.29.json'),'{}')
  copyFileSync(new URL('release.mjs',import.meta.url),join(dir,'release.mjs'))
  const kinds='react react-native svg vue angular js jquery web-components solid astro svelte'.split(' ')
  for(const kind of kinds) writeFileSync(join(packs,'popicons-'+kind+'-0.0.29.tgz'),'fixture')
  const integrity='sha512-'+createHash('sha512').update('fixture').digest('base64')
  writeFileSync(join(root,'mock.mjs'),`
    globalThis.fetch=async url=>({ok:true,json:async()=>({
      versions:url.endsWith('vue')||url.endsWith('solid')?{}:{'0.0.29':{dist:{integrity:'${integrity}'}}},
      'dist-tags':{latest:process.env.LATEST || '0.0.29-rc.0'}
    })})
  `)
  writeFileSync(join(root,'npm'),'#!/bin/sh\necho "$2" >> uploads\n',{mode:0o755})
  const run=(latest)=>spawnSync(process.execPath,['--import','./mock.mjs',join(dir,'release.mjs'),'publish'],
    {cwd:root,env:{PATH:root,LATEST:latest},encoding:'utf8'})
  assert.match(run('0.0.30-rc.0').stderr,/Refusing to overwrite/)
  assert.match(run('0.0.29').stderr,/Refusing to overwrite/)
  const result=run()
  assert.equal(result.status,0,result.stderr)
  const uploads=()=>readFileSync(join(root,'uploads'),'utf8').trim().split('\n').sort()
  assert.deepEqual(uploads(),['solid','vue'].map(k=>join(packs,'popicons-'+k+'-0.0.29.tgz')))
  writeFileSync(join(packs,'popicons-svg-0.0.29.tgz'),'changed')
  assert.match(run().stderr,/Published tarball differs/)
  assert.equal(uploads().length,2)
})
