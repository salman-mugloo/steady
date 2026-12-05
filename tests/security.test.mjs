import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, validateCoreBackup } from '../dist/core.js';

process.env.PORT = '4179';
process.env.STEADY_SYNC_PIN = 'TestPin@123';
const { server } = await import('../server.mjs');

test('security: sync-pin CSRF/non-JSON rejection, cross-origin sync auth, and brute-force rate limit', async () => {
  await new Promise(resolve => server.listen(4179, '127.0.0.1', resolve));
  try {
    const csrfRes = await fetch('http://127.0.0.1:4179/api/sync-pin', {
      method: 'POST',
      headers: { 'Origin': 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'hacked123' })
    });
    assert.equal(csrfRes.status, 403);

    const textRes = await fetch('http://127.0.0.1:4179/api/sync-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ pin: 'hacked123' })
    });
    assert.equal(textRes.status, 415);

    for (let i = 0; i < 5; i++) {
      const res = await fetch('http://127.0.0.1:4179/api/sync', {
        headers: { 'Origin': 'https://evil.example', 'X-Steady-Pin': 'wrong' }
      });
      assert.equal(res.status, 401);
    }
    const blocked = await fetch('http://127.0.0.1:4179/api/sync', {
      headers: { 'Origin': 'https://evil.example', 'X-Steady-Pin': 'TestPin@123' }
    });
    assert.equal(blocked.status, 429);
  } finally {
    server.closeAllConnections?.();
    await new Promise(resolve => server.close(resolve));
  }
});

test('security: validateCoreBackup rejects javascript: URLs in customCourses and malformed lockHash', () => {
  const badUrl = emptyState();
  badUrl.customCourses.push({
    id: 'c1',
    name: 'Chemistry',
    description: 'Test',
    resourceUrl: 'javascript:alert(1)',
    topics: []
  });
  assert.throws(() => validateCoreBackup(badUrl));

  const badLock = emptyState();
  badLock.settings.lockHash = 'not-a-sha256-hash';
  assert.throws(() => validateCoreBackup(badLock));
});
