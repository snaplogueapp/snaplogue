// Minimal QR encoder -> SVG. Byte mode, ECC level M, versions 1-6 (max 106
// data chars at V6-M — plenty for a store URL). Pure JS: runs on Node and on
// Cloudflare Workers unchanged. Implements RS error correction over GF(256),
// format-info BCH, and standard mask penalty selection.

// ---- GF(256) ----
const EXP = new Array(512), LOG = new Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
const gmul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;

function rsGenerator(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gmul(poly[j], EXP[i]);
      next[j + 1] ^= poly[j];
    }
    poly = next;
  }
  return poly;
}
function rsEncodeClean(data, eccLen) {
  // rsGenerator returns ASCENDING coefficients (gen[eccLen] = 1 is the leading
  // term). Synthetic division needs the divisor in DESCENDING order without
  // the leading term: divisor[i] = gen[eccLen - 1 - i].
  const gen = rsGenerator(eccLen);
  const res = new Array(eccLen).fill(0);
  for (const b of data) {
    const factor = b ^ res[0];
    res.shift(); res.push(0);
    if (factor) for (let i = 0; i < eccLen; i++) res[i] ^= gmul(gen[eccLen - 1 - i], factor);
  }
  return res;
}

// version -> [totalCodewords, eccPerBlock, [ [blocks, dataCwPerBlock], ... ] ] for ECC M
const VM = {
  1: [26, 10, [[1, 16]]],
  2: [44, 16, [[1, 28]]],
  3: [70, 26, [[1, 44]]],
  4: [100, 18, [[2, 32]]],
  5: [134, 24, [[2, 43]]],
  6: [172, 16, [[4, 27]]],
};
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34] };
const REMAINDER = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7 };

function encodeData(text, version) {
  const bytes = new TextEncoder().encode(text);
  const dataCwTotal = VM[version][2].reduce((a, [n, c]) => a + n * c, 0);
  const bits = [];
  const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  push(0b0100, 4);            // byte mode
  push(bytes.length, 8);      // length (versions 1-9)
  for (const b of bytes) push(b, 8);
  const cap = dataCwTotal * 8;
  push(0, Math.min(4, cap - bits.length)); // terminator
  while (bits.length % 8) bits.push(0);
  const out = [];
  for (let i = 0; i < bits.length; i += 8) out.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  for (let pad = 0xec; out.length < dataCwTotal; pad = pad === 0xec ? 0x11 : 0xec) out.push(pad);
  return out;
}

function interleave(dataCw, version) {
  const [, eccLen, groups] = VM[version];
  const blocks = [];
  let off = 0;
  for (const [count, per] of groups) for (let i = 0; i < count; i++) {
    const d = dataCw.slice(off, off + per); off += per;
    blocks.push({ data: d, ecc: rsEncodeClean(d, eccLen) });
  }
  const out = [];
  const maxD = Math.max(...blocks.map((b) => b.data.length));
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
  for (let i = 0; i < eccLen; i++) for (const b of blocks) out.push(b.ecc[i]);
  return out;
}

function formatBits(mask) {
  const data = (0b00 << 3) | mask; // ECC level M = 00
  let d = data << 10;
  const g = 0b10100110111;
  for (let i = 14; i >= 10; i--) if ((d >>> i) & 1) d ^= g << (i - 10);
  return (((data << 10) | d) ^ 0b101010000010010).toString(2).padStart(15, '0');
}

