import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ray } from '../app/public/aimgott/yard.js';
import { projectAim, RangeView } from '../app/public/aimgott/range-view.js';
import { DISTANCES, RADIUS, radiusX, radiusY } from '../app/public/aimgott/geometry.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, a + ' ≠ ' + b);

test('remote sights and hit markers project back onto the same ray after turning and zooming', () => {
  for (const yaw of [-.77, -.4, 0, .52, .77]) for (const pitch of [-.44, 0, .38]) {
    for (const f of [266, 700, 3150]) {
      const point = {x: .43, y: .32};
      const {dx, dy} = projectAim(point, yaw, pitch, f);
      const back = ray(yaw, pitch, dx / f, dy / f);
      near(back.x, point.x);
      near(back.y, point.y);
    }
  }
  assert.equal(projectAim({x: 0, y: 1}, .77, -.44, 600), null);
});

test('full plates at every range stay above ground and within camera rotation limits', () => {
  assert.deepEqual(ray(0, 0), {x: .5, y: .5});
  for (const [stage, left, right, top, bottom] of [
    [1, .193, .807, .29, .607], [2, .21, .79, .30, .54], [3, .18, .82, .23, .515],
  ]) {
    for (const d of DISTANCES[stage]) {
      // Include the full bounding box. Straight ahead is the steepest pitch.
      for (const x of [left - radiusX(d), .5, right + radiusX(d)]) {
        for (const y of [top - radiusY(d), bottom + radiusY(d)]) {
          const worldX = (x - .5) * 2 * d, worldY = (y - .5) * 1.125 * d;
          assert.ok(worldY < 2.8);
          const view = {yaw: 0, pitch: 0, swayX: 0, swayY: 0, zoom: 0};
          RangeView.prototype.rotate.call(view, Math.atan2(worldX, d), Math.atan2(worldY, Math.hypot(d,worldX)));
          const point = ray(view.yaw, view.pitch);
          near(2 * d * (point.x - .5), worldX);
          near(1.125 * d * (point.y - .5), worldY);
        }
      }
    }
  }
});

test('off-centre pointer on a tilted camera preserves the circular steel plate boundary', () => {
  const yaw = -.31, pitch = .17;
  for (const d of Object.values(DISTANCES).flat()) for (const scale of [0, .999, 1.001]) {
    // Project a physical point on the plate into the camera, then cast back.
    const x = .22 * d + .6 * scale * RADIUS, y = -.08 * d + .8 * scale * RADIUS;
    const forward = d * Math.cos(yaw) + x * Math.sin(yaw);
    const z = forward * Math.cos(pitch) + y * Math.sin(pitch);
    const u = (x * Math.cos(yaw) - d * Math.sin(yaw)) / z;
    const v = (y * Math.cos(pitch) - forward * Math.sin(pitch)) / z;
    const point = ray(yaw, pitch, u, v);
    near(point.x, .5 + x / (2 * d));
    near(point.y, .5 + y / (1.125 * d));
    const r = Math.hypot((point.x - .61) / radiusX(d), (point.y - (.5 - .08 / 1.125)) / radiusY(d));
    near(r, scale);
    assert.equal(r <= 1, scale < 1);
  }
});

test('edge and backward rays stay finite and bounded', () => {
  for (const p of [ray(0, 0, -8, 8), ray(0, 0, 8, -8), ray(Math.PI / 2, 0), ray(Math.PI, .4)]) {
    for (const n of [p.x, p.y]) assert.ok(Number.isFinite(n) && n >= 0 && n <= 1);
  }
});
