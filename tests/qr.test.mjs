import test from 'node:test';
import assert from 'node:assert/strict';
import { qrSvg } from '../dist/qr.js';

test('qrSvg generates valid crispEdges SVG for sync URLs of different lengths', () => {
  for (const url of [
    'http://10.0.0.5:4173/s/abc',
    'http://192.168.100.123:4173/s/CQjxpYTguBXI0QRr',
    'https://steady.example.local:4173/s/' + 'x'.repeat(90),
  ]) {
    const svg = qrSvg(url, 180);
    assert.ok(svg.startsWith('<svg '), 'expected SVG root');
    assert.ok(svg.includes('width="180" height="180"'));
    assert.ok(svg.includes('fill="#ffffff"'));
    assert.ok(svg.includes('<path d="M'));
  }
  assert.throws(() => qrSvg('a'.repeat(300)), /too long/i);
});
