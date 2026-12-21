import { getAsset } from 'node:sea';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// Keep the helper independent of the installation directory. It must remain
// alive after the server exits so Windows can replace the running image.
export function updateGate(options) {
  const image = Buffer.from(getAsset('updater/LANcadeUpdate.exe'));
  const hash = createHash('sha256').update(image).digest('hex');
  const dir = join(process.env.LOCALAPPDATA, 'LANcade', 'Updates', hash);
  mkdirSync(dir, {recursive:true});
  const file = join(dir, 'LANcadeUpdate.exe');
  try { writeFileSync(file, image, {flag:'wx'}); }
  catch (error) {
    if (error.code !== 'EEXIST' || !readFileSync(file).equals(image)) throw error;
  }
  return runUpdater(file, options);
}

export function runUpdater(file, options) {
  const args = ['--test','--desktop','--no-browser','--check-update'].filter(flag=>options.has(flag));
  return new Promise((resolve,reject)=>{
    // On Windows a normal child dies with Node's job when INSTALL exits the
    // server. Keep the status pipe, but let the updater finish independently.
    const child = spawn(file, [String(process.pid), ...args], {
      cwd:dirname(file), detached:true, windowsHide:true, stdio:['ignore','pipe','inherit']
    });
    let response = '';
    child.once('error', reject);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk=>{
      response += chunk;
      if (response.trim() === 'INSTALL') {
        // The helper has verified and staged the release. Release the file lock.
        process.exit(0);
      }
    });
    child.once('close',code=>{
      if (options.has('--check-update')) {
        console.log(response.trim());
        process.exitCode = code ?? 1;
        return resolve(null);
      }
      if (code === 0 && ['READY','OFFLINE'].includes(response.trim())) resolve(response.trim());
      else {
        process.exitCode = code || 1;
        resolve(null);
      }
    });
  });
}