function buildMatrix(text, version, mask) {
  const size = 17 + version * 4;
  const m = Array.from({ length: size }, () => new Array(size).fill(null));
  const set = (x, y, v) => { if (x >= 0 && x < size && y >= 0 && y < size) m[y][x] = v; };
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || x >= size || y < 0 || y >= size) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      m[y][x] = d !== 2 && d !== 4 ? 1 : 0;
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  // timing
  for (let i = 8; i < size - 8; i++) { if (m[6][i] === null) m[6][i] = i % 2 === 0 ? 1 : 0; if (m[i][6] === null) m[i][6] = i % 2 === 0 ? 1 : 0; }
  // alignment
  const centers = ALIGN[version];
  for (const cy of centers) for (const cx of centers) {
    if (m[cy][cx] !== null) continue; // overlaps finder
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      m[cy + dy][cx + dx] = Math.max(Math.abs(dx), Math.abs(dy)) !== 1 ? 1 : 0;
  }
  // dark module + reserve format areas
  set(8, size - 8, 1);
  const reserve = (x, y) => { if (m[y][x] === null) m[y][x] = 0; };
  for (let i = 0; i < 9; i++) { reserve(8, i); reserve(i, 8); }
  for (let i = 0; i < 8; i++) { reserve(size - 1 - i, 8); reserve(8, size - 1 - i); }

  // data placement
  const codewords = interleave(encodeData(text, version), version);
  const bits = [];
  for (const b of codewords) for (let i = 7; i >= 0; i--) bits.push((b >>> i) & 1);
  for (let i = 0; i < REMAINDER[version]; i++) bits.push(0);
  const maskFn = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ][mask];
  let bi = 0, dir = -1, x = size - 1, y = size - 1;
  while (x > 0) {
    if (x === 6) x--;
    for (let i = 0; i < 2; i++) {
      const xx = x - i;
      if (m[y][xx] === null) {
        let v = bi < bits.length ? bits[bi++] : 0;
        if (maskFn(xx, y)) v ^= 1;
        m[y][xx] = v;
      }
    }
    y += dir;
    if (y < 0 || y >= size) { dir = -dir; y += dir; x -= 2; }
  }
  // format info — placed LSB-first along both copies (verified module-for-module
  // against segno + ZXing decode; f[0] is the MSB of the 15-bit BCH string, so
  // every cell takes f[14 - i]).
  const f = formatBits(mask);
  const fb = (i) => Number(f[i]);
  for (let i = 0; i <= 5; i++) m[i][8] = fb(14 - i);
  m[7][8] = fb(8); m[8][8] = fb(7); m[8][7] = fb(6);
  for (let i = 9; i < 15; i++) m[8][14 - i] = fb(14 - i);
  for (let i = 0; i < 8; i++) m[8][size - 1 - i] = fb(14 - i);
  for (let i = 8; i < 15; i++) m[size - 15 + i][8] = fb(14 - i);
  m[size - 8][8] = 1; // dark module
  return m;
}

function penalty(m) {
  const size = m.length;
  let score = 0;
  const runPenalty = (line) => {
    let s = 0, run = 1;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) run++;
      else { if (run >= 5) s += run - 2; run = 1; }
    }
    return s;
  };
  for (let i = 0; i < size; i++) {
    score += runPenalty(m[i]);
    score += runPenalty(m.map((r) => r[i]));
  }
  for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++)
    if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) score += 3;
  const pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  const matchAt = (line, i, p) => p.every((v, j) => line[i + j] === v);
  for (let i = 0; i < size; i++) for (const line of [m[i], m.map((r) => r[i])])
    for (let j = 0; j + 11 <= size; j++) if (matchAt(line, j, pat) || matchAt(line, j, pat2)) score += 40;
  const dark = m.flat().filter((v) => v === 1).length;
  const pct = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

export const _internals = { buildMatrix, encodeData, interleave, formatBits };

export function qrSvg(text, { scale = 6, border = 4 } = {}) {
  const len = new TextEncoder().encode(text).length;
  let version = 0;
  for (let v = 1; v <= 6; v++) {
    const cap = VM[v][2].reduce((a, [n, c]) => a + n * c, 0) - 2;
    if (len <= cap) { version = v; break; }
  }
  if (!version) throw new Error('qr: text too long');
  let best = null, bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = buildMatrix(text, version, mask);
    const s = penalty(m);
    if (s < bestScore) { bestScore = s; best = m; }
  }
  const size = best.length, dim = (size + border * 2) * scale;
  let rects = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
    if (best[y][x] === 1) rects += `<rect x="${(x + border) * scale}" y="${(y + border) * scale}" width="${scale}" height="${scale}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}"><rect width="${dim}" height="${dim}" fill="#fff"/><g fill="#000">${rects}</g></svg>`;
}
