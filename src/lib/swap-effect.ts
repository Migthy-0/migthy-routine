// The swap effect: the card turns to dust, two nebulae collide and the new card is born.
// It paints the card onto a canvas and never reads pixels back, so cross-origin thumbnails are safe.

/** Milliseconds: dust until DUST, content changes at SWAP, collision and birth at HIT. */
const DUST = 1000;
const SWAP = 950;
const HIT = 1600;
const END = 2300;

export interface Effect {
  /** Jump to the end state now (day or filter change, resize, hidden tab). */
  finish(): void;
}

function paint(card: HTMLElement, scale: number): HTMLCanvasElement {
  const box = card.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(box.width * scale);
  canvas.height = Math.ceil(box.height * scale);
  const g = canvas.getContext('2d')!;
  g.scale(scale, scale);
  const range = document.createRange();
  for (const el of [card, ...card.querySelectorAll<HTMLElement>('*')]) {
    if ((el as Element as SVGElement).ownerSVGElement) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (!r.width || cs.visibility === 'hidden') continue;
    const x = r.left - box.left;
    const y = r.top - box.top;
    const radius = parseFloat(cs.borderTopLeftRadius) || 0;
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, r.width, r.height, Math.min(radius, r.width / 2, r.height / 2));
    else g.rect(x, y, r.width, r.height);
    g.fillStyle = cs.backgroundColor;
    g.fill();
    if (parseFloat(cs.borderTopWidth)) {
      g.strokeStyle = cs.borderTopColor;
      g.lineWidth = parseFloat(cs.borderTopWidth);
      g.stroke();
    }
    if (el instanceof HTMLImageElement && el.naturalWidth) {
      const p = parseFloat(cs.paddingLeft) || 0;
      g.drawImage(el, x + p, y + p, r.width - 2 * p, r.height - 2 * p);
    }
    if (el.tagName.toLowerCase() === 'svg') {
      g.save();
      g.translate(x, y);
      g.scale(r.width / 24, r.height / 24);
      g.strokeStyle = cs.color;
      g.lineWidth = 2;
      g.lineCap = 'round';
      el.querySelectorAll('path').forEach((p) => g.stroke(new Path2D(p.getAttribute('d')!)));
      g.restore();
      continue;
    }
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    g.fillStyle = cs.color;
    g.textBaseline = 'middle';
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      for (const word of (node as Text).data.matchAll(/\S+/g)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const q = range.getClientRects()[0];
        if (!q) continue;
        const text = cs.textTransform === 'uppercase' ? word[0].toUpperCase() : word[0];
        g.fillText(text, q.left - box.left, q.top - box.top + q.height / 2);
      }
    }
  }
  return canvas;
}

function puff(rgb: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, `rgba(${rgb},.85)`);
  gradient.addColorStop(0.45, `rgba(${rgb},.32)`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  return canvas;
}

/**
 * Runs the effect over `card`. `swap` changes the card's content and is called exactly once;
 * `done` is called once the card is back to normal. Throws, before touching the card, without a 2d canvas.
 */
