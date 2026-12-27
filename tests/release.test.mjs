import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { publish } from '../build/PublishRelease.mjs'

const apk = Buffer.from('apk')
const apkDigest = createHash('sha256').update(apk).digest('hex')
const sha = 'a'.repeat(40)
const zip = Buffer.from('abc')
const digest = createHash('sha256').update(zip).digest('hex')

function fixture({version = '1.9.0', previous = '1.8.0', head = sha, remoteApk = apkDigest, remoteDigest = digest} = {}) {
  const tag = 'desktop-' + version
  const name = `LANcade-${version}-Desktop.zip`
  const writes = []
  let latest = {tag_name: 'desktop-' + previous, draft: false, prerelease: false}
  let draft, asset, windows, android, inspected = false
  async function api(path, method = 'GET', body) {
    if (method !== 'GET') writes.push(method + ' ' + path)
    switch (method + ' ' + path) {
      case 'GET git/ref/heads/main': return {object: {sha: head}}
      case 'GET releases/latest': return latest
      case 'GET git/ref/tags/' + tag: return null
      case 'GET releases?per_page=100': return []
      case 'POST releases':
        assert.equal(body.tag_name, tag)
        assert.equal(body.target_commitish, sha)
        assert.equal(body.draft, true)
        draft = {id: 123, author: {login: 'github-actions[bot]'}, assets: [], ...body}
        return draft
      case 'POST releases/123/assets?name=' + name:
        assert.equal(draft.draft, true)
        assert.deepEqual(body, zip)
        asset = {id: 456, state: 'uploaded', name, size: zip.length, digest: 'sha256:' + remoteDigest}
        return asset
      case 'POST releases/123/assets?name=Windows-' + name:
        assert.deepEqual(body,zip)
        windows={name:'Windows-'+name,size:zip.length,state:'uploaded',digest:'sha256:'+digest}
        return windows
      case 'POST releases/123/assets?name=LANcade-'+version+'-Android.apk':
        assert.equal(draft.draft,true)
        assert.deepEqual(body,apk)
        android={name:'LANcade-'+version+'-Android.apk',size:apk.length,state:'uploaded',digest:'sha256:'+remoteApk}
        return android
      case 'GET releases/123':
        inspected = Boolean(asset && android)
        return {...draft, assets: [asset,windows,android]}
      case 'PATCH releases/123':
        assert.ok(inspected, 'Fetch the uploaded ZIP metadata before publishing')
        assert.equal(body.draft, false)
        latest = {...draft, assets: [asset,windows,android], ...body}
        return latest
      default: assert.fail(`Unexpected request: ${method} ${path}`)
    }
  }
  return {input: {version, sha, zip, digest, full:zip, fullDigest:digest, apk, apkDigest, api}, writes, latest: () => latest}
}

test('An already published version does not write to GitHub', async () => {
  const {input, writes} = fixture({previous: '1.9.0'})
  await publish(input)
  assert.deepEqual(writes, [])
})

test('A downgrade is rejected without modifying releases', async () => {
  const {input, writes} = fixture({previous: '1.10.0'})
  await assert.rejects(publish(input))
  assert.deepEqual(writes, [])
})

test('A superseded main commit does not publish', async () => {
  const {input, writes} = fixture({head: 'b'.repeat(40)})
  await publish(input)
  assert.deepEqual(writes, [])
})

test('1.10.0 follows 1.9.0 and goes live only after checking the uploaded ZIP', async () => {
  const {input, writes, latest} = fixture({version: '1.10.0', previous: '1.9.0'})
  await publish(input)
  assert.deepEqual(writes, [
    'POST releases', 'POST releases/123/assets?name=LANcade-1.10.0-Desktop.zip', 'POST releases/123/assets?name=Windows-LANcade-1.10.0-Desktop.zip', 'POST releases/123/assets?name=LANcade-1.10.0-Android.apk', 'PATCH releases/123'
  ])
  assert.equal(latest().tag_name, 'desktop-1.10.0')
  assert.equal(latest().draft, false)
})

test('An incorrect GitHub digest prevents publication', async () => {
  const {input, writes} = fixture({remoteDigest: '0'.repeat(64)})
  await assert.rejects(publish(input))
  assert.deepEqual(writes, ['POST releases', 'POST releases/123/assets?name=LANcade-1.9.0-Desktop.zip', 'POST releases/123/assets?name=Windows-LANcade-1.9.0-Desktop.zip','POST releases/123/assets?name=LANcade-1.9.0-Android.apk'])
})

test('release notes match the published version and include the actual Windows package', async () => {
  const current = fixture({version: '1.17.0', previous: '1.16.0'})
  await publish(current.input)
  const notes = current.latest().body
  for (const text of ['LANcade-1.17.0-Desktop.zip', 'Gib ihm Tauziehen', 'Deutsch und Englisch', 'Bereit', 'Dagestan Octagon'])
    assert.ok(notes.includes(text), text)
  const later = fixture({version: '1.17.1', previous: '1.17.0'})
  await publish(later.input)
  assert.ok(later.latest().body.includes('LANcade-1.17.1-Desktop.zip'))
  assert.ok(!later.latest().body.includes('Gib ihm Tauziehen'))
})

test('An incorrect local digest prevents upload', async () => {
  const {input, writes} = fixture()
  await assert.rejects(publish({...input, digest: '0'.repeat(64)}))
  assert.deepEqual(writes, [])
})

test('Android is mandatory and a wrong server digest keeps both assets private',async()=>{
  const {input,writes}=fixture({remoteApk:'0'.repeat(64)})
  await assert.rejects(publish({...input,apk:undefined}))
  assert.deepEqual(writes,[])
  await assert.rejects(publish(input),/Unverified/)
  assert.ok(!writes.some(w=>w.startsWith('PATCH')))
})
