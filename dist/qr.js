// Pure-JS QR Code generator (Versions 1-10, Byte mode, ECC Level M)
const EC_M_BLOCKS = [
  null,
  [1, 16, 10],   // V1: 1 block, 16 data, 10 ec
  [1, 28, 16],   // V2
  [1, 44, 26],   // V3
  [2, 32, 18],   // V4: 2 blocks of 32 data, 18 ec
  [2, 43, 24],   // V5
  [4, 27, 16],   // V6
  [4, 31, 18],   // V7
  [2, 38, 22, 2, 39, 22], // V8
  [3, 36, 22, 2, 37, 22], // V9
  [4, 43, 26, 1, 44, 26], // V10
];

const ALIGN_POS = [
  null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  GF_EXP[i] = x;
  GF_EXP[i + 255] = x;
  GF_LOG[x] = i;
  x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
}
function gfMul(a, b) {
  return a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0;
}
function rsGenPoly(deg) {
  let g = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(g.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < g.length; j++) {
      next[j] ^= g[j];
      next[j + 1] ^= gfMul(g[j], root);
    }
    g = next;
  }
  return g;
}
function rsRemainder(data, ecLen) {
  const gen = rsGenPoly(ecLen);
  const res = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) res[j] ^= gfMul(gen[j + 1], factor);
  }
  return res;
}

function encodeData(bytes) {
  let ver = 0;
  let totalDataBytes = 0;
  for (let v = 1; v <= 10; v++) {
    const spec = EC_M_BLOCKS[v];
    const cap = spec[0] * spec[1] + (spec.length > 3 ? spec[3] * spec[4] : 0);
    const headerBits = v < 10 ? 12 : 20;
    if (headerBits + bytes.length * 8 <= cap * 8) {
      ver = v;
      totalDataBytes = cap;
      break;
    }
  }
  if (!ver) throw Error('Text too long for QR code');
  const bits = [];
  const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  push(0b0100, 4); // Byte mode
  push(bytes.length, ver < 10 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  const capBits = totalDataBytes * 8;
  push(0, Math.min(4, capBits - bits.length));
  while (bits.length % 8) bits.push(0);
  const pad = [0xec, 0x11];
  for (let p = 0; bits.length < capBits; p ^= 1) push(pad[p], 8);
  const raw = new Uint8Array(totalDataBytes);
  for (let i = 0; i < totalDataBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
    raw[i] = b;
  }
  const spec = EC_M_BLOCKS[ver];
  const groups = [[spec[0], spec[1], spec[2]]];
  if (spec.length > 3) groups.push([spec[3], spec[4], spec[5]]);
  const dataBlocks = [], ecBlocks = [];
  let offset = 0;
  for (const [count, dLen, ecLen] of groups) {
    for (let i = 0; i < count; i++) {
      const blk = raw.slice(offset, offset + dLen);
      offset += dLen;
      dataBlocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecLen));
    }
  }
  const out = [];
  const maxD = Math.max(...dataBlocks.map(b => b.length));
  for (let i = 0; i < maxD; i++) for (const b of dataBlocks) if (i < b.length) out.push(b[i]);
  const ecLen = ecBlocks[0].length;
  for (let i = 0; i < ecLen; i++) for (const b of ecBlocks) out.push(b[i]);
  return { ver, codewords: out };
}

function buildMatrix(ver, codewords) {
  const size = ver * 4 + 17;
  const mod = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const func = Array.from({ length: size }, () => new Uint8Array(size));
  const setFunc = (r, c, v) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      mod[r][c] = v ? 1 : 0;
      func[r][c] = 1;
    }
  };
  const finder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(r0 + dr, c0 + dc, on);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);
  const align = ALIGN_POS[ver];
  for (const r of align) {
    for (const c of align) {
      if (func[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }
  for (let i = 8; i < size - 8; i++) {
    if (!func[6][i]) setFunc(6, i, i % 2 === 0);
    if (!func[i][6]) setFunc(i, 6, i % 2 === 0);
  }
  setFunc(size - 8, 8, 1); // dark module
  // Reserve format info
  for (let i = 0; i < 9; i++) {
    if (!func[8][i]) setFunc(8, i, 0);
    if (!func[i][8]) setFunc(i, 8, 0);
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, size - 1 - i, 0);
    if (i < 7) setFunc(size - 1 - i, 8, 0);
  }
  if (ver >= 7) {
    let vBits = ver << 12;
    for (let i = 5; i >= 0; i--) if ((vBits >> (i + 12)) & 1) vBits ^= 0x1f25 << i;
    const vInfo = (ver << 12) | vBits;
    for (let i = 0; i < 18; i++) {
      const bit = (vInfo >> i) & 1;
      const r = Math.floor(i / 3), c = size - 11 + (i % 3);
      setFunc(r, c, bit);
      setFunc(c, r, bit);
    }
  }
  // Place data bits
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        const up = ((right + 1) & 2) === 0;
        const r = up ? size - 1 - vert : vert;
        if (!func[r][c]) {
          const bit = bitIdx < totalBits ? (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1 : 0;
          mod[r][c] = bit;
          bitIdx++;
        }
      }
    }
  }
  const masks = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];
  let bestMask = 0, bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const grid = mod.map((row, r) => row.map((v, c) => (func[r][c] ? v : v ^ (masks[m](r, c) ? 1 : 0))));
    applyFormat(grid, size, m);
    const s = penalty(grid, size);
    if (s < bestScore) { bestScore = s; bestMask = m; }
  }
  const final = mod.map((row, r) => row.map((v, c) => (func[r][c] ? v : v ^ (masks[bestMask](r, c) ? 1 : 0))));
  applyFormat(final, size, bestMask);
  return final;
}

function applyFormat(grid, size, mask) {
  const data = (0b00 << 3) | mask; // ECC Level M = 00
  let rem = data << 10;
  for (let i = 4; i >= 0; i--) if ((rem >> (i + 10)) & 1) rem ^= 0x537 << i;
  const bits = ((data << 10) | rem) ^ 0x5412;
  for (let i = 0; i <= 5; i++) grid[8][i] = (bits >> (14 - i)) & 1;
  grid[8][7] = (bits >> 8) & 1;
  grid[8][8] = (bits >> 7) & 1;
  grid[7][8] = (bits >> 6) & 1;
  for (let i = 9; i <= 14; i++) grid[14 - i][8] = (bits >> (14 - i)) & 1;
  for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = (bits >> i) & 1;
  for (let i = 8; i < 15; i++) grid[size - 15 + i][8] = (bits >> i) & 1;
}

function penalty(grid, size) {
  let score = 0;
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (grid[r][c] === grid[r][c - 1]) run++;
      else { if (run >= 5) score += run - 2; run = 1; }
    }
    if (run >= 5) score += run - 2;
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (grid[r][c] === grid[r - 1][c]) run++;
      else { if (run >= 5) score += run - 2; run = 1; }
    }
    if (run >= 5) score += run - 2;
  }
  return score;
}

export function qrSvg(text, px = 180) {
  const bytes = new TextEncoder().encode(String(text || ''));
  const { ver, codewords } = encodeData(bytes);
  const grid = buildMatrix(ver, codewords);
  const n = grid.length, q = 4, total = n + q * 2;
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c]) d += `M${c + q},${r + q}h1v1h-1z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" style="display:block;width:${px}px;height:${px}px;max-width:100%;stroke:none;stroke-width:0;fill:none" shape-rendering="crispEdges" role="img" aria-label="Sync QR code"><rect width="${total}" height="${total}" fill="#ffffff" stroke="none"/><path d="${d}" fill="#111111" stroke="none"/></svg>`;
}
