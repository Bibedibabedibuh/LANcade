import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { consumeLanlibLaunch } from '../app/update.mjs';

const slot = 'a4d39e209e4e41bba525a856db924908';
const exe = join('games', 'lancade', slot, 'LANcade.exe');

test('only the selected LANlib installation consumes the one-shot marker', () => {
  const env = { LANLIB_LANCADE_SLOT: slot };
  assert.equal(consumeLanlibLaunch(env, exe), true);
  assert.deepEqual(env, {});
  assert.equal(consumeLanlibLaunch(env, exe), false);
});

test('direct launches and unrelated paths retain the normal updater', () => {
  for (const [marker, file] of [
    [undefined, exe], ['', exe], ['1', exe], ['0'.repeat(32), exe],
    [slot, 'LANcade.exe'], [slot, join('other', slot, 'LANcade.exe')],
    [slot, join('lancade', slot, 'other.exe')]
  ]) {
    const env = { LANLIB_LANCADE_SLOT: marker };
    assert.equal(consumeLanlibLaunch(env, file), false);
    assert.deepEqual(env, {});
  }
});
