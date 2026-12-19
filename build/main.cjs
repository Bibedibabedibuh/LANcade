// Resolve the packaged server and its dependencies exclusively from SEA resources.
const sea = require('node:sea');
const mod = require('node:module');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const base = pathToFileURL(path.resolve(path.dirname(process.execPath), '.lancade/') + path.sep).href;
const keys = new Set(sea.getAssetKeys());
const relative = url => decodeURIComponent(url.slice(base.length));
mod.registerHooks({
  resolve(spec, ctx, next) {
    if (mod.isBuiltin(spec)) return next(spec, ctx);
    if (spec === 'ws') spec = base + 'node_modules/ws/wrapper.mjs';
    const url = new URL(spec, ctx.parentURL || base).href;
    if (url.startsWith(base)) {
      for (const suffix of ['', '.js']) {
        const key = relative(url) + suffix;
        if (keys.has(key) && /\.m?js$/.test(key))
          return {url:url + suffix, format:key.startsWith('node_modules/ws/') && key.endsWith('.js') ? 'commonjs':'module', shortCircuit:true};
      }
    }
    throw new Error('Modul fehlt im Paket: ' + spec);
  },
  load(url, ctx, next) {
    if (!url.startsWith(base)) return next(url, ctx);
    return {format:ctx.format, source:sea.getAsset(relative(url), 'utf8'),shortCircuit:true};
  }
});
mod.createRequire(base + 'bootstrap.cjs')('./server.mjs');

