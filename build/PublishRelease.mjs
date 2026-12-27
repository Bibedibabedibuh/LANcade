import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';

const repo = 'Bibedibabedibuh/LANcade';
const packageName = version => 'LANcade-' + version + '-Desktop.zip';

const apkName = version => 'LANcade-' + version + '-Android.apk';

function releaseBody(version, name) {
  const file = new URL('../docs/releases/' + version + '.md', import.meta.url);
  let notes = '';
  try { notes = readFileSync(file, 'utf8').trim(); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  return [
    'Lade unter **Assets** die Datei **' + name + '** auf den Party-PC herunter. Wähle **Alle extrahieren** und starte **LANcade.exe**.',
    'Android ab 9 (ARM64) · **' + apkName(version) + '** installieren. LANcade lädt künftige Pflichtupdates direkt von GitHub. Bestätige die Installation in Android.',
    notes,
    'Windows 10 oder 11 (64 Bit) · Ab Version 1.8 prüft LANcade beim Start automatisch auf erforderliche Updates.'
  ].filter(Boolean).join('\n\n');
}

// Match the stable release forms accepted by windows/Updates.cs.
function compare(version, latest) {
  const match = /^(?:desktop-)?v?(\d+)\.(\d+)(?:\.(\d+))?$/i.exec(latest.tag_name);
  if (!match || latest.draft || latest.prerelease) throw Error('Invalid latest desktop release.');
  const current = version.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = current[i] - Number(match[i + 1] ?? 0);
    if (diff) return diff;
  }
  return 0;
}

export async function publish({ version, sha, zip, digest, full, fullDigest, apk, apkDigest, api }) {
  if (!/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(version)) throw Error('Invalid version.');
  if (createHash('sha256').update(zip).digest('hex') !== digest) throw Error('Wrong build SHA-256.');
  if (!Buffer.isBuffer(apk) || !apk.length || apk.length > 512*1024*1024 ||
      createHash('sha256').update(apk).digest('hex') !== apkDigest) throw Error('Wrong Android APK or SHA-256.');
  if (!zip.length || zip.length > 256*1024*1024 || !Buffer.isBuffer(full) || !full.length || full.length > 512*1024*1024 ||
      createHash('sha256').update(full).digest('hex') !== fullDigest) throw Error('Wrong Windows package.');
  const tag = 'desktop-' + version;
  const name = packageName(version);
  const isCurrent = async () => (await api('git/ref/heads/main')).object.sha === sha;
  if (!await isCurrent()) return 'Ein neuerer Commit auf main übernimmt die Veröffentlichung.';
  const diff = compare(version, await api('releases/latest'));
  if (!diff) return 'LANcade ' + version + ' ist bereits veröffentlicht. Das Release bleibt unverändert.';
  if (diff < 0) throw Error('Version is older than the current release.');
  if (await api('git/ref/tags/' + tag)) throw Error('Tag already exists: ' + tag);

  // A published release becomes mandatory for clients. Keep the upload private until verified.
  const releases = await api('releases?per_page=100');
  const draft = releases.find(r => r.tag_name === tag) ?? await api('releases', 'POST', {
    tag_name: tag, target_commitish: sha, draft: true, prerelease: false,
    name: 'LANcade ' + version + ' für Windows (x64) und Android (ARM64)',
    body: releaseBody(version, 'Windows-' + name)
  });
  const ownDraft = r => r.draft && !r.prerelease && r.tag_name === tag &&
    r.target_commitish === sha && r.author.login === 'github-actions[bot]';
  if (!ownDraft(draft)) throw Error('Conflicting release or draft for ' + tag);
  const path = 'releases/' + draft.id;
  const packages = [[name, zip, digest], ['Windows-' + name, full, fullDigest], [apkName(version), apk, apkDigest]];
  for (const [file, bytes] of packages) {
    if (!draft.assets.some(a => a.name === file)) await api(path + '/assets?name=' + file, 'POST', bytes);
  }
  const ready = await api(path);
  if (!ownDraft(ready) || ready.assets.length !== packages.length || !packages.every(([file, bytes, hash]) =>
    ready.assets.some(a => a.name === file && a.state === 'uploaded' &&
      a.size === bytes.length && a.digest === 'sha256:' + hash))) {
    throw Error('Unverified ZIP or APK. Review the unpublished draft for ' + tag);
  }
  if (!await isCurrent() || compare(version, await api('releases/latest')) <= 0 ||
      await api('git/ref/tags/' + tag)) throw Error('Release target changed during upload.');
  const result = await api(path, 'PATCH', { draft: false, prerelease: false, make_latest: 'true' });
  if (result.draft || result.prerelease || result.tag_name !== tag) throw Error('Release was not published.');
  return 'Veröffentlicht [LANcade ' + version + '](https://github.com/' + repo + '/releases/tag/' + tag + ')';
}

async function github(path, method = 'GET', body) {
  const upload = Buffer.isBuffer(body);
  const host = upload ? 'uploads.github.com' : 'api.github.com';
  const response = await fetch('https://' + host + '/repos/' + repo + '/' + path, {
    method, redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + process.env.GH_TOKEN,
      Accept: 'application/vnd.github+json',
      'Content-Type': upload ? (path.endsWith('.apk') ? 'application/vnd.android.package-archive' : 'application/zip') : 'application/json'
    },
    body: upload ? body : JSON.stringify(body)
  });
  if (response.status === 404 && path.startsWith('git/ref/tags/')) return null;
  if (!response.ok) throw Error(method + ' ' + path + ' failed: HTTP ' + response.status);
  return response.json();
}

if (import.meta.main) {
  const env = process.env;
  if (!env.GH_TOKEN || env.GITHUB_REPOSITORY !== repo || env.GITHUB_REF !== 'refs/heads/main' ||
      !['push', 'workflow_dispatch'].includes(env.GITHUB_EVENT_NAME)) throw Error('Expected main in GitHub Actions.');
  const { version } = JSON.parse(readFileSync('app/package.json', 'utf8'));
  const zip = readFileSync('dist/' + packageName(version));
  const full = readFileSync('dist/Windows-' + packageName(version));
  const apk = readFileSync('dist/' + apkName(version));
  const summary = await publish({ version, zip, full, fullDigest: env.FULL_SHA256, apk, apkDigest: env.APK_SHA256, sha: env.GITHUB_SHA, digest: env.ZIP_SHA256, api: github });
  console.log(summary);
  appendFileSync(env.GITHUB_STEP_SUMMARY, summary + '\n');
}
