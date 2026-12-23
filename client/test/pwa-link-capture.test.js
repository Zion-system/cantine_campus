import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const config = await readFile(new URL('../vite.config.js', import.meta.url), 'utf8');

test('installed PWA reuses and navigates its existing window for captured links', () => {
  assert.match(config, /launch_handler\s*:\s*\{\s*client_mode\s*:\s*['"]navigate-existing['"]\s*\}/);
  assert.match(config, /display\s*:\s*['"]standalone['"]/);
});
