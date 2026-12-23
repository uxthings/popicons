// Only built-in modules in the OIDC-enabled publish job.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const registry = 'https://registry.npmjs.org'
const kinds = 'react react-native svg vue svelte angular js astro solid web-components jquery'.split(' ')
const mode = process.argv[2]
if (!['prepare','publish','plan'].includes(mode)) throw Error('Expected prepare, publish or plan')
// Catalog candidates are stable. A prerelease of the same version ranks below it.
function compare(candidate, registryVersion) {
  const match = /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(registryVersion)
  if (!match) throw Error('Invalid npm version: '+registryVersion)
  const parts = candidate.split('.').map(Number)
  for (let i=0; i<3; i++) {
    const difference = parts[i] - Number(match[i+1])
    if (difference) return difference
  }
  return match[4] ? 1 : 0
}
const versions = readdirSync(join(root,'catalog')).filter(f=>/^\d+\.\d+\.\d+\.json$/.test(f))
  .map(f=>f.slice(0,-5)).sort(compare)
const metadata = await Promise.all(kinds.map(async kind=>{
  const res = await fetch(registry+'/@popicons%2f'+kind,{signal:AbortSignal.timeout(30000)})
  if(!res.ok) throw Error(kind+' registry error '+res.status)
  return res.json()
}))
for (const version of versions) {
  const missing = kinds.filter((k,i)=>!metadata[i]?.versions[version])
  if (!missing.length && !(mode==='prepare' && version===versions.at(-1))) continue
  console.log(version,'missing:',missing.join(', ')||'none')
  if(mode==='plan') continue
  if(mode==='prepare') {
    execFileSync('bash',['scripts/frameworks/check.sh',version],{cwd:root,stdio:'inherit'})
    continue
  }
  const packs = join(root,'scripts/frameworks/out',version)
  for(const [i,kind] of kinds.entries()){
    const pkg = metadata[i]
    const file = join(packs,'popicons-'+kind+'-'+version+'.tgz')
    const hash = 'sha512-'+createHash('sha512').update(readFileSync(file)).digest('base64')
    if(pkg?.versions[version]){
      if(hash!==pkg.versions[version].dist.integrity) throw Error('Published tarball differs: '+kind+' '+version)
    } else if(pkg?.['dist-tags'].latest && compare(version,pkg['dist-tags'].latest)<=0) {
      throw Error('Refusing to overwrite newer version of '+kind)
    }
  }
  // All uploads start together. Wait for every result so a retry can skip successes.
  const {spawn} = await import('node:child_process')
  const results = await Promise.all(missing.map(kind=>new Promise(resolve=>{
    const child=spawn('npm',['publish',join(packs,'popicons-'+kind+'-'+version+'.tgz'),
      '--access','public','--ignore-scripts','--registry',registry,'--loglevel=warn'],{stdio:'inherit'})
    child.on('error',()=>resolve(kind))
    child.on('close',code=>resolve(code===0?null:kind))
  })))
  if(results.some(Boolean)) throw Error('Retry missing npm packages: '+results.filter(Boolean).join(', '))
}
