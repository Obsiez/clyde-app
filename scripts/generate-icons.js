import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const publicDir = path.resolve('public');
const brandLogoPath = path.resolve('public/assets/aistudio/brand-logo_3719b1ff.png');

// Decode RGBA8 PNG from disk using pure Node zlib
function decodePNG(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8;
  let w = 0;
  let h = 0;
  const idats = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
    } else if (type === 'IDAT') {
      idats.push(data);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const bpp = 4;
  const stride = w * bpp;
  const pixels = Buffer.alloc(w * h * bpp);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowIn + x];
      const a = x >= bpp ? pixels[rowOut + x - bpp] : 0;
      const b = y > 0 ? pixels[rowOut - stride + x] : 0;
      const c = x >= bpp && y > 0 ? pixels[rowOut - stride + x - bpp] : 0;
      pixels[rowOut + x] =
        (f === 1
          ? val + a
          : f === 2
          ? val + b
          : f === 3
          ? val + ((a + b) >> 1)
          : f === 4
          ? val + paeth(a, b, c)
          : val) & 0xff;
    }
  }
  return { w, h, pixels };
}

// Zero-dependency RGBA8 PNG encoder with Sub filtering
function encodePNG(width, height, rgba) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([typeBuf, data]);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(body), 0);
    return Buffer.concat([lenBuf, body, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOut = y * (stride + 1);
    const rowIn = y * stride;
    raw[rowOut] = 1;
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? rgba[rowIn + x - 4] : 0;
      raw[rowOut + 1 + x] = (rgba[rowIn + x] - left) & 0xff;
    }
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Load authentic CLYDE 5-ribbon emblem alpha mask from brand-logo_3719b1ff.png
const brandPng = decodePNG(brandLogoPath);
const MARK_X0 = 196;
const MARK_Y0 = 307;
const MARK_W = 256;
const MARK_H = 386;
const markAlpha = new Float32Array(MARK_W * MARK_H);
for (let y = 0; y < MARK_H; y++) {
  for (let x = 0; x < MARK_W; x++) {
    const i = ((MARK_Y0 + y) * brandPng.w + (MARK_X0 + x)) * 4;
    markAlpha[y * MARK_W + x] = brandPng.pixels[i + 3] / 255;
  }
}

// Bilinear alpha sampler in normalized [0..1] mark coordinates (preserving exact 256:386 ratio)
function sampleMarkAlpha(nx, ny) {
  if (nx < 0 || nx >= 1 || ny < 0 || ny >= 1) return 0;
  const fx = nx * (MARK_W - 1);
  const fy = ny * (MARK_H - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(MARK_W - 1, x0 + 1);
  const y1 = Math.min(MARK_H - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const a00 = markAlpha[y0 * MARK_W + x0];
  const a10 = markAlpha[y0 * MARK_W + x1];
  const a01 = markAlpha[y1 * MARK_W + x0];
  const a11 = markAlpha[y1 * MARK_W + x1];
  return lerp(lerp(a00, a10, tx), lerp(a01, a11, tx), ty);
}

// Signed distance to rounded rectangle centered at (0,0) with half-size (hx, hy) and corner radius r
function sdRoundedBox(px, py, hx, hy, r) {
  const qx = Math.abs(px) - (hx - r);
  const qy = Math.abs(py) - (hy - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/**
 * Ultra-minimal CLYDE dark canvas (#0D0D0E) with subtle border halo.
 */
function sampleStudioSurface(mx, my) {
  const dx = mx - 0.5;
  const dy = my - 0.5;
  const rad = clamp(Math.hypot(dx, dy) * 1.414, 0, 1);

  // Pure minimal monolith dark (#121214 -> #0D0D0E)
  const r = lerp(17, 13, Math.pow(rad, 1.4));
  const g = lerp(17, 13, Math.pow(rad, 1.4));
  const b = lerp(19, 14, Math.pow(rad, 1.4));
  return [r, g, b];
}

const SS_OFFSETS = [-0.375, -0.125, 0.125, 0.375];

function compositeMark(r, g, b, dx, dy, markHeightPx) {
  const markWidthPx = markHeightPx * (MARK_W / MARK_H);
  const nx = dx / markWidthPx + 0.5;
  const ny = dy / markHeightPx + 0.5;
  if (nx >= -0.08 && nx <= 1.08 && ny >= -0.08 && ny <= 1.08) {
    // Soft ambient drop shadow beneath mark
    const shadowA = sampleMarkAlpha(nx, ny - 0.028) * 0.42;
    if (shadowA > 0.001) {
      r = lerp(r, 4, shadowA);
      g = lerp(g, 6, shadowA);
      b = lerp(b, 12, shadowA);
    }

    // Crisp porcelain-white CLYDE emblem
    const fgA = sampleMarkAlpha(nx, ny);
    if (fgA > 0.001) {
      const topSheen = clamp(1 - ny, 0, 1);
      const inkR = lerp(236, 255, topSheen);
      const inkG = lerp(240, 255, topSheen);
      const inkB = lerp(248, 255, topSheen);
      r = lerp(r, inkR, fgA);
      g = lerp(g, inkG, fgA);
      b = lerp(b, inkB, fgA);
    }
  }
  return [r, g, b];
}

function renderAppIcon(size, { mode, markHeightRatio }) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const markHeightPx = size * markHeightRatio;
  const halfBox = size * 0.485;
  const cornerR = size * 0.235;
  const rimWidth = Math.max(1.25, size * 0.006);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dxC = px + 0.5 - cx;
      const dyC = py + 0.5 - cy;
      const idx = (py * size + px) * 4;

      if (mode === 'full-bleed') {
        let sumR = 0, sumG = 0, sumB = 0;
        for (let sy = 0; sy < 4; sy++) {
          for (let sx = 0; sx < 4; sx++) {
            const dx = dxC + SS_OFFSETS[sx];
            const dy = dyC + SS_OFFSETS[sy];
            const mx = 0.5 + dx / size;
            const my = 0.5 + dy / size;
            let [r, g, b] = sampleStudioSurface(mx, my);
            [r, g, b] = compositeMark(r, g, b, dx, dy, markHeightPx);
            sumR += r;
            sumG += g;
            sumB += b;
          }
        }
        rgba[idx] = Math.round(clamp(sumR / 16, 0, 255));
        rgba[idx + 1] = Math.round(clamp(sumG / 16, 0, 255));
        rgba[idx + 2] = Math.round(clamp(sumB / 16, 0, 255));
        rgba[idx + 3] = 255;
        continue;
      }

      const sd = sdRoundedBox(dxC, dyC, halfBox, halfBox, cornerR);
      if (sd >= 1.0) continue;
      const alpha = clamp(0.5 - sd, 0, 1);
      if (alpha <= 0.001) continue;

      let sumR = 0, sumG = 0, sumB = 0;
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const dx = dxC + SS_OFFSETS[sx];
          const dy = dyC + SS_OFFSETS[sy];
          const mx = 0.5 + dx / (halfBox * 2);
          const my = 0.5 + dy / (halfBox * 2);
          let [r, g, b] = sampleStudioSurface(mx, my);

          // Crisp glass inner rim highlight
          const innerDist = Math.abs(sdRoundedBox(dx, dy, halfBox - rimWidth * 0.7, halfBox - rimWidth * 0.7, cornerR - rimWidth * 0.7));
          const rimFactor = 1 - smoothstep(rimWidth * 0.25, rimWidth * 1.15, innerDist);
          if (rimFactor > 0.001) {
            const directional = lerp(0.32, 0.06, clamp((mx + my) * 0.5, 0, 1));
            r = lerp(r, 219, rimFactor * directional);
            g = lerp(g, 234, rimFactor * directional);
            b = lerp(b, 254, rimFactor * directional);
          }

          [r, g, b] = compositeMark(r, g, b, dx, dy, markHeightPx);
          sumR += r;
          sumG += g;
          sumB += b;
        }
      }

      rgba[idx] = Math.round(clamp(sumR / 16, 0, 255));
      rgba[idx + 1] = Math.round(clamp(sumG / 16, 0, 255));
      rgba[idx + 2] = Math.round(clamp(sumB / 16, 0, 255));
      rgba[idx + 3] = Math.round(clamp(alpha * 255, 0, 255));
    }
  }
  return encodePNG(size, size, rgba);
}

