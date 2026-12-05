import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState } from '../dist/core.js';
import { validateBackup } from '../dist/backup.js';

test('completed books survive backup validation and older backups migrate cleanly', () => {
  const legacy = emptyState();
  delete legacy.books;
  const migrated = validateBackup(legacy);
  assert.deepEqual(migrated.books, []);

  const state = emptyState();
  state.settings.hiddenSections = ['books'];
  state.books.push({
    id: 'book-1',
    title: 'Deep Work',
    author: 'Cal Newport',
    completedDate: '2026-12-05',
    summary: 'Focus without distraction produces better work in less time.'
  });
  const roundTripped = validateBackup(state);
  assert.equal(roundTripped.books.length, 1);
  assert.equal(roundTripped.books[0].title, 'Deep Work');
  assert.equal(roundTripped.books[0].summary, 'Focus without distraction produces better work in less time.');
  assert.deepEqual(roundTripped.settings.hiddenSections, ['books']);
});

test('malformed completed book records are rejected', () => {
  const badTitle = emptyState();
  badTitle.books.push({ id: 'book-1', title: '   ', author: '', completedDate: '2026-12-05', summary: 'Note' });
  assert.throws(() => validateBackup(badTitle));

  const badDate = emptyState();
  badDate.books.push({ id: 'book-1', title: 'Atomic Habits', author: 'James Clear', completedDate: 'not-a-date', summary: '' });
  assert.throws(() => validateBackup(badDate));
});