export function runEffect(card: HTMLElement, swap: () => void, done: () => void): Effect {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const W = window.innerWidth;
  let H = window.innerHeight;
  const canvas = document.createElement('canvas');
  canvas.className = 'fx';
  canvas.setAttribute('aria-hidden', 'true');
  // CSS size in px, matching the backing store, so nothing stretches while the viewport height changes.
  const fit = () => {
    canvas.height = H * dpr;
    canvas.style.height = `${H}px`;
  };
  canvas.width = W * dpr;
  fit();
  const g = canvas.getContext('2d');
  if (!g) throw new Error('no 2d canvas');
  const snap = paint(card, dpr);

  const b0 = card.getBoundingClientRect();
  const w = b0.width;
  const h0 = b0.height;
  // Nebulae and blast keep a phone-sized scale: on a wide card they would burn out to white blobs.
  const fw = Math.min(w, 460);
  const size = Math.max(6, Math.sqrt((w * h0) / 2200));
  const bits: Array<{ x: number; y: number; d: number; vx: number; vy: number; p: number }> = [];
  for (let y = 0; y < h0; y += size)
    for (let x = 0; x < w; x += size)
      bits.push({
        x,
        y,
        d: (x / w) * 450 + (y / h0) * 60 + Math.random() * 130,
        vx: 20 + Math.random() * 90,
        vy: -20 - Math.random() * 90,
        p: Math.random() * 6.3,
      });
  // cyan, violet, pink: accent, accent-2 and clau
  const colors = [puff('34,211,238'), puff('167,139,250'), puff('249,168,212')];
  const cloud = (side: -1 | 1) =>
    Array.from({ length: 16 }, (_, i) => ({
      side,
      a: Math.random() * 6.3,
      r: Math.random() * 0.34,
      s: 0.3 + Math.random() * 0.4,
      v: (Math.random() - 0.5) * 5,
      c: colors[side < 0 ? (i % 3 ? 0 : 1) : i % 3 ? 2 : 1],
    }));
  const clouds = [...cloud(-1), ...cloud(1)];
  const sparks = Array.from({ length: 70 }, () => ({
    a: Math.random() * 6.3,
    v: 0.35 + Math.random() * 0.65,
    c: ['#22d3ee', '#a78bfa', '#f9a8d4', '#e8edf4'][(Math.random() * 4) | 0],
  }));

  let raf = 0;
  let t0: number | null = null;
  let swapped = false;
  let born = false;
  let ended = false;
  const animations: Array<Animation | undefined> = [];

  const doSwap = () => {
    if (swapped) return;
    swapped = true;
    swap();
    const h1 = card.getBoundingClientRect().height;
    card.style.overflow = 'hidden';
    animations.push(card.animate?.([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: 500, easing: 'ease-in-out' }));
  };

  const reveal = () => {
    if (born) return;
    born = true;
    card.style.opacity = '';
    animations.push(
      card.animate?.(
        [
          { clipPath: 'circle(0% at 50% 50%)', transform: 'scale(.82)', filter: 'brightness(3) saturate(2)' },
          { clipPath: 'circle(75% at 50% 50%)', transform: 'scale(1.025)', filter: 'brightness(1.5)', offset: 0.65 },
          { clipPath: 'circle(100% at 50% 50%)', transform: 'scale(1)', filter: 'brightness(1)' },
        ],
        { duration: END - HIT, easing: 'ease-out' },
      ),
    );
  };

  // A height-only change is the mobile address bar showing or hiding: carry on. A new width moves the layout.
  function resize() {
    if (window.innerWidth !== W) return finish();
    H = window.innerHeight;
    fit();
  }

  function finish() {
    if (ended) return;
    ended = true;
    animations.forEach((a) => a?.cancel());
    cancelAnimationFrame(raf);
    clearTimeout(guard);
    canvas.remove();
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', finish);
    if (!swapped) {
      swapped = true;
      swap();
    }
    card.style.opacity = card.style.pointerEvents = card.style.overflow = '';
    done();
  }

  function frame(now: number) {
    if (ended || !g) return;
    t0 ??= now;
    const t = now - t0;
    if (t >= END) return finish();
    if (t >= SWAP) doSwap();
    if (t >= HIT) reveal();
    const b = card.getBoundingClientRect();
    const cx = b.left + w / 2;
    const cy = b.top + b.height / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath();
    // Never paint over the sticky day nav.
    const top = document.querySelector('nav.days')?.getBoundingClientRect().bottom ?? 0;
    g.rect(0, Math.max(0, top), W, H);
    g.clip();
    if (t < DUST + 200) {
      for (const p of bits) {
        const k = Math.max(0, (t - p.d) / 520);
        if (k >= 1) continue;
        const sw = Math.min(size, w - p.x);
        const sh = Math.min(size, h0 - p.y);
        const s = 1 - k * 0.7;
        const x = b.left + p.x + p.vx * k * k + Math.sin(p.p + k * 7) * 9 * k;
        const y = b.top + p.y + p.vy * k * k;
        g.globalAlpha = 1 - k * k;
        g.drawImage(snap, p.x * dpr, p.y * dpr, sw * dpr, sh * dpr, x, y, sw * s + (k ? 0 : 0.6), sh * s + (k ? 0 : 0.6));
        if (k) {
          g.globalAlpha = Math.min(1, k * 3) * (1 - k) * 0.85;
          g.fillStyle = p.p < 4 ? '#d8b48c' : p.p < 5.3 ? '#a78bfa' : '#fbbf24';
          g.fillRect(x, y, sw * s * 0.75, sh * s * 0.75);
        }
      }
    }
    g.globalCompositeOperation = 'lighter';
    if (t > 650) {
      const come = Math.min(1, (t - 650) / (HIT - 650));
      const e = come * come * come;
      const after = Math.max(0, (t - HIT) / (END - HIT));
      for (const p of clouds) {
        const a = p.a + p.v * (t / 1000);
        const gap = p.side * (fw * 0.62) * (1 - e);
        const spread = 1 - e * 0.55 + after * 2.6;
        const x = cx + gap + Math.cos(a) * p.r * fw * spread;
        const y = cy + Math.sin(a) * p.r * Math.min(b.height, 260) * spread;
        const s = p.s * fw * (0.65 + after * 0.4);
        g.globalAlpha = Math.min(1, come * 3) * (1 - after) * 0.75;
        g.drawImage(p.c, x - s / 2, y - s / 2, s, s);
      }
    }
    if (t >= HIT) {
      const k = (t - HIT) / (END - HIT);
      const out = 1 - (1 - k) * (1 - k);
      const flash = Math.max(0, 1 - k * 3.2);
      if (flash) {
        const R = fw * 0.75;
        const gradient = g.createRadialGradient(cx, cy, 0, cx, cy, R);
        gradient.addColorStop(0, `rgba(255,255,255,${flash})`);
        gradient.addColorStop(0.35, `rgba(167,139,250,${flash * 0.6})`);
        gradient.addColorStop(1, 'rgba(34,211,238,0)');
        g.globalAlpha = 1;
        g.fillStyle = gradient;
        g.fillRect(cx - R, cy - R, R * 2, R * 2);
      }
      g.globalAlpha = 1 - k;
      g.strokeStyle = '#22d3ee';
      g.lineWidth = 10 * (1 - k) + 1;
      g.beginPath();
      g.arc(cx, cy, out * fw * 0.8, 0, 6.3);
      g.stroke();
      g.strokeStyle = '#a78bfa';
      g.lineWidth = 4 * (1 - k) + 1;
      g.beginPath();
      g.arc(cx, cy, out * fw * 0.58, 0, 6.3);
      g.stroke();
      for (const p of sparks) {
        g.fillStyle = p.c;
        const d = out * p.v * fw * 0.85;
        g.fillRect(cx + Math.cos(p.a) * d, cy + Math.sin(p.a) * d * 0.8, 3, 3);
      }
    }
    g.restore();
    raf = requestAnimationFrame(frame);
  }

  const guard = setTimeout(finish, END + 600); // rAF can stall (hidden frame): always end in a valid state
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', finish);
  // First draw the intact card, then hide the real one.
  document.body.append(canvas);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.drawImage(snap, b0.left, b0.top, w, h0);
  card.style.opacity = '0';
  card.style.pointerEvents = 'none';
  raf = requestAnimationFrame(frame);
  return { finish };
}
