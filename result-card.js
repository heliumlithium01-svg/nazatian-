/* NAZATIAN — result card generator (pure Canvas, no dependencies). Output: 1080×1350 PNG. */
const W = 1080, H = 1350;
const C = { green: '#16834A', soft: '#EAF5ED', ink: '#171717', gray: '#737373', line: '#EAEAEA' };
const BN = '"Hind Siliguri", "Noto Sans Bengali", sans-serif';
const EN = 'Inter, "Helvetica Neue", Arial, sans-serif';

const loadImage = src => new Promise((res, rej) => {
  const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Image failed: ' + src)); i.src = src;
});

async function ensureFonts() {
  if (!document.fonts) return;
  const specs = ['700 40px "Hind Siliguri"', '500 40px "Hind Siliguri"', '400 40px "Hind Siliguri"', '800 40px Inter', '500 40px Inter'];
  try {
    await Promise.all(specs.map(s => document.fonts.load(s, 'অআকখ0123 ABC')));
    await document.fonts.ready;
  } catch { /* fall back to system fonts */ }
}

function wrap(ctx, text, maxW) {
  const words = text.split(' '), lines = []; let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function drawContain(ctx, img, x, y, w, h) {
  const r = Math.min(w / img.width, h / img.height), dw = img.width * r, dh = img.height * r;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** data: { percent, label:{en,bn}, name, date:Date, photo:dataURL|null, logoSrc } → Blob (PNG) */
export async function renderCard(data) {
  await ensureFonts();
  const [logo, photo] = await Promise.all([
    loadImage(data.logoSrc || 'assets/logo.png'),
    data.photo ? loadImage(data.photo) : Promise.resolve(null)
  ]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.green; ctx.fillRect(0, 0, W, 14);
  // subtle decorative frame + corner dots
  ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.strokeRect(40, 54, W - 80, H - 94);
  ctx.fillStyle = C.soft;
  ctx.beginPath(); ctx.arc(W - 40, 54, 120, Math.PI * 0.5, Math.PI); ctx.lineTo(W - 40, 54); ctx.fill();
  ctx.beginPath(); ctx.arc(40, H - 40, 120, Math.PI * 1.5, Math.PI * 2); ctx.lineTo(40, H - 40); ctx.fill();

  // logo + branding
  drawContain(ctx, logo, W / 2 - 90, 70, 180, 165);
  ctx.fillStyle = C.green; ctx.font = `800 54px ${EN}`;
  ctx.save(); ctx.letterSpacing = '10px'; ctx.fillText('NAZATIAN', W / 2 + 5, 302); ctx.restore();
  ctx.fillStyle = C.ink; ctx.font = `700 46px ${BN}`;
  ctx.fillText('আপনি কত টুকু নাজাতিয়ান ?', W / 2, 366);

  // photo
  const cx = W / 2, cy = 548, r = 125;
  ctx.beginPath(); ctx.arc(cx, cy, r + 14, 0, Math.PI * 2); ctx.fillStyle = C.green; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  if (photo) {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    const s = Math.max(2 * r / photo.width, 2 * r / photo.height);
    ctx.drawImage(photo, cx - photo.width * s / 2, cy - photo.height * s / 2, photo.width * s, photo.height * s);
    ctx.restore();
  } else {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = C.soft; ctx.fill();
    drawContain(ctx, logo, cx - 82, cy - 75, 164, 150);
  }

  // name
  let base = 880;
  if (data.name) {
    ctx.fillStyle = C.ink; ctx.font = `700 44px ${BN}`;
    let n = data.name; while (ctx.measureText(n).width > 820 && n.length > 3) n = n.slice(0, -1);
    ctx.fillText(n, W / 2, 738); base = 935;
  }
  // percentage
  ctx.fillStyle = C.ink; ctx.font = `800 200px ${EN}`;
  const pct = String(data.percent), pw = ctx.measureText(pct).width;
  ctx.fillText(pct, W / 2 - 34, base);
  ctx.fillStyle = C.green; ctx.font = `700 90px ${EN}`;
  ctx.fillText('%', W / 2 - 34 + pw / 2 + 56, base);

  // title + tagline
  ctx.fillStyle = C.green; ctx.font = `700 52px ${BN}`;
  let ty = base + 80;
  for (const ln of wrap(ctx, data.label.bn, 900)) { ctx.fillText(ln, W / 2, ty); ty += 62; }
  ctx.fillStyle = C.gray; ctx.font = `500 32px ${BN}`;
  for (const ln of wrap(ctx, '“' + data.label.tag + '”', 880)) { ctx.fillText(ln, W / 2, ty - 8); ty += 42; }

  // footer
  ctx.fillStyle = C.line; ctx.fillRect(W / 2 - 60, H - 132, 120, 3);
  ctx.fillStyle = C.gray; ctx.font = `500 26px ${BN}`;
  ctx.fillText('মজার ছলে তৈরি • অফিসিয়াল নয়', W / 2, H - 92);
  ctx.font = `400 24px ${BN}`;
  const d = data.date instanceof Date ? data.date : new Date(data.date);
  ctx.fillText(d.toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' }), W / 2, H - 56);

  return new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('PNG export failed')), 'image/png'));
}

export const cardFileName = (percent, date = new Date()) =>
  `nazatian-${percent}percent-${date.toISOString().slice(0, 10)}.png`;
