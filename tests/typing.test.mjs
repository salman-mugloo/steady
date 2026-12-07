import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState } from '../dist/core.js';
import { validateBackup } from '../dist/backup.js';
import {
  typingUnits,
  typingLevels,
  describeTargetKey,
  typingLevelLabel,
  typingLevelStats,
  nextRecommendedLevel
} from '../dist/typing-curriculum.js';

test('typing curriculum covers all rows and unique levels with 3 drills each', () => {
  assert.equal(typingUnits.length, 6);
  assert.equal(typingLevels.length, 24);
  const ids = new Set(typingLevels.map(l => l.id));
  assert.equal(ids.size, 24);
  for (const lvl of typingLevels) {
    assert.ok(lvl.passages.length === 3, `${lvl.id} should have 3 passages`);
    assert.ok(lvl.targetWpm >= 10 && lvl.minAccuracy >= 90);
  }
  const allText = typingLevels.flatMap(l => l.passages).join(' ');
  for (const ch of 'abcdefghijklmnopqrstuvwxyz0123456789') {
    assert.ok(allText.toLowerCase().includes(ch), `Curriculum should teach key ${ch}`);
  }
});

test('describeTargetKey identifies finger and shift hand', () => {
  assert.deepEqual(describeTargetKey('f'), { code: 'f', shiftCode: null, finger: 'Left Index · f' });
  assert.deepEqual(describeTargetKey('F'), { code: 'f', shiftCode: 'ShiftR', finger: 'Right Shift + Left Index · F' });
  assert.deepEqual(describeTargetKey('J'), { code: 'j', shiftCode: 'ShiftL', finger: 'Left Shift + Right Index · J' });
  assert.deepEqual(describeTargetKey(' '), { code: ' ', shiftCode: null, finger: 'Thumb · Spacebar' });
});

test('typingLevelStats and nextRecommendedLevel track mastery and stars', () => {
  const l1 = typingLevels[0];
  const l2 = typingLevels[1];
  assert.equal(nextRecommendedLevel([]).id, 'L01');
  const entries = [
    { date: '2026-12-06', level: typingLevelLabel(l1), levelId: 'L01', wpm: 20, accuracy: 96 }
  ];
  const stats = typingLevelStats(entries, l1);
  assert.equal(stats.completed, true);
  assert.equal(stats.stars, 3);
  assert.equal(nextRecommendedLevel(entries).id, l2.id);
});

test('validateBackup accepts both legacy and level-based typing records and rejects empty levels', () => {
  const s = emptyState();
  s.typing.push(
    { date: '2026-12-06', level: 'Characters', wpm: 25, accuracy: 96 },
    { date: '2026-12-06', level: 'Level 1: F & J Keys', levelId: 'L01', wpm: 22, accuracy: 98 }
  );
  const clean = validateBackup(s);
  assert.equal(clean.typing.length, 2);
  assert.equal(clean.typing[1].levelId, 'L01');

  const bad = emptyState();
  bad.typing.push({ date: '2026-12-06', level: '   ', wpm: 20, accuracy: 95 });
  assert.throws(() => validateBackup(bad));
});
