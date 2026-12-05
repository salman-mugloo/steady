import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../dist/core.js';
import {validateBackup} from '../dist/backup.js';
test('sidebar preferences survive backup without removing learning records',()=>{const state=emptyState();state.settings.hiddenSections=['salah','journey'];state.lessons={'python/shapes':{date:'2026-11-07',evidence:'I explained the two array axes.'}};const restored=validateBackup(state);assert.deepEqual(restored.settings.hiddenSections,state.settings.hiddenSections);assert.deepEqual(restored.lessons,state.lessons);state.settings.hiddenSections=['admin'];assert.throws(()=>validateBackup(state));});
