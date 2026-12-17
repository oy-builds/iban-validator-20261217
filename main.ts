// Bulk IBAN checksum validator (ISO 13616 mod-97).
//
// One pass over the input bytes. Spaces are skipped and a-z is folded to
// A-Z as bytes arrive, so no per-line strings are ever built. The first
// four compact characters are parsed separately from the body: that keeps
// the hot body loop free of position checks, and lets a line that is
// already known to be invalid be skipped with a native newline search.
//
// Checksum: the rearranged number is body ++ head, where the head
// (two letters + two check digits) always expands to six digits, and
// 10^6 mod 97 = 27. So the result is (bodyMod * 27 + headValue) mod 97,
// with bodyMod accumulated digit/letter by letter and reduced whenever
// it grows past a hundred thousand, keeping intermediates small integers.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const names = readdirSync(inDir);
let name = names[0];
for (let k = 0; k < names.length; k++) {
  if (names[k].endsWith('.in')) { name = names[k]; break; }
}
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;

let out = Buffer.allocUnsafe(n > 1048576 ? n : 1048576);
let o = 0;

function grow() {
  const bigger = Buffer.allocUnsafe(out.length * 2);
  out.copy(bigger, 0, 0, o);
  out = bigger;
}

// Emit "XX INVALID\n" (also used for empty / spaces-only lines).
function emitXX() {
  if (o + 11 > out.length) grow();
  out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
  out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
  out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
  o += 11;
}

function emit(c0, c1, valid) {
  if (o + 11 > out.length) grow();
  out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
  if (valid) {
    out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76;
    out[o + 6] = 73; out[o + 7] = 68; out[o + 8] = 10;
    o += 9;
  } else {
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
  }
}

let i = 0;
while (i < n) {
  // First compact character.
  let b = buf[i];
  while (b === 32) { i++; if (i >= n) break; b = buf[i]; }
  if (i >= n) { emitXX(); break; }
  if (b === 10) { i++; emitXX(); continue; }
  i++;
  let c0 = b;
  if (c0 >= 97 && c0 <= 122) c0 -= 32;
  if (c0 < 65 || c0 > 90) {
    emitXX();
    const e = buf.indexOf(10, i);
    i = e === -1 ? n : e + 1;
    continue;
  }

  // Second compact character.
  while (i < n && buf[i] === 32) i++;
  if (i >= n) { emitXX(); break; }
  b = buf[i];
  if (b === 10) { i++; emitXX(); continue; }
  i++;
  let c1 = b;
  if (c1 >= 97 && c1 <= 122) c1 -= 32;
  if (c1 < 65 || c1 > 90) {
    emitXX();
    const e = buf.indexOf(10, i);
    i = e === -1 ? n : e + 1;
    continue;
  }

  // Two check digits.
  let check = 0;
  let bad = false;
  for (let p = 0; p < 2; p++) {
    while (i < n && buf[i] === 32) i++;
    if (i >= n) { bad = true; break; }
    b = buf[i];
    if (b === 10) { i++; bad = true; break; }
    i++;
    if (b < 48 || b > 57) { bad = true; break; }
    check = check * 10 + (b - 48);
  }
  if (bad) {
    emit(c0, c1, false);
    if (i < n && buf[i - 1] !== 10) {
      const e = buf.indexOf(10, i);
      i = e === -1 ? n : e + 1;
    }
    continue;
  }

  // Body: compact positions 4..33, accumulating the mod-97 remainder.
  let pos = 4;
  let r = 0;
  let done = false;
  // Digit first: most body bytes are digits. The length cap is checked
  // inside the reduction branch (taken every few characters) instead of
  // on every byte, plus once at the end; a too-long line is abandoned to
  // the native newline search within a few characters of passing 34.
  while (i < n) {
    b = buf[i++];
    if (b >= 48 && b <= 57) {
      r = r * 10 + (b - 48);
    } else if (b >= 65 && b <= 90) {
      r = r * 100 + (b - 55);
    } else if (b === 32) {
      continue;
    } else if (b === 10) {
      done = true;
      break;
    } else if (b >= 97 && b <= 122) {
      r = r * 100 + (b - 87);
    } else {
      bad = true;
      break;
    }
    pos++;
    if (r >= 100000) {
      r %= 97;
      if (pos > 34) { bad = true; break; }
    }
  }
  if (bad && !done) {
    const e = buf.indexOf(10, i);
    i = e === -1 ? n : e + 1;
  }

  let valid = false;
  if (!bad && pos >= 15 && pos <= 34) {
    const head = ((c0 - 55) * 100 + (c1 - 55)) * 100 + check;
    valid = (r * 27 + head) % 97 === 1;
  }
  emit(c0, c1, valid);
}

const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
writeFileSync(outDir + '/' + outName, out.subarray(0, o));
