// Imported first by every test that loads server config: the user's own *.local.json files must never be touched.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.TET_CONFIG_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tet2077-test-'));
process.on('exit', () => fs.rmSync(process.env.TET_CONFIG_DIR, { recursive: true, force: true }));
