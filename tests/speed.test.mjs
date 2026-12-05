import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, validateCoreBackup } from '../dist/core.js';

test('speedLibrary and speedStats survive backup validation and older backups migrate cleanly', () => {
  const legacy = emptyState();
  delete legacy.speedLibrary;
  delete legacy.speedStats;
  const migrated = validateCoreBackup(legacy);
  assert.deepEqual(migrated.speedLibrary, []);
  assert.deepEqual(migrated.speedStats, []);

  const state = emptyState();
  state.speedLibrary.push({ id: 'sp-1', title: 'Deep Work Ch. 1', text: 'Focus is a superpower.', pos: 2 });
  state.speedStats.push({ date: '2026-12-05', words: 300, wpm: 350 });
  const clean = validateCoreBackup(state);
  assert.equal(clean.speedLibrary.length, 1);
  assert.equal(clean.speedLibrary[0].pos, 2);
  assert.equal(clean.speedStats[0].wpm, 350);
});
