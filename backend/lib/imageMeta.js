// Remove the hidden details a picture carries (where and when it was taken, the phone, the owner's name)
// before it is published on the website. JPG keeps only which way up it goes (phones store that there too,
// without it some photos would show sideways). Returns the cleaned picture, or null if it can't be read.

const JPEG_KEEP = new Set([0xe0, 0xee]); // JFIF, Adobe colour info (APP2 only when it is the colour profile)
const PNG_DROP = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);
const WEBP_DROP = new Set(['EXIF', 'XMP ']);

/** The "which way up" value (1-8) inside a JPG's EXIF block, or 0. */
function orientationOf(exif) {
  try {
    if (exif.slice(0, 6).toString('latin1') !== 'Exif\0\0') return 0;
    const t = exif.slice(6);
    const le = t.slice(0, 2).toString('latin1') === 'II';
    const r16 = (o) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
    const r32 = (o) => (le ? t.readUInt32LE(o) : t.readUInt32BE(o));
    const ifd = r32(4);
    for (let k = 0, n = r16(ifd); k < n; k++) {
      const e = ifd + 2 + k * 12;
      if (r16(e) === 0x0112) { const v = r16(e + 8); return v >= 1 && v <= 8 ? v : 0; }
    }
  } catch (e) { /* a broken block: no value */ }
  return 0;
}

/** A tiny EXIF block holding only the orientation. */
function orientationSegment(v) {
  const tiff = Buffer.alloc(26);
  tiff.write('MM', 0, 'latin1'); tiff.writeUInt16BE(42, 2); tiff.writeUInt32BE(8, 4);
  tiff.writeUInt16BE(1, 8);                                              // one entry
  tiff.writeUInt16BE(0x0112, 10); tiff.writeUInt16BE(3, 12); tiff.writeUInt32BE(1, 14); tiff.writeUInt16BE(v, 18);
  // next IFD = 0 (already zero)
  const data = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]); head.writeUInt16BE(data.length + 2, 2);
  return Buffer.concat([head, data]);
}

function cleanJpeg(buf) {
  const out = [buf.slice(0, 2)];
  let i = 2, orientation = 0, afterApp0 = 1;
  while (i + 2 <= buf.length) {                                         // (the end marker is the last 2 bytes)
    if (buf[i] !== 0xff) return null;
    const m = buf[i + 1];
    if (m === 0xff) { i++; continue; }                                  // fill byte
    if (m === 0xd9) {                                                   // the end: anything after it (a motion photo's video...) is dropped
      out.push(buf.slice(i, i + 2));
      if (orientation > 1) out.splice(afterApp0, 0, orientationSegment(orientation));
      return Buffer.concat(out);
    }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { out.push(buf.slice(i, i + 2)); i += 2; continue; }
    if (i + 4 > buf.length) return null;
    const end = i + 2 + buf.readUInt16BE(i + 2);
    if (end > buf.length) return null;
    if (m === 0xe1 && !orientation) orientation = orientationOf(buf.slice(i + 4, end));
    const isApp = m >= 0xe0 && m <= 0xef;
    const icc = m === 0xe2 && buf.slice(i + 4, i + 16).toString('latin1') === 'ICC_PROFILE\0'; // (APP2 also carries extra pictures)
    if (!(isApp && !JPEG_KEEP.has(m) && !icc) && m !== 0xfe) {         // drop other APP blocks and comments
      out.push(buf.slice(i, end));
      if (m === 0xe0) afterApp0 = out.length;
    }
    i = end;
    if (m === 0xda) {                                                   // a scan: its picture data runs to the next real marker
      let j = i;
      while (j + 1 < buf.length && !(buf[j] === 0xff && buf[j + 1] !== 0x00 && !(buf[j + 1] >= 0xd0 && buf[j + 1] <= 0xd7) && buf[j + 1] !== 0xff)) j++;
      if (j + 1 >= buf.length) return null;
      out.push(buf.slice(i, j));
      i = j;
    }
  }
  return null;
}

function cleanPng(buf) {
  const out = [buf.slice(0, 8)];
  let i = 8;
  while (i + 12 <= buf.length) {
    const end = i + 12 + buf.readUInt32BE(i);
    if (end > buf.length) return null;
    const type = buf.slice(i + 4, i + 8).toString('latin1');
    if (!PNG_DROP.has(type)) out.push(buf.slice(i, end));
    if (type === 'IEND') return Buffer.concat(out);
    i = end;
  }
  return null;
}

function cleanWebp(buf) {
  const out = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const size = buf.readUInt32LE(i + 4);
    const end = i + 8 + size + (size % 2);                              // chunks are padded to an even length
    if (i + 8 + size > buf.length) return null;
    const type = buf.slice(i, i + 4).toString('latin1');
    if (!WEBP_DROP.has(type)) {
      const chunk = Buffer.from(buf.slice(i, Math.min(end, buf.length)));
      if (type === 'VP8X') chunk[8] &= ~0x0c;                          // no EXIF / XMP any more
      out.push(chunk);
    }
    i = end;
  }
  const body = Buffer.concat(out);
  const head = Buffer.from(buf.slice(0, 12)); head.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([head, body]);
}

/** GIF: drop comments and application blocks (XMP...) except the one that makes it loop. */
function cleanGif(buf) {
  const out = [];
  let i = 13;
  if (buf.length < 14) return null;
  if (buf[10] & 0x80) i += 3 * (2 << (buf[10] & 7));                    // global colour table
  if (i > buf.length) return null;
  out.push(buf.slice(0, i));
  // the end of a run of sub-blocks, or -1 if it is cut off
  const subBlocks = (j) => { while (j < buf.length && buf[j]) j += buf[j] + 1; return j < buf.length ? j + 1 : -1; };
  while (i < buf.length) {
    const b = buf[i];
    if (b === 0x3b) { out.push(buf.slice(i, i + 1)); return Buffer.concat(out); } // the end: nothing after it
    if (b === 0x21) {
      if (i + 2 >= buf.length) return null;
      const label = buf[i + 1];
      const end = subBlocks(i + 2);
      if (end < 0) return null;
      const app = label === 0xff ? buf.slice(i + 3, i + 14).toString('latin1') : '';
      const keep = label === 0xf9 || label === 0x01 || (label === 0xff && (app === 'NETSCAPE2.0' || app === 'ANIMEXTS1.0'));
      if (keep) out.push(buf.slice(i, end));
      i = end;
    } else if (b === 0x2c) {
      if (i + 10 > buf.length) return null;                              // the 10-byte picture header
      let j = i + 10;
      if (buf[i + 9] & 0x80) j += 3 * (2 << (buf[i + 9] & 7));        // local colour table
      const end = j + 1 < buf.length ? subBlocks(j + 1) : -1;             // (after the LZW size byte)
      if (end < 0) return null;
      out.push(buf.slice(i, end));
      i = end;
    } else return null;
  }
  return null;
}

/** mime: from privateDocs.sniff, or 'image/gif'. */
function stripImageMeta(buf, mime) {
  try {
    if (mime === 'image/jpeg') return cleanJpeg(buf);
    if (mime === 'image/png') return cleanPng(buf);
    if (mime === 'image/webp') return cleanWebp(buf);
    if (mime === 'image/gif') return cleanGif(buf);
  } catch (e) { /* unreadable */ }
  return null;
}

module.exports = { stripImageMeta, orientationOf };
