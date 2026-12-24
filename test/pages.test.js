// Static checks: scripts only look up elements that exist, and one cache-buster is used everywhere
// (two different ?v= for the same module would load it twice, and Cloudflare would keep serving the old one).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PUBLIC = path.join(import.meta.dirname, '..', 'public');
const read = (p) => fs.readFileSync(path.join(PUBLIC, p), 'utf8');
const files = fs.readdirSync(PUBLIC, { recursive: true }).map((f) => f.replaceAll('\\', '/'))
  .filter((f) => /\.(js|html|css)$/.test(f) && !f.startsWith('vendor/'));

test('every element id a script asks for is in its page', () => {
  const pages = { 'overlay.html': ['js/overlay.js', 'js/hud.js'], 'dashboard.html': ['js/dashboard.js'] };
  for (const [page, scripts] of Object.entries(pages)) {
    const ids = new Set([...read(page).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
    for (const script of scripts) {
      const wanted = [...read(script).matchAll(/(?:getElementById|\$)\('([A-Za-z][\w-]*)'\)/g)].map((m) => m[1]);
      assert.ok(wanted.length > 0, script);
      for (const id of wanted) assert.ok(ids.has(id), `${script} needs #${id} in ${page}`);
    }
  }
});

test('all local imports, scripts and styles exist and share one version', () => {
  const versions = new Set();
  for (const file of files) {
    const refs = [...read(file).matchAll(/(?:from\s+|import\s+|import\(|src=|href=)["'](\.{0,2}\/[^"']+\.(?:js|css))(?:\?v=(\d+))?["']/g)];
    for (const [, ref, version] of refs) {
      if (ref.startsWith('/socket.io/')) continue;
      const target = ref.startsWith('/') ? ref.slice(1) : path.posix.join(path.posix.dirname(file), ref);
      assert.ok(fs.existsSync(path.join(PUBLIC, target)), `${file} -> ${ref}`);
      if (target.startsWith('vendor/')) continue;
      assert.ok(version, `${file}: ${ref} has no ?v=`);
      versions.add(version);
    }
  }
  assert.equal(versions.size, 1, `versions in use: ${[...versions]}`);
});