function renderSplashScreen(width, height) {
  const rgba = Buffer.alloc(width * height * 4);
  const outerBg = [13, 13, 14]; // #0D0D0E CLYDE Monolith
  const cx = width * 0.5;
  const cy = height * 0.5;
  const badgeSize = Math.round(Math.min(width, height) * 0.27);
  const halfBox = badgeSize * 0.5;
  const cornerR = badgeSize * 0.245;
  const rimWidth = Math.max(1.5, badgeSize * 0.006);
  const markHeightPx = badgeSize * 0.62;

  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const idx = (py * width + px) * 4;
      const dxC = px + 0.5 - cx;
      const dyC = py + 0.5 - cy;
      const sd = sdRoundedBox(dxC, dyC, halfBox, halfBox, cornerR);

      if (sd >= 1.2) {
        // Subtle ambient cobalt aura around badge
        const radial = Math.hypot(dxC, dyC) / (badgeSize * 2.2);
        const aura = Math.exp(-radial * radial * 3.5) * 0.14;
        rgba[idx] = Math.round(lerp(outerBg[0], 37, aura));
        rgba[idx + 1] = Math.round(lerp(outerBg[1], 99, aura));
        rgba[idx + 2] = Math.round(lerp(outerBg[2], 235, aura));
        rgba[idx + 3] = 255;
        continue;
      }

      const cov = clamp(0.5 - sd, 0, 1);
      const mx = 0.5 + dxC / badgeSize;
      const my = 0.5 + dyC / badgeSize;
      let [mr, mg, mb] = sampleStudioSurface(mx, my);
      const innerDist = Math.abs(sdRoundedBox(dxC, dyC, halfBox - rimWidth * 0.7, halfBox - rimWidth * 0.7, cornerR - rimWidth * 0.7));
      const rimFactor = 1 - smoothstep(rimWidth * 0.25, rimWidth * 1.15, innerDist);
      if (rimFactor > 0.001) {
        const directional = lerp(0.32, 0.06, clamp((mx + my) * 0.5, 0, 1));
        mr = lerp(mr, 219, rimFactor * directional);
        mg = lerp(mg, 234, rimFactor * directional);
        mb = lerp(mb, 254, rimFactor * directional);
      }
      [mr, mg, mb] = compositeMark(mr, mg, mb, dxC, dyC, markHeightPx);

      rgba[idx] = Math.round(clamp(lerp(outerBg[0], mr, cov), 0, 255));
      rgba[idx + 1] = Math.round(clamp(lerp(outerBg[1], mg, cov), 0, 255));
      rgba[idx + 2] = Math.round(clamp(lerp(outerBg[2], mb, cov), 0, 255));
      rgba[idx + 3] = 255;
    }
  }
  return encodePNG(width, height, rgba);
}

const targets = [
  { file: 'icon-512.png', size: 512, mode: 'squircle-transparent', markHeightRatio: 0.62 },
  { file: 'icon-192.png', size: 192, mode: 'squircle-transparent', markHeightRatio: 0.62 },
  { file: 'icon-512-maskable.png', size: 512, mode: 'full-bleed', markHeightRatio: 0.52 },
  { file: 'icon-192-maskable.png', size: 192, mode: 'full-bleed', markHeightRatio: 0.52 },
  { file: 'apple-touch-icon.png', size: 180, mode: 'full-bleed', markHeightRatio: 0.60 },
];

for (const t of targets) {
  const png = renderAppIcon(t.size, t);
  fs.writeFileSync(path.join(publicDir, t.file), png);
  console.log(`Generated ${t.file} (${t.size}x${t.size}, ${png.length} bytes)`);
}

const splashPng = renderSplashScreen(1170, 2532);
fs.writeFileSync(path.join(publicDir, 'apple-splash.png'), splashPng);
console.log(`Generated apple-splash.png (1170x2532, ${splashPng.length} bytes)`);
