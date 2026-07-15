// Task 13 (Session 8) — Tests for SidebarView rendering and message handling.
import { run } from './test-runner';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';

run('SidebarView exports createSidebarView', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
  const { createSidebarView } = require('../src/ui/SidebarView');
  if (typeof createSidebarView !== 'function') throw new Error('createSidebarView should be a function');
});

run('SidebarView HTML includes regenerate button', async () => {
  // Read the compiled JS file and check that it renders a regenerate button element.
  const srcPath = path.join(__dirname, '..', 'src', 'ui', 'SidebarView.js');
  const src = await fs.readFile(srcPath, 'utf8');
  if (!src.includes('regenerate-plan-btn')) throw new Error('missing regenerate button id in renderSidebar');
});
