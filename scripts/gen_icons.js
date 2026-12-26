/* 生成 PWA 图标（纯标准库，无需依赖）：icons/icon-192.png 与 icon-512.png */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function makeIcon(size) {
  const bg = [14, 165, 233];   // 天蓝 #0ea5e9
  const white = [255, 255, 255];
  const left = Math.round(size * 140 / 512);
  const right = Math.round(size * 372 / 512);
  const top = Math.round(size * 120 / 512);
  const bottom = Math.round(size * 392 / 512);
  const cx = size / 2;
  const spine = Math.max(2, Math.round(size * 7 / 512));

  const raw = Buffer.alloc(size * (size * 4 + 1));
  let off = 0;
  for (let y = 0; y < size; y++) {
    raw[off++] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      let px;
      if (x >= left && x <= right && y >= top && y <= bottom) {
        px = Math.abs(x - cx) <= spine ? bg : white; // 白色书页 + 天蓝书脊
      } else {
        px = bg;
      }
      raw[off++] = px[0]; raw[off++] = px[1]; raw[off++] = px[2]; raw[off++] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type: RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

const iconsDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(iconsDir, { recursive: true });
fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), makeIcon(192));
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), makeIcon(512));
console.log('已生成：icons/icon-192.png, icons/icon-512.png');
