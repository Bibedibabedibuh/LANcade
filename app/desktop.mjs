import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getAsset, getAssetKeys, isSea } from 'node:sea';
import { fileURLToPath } from 'node:url';

export function launchDesktop(port, test, onClose) {
  let temp, child;
  const cleanup = () => {
    if (!temp) return;
    try { rmSync(temp, {recursive:true, force:true, maxRetries:5, retryDelay:100}); }
    catch (error) { console.error(error.message); }
  };
  try {
    if (isSea()) {
      temp = mkdtempSync(join(tmpdir(), 'LANcade-Desktop-'));
      for (const key of getAssetKeys()) {
        if (!/^desktop\/[\w.]+\.(dll|exe)$/.test(key)) continue;
        writeFileSync(join(temp, key.slice('desktop/'.length)), Buffer.from(getAsset(key)), {flag:'wx'});
      }
    }
    const dir = temp ?? fileURLToPath(new URL('../build/desktop/', import.meta.url));
    child = spawn(join(dir,'LANcadeHost.exe'), [String(port), ...(test ? ['--test'] : [])], {
      cwd:dir, stdio:['pipe','ignore','ignore']
    });
  } catch (error) {
    cleanup();
    throw error;
  }
  child.stdin.on('error', () => {}); // The window may already be closing.
  child.on('error', error => console.error(error.message));
  child.once('close', code => {
    onClose(code === 0 ? 0 : 1);
    cleanup();
  });
  return () => {
    if (child.stdin.writable) child.stdin.write('show\n');
  };
}
