/* The Fogharbour Clocktower — procedural scene painting.
   Every room is drawn on a 1280x720 canvas from layered shapes:
   themed walls and floors, prop painters, light glows and fog.
   No images, no external assets. */
'use strict';

const THEMES = {
  tower:     { wall: ['#2b3550', '#1a2238'], floor: ['#4a3826', '#2e2115'], trim: '#c9a45c', outdoor: false },
  gear:      { wall: ['#26304a', '#151d30'], floor: ['#3d3a36', '#232120'], trim: '#b98f42', outdoor: false },
  face:      { wall: ['#2e3350', '#1b1f38'], floor: ['#4a3826', '#2c2013'], trim: '#e8c987', outdoor: false },
  roof:      { wall: ['#101c36', '#0a1428'], floor: ['#333c52', '#1d2538'], trim: '#aebfd6', outdoor: true },
  office:    { wall: ['#33415e', '#1f2a44'], floor: ['#543f28', '#352612'], trim: '#c9a45c', outdoor: false },
  archive:   { wall: ['#3a3428', '#241f16'], floor: ['#4a3826', '#2c2013'], trim: '#d9b26a', outdoor: false },
  telegraph: { wall: ['#2c3a4a', '#1a2534'], floor: ['#453322', '#2a1e12'], trim: '#ffb85c', outdoor: false },
  cottage:   { wall: ['#4a3a2e', '#2e2318'], floor: ['#543f28', '#352612'], trim: '#ffb85c', outdoor: false },
  oil:       { wall: ['#2e3138', '#1a1d22'], floor: ['#33302c', '#1e1c1a'], trim: '#c96a3c', outdoor: false },
  lookout:   { wall: ['#0f1c38', '#081228'], floor: ['#2c364e', '#1a2236'], trim: '#aebfd6', outdoor: true },
  sewer:     { wall: ['#24382e', '#14221a'], floor: ['#1c2b26', '#0e1a16'], trim: '#7fd08c', outdoor: false },
  pump:      { wall: ['#2c3444', '#1a2030'], floor: ['#3a3a3c', '#222224'], trim: '#c96a3c', outdoor: false },
  cabin:     { wall: ['#3e2f22', '#261b12'], floor: ['#4a3620', '#2c1f10'], trim: '#d9b26a', outdoor: false },
  dock:      { wall: ['#12203e', '#0a162c'], floor: ['#3a3f4a', '#22262f'], trim: '#ffb85c', outdoor: true },
};

function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function rect(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
function circ(ctx, x, y, r, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function ring(ctx, x, y, r, w, stroke) {
  ctx.strokeStyle = stroke; ctx.lineWidth = w;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
}
function line(ctx, x0, y0, x1, y1, w, stroke) {
  ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}
function poly(ctx, pts, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function seeded(n) { let s = n >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* ---------- shared backdrop ---------- */
function drawBackdrop(ctx, theme, t) {
  const th = THEMES[theme] || THEMES.tower;
  rect(ctx, 0, 0, 1280, 720, grad(ctx, 0, 0, 0, 720, [[0, th.wall[0]], [0.72, th.wall[1]], [1, th.floor[1]]]));
  if (th.outdoor) {
    const rnd = seeded(theme.length * 977 + 13);
    for (let i = 0; i < 130; i++) {
      const x = rnd() * 1280, y = rnd() * 380, r = rnd() * 1.7 + 0.4;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t / 900 + i));
      ctx.fillStyle = `rgba(230,238,255,${(0.75 * tw).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // distant rooftops
    ctx.fillStyle = 'rgba(8,14,28,0.85)';
    const rnd2 = seeded(4242);
    let x = -20;
    while (x < 1300) {
      const w = 70 + rnd2() * 110, h = 60 + rnd2() * 90;
      ctx.fillRect(x, 560 - h, w, h + 60);
      poly(ctx, [[x - 6, 560 - h], [x + w / 2, 560 - h - 34], [x + w + 6, 560 - h]], 'rgba(8,14,28,0.9)');
      for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 3; wx++) {
        if (rnd2() > 0.55) rect(ctx, x + 12 + wx * (w / 3.2), 560 - h + 16 + wy * 30, 9, 13, 'rgba(255,190,100,0.85)');
      }
      x += w + 8;
    }
  } else {
    // wall panels + beams
    for (let i = 0; i < 8; i++) {
      const x = i * 160;
      rect(ctx, x, 0, 3, 560, 'rgba(0,0,0,0.28)');
      rect(ctx, x + 14, 40, 132, 470, 'rgba(255,255,255,0.025)');
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 14, 40, 132, 470);
    }
    rect(ctx, 0, 0, 1280, 26, 'rgba(0,0,0,0.45)');
    for (let i = 0; i < 6; i++) rect(ctx, 90 + i * 220, 0, 34, 44, 'rgba(20,14,8,0.8)');
    rect(ctx, 0, 548, 1280, 14, 'rgba(0,0,0,0.5)');
    rect(ctx, 0, 540, 1280, 4, th.trim + '55');
  }
  // floor with perspective planks
  poly(ctx, [[0, 562], [1280, 562], [1280, 720], [0, 720]],
    grad(ctx, 0, 562, 0, 720, [[0, th.floor[0]], [1, th.floor[1]]]));
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath(); ctx.moveTo(640 + i * 90, 562); ctx.lineTo(640 + i * 190, 720); ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const y = 588 + i * 38;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1280, y); ctx.stroke();
  }
  glow(ctx, 640, 330, 620, 'rgba(255,190,110,0.07)');
}

/* ---------- prop painters: (ctx, x, y, s, t, state) ---------- */
const PROPS = {
  window(ctx, x, y, s, t) {
    const w = 150 * s, h = 220 * s;
    rect(ctx, x - w / 2 - 10, y - h / 2 - 10, w + 20, h + 20, '#3a2c1c');
    rect(ctx, x - w / 2, y - h / 2, w, h, grad(ctx, x, y - h / 2, x, y + h / 2,
      [[0, '#16263f'], [0.6, '#23395c'], [1, '#31496e']]));
    circ(ctx, x + w * 0.24, y - h * 0.28, 17 * s, '#e8eef8');
    glow(ctx, x + w * 0.24, y - h * 0.28, 52 * s, 'rgba(220,232,255,0.35)');
    for (let i = 0; i < 4; i++) {
      const fy = y - h * 0.1 + i * h * 0.16 + Math.sin(t / 1600 + i * 2) * 5;
      ctx.fillStyle = 'rgba(190,206,228,0.20)';
      ctx.beginPath(); ctx.ellipse(x, fy, w * 0.62, 15 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    rect(ctx, x - 3, y - h / 2, 6, h, '#3a2c1c');
    rect(ctx, x - w / 2, y - 3, w, 6, '#3a2c1c');
    ctx.strokeStyle = '#c9a45c88'; ctx.lineWidth = 2;
    ctx.strokeRect(x - w / 2 - 10, y - h / 2 - 10, w + 20, h + 20);
  },
  portrait(ctx, x, y, s) {
    rect(ctx, x - 62 * s, y - 84 * s, 124 * s, 168 * s, '#6b5226');
    rect(ctx, x - 52 * s, y - 74 * s, 104 * s, 148 * s, grad(ctx, x, y - 74 * s, x, y + 74 * s,
      [[0, '#31405e'], [1, '#1a2438']]));
    circ(ctx, x, y - 30 * s, 24 * s, '#d8b48f');
    poly(ctx, [[x - 34 * s, y + 74 * s], [x - 20 * s, y + 6 * s], [x + 20 * s, y + 6 * s], [x + 34 * s, y + 74 * s]], '#24304a');
    rect(ctx, x - 52 * s, y + 40 * s, 104 * s, 34 * s, 'rgba(160,170,190,0.35)');
  },
  stove(ctx, x, y, s, t) {
    rect(ctx, x - 62 * s, y - 60 * s, 124 * s, 150 * s, '#22262e');
    rect(ctx, x - 62 * s, y - 60 * s, 124 * s, 16 * s, '#333a46');
    rect(ctx, x - 14 * s, y - 170 * s, 28 * s, 112 * s, '#2a2f38');
    rect(ctx, x - 40 * s, y - 30 * s, 80 * s, 74 * s, '#14181f');
    const fl = 0.75 + 0.25 * Math.sin(t / 130);
    glow(ctx, x, y + 8 * s, 66 * s * fl, 'rgba(255,140,60,0.5)');
    for (let i = 0; i < 5; i++) {
      const fx = x - 26 * s + i * 13 * s;
      const fh = (26 + 14 * Math.sin(t / 110 + i * 1.7)) * s;
      poly(ctx, [[fx - 6 * s, y + 38 * s], [fx, y + 38 * s - fh], [fx + 6 * s, y + 38 * s]], i % 2 ? '#ffb85c' : '#ff8a3c');
    }
    line(ctx, x - 48 * s, y + 90 * s, x - 56 * s, y + 118 * s, 7 * s, '#22262e');
    line(ctx, x + 48 * s, y + 90 * s, x + 56 * s, y + 118 * s, 7 * s, '#22262e');
    circ(ctx, x, y - 66 * s, 20 * s, '#3d4656');
  },
  table(ctx, x, y, s) {
    poly(ctx, [[x - 170 * s, y], [x + 170 * s, y], [x + 146 * s, y + 26 * s], [x - 146 * s, y + 26 * s]], '#5a4028');
    rect(ctx, x - 150 * s, y + 26 * s, 16 * s, 92 * s, '#45301e');
    rect(ctx, x + 134 * s, y + 26 * s, 16 * s, 92 * s, '#45301e');
    rect(ctx, x - 120 * s, y - 8 * s, 240 * s, 8 * s, 'rgba(255,220,170,0.14)');
  },
  desk(ctx, x, y, s) {
    rect(ctx, x - 150 * s, y, 300 * s, 20 * s, '#5a4028');
    rect(ctx, x - 140 * s, y + 20 * s, 96 * s, 96 * s, '#4a3520');
    rect(ctx, x + 44 * s, y + 20 * s, 96 * s, 96 * s, '#4a3520');
    for (let i = 0; i < 3; i++) {
      rect(ctx, x - 128 * s, y + 30 * s + i * 30 * s, 72 * s, 22 * s, '#5d4429');
      circ(ctx, x - 92 * s, y + 41 * s + i * 30 * s, 4 * s, '#c9a45c');
      rect(ctx, x + 56 * s, y + 30 * s + i * 30 * s, 72 * s, 22 * s, '#5d4429');
      circ(ctx, x + 92 * s, y + 41 * s + i * 30 * s, 4 * s, '#c9a45c');
    }
    rect(ctx, x - 60 * s, y - 12 * s, 90 * s, 12 * s, '#efe6d0');
    rect(ctx, x + 60 * s, y - 20 * s, 34 * s, 20 * s, '#7a2e2e');
  },
  cabinet(ctx, x, y, s, t, state) {
    const open = state && state.solved && state.solved.codeLock;
    rect(ctx, x - 92 * s, y - 150 * s, 184 * s, 300 * s, '#2c3448');
    rect(ctx, x - 92 * s, y - 150 * s, 184 * s, 300 * s, 'rgba(255,255,255,0.04)');
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3 * s;
    ctx.strokeRect(x - 92 * s, y - 150 * s, 184 * s, 300 * s);
    if (open) {
      rect(ctx, x - 78 * s, y - 136 * s, 156 * s, 272 * s, '#141a28');
      for (let i = 0; i < 3; i++) rect(ctx, x - 78 * s, y - 50 * s + i * 86 * s, 156 * s, 8 * s, '#3a465e');
      glow(ctx, x, y, 110 * s, 'rgba(255,200,120,0.18)');
    } else {
      // combination dial + keypad drawn in scene: locks in plain sight
      circ(ctx, x, y - 66 * s, 52 * s, '#1a2236');
      ring(ctx, x, y - 66 * s, 52 * s, 5 * s, '#c9a45c');
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        line(ctx, x + Math.cos(a) * 40 * s, y - 66 * s + Math.sin(a) * 40 * s,
          x + Math.cos(a) * 48 * s, y - 66 * s + Math.sin(a) * 48 * s, 3 * s, '#e8c987');
      }
      const na = -Math.PI / 2 + (state && state.answers ? (state.answers.code % 12) / 12 * Math.PI * 2 : 0.6);
      line(ctx, x, y - 66 * s, x + Math.cos(na) * 38 * s, y - 66 * s + Math.sin(na) * 38 * s, 5 * s, '#ffb85c');
      circ(ctx, x, y - 66 * s, 9 * s, '#e8c987');
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
        const kx = x - 44 * s + c * 44 * s, ky = y + 26 * s + r * 34 * s;
        rect(ctx, kx - 17 * s, ky - 13 * s, 34 * s, 26 * s, '#232f4a');
        ctx.strokeStyle = '#8fa3bf'; ctx.lineWidth = 1.5;
        ctx.strokeRect(kx - 17 * s, ky - 13 * s, 34 * s, 26 * s);
        circ(ctx, kx, ky, 3.4 * s, '#ffb85c');
      }
      // padlock
      ring(ctx, x + 66 * s, y - 118 * s, 15 * s, 6 * s, '#aebfd6');
      rect(ctx, x + 50 * s, y - 112 * s, 32 * s, 30 * s, '#c9a45c');
      circ(ctx, x + 66 * s, y - 98 * s, 5 * s, '#2c2410');
    }
  },
  pendulum(ctx, x, y, s, t, state) {
    const running = state && state.solved && state.solved.clockSet;
    const swing = running ? Math.sin(t / 620) * 0.34 : 0.30;
    const len = 300 * s;
    const bx = x + Math.sin(swing) * len, by = y + Math.cos(swing) * len;
    line(ctx, x, y, bx, by, 5 * s, '#8a6f3c');
    circ(ctx, bx, by, 44 * s, grad(ctx, bx - 30 * s, by - 30 * s, bx + 30 * s, by + 30 * s,
      [[0, '#e8c987'], [0.55, '#b98f42'], [1, '#7a5c22']]));
    ring(ctx, bx, by, 44 * s, 3 * s, '#5e4716');
    circ(ctx, x, y, 10 * s, '#c9a45c');
  },
  door(ctx, x, y, s) {
    rect(ctx, x - 58 * s, y - 130 * s, 116 * s, 260 * s, '#33261a');
    rect(ctx, x - 48 * s, y - 120 * s, 96 * s, 250 * s, grad(ctx, x, y - 120 * s, x, y + 130 * s,
      [[0, '#4f3a24'], [1, '#382818']]));
    for (let i = 0; i < 4; i++) rect(ctx, x - 48 * s + i * 24 * s, y - 120 * s, 3 * s, 250 * s, 'rgba(0,0,0,0.4)');
    rect(ctx, x - 40 * s, y - 104 * s, 80 * s, 92 * s, 'rgba(0,0,0,0.22)');
    rect(ctx, x - 40 * s, y + 6 * s, 80 * s, 104 * s, 'rgba(0,0,0,0.22)');
    ctx.strokeStyle = '#c9a45c99'; ctx.lineWidth = 2 * s;
    ctx.strokeRect(x - 40 * s, y - 104 * s, 80 * s, 92 * s);
    ctx.strokeRect(x - 40 * s, y + 6 * s, 80 * s, 104 * s);
    circ(ctx, x + 34 * s, y, 8 * s, '#e8c987');
    glow(ctx, x, y - 150 * s, 60 * s, 'rgba(255,190,110,0.20)');
    circ(ctx, x, y - 150 * s, 9 * s, '#ffd9a0');
  },
  lampGlow(ctx, x, y, s, t) {
    const fl = 0.9 + 0.1 * Math.sin(t / 180) + 0.05 * Math.sin(t / 47);
    glow(ctx, x, y, 190 * s * fl, 'rgba(255,184,92,0.30)');
    glow(ctx, x, y, 70 * s * fl, 'rgba(255,214,150,0.45)');
  },
  plaque(ctx, x, y, s) {
    rect(ctx, x - 66 * s, y - 44 * s, 132 * s, 88 * s, grad(ctx, x, y - 44 * s, x, y + 44 * s,
      [[0, '#8a6f3c'], [1, '#5e4716']]));
    ctx.strokeStyle = '#e8c987'; ctx.lineWidth = 2.5 * s;
    ctx.strokeRect(x - 56 * s, y - 34 * s, 112 * s, 68 * s);
    for (let i = 0; i < 3; i++) rect(ctx, x - 42 * s, y - 20 * s + i * 18 * s, 84 * s, 5 * s, 'rgba(30,22,8,0.75)');
  },
  coats(ctx, x, y, s) {
    rect(ctx, x - 50 * s, y - 110 * s, 100 * s, 10 * s, '#3a2c1c');
    for (let i = 0; i < 3; i++) circ(ctx, x - 32 * s + i * 32 * s, y - 96 * s, 5 * s, '#c9a45c');
    poly(ctx, [[x - 26 * s, y - 92 * s], [x + 26 * s, y - 92 * s], [x + 36 * s, y + 96 * s], [x - 36 * s, y + 96 * s]], '#2e3d5c');
    line(ctx, x, y - 92 * s, x, y + 96 * s, 3 * s, 'rgba(0,0,0,0.4)');
    rect(ctx, x - 30 * s, y + 30 * s, 20 * s, 24 * s, 'rgba(0,0,0,0.3)');
    rect(ctx, x + 10 * s, y + 30 * s, 20 * s, 24 * s, 'rgba(0,0,0,0.3)');
  },
  rug(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.32);
    circ(ctx, 0, 0, 230 * s, '#5c2e35');
    ring(ctx, 0, 0, 205 * s, 10 * s, '#c9a45c88');
    ring(ctx, 0, 0, 150 * s, 6 * s, '#8a4a52');
    circ(ctx, 0, 0, 60 * s, '#6e3840');
    ctx.restore();
  },
  shelf(ctx, x, y, s) {
    for (let r = 0; r < 3; r++) {
      const sy = y - 70 * s + r * 62 * s;
      rect(ctx, x - 110 * s, sy + 44 * s, 220 * s, 9 * s, '#4a3520');
      const rnd = seeded(r * 31 + Math.floor(x));
      let bx = x - 104 * s;
      while (bx < x + 92 * s) {
        const bw = (10 + rnd() * 12) * s, bh = (30 + rnd() * 14) * s;
        const cols = ['#7a3b3b', '#33506e', '#3f6142', '#7a6228', '#5c3a5e', '#8a5a30'];
        rect(ctx, bx, sy + 44 * s - bh, bw, bh, cols[Math.floor(rnd() * cols.length)]);
        bx += bw + 2.5 * s;
      }
    }
  },
  bigGear(ctx, x, y, s, t, state) {
    const running = state && state.solved && state.solved.gearAlign;
    const rot = running ? t / 2400 : (x % 7) * 0.22;
    const R = 96 * s;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    for (let i = 0; i < 12; i++) {
      ctx.save(); ctx.rotate(i / 12 * Math.PI * 2);
      rect(ctx, -13 * s, -R - 20 * s, 26 * s, 34 * s, '#8a6f3c');
      ctx.restore();
    }
    circ(ctx, 0, 0, R, grad(ctx, -R, -R, R, R, [[0, '#c9a45c'], [0.6, '#96762f'], [1, '#6e551e']]));
    circ(ctx, 0, 0, R * 0.72, '#232f4a');
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      line(ctx, 0, 0, Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72, 15 * s, '#a8843e');
    }
    circ(ctx, 0, 0, 24 * s, '#e8c987');
    circ(ctx, 0, 0, 11 * s, '#4a3a14');
    ctx.restore();
    glow(ctx, x - R * 0.4, y - R * 0.5, R * 0.9, 'rgba(255,214,150,0.14)');
  },
  dial(ctx, x, y, s, t, state) {
    circ(ctx, x, y, 74 * s, '#141d33');
    ring(ctx, x, y, 74 * s, 6 * s, '#c9a45c');
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      line(ctx, x + Math.cos(a) * 58 * s, y + Math.sin(a) * 58 * s,
        x + Math.cos(a) * 68 * s, y + Math.sin(a) * 68 * s, i % 6 === 0 ? 4 * s : 2 * s, '#aebfd6');
    }
    const solved = state && state.solved && state.solved.gearAlign;
    const a = solved ? -Math.PI / 2 : -Math.PI / 2 + 2.1 + Math.sin(t / 900) * 0.05;
    line(ctx, x, y, x + Math.cos(a) * 56 * s, y + Math.sin(a) * 56 * s, 5 * s, '#ffb85c');
    circ(ctx, x, y, 9 * s, '#e8c987');
    // green target mark at top
    poly(ctx, [[x - 8 * s, y - 92 * s], [x + 8 * s, y - 92 * s], [x, y - 76 * s]], '#7fd08c');
  },
  keypadProp(ctx, x, y, s) {
    rect(ctx, x - 52 * s, y - 72 * s, 104 * s, 144 * s, '#1d2942');
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3 * s;
    ctx.strokeRect(x - 52 * s, y - 72 * s, 104 * s, 144 * s);
    rect(ctx, x - 38 * s, y - 58 * s, 76 * s, 26 * s, '#0a1424');
    for (let i = 0; i < 4; i++) circ(ctx, x - 24 * s + i * 16 * s, y - 45 * s, 4 * s, '#ffb85c');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      const kx = x - 32 * s + c * 32 * s, ky = y - 12 * s + r * 24 * s;
      rect(ctx, kx - 12 * s, ky - 9 * s, 24 * s, 18 * s, '#2c3d63');
      circ(ctx, kx, ky, 2.6 * s, '#e8c987');
    }
    ring(ctx, x + 40 * s, y - 92 * s, 13 * s, 5 * s, '#aebfd6');
    rect(ctx, x + 26 * s, y - 86 * s, 28 * s, 26 * s, '#c9a45c');
    circ(ctx, x + 40 * s, y - 74 * s, 4.4 * s, '#2c2410');
  },
  chains(ctx, x, y, s) {
    for (let c = 0; c < 3; c++) {
      const cx = x + c * 44 * s;
      for (let i = 0; i < 12; i++) {
        ring(ctx, cx + Math.sin(i * 0.7 + c) * 3 * s, y + i * 24 * s, 9 * s, 4 * s, '#5a6474');
      }
    }
  },
  toolbox(ctx, x, y, s) {
    rect(ctx, x - 80 * s, y - 34 * s, 160 * s, 68 * s, '#6e3232');
    rect(ctx, x - 80 * s, y - 34 * s, 160 * s, 14 * s, '#843d3d');
    ctx.strokeStyle = '#3a1c1c'; ctx.lineWidth = 3 * s;
    ctx.strokeRect(x - 80 * s, y - 34 * s, 160 * s, 68 * s);
    ctx.beginPath(); ctx.arc(x, y - 34 * s, 34 * s, Math.PI, 0); ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 5 * s; ctx.stroke();
    rect(ctx, x - 12 * s, y - 8 * s, 24 * s, 20 * s, '#c9a45c');
  },
  oilBarrel(ctx, x, y, s) { PROPS.barrels(ctx, x, y, s * 0.8); },
  barrels(ctx, x, y, s) {
    for (const [dx, sc] of [[-70, 0.92], [0, 1.05], [72, 0.88]]) {
      const bx = x + dx * s, bw = 88 * s * sc, bh = 150 * s * sc, by = y - bh / 2;
      rect(ctx, bx - bw / 2, by, bw, bh, grad(ctx, bx - bw / 2, by, bx + bw / 2, by,
        [[0, '#4c3820'], [0.5, '#6e5230'], [1, '#3d2c18']]));
      ctx.beginPath(); ctx.ellipse(bx, by, bw / 2, 13 * s * sc, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#7a5c36'; ctx.fill();
      for (const fy of [0.22, 0.55, 0.86]) rect(ctx, bx - bw / 2, by + bh * fy, bw, 7 * s, '#2c2c30');
    }
  },
  pipes(ctx, x, y, s, t, state) {
    const flowing = state && state.solved && state.solved.pipe;
    for (let r = 0; r < 3; r++) {
      const py = y - 70 * s + r * 66 * s;
      rect(ctx, x - 380 * s, py - 17 * s, 760 * s, 34 * s, grad(ctx, 0, py - 17 * s, 0, py + 17 * s,
        [[0, '#7d8aa0'], [0.45, '#aebfd6'], [1, '#55637a']]));
      for (let i = 0; i < 6; i++) {
        const fx = x - 330 * s + i * 132 * s;
        rect(ctx, fx - 8 * s, py - 24 * s, 16 * s, 48 * s, '#46536a');
        circ(ctx, fx, py - 17 * s, 3.4 * s, '#c9a45c');
        circ(ctx, fx, py + 17 * s, 3.4 * s, '#c9a45c');
      }
      if (flowing) {
        for (let i = 0; i < 7; i++) {
          const fx = x - 360 * s + ((t / 6 + i * 110) % 720) * s;
          circ(ctx, fx, py, 5 * s, 'rgba(140,210,255,0.85)');
        }
      }
    }
    for (const vx of [-240, 0, 240]) {
      rect(ctx, x + vx * s - 13 * s, y - 110 * s, 26 * s, 220 * s, '#66748c');
    }
  },
  clockFace(ctx, x, y, s, t, state) {
    const R = 150 * s;
    glow(ctx, x, y, R * 1.5, 'rgba(190,214,255,0.16)');
    circ(ctx, x, y, R, grad(ctx, x - R, y - R, x + R, y + R, [[0, '#f2e8d2'], [0.7, '#ddd0ae'], [1, '#b8a67e']]));
    ring(ctx, x, y, R, 10 * s, '#6b5226');
    ring(ctx, x, y, R * 0.86, 3 * s, '#8a6f3c');
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2, big = i % 5 === 0;
      line(ctx, x + Math.cos(a) * R * (big ? 0.74 : 0.80), y + Math.sin(a) * R * (big ? 0.74 : 0.80),
        x + Math.cos(a) * R * 0.86, y + Math.sin(a) * R * 0.86, big ? 5 * s : 2 * s, '#3a2f1a');
    }
    ctx.fillStyle = '#3a2f1a'; ctx.font = `700 ${34 * s}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const numerals = ['XII', 'III', 'VI', 'IX'];
    numerals.forEach((n, i) => {
      const a = i / 4 * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(n, x + Math.cos(a) * R * 0.62, y + Math.sin(a) * R * 0.62);
    });
    let hh = 4, mm = 47;
    if (state && state.answers) { hh = state.answers.clockH; mm = state.answers.clockM; }
    if (state && state.solved && state.solved.clockSet) {
      const now = new Date(t + 4 * 3600e3 + 47 * 60e3);
      hh = now.getHours() % 12; mm = now.getMinutes();
    }
    const ha = ((hh % 12) + mm / 60) / 12 * Math.PI * 2 - Math.PI / 2;
    const ma = mm / 60 * Math.PI * 2 - Math.PI / 2;
    line(ctx, x, y, x + Math.cos(ha) * R * 0.44, y + Math.sin(ha) * R * 0.44, 11 * s, '#241c0e');
    line(ctx, x, y, x + Math.cos(ma) * R * 0.68, y + Math.sin(ma) * R * 0.68, 7 * s, '#241c0e');
    circ(ctx, x, y, 13 * s, '#6b5226');
    // frost corners
    for (const [fx, fy] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
      glow(ctx, x + fx * R, y + fy * R, R * 0.42, 'rgba(230,242,255,0.30)');
    }
  },
  nest(ctx, x, y, s) {
    ctx.beginPath(); ctx.ellipse(x, y, 62 * s, 26 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6e5230'; ctx.fill();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      line(ctx, x + Math.cos(a) * 30 * s, y + Math.sin(a) * 10 * s,
        x + Math.cos(a) * 64 * s, y + Math.sin(a) * 26 * s, 3.4 * s, '#8a6a3e');
    }
    for (const dx of [-22, 0, 22]) {
      ctx.beginPath(); ctx.ellipse(x + dx * s, y - 12 * s, 14 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#e8e2d2'; ctx.fill();
    }
  },
  ropeDrop(ctx, x, y, s) {
    for (let i = 0; i < 16; i++) {
      const ry = y + i * 26 * s;
      line(ctx, x + Math.sin(i * 0.9) * 6 * s, ry, x + Math.sin((i + 1) * 0.9) * 6 * s, ry + 26 * s, 7 * s, '#9a7c4e');
    }
    circ(ctx, x, y + 420 * s, 13 * s, '#7a5f36');
  },
  stars(ctx, x, y, s, t) {
    const rnd = seeded(777);
    for (let i = 0; i < 70; i++) {
      const sx = x + (rnd() - 0.5) * 900 * s, sy = y + (rnd() - 0.5) * 240 * s;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t / 700 + i * 1.3));
      circ(ctx, sx, sy, (1 + rnd() * 1.8) * s, `rgba(235,242,255,${(0.85 * tw).toFixed(3)})`);
    }
    // constellation
    const pts = [[-260, -40], [-150, 30], [-30, -70], [90, 10], [210, -50], [300, 40]];
    ctx.strokeStyle = 'rgba(174,191,214,0.5)'; ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    pts.forEach(([dx, dy], i) => { const px = x + dx * s, py = y + dy * s; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke();
    for (const [dx, dy] of pts) { circ(ctx, x + dx * s, y + dy * s, 4.4 * s, '#ffe9bb'); glow(ctx, x + dx * s, y + dy * s, 22 * s, 'rgba(255,233,187,0.4)'); }
  },
  bells(ctx, x, y, s, t, state) {
    rect(ctx, x - 190 * s, y - 96 * s, 380 * s, 18 * s, '#3a2c1c');
    const solved = state && state.solved && state.solved.bellMelody;
    for (let i = 0; i < 4; i++) {
      const bx = x - 140 * s + i * 94 * s;
      const sway = solved ? Math.sin(t / 420 + i) * 0.10 : 0;
      ctx.save(); ctx.translate(bx, y - 78 * s); ctx.rotate(sway);
      line(ctx, 0, 0, 0, 26 * s, 5 * s, '#5a4a2c');
      poly(ctx, [[-16 * s, 26 * s], [16 * s, 26 * s], [30 * s, 92 * s], [38 * s, 108 * s],
        [-38 * s, 108 * s], [-30 * s, 92 * s]],
        grad(ctx, -30 * s, 26 * s, 30 * s, 108 * s, [[0, '#e8c987'], [0.6, '#b98f42'], [1, '#7a5c22']]));
      rect(ctx, -38 * s, 100 * s, 76 * s, 9 * s, '#5e4716');
      circ(ctx, 0, 118 * s, 9 * s, '#4a3a14');
      ctx.restore();
    }
  },
  telescopeProp(ctx, x, y, s) {
    line(ctx, x, y + 40 * s, x - 66 * s, y + 150 * s, 9 * s, '#4a3520');
    line(ctx, x, y + 40 * s, x + 66 * s, y + 150 * s, 9 * s, '#4a3520');
    line(ctx, x, y + 40 * s, x, y + 150 * s, 9 * s, '#3d2c1a');
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.62);
    rect(ctx, -26 * s, -24 * s, 190 * s, 48 * s, grad(ctx, 0, -24 * s, 0, 24 * s,
      [[0, '#a8843e'], [0.5, '#e8c987'], [1, '#7a5c22']]));
    rect(ctx, 150 * s, -30 * s, 26 * s, 60 * s, '#6b5226');
    circ(ctx, 176 * s, 0, 20 * s, '#bfe0ff');
    rect(ctx, -58 * s, -13 * s, 34 * s, 26 * s, '#5e4716');
    ctx.restore();
    circ(ctx, x, y + 40 * s, 13 * s, '#c9a45c');
  },
  vane(ctx, x, y, s) {
    line(ctx, x, y + 90 * s, x, y - 60 * s, 5 * s, '#8fa3bf');
    poly(ctx, [[x - 70 * s, y - 60 * s], [x + 40 * s, y - 72 * s], [x + 78 * s, y - 60 * s], [x + 40 * s, y - 48 * s]], '#c9a45c');
    poly(ctx, [[x - 70 * s, y - 60 * s], [x - 96 * s, y - 84 * s], [x - 88 * s, y - 60 * s], [x - 96 * s, y - 36 * s]], '#a8843e');
    circ(ctx, x, y - 60 * s, 8 * s, '#e8c987');
  },
  railing(ctx, x, y, s) {
    rect(ctx, x - 560 * s, y - 64 * s, 1120 * s, 10 * s, '#2c3648');
    rect(ctx, x - 560 * s, y - 6 * s, 1120 * s, 7 * s, '#2c3648');
    for (let i = 0; i <= 16; i++) rect(ctx, x - 560 * s + i * 70 * s, y - 64 * s, 7 * s, 96 * s, '#232c3e');
  },
  moon(ctx, x, y, s) {
    glow(ctx, x, y, 120 * s, 'rgba(220,232,255,0.35)');
    circ(ctx, x, y, 42 * s, '#eef2fa');
    circ(ctx, x - 14 * s, y - 8 * s, 8 * s, '#d4dbe8');
    circ(ctx, x + 12 * s, y + 14 * s, 6 * s, '#d4dbe8');
    circ(ctx, x + 18 * s, y - 16 * s, 5 * s, '#dbe2ee');
  },
  townLights(ctx, x, y, s, t) {
    const rnd = seeded(99);
    for (let i = 0; i < 46; i++) {
      const lx = x + (rnd() - 0.5) * 1150 * s, ly = y + (rnd() - 0.5) * 60 * s;
      const tw = 0.6 + 0.4 * Math.sin(t / 800 + i * 2.1);
      circ(ctx, lx, ly, 3.2 * s, `rgba(255,196,110,${(0.9 * tw).toFixed(3)})`);
      glow(ctx, lx, ly, 15 * s, 'rgba(255,196,110,0.30)');
    }
  },
  flagPole(ctx, x, y, s, t) {
    line(ctx, x, y - 150 * s, x, y + 130 * s, 7 * s, '#5a4a2c');
    const wave = Math.sin(t / 300) * 8 * s;
    poly(ctx, [[x, y - 148 * s], [x + 96 * s, y - 132 * s + wave], [x + 96 * s, y - 92 * s + wave], [x, y - 104 * s]], '#a83c3c');
    poly(ctx, [[x, y - 126 * s], [x + 96 * s, y - 112 * s + wave], [x + 96 * s, y - 92 * s + wave], [x, y - 104 * s]], '#d9a03c');
  },
  signalLamps(ctx, x, y, s, t, state) {
    rect(ctx, x - 330 * s, y - 66 * s, 660 * s, 132 * s, '#1c2740');
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3 * s;
    ctx.strokeRect(x - 330 * s, y - 66 * s, 660 * s, 132 * s);
    const cols = ['#e05545', '#e8a13c', '#57b06a', '#4a86c9'];
    const solved = state && state.solved && state.solved.colourSeq;
    for (let i = 0; i < 4; i++) {
      const lx = x - 240 * s + i * 160 * s;
      const lit = solved || Math.floor(t / 900) % 4 === i;
      circ(ctx, lx, y, 46 * s, '#101827');
      ring(ctx, lx, y, 46 * s, 6 * s, '#8a6f3c');
      circ(ctx, lx, y, 36 * s, lit ? cols[i] : cols[i] + '55');
      if (lit) glow(ctx, lx, y, 84 * s, cols[i] + '66');
      circ(ctx, lx - 12 * s, y - 13 * s, 9 * s, 'rgba(255,255,255,0.55)');
    }
  },
  painting(ctx, x, y, s) {
    rect(ctx, x - 110 * s, y - 84 * s, 220 * s, 168 * s, '#6b5226');
    rect(ctx, x - 96 * s, y - 70 * s, 192 * s, 140 * s, grad(ctx, x, y - 70 * s, x, y + 70 * s,
      [[0, '#7d94b8'], [0.55, '#c9b48a'], [1, '#5c6e8a']]));
    poly(ctx, [[x - 20 * s, y + 70 * s], [x - 12 * s, y - 52 * s], [x + 12 * s, y - 52 * s], [x + 20 * s, y + 70 * s]], '#2c3648');
    circ(ctx, x, y - 34 * s, 15 * s, '#efe6d0');
    for (let i = 0; i < 6; i++) rect(ctx, x - 88 * s + i * 30 * s, y + 34 * s, 22 * s, 36 * s, '#33415e');
  },
  grandClock(ctx, x, y, s) {
    rect(ctx, x - 52 * s, y - 190 * s, 104 * s, 380 * s, '#3d2c1a');
    rect(ctx, x - 62 * s, y - 206 * s, 124 * s, 26 * s, '#4f3a24');
    circ(ctx, x, y - 128 * s, 42 * s, '#efe6d0');
    ring(ctx, x, y - 128 * s, 42 * s, 5 * s, '#6b5226');
    line(ctx, x, y - 128 * s, x + 18 * s, y - 146 * s, 5 * s, '#241c0e');
    line(ctx, x, y - 128 * s, x - 8 * s, y - 160 * s, 4 * s, '#241c0e');
    rect(ctx, x - 34 * s, y - 64 * s, 68 * s, 210 * s, 'rgba(160,190,230,0.13)');
    line(ctx, x, y - 60 * s, x + 16 * s, y + 96 * s, 4 * s, '#8a6f3c');
    circ(ctx, x + 18 * s, y + 108 * s, 20 * s, '#c9a45c');
  },
  shelves(ctx, x, y, s) {
    rect(ctx, x - 170 * s, y - 240 * s, 340 * s, 480 * s, '#33261a');
    for (let r = 0; r < 6; r++) {
      const sy = y - 220 * s + r * 78 * s;
      rect(ctx, x - 160 * s, sy + 58 * s, 320 * s, 9 * s, '#4a3520');
      const rnd = seeded(r * 57 + Math.floor(x));
      let bx = x - 154 * s;
      while (bx < x + 140 * s) {
        const bw = (12 + rnd() * 16) * s, bh = (38 + rnd() * 18) * s;
        const cols = ['#7a3b3b', '#33506e', '#3f6142', '#7a6228', '#5c3a5e', '#8a5a30', '#44546e'];
        rect(ctx, bx, sy + 58 * s - bh, bw, bh, cols[Math.floor(rnd() * cols.length)]);
        rect(ctx, bx + 2 * s, sy + 58 * s - bh + 6 * s, bw - 4 * s, 4 * s, 'rgba(239,230,208,0.6)');
        bx += bw + 3 * s;
      }
    }
  },
  slideCabinet(ctx, x, y, s, t, state) {
    const open = state && state.solved && state.solved.sliding;
    rect(ctx, x - 108 * s, y - 140 * s, 216 * s, 280 * s, '#4a3520');
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3 * s;
    ctx.strokeRect(x - 108 * s, y - 140 * s, 216 * s, 280 * s);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const tx = x - 84 * s + c * 58 * s, ty = y - 116 * s + r * 58 * s;
      const n = r * 3 + c + 1;
      if (n === 9 && !open) { rect(ctx, tx, ty, 50 * s, 50 * s, '#1a1208'); continue; }
      rect(ctx, tx, ty, 50 * s, 50 * s, grad(ctx, tx, ty, tx, ty + 50 * s, [[0, '#8a6a3e'], [1, '#5e4716']]));
      ctx.fillStyle = '#efe6d0'; ctx.font = `700 ${26 * s}px Georgia, serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(n), tx + 25 * s, ty + 27 * s);
    }
    rect(ctx, x - 70 * s, y + 78 * s, 140 * s, 34 * s, open ? '#7fd08c' : '#2c2410');
    ctx.fillStyle = open ? '#14301a' : '#e8c987';
    ctx.font = `700 ${17 * s}px Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText(open ? 'OPEN' : '1 – 8', x, y + 96 * s);
  },
  ladder(ctx, x, y, s) {
    line(ctx, x - 30 * s, y - 190 * s, x - 44 * s, y + 190 * s, 8 * s, '#5a4028');
    line(ctx, x + 30 * s, y - 190 * s, x + 44 * s, y + 190 * s, 8 * s, '#5a4028');
    for (let i = 0; i < 9; i++) {
      const ly = y - 160 * s + i * 42 * s;
      line(ctx, x - 32 * s - i * 1.6 * s, ly, x + 32 * s + i * 1.6 * s, ly, 6 * s, '#6e5230');
    }
  },
  telegraphDesk(ctx, x, y, s, t, state) {
    PROPS.desk(ctx, x, y + 30 * s, s * 1.15);
    rect(ctx, x - 120 * s, y - 52 * s, 240 * s, 52 * s, '#33261a');
    // key lever
    line(ctx, x - 70 * s, y - 30 * s, x + 40 * s, y - 44 * s, 8 * s, '#c9a45c');
    circ(ctx, x + 56 * s, y - 46 * s, 17 * s, '#5e2e2e');
    circ(ctx, x - 70 * s, y - 30 * s, 10 * s, '#8a6f3c');
    // sounder + paper roll
    rect(ctx, x + 96 * s, y - 74 * s, 56 * s, 46 * s, '#24304a');
    circ(ctx, x + 124 * s, y - 51 * s, 15 * s, '#efe6d0');
    const active = state && state.solved && state.solved.morse;
    if (active && Math.floor(t / 240) % 2 === 0) glow(ctx, x + 56 * s, y - 46 * s, 44 * s, 'rgba(255,184,92,0.55)');
    // morse tape
    rect(ctx, x - 170 * s, y - 96 * s, 150 * s, 20 * s, '#efe6d0');
    ctx.fillStyle = '#33415e';
    for (let i = 0; i < 12; i++) {
      if (i % 3 === 2) rect(ctx, x - 160 * s + i * 12 * s, y - 88 * s, 8 * s, 4 * s, '#33415e');
      else circ(ctx, x - 156 * s + i * 12 * s, y - 86 * s, 2.6 * s, '#33415e');
    }
  },
  wires(ctx, x, y, s) {
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = i % 2 ? '#5a6474' : '#7a5f36'; ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(x - 420 * s, y - 40 * s + i * 20 * s);
      ctx.quadraticCurveTo(x, y + 44 * s + i * 16 * s, x + 420 * s, y - 40 * s + i * 20 * s);
      ctx.stroke();
    }
    for (const dx of [-300, 0, 300]) {
      rect(ctx, x + dx * s - 8 * s, y - 66 * s, 16 * s, 40 * s, '#3d4656');
      circ(ctx, x + dx * s, y - 70 * s, 9 * s, '#aebfd6');
    }
  },
  chairProp(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(1.25);
    rect(ctx, -44 * s, -70 * s, 88 * s, 14 * s, '#4a3520');
    rect(ctx, -44 * s, -70 * s, 12 * s, 86 * s, '#4a3520');
    rect(ctx, 32 * s, -70 * s, 12 * s, 86 * s, '#4a3520');
    rect(ctx, -44 * s, 16 * s, 88 * s, 12 * s, '#5a4028');
    rect(ctx, -40 * s, 28 * s, 10 * s, 62 * s, '#45301e');
    rect(ctx, 30 * s, 28 * s, 10 * s, 62 * s, '#45301e');
    ctx.restore();
  },
  bed(ctx, x, y, s) {
    rect(ctx, x - 170 * s, y - 60 * s, 22 * s, 130 * s, '#45301e');
    rect(ctx, x + 148 * s, y - 30 * s, 22 * s, 100 * s, '#45301e');
    rect(ctx, x - 170 * s, y + 6 * s, 340 * s, 34 * s, '#5c6e8a');
    poly(ctx, [[x - 170 * s, y + 6 * s], [x + 60 * s, y + 6 * s], [x + 60 * s, y + 52 * s], [x - 170 * s, y + 52 * s]], '#7a4a52');
    rect(ctx, x - 156 * s, y - 22 * s, 92 * s, 32 * s, '#efe6d0');
    rect(ctx, x - 170 * s, y + 52 * s, 340 * s, 16 * s, '#3d2c1a');
  },
  photo(ctx, x, y, s) {
    rect(ctx, x - 58 * s, y - 72 * s, 116 * s, 144 * s, '#6b5226');
    rect(ctx, x - 48 * s, y - 62 * s, 96 * s, 124 * s, grad(ctx, x, y - 62 * s, x, y + 62 * s,
      [[0, '#a8b8cc'], [1, '#5c6e8a']]));
    poly(ctx, [[x + 18 * s, y + 62 * s], [x + 26 * s, y - 48 * s], [x + 40 * s, y - 48 * s], [x + 48 * s, y + 62 * s]], '#e8e2d2');
    circ(ctx, x - 18 * s, y + 6 * s, 13 * s, '#d8b48f');
    circ(ctx, x + 2 * s, y + 26 * s, 9 * s, '#d8b48f');
  },
  valveWheel(ctx, x, y, s, t, state) {
    const open = state && state.solved && state.solved.pipe;
    ctx.save(); ctx.translate(x, y); ctx.rotate(open ? t / 1600 : 0.4);
    ring(ctx, 0, 0, 54 * s, 10 * s, '#a83c3c');
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2;
      line(ctx, 0, 0, Math.cos(a) * 54 * s, Math.sin(a) * 54 * s, 8 * s, '#8a3030');
    }
    circ(ctx, 0, 0, 13 * s, '#6e2626');
    ctx.restore();
  },
  lighthouse(ctx, x, y, s, t) {
    poly(ctx, [[x - 74 * s, y + 260 * s], [x - 44 * s, y - 190 * s], [x + 44 * s, y - 190 * s], [x + 74 * s, y + 260 * s]], '#e8e2d2');
    for (let i = 0; i < 4; i++) {
      const fy = y - 120 * s + i * 104 * s;
      const wTop = 52 * s + i * 7 * s;
      poly(ctx, [[x - wTop, fy], [x + wTop, fy], [x + wTop + 7 * s, fy + 52 * s], [x - wTop - 7 * s, fy + 52 * s]], '#a83c3c');
    }
    rect(ctx, x - 52 * s, y - 236 * s, 104 * s, 48 * s, '#2c3648');
    circ(ctx, x, y - 212 * s, 20 * s, '#ffd9a0');
    glow(ctx, x, y - 212 * s, 90 * s, 'rgba(255,217,160,0.65)');
    poly(ctx, [[x - 62 * s, y - 236 * s], [x, y - 286 * s], [x + 62 * s, y - 236 * s]], '#1d2739');
    rect(ctx, x - 13 * s, y + 150 * s, 26 * s, 60 * s, '#2c3648');
    for (let i = 0; i < 3; i++) rect(ctx, x - 9 * s, y - 60 * s + i * 80 * s, 18 * s, 26 * s, '#ffd9a0');
  },
  beam(ctx, x, y, s, t) {
    const a = Math.sin(t / 3400) * 0.30;
    ctx.save(); ctx.translate(x - 420 * s, y - 70 * s); ctx.rotate(a);
    const g = ctx.createLinearGradient(0, 0, 900 * s, 0);
    g.addColorStop(0, 'rgba(255,230,170,0.42)');
    g.addColorStop(1, 'rgba(255,230,170,0)');
    poly(ctx, [[0, -16 * s], [900 * s, -130 * s], [900 * s, 130 * s], [0, 16 * s]], g);
    ctx.restore();
  },
  mirrorRig(ctx, x, y, s, t, state) {
    rect(ctx, x - 240 * s, y + 96 * s, 480 * s, 16 * s, '#2c3648');
    const solved = state && state.solved && state.solved.mirror;
    const angles = solved ? [-0.7, 0.7, -0.7] : [-0.2, 0.25, -0.35];
    const pts = [[x - 260 * s, y - 90 * s]];
    for (let i = 0; i < 3; i++) {
      const mx = x - 150 * s + i * 150 * s, my = y + (i % 2 ? 40 : -30) * s;
      pts.push([mx, my]);
      line(ctx, mx, my + 44 * s, mx, y + 96 * s, 8 * s, '#46536a');
      ctx.save(); ctx.translate(mx, my); ctx.rotate(angles[i]);
      rect(ctx, -8 * s, -58 * s, 16 * s, 116 * s, grad(ctx, -8 * s, 0, 8 * s, 0,
        [[0, '#8fa3bf'], [0.5, '#e8f2ff'], [1, '#66748c']]));
      ctx.restore();
      circ(ctx, mx, my, 8 * s, '#c9a45c');
    }
    pts.push([x + 250 * s, y - 60 * s]);
    // sensing plate
    rect(ctx, x + 238 * s, y - 104 * s, 26 * s, 92 * s, solved ? '#7fd08c' : '#46536a');
    if (solved) glow(ctx, x + 250 * s, y - 60 * s, 70 * s, 'rgba(127,208,140,0.55)');
    ctx.strokeStyle = solved ? 'rgba(255,233,187,0.95)' : 'rgba(255,233,187,0.4)';
    ctx.lineWidth = 4 * s; ctx.beginPath();
    pts.forEach(([px, py], i) => { i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke();
    circ(ctx, x - 260 * s, y - 90 * s, 13 * s, '#ffd9a0');
    glow(ctx, x - 260 * s, y - 90 * s, 54 * s, 'rgba(255,217,160,0.6)');
  },
  sea(ctx, x, y, s, t) {
    rect(ctx, 0, y - 40 * s, 1280, 160 * s, grad(ctx, 0, y - 40 * s, 0, y + 120 * s,
      [[0, '#16304e'], [1, '#0a1a2e']]));
    for (let i = 0; i < 42; i++) {
      const rnd = seeded(i * 13 + 5);
      const wx = rnd() * 1280, wy = y - 26 * s + rnd() * 120 * s;
      const len = (26 + rnd() * 60) * s;
      const shimmer = 0.25 + 0.5 * Math.abs(Math.sin(t / 700 + i));
      line(ctx, wx, wy, wx + len, wy, 2.4 * s, `rgba(174,214,255,${(0.5 * shimmer).toFixed(3)})`);
    }
  },
  arch(ctx, x, y, s) {
    ctx.strokeStyle = '#2e4a3c'; ctx.lineWidth = 90 * s;
    ctx.beginPath(); ctx.arc(x, y + 190 * s, 430 * s, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 4 * s;
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + i / 12 * Math.PI;
      line(ctx, x + Math.cos(a) * 386 * s, y + 190 * s + Math.sin(a) * 386 * s,
        x + Math.cos(a) * 476 * s, y + 190 * s + Math.sin(a) * 476 * s, 4 * s, 'rgba(0,0,0,0.4)');
    }
    for (let i = 0; i < 7; i++) {
      const dx = x - 330 * s + i * 110 * s;
      line(ctx, dx, y - 210 * s, dx, y - 150 * s, 3 * s, 'rgba(160,220,190,0.5)');
      circ(ctx, dx, y - 146 * s, 4 * s, 'rgba(190,240,215,0.8)');
    }
  },
  water(ctx, x, y, s, t) {
    rect(ctx, 0, y - 30 * s, 1280, 190 * s, grad(ctx, 0, y - 30 * s, 0, y + 160 * s,
      [[0, '#14342c'], [1, '#081a16']]));
    for (let i = 0; i < 34; i++) {
      const rnd = seeded(i * 29 + 3);
      const wx = (rnd() * 1280 + t / 40 * (i % 3 + 1)) % 1280;
      const wy = y - 14 * s + rnd() * 130 * s;
      line(ctx, wx, wy, wx + (30 + rnd() * 70) * s, wy, 2.6 * s, 'rgba(140,230,195,0.35)');
    }
    glow(ctx, 400, y - 120 * s, 240 * s, 'rgba(255,200,130,0.10)');
  },
  buoy(ctx, x, y, s, t, state) {
    const solved = state && state.solved && state.solved.buoyancy;
    const bob = Math.sin(t / 800) * 8 * s;
    const by = y + bob + (solved ? 26 * s : 0);
    line(ctx, x, by - 130 * s, x, by - 40 * s, 6 * s, '#5a6474');
    poly(ctx, [[x - 52 * s, by + 40 * s], [x - 30 * s, by - 44 * s], [x + 30 * s, by - 44 * s], [x + 52 * s, by + 40 * s]], '#a83c3c');
    rect(ctx, x - 44 * s, by - 6 * s, 88 * s, 18 * s, '#e8e2d2');
    circ(ctx, x, by - 58 * s, 13 * s, '#ffd9a0');
    glow(ctx, x, by - 58 * s, 52 * s, 'rgba(255,217,160,0.55)');
    ctx.beginPath(); ctx.ellipse(x, by + 48 * s, 86 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(160,230,200,0.55)'; ctx.lineWidth = 3 * s; ctx.stroke();
  },
  grate(ctx, x, y, s) {
    rect(ctx, x - 86 * s, y - 110 * s, 172 * s, 220 * s, '#101a16');
    ctx.strokeStyle = '#46536a'; ctx.lineWidth = 5 * s;
    ctx.strokeRect(x - 86 * s, y - 110 * s, 172 * s, 220 * s);
    for (let i = 0; i < 6; i++) rect(ctx, x - 70 * s + i * 26 * s, y - 110 * s, 9 * s, 220 * s, '#39465a');
    for (let i = 0; i < 4; i++) rect(ctx, x - 86 * s, y - 80 * s + i * 54 * s, 172 * s, 8 * s, '#39465a');
    glow(ctx, x, y - 60 * s, 110 * s, 'rgba(190,214,255,0.18)');
  },
  pumpMachine(ctx, x, y, s, t, state) {
    const running = state && state.solved && state.solved.balance;
    rect(ctx, x - 190 * s, y + 96 * s, 380 * s, 30 * s, '#22262e');
    circ(ctx, x - 60 * s, y, 104 * s, grad(ctx, x - 150 * s, y - 90 * s, x + 40 * s, y + 90 * s,
      [[0, '#5a6a82'], [0.6, '#39465a'], [1, '#232c3e']]));
    ring(ctx, x - 60 * s, y, 104 * s, 8 * s, '#c96a3c');
    ctx.save(); ctx.translate(x - 60 * s, y); ctx.rotate(running ? t / 300 : 0.7);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      line(ctx, 0, 0, Math.cos(a) * 88 * s, Math.sin(a) * 88 * s, 13 * s, '#8fa3bf');
      circ(ctx, Math.cos(a) * 88 * s, Math.sin(a) * 88 * s, 13 * s, '#c9a45c');
    }
    ctx.restore();
    circ(ctx, x - 60 * s, y, 22 * s, '#e8c987');
    rect(ctx, x + 60 * s, y - 120 * s, 120 * s, 216 * s, '#2c3648');
    for (let i = 0; i < 4; i++) rect(ctx, x + 74 * s, y - 100 * s + i * 50 * s, 92 * s, 9 * s, '#46536a');
    rect(ctx, x - 40 * s, y - 210 * s, 44 * s, 120 * s, '#66748c');
    if (running) {
      for (let i = 0; i < 5; i++) {
        const sy = y - 220 * s - ((t / 8 + i * 34) % 120) * s;
        circ(ctx, x - 18 * s + Math.sin(t / 300 + i) * 14 * s, sy, (10 + i * 3) * s, 'rgba(220,232,245,0.35)');
      }
    }
  },
  gauges(ctx, x, y, s, t, state) {
    const running = state && state.solved && state.solved.balance;
    for (let i = 0; i < 3; i++) {
      const gx = x - 120 * s + i * 120 * s;
      circ(ctx, gx, y, 52 * s, '#efe6d0');
      ring(ctx, gx, y, 52 * s, 7 * s, '#6b5226');
      for (let k = 0; k <= 8; k++) {
        const a = Math.PI * 0.75 + k / 8 * Math.PI * 1.5;
        line(ctx, gx + Math.cos(a) * 38 * s, y + Math.sin(a) * 38 * s,
          gx + Math.cos(a) * 46 * s, y + Math.sin(a) * 46 * s, 3 * s, '#3a2f1a');
      }
      const na = Math.PI * 0.75 + (running ? 0.78 : 0.34 + Math.sin(t / 160 + i * 2) * 0.05) * Math.PI * 1.5;
      line(ctx, gx, y, gx + Math.cos(na) * 38 * s, y + Math.sin(na) * 38 * s, 4.4 * s, '#a83c3c');
      circ(ctx, gx, y, 7 * s, '#3a2f1a');
    }
  },
  balanceScale(ctx, x, y, s, t, state) {
    const solved = state && state.solved && state.solved.balance;
    const tilt = solved ? 0 : Math.sin(t / 1100) * 0.05 - 0.09;
    line(ctx, x, y + 130 * s, x, y - 120 * s, 10 * s, '#6b5226');
    poly(ctx, [[x - 66 * s, y + 140 * s], [x + 66 * s, y + 140 * s], [x + 30 * s, y + 104 * s], [x - 30 * s, y + 104 * s]], '#4a3a14');
    ctx.save(); ctx.translate(x, y - 120 * s); ctx.rotate(tilt);
    line(ctx, -170 * s, 0, 170 * s, 0, 8 * s, '#c9a45c');
    for (const side of [-1, 1]) {
      const px = side * 170 * s;
      line(ctx, px, 0, px - 52 * s, 84 * s, 3.4 * s, '#8a6f3c');
      line(ctx, px, 0, px + 52 * s, 84 * s, 3.4 * s, '#8a6f3c');
      ctx.beginPath(); ctx.ellipse(px, 90 * s, 62 * s, 15 * s, 0, 0, Math.PI);
      ctx.fillStyle = '#a8843e'; ctx.fill();
      if (side > 0 && solved) {
        rect(ctx, px - 34 * s, 52 * s, 30 * s, 36 * s, '#39465a');
        rect(ctx, px + 2 * s, 42 * s, 30 * s, 46 * s, '#46536a');
      }
      if (side < 0) circ(ctx, px, 66 * s, 21 * s, '#7a5c22');
    }
    ctx.restore();
    circ(ctx, x, y - 120 * s, 12 * s, '#e8c987');
  },
  bunks(ctx, x, y, s) {
    for (let lvl = 0; lvl < 2; lvl++) {
      const by = y - 90 * s + lvl * 130 * s;
      rect(ctx, x - 180 * s, by, 360 * s, 20 * s, '#45301e');
      rect(ctx, x - 180 * s, by - 26 * s, 360 * s, 28 * s, lvl ? '#5c6e8a' : '#7a4a52');
      rect(ctx, x - 166 * s, by - 44 * s, 84 * s, 24 * s, '#efe6d0');
    }
    for (const dx of [-180, 168]) rect(ctx, x + dx * s, y - 150 * s, 14 * s, 300 * s, '#3d2c1a');
  },
  chartTable(ctx, x, y, s) {
    PROPS.desk(ctx, x, y, s);
    rect(ctx, x - 130 * s, y - 46 * s, 260 * s, 44 * s, '#e8dcbc');
    ctx.strokeStyle = '#8a6f3c'; ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(x - 110 * s, y - 14 * s);
    ctx.quadraticCurveTo(x - 30 * s, y - 44 * s, x + 40 * s, y - 22 * s);
    ctx.quadraticCurveTo(x + 84 * s, y - 8 * s, x + 112 * s, y - 34 * s);
    ctx.stroke();
    circ(ctx, x + 112 * s, y - 34 * s, 6 * s, '#a83c3c');
    for (let i = 0; i < 5; i++) circ(ctx, x - 90 * s + i * 42 * s, y - 30 * s + (i % 2) * 12 * s, 3 * s, '#5c6e8a');
  },
  porthole(ctx, x, y, s, t) {
    circ(ctx, x, y, 86 * s, grad(ctx, x, y - 86 * s, x, y + 86 * s, [[0, '#1d3a5c'], [1, '#0e2238']]));
    ring(ctx, x, y, 86 * s, 14 * s, '#6b5226');
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      circ(ctx, x + Math.cos(a) * 86 * s, y + Math.sin(a) * 86 * s, 6 * s, '#e8c987');
    }
    circ(ctx, x + 30 * s, y - 34 * s, 15 * s, '#e8eef8');
    for (let i = 0; i < 4; i++) {
      const wy = y + 16 * s + i * 16 * s;
      line(ctx, x - 58 * s + Math.sin(t / 500 + i) * 8 * s, wy, x + 40 * s, wy, 3 * s, 'rgba(174,214,255,0.5)');
    }
  },
  bottles(ctx, x, y, s) {
    for (let i = 0; i < 5; i++) {
      const bx = x - 80 * s + i * 40 * s;
      rect(ctx, bx - 13 * s, y - 56 * s, 26 * s, 66 * s, i % 2 ? '#2e4a3c' : '#3c3a2e');
      rect(ctx, bx - 6 * s, y - 84 * s, 12 * s, 30 * s, i % 2 ? '#2e4a3c' : '#3c3a2e');
      rect(ctx, bx - 13 * s, y - 34 * s, 26 * s, 20 * s, 'rgba(239,230,208,0.75)');
    }
  },
  harbourBell(ctx, x, y, s, t, state) {
    rect(ctx, x - 130 * s, y - 190 * s, 26 * s, 380 * s, '#3d2c1a');
    rect(ctx, x + 104 * s, y - 190 * s, 26 * s, 380 * s, '#3d2c1a');
    rect(ctx, x - 150 * s, y - 216 * s, 300 * s, 30 * s, '#4f3a24');
    poly(ctx, [[x - 170 * s, y - 216 * s], [x, y - 286 * s], [x + 170 * s, y - 216 * s]], '#2c3648');
    const sway = Math.sin(t / 1500) * 0.03;
    ctx.save(); ctx.translate(x, y - 186 * s); ctx.rotate(sway);
    poly(ctx, [[-34 * s, 0], [34 * s, 0], [74 * s, 150 * s], [92 * s, 186 * s],
      [-92 * s, 186 * s], [-74 * s, 150 * s]],
      grad(ctx, -80 * s, 0, 80 * s, 186 * s, [[0, '#e8c987'], [0.55, '#b98f42'], [1, '#6e551e']]));
    rect(ctx, -92 * s, 172 * s, 184 * s, 16 * s, '#5e4716');
    circ(ctx, 0, 204 * s, 17 * s, '#4a3a14');
    ctx.restore();
    line(ctx, x + 60 * s, y + 10 * s, x + 66 * s, y + 190 * s, 7 * s, '#9a7c4e');
    glow(ctx, x, y - 60 * s, 190 * s, 'rgba(255,214,150,0.20)');
  },
  boats(ctx, x, y, s, t) {
    for (const [dx, sc, ph] of [[-90, 0.9, 0], [90, 1.1, 2]]) {
      const bx = x + dx * s, by = y + Math.sin(t / 900 + ph) * 6 * s;
      poly(ctx, [[bx - 110 * s * sc, by], [bx + 110 * s * sc, by], [bx + 76 * s * sc, by + 44 * s * sc], [bx - 76 * s * sc, by + 44 * s * sc]], '#4a3520');
      line(ctx, bx, by, bx, by - 150 * s * sc, 7 * s, '#3d2c1a');
      poly(ctx, [[bx + 6 * s, by - 146 * s * sc], [bx + 6 * s, by - 16 * s * sc], [bx + 74 * s * sc, by - 16 * s * sc]], 'rgba(232,226,210,0.9)');
      circ(ctx, bx - 60 * s * sc, by - 26 * s * sc, 8 * s, '#ffd9a0');
      glow(ctx, bx - 60 * s * sc, by - 26 * s * sc, 40 * s, 'rgba(255,217,160,0.5)');
    }
  },
  crates(ctx, x, y, s) {
    const boxes = [[-90, 0, 120], [40, 0, 140], [-30, -118, 110], [96, -96, 84]];
    for (const [dx, dy, sz] of boxes) {
      const bx = x + dx * s, by = y + dy * s, bs = sz * s;
      rect(ctx, bx - bs / 2, by - bs / 2, bs, bs, grad(ctx, bx, by - bs / 2, bx, by + bs / 2,
        [[0, '#6e5230'], [1, '#4a3520']]));
      ctx.strokeStyle = '#33261a'; ctx.lineWidth = 4 * s;
      ctx.strokeRect(bx - bs / 2, by - bs / 2, bs, bs);
      line(ctx, bx - bs / 2, by - bs / 2, bx + bs / 2, by + bs / 2, 3.4 * s, 'rgba(51,38,26,0.8)');
      line(ctx, bx + bs / 2, by - bs / 2, bx - bs / 2, by + bs / 2, 3.4 * s, 'rgba(51,38,26,0.8)');
    }
  },
  gate(ctx, x, y, s) {
    for (let i = 0; i < 11; i++) {
      const gx = x - 260 * s + i * 52 * s;
      if (Math.abs(gx - x) < 120 * s) continue;
      rect(ctx, gx - 5 * s, y - 190 * s, 10 * s, 380 * s, '#2c3648');
      poly(ctx, [[gx - 10 * s, y - 190 * s], [gx + 10 * s, y - 190 * s], [gx, y - 222 * s]], '#39465a');
    }
    rect(ctx, x - 300 * s, y - 150 * s, 600 * s, 12 * s, '#232c3e');
    rect(ctx, x - 300 * s, y + 110 * s, 600 * s, 12 * s, '#232c3e');
  },
  brazier(ctx, x, y, s, t) {
    line(ctx, x - 40 * s, y + 30 * s, x - 56 * s, y + 110 * s, 8 * s, '#2c2c30');
    line(ctx, x + 40 * s, y + 30 * s, x + 56 * s, y + 110 * s, 8 * s, '#2c2c30');
    line(ctx, x, y + 36 * s, x, y + 112 * s, 8 * s, '#2c2c30');
    ctx.beginPath(); ctx.ellipse(x, y + 26 * s, 74 * s, 24 * s, 0, 0, Math.PI);
    ctx.fillStyle = '#333a46'; ctx.fill();
    const fl = 0.85 + 0.15 * Math.sin(t / 120);
    glow(ctx, x, y, 110 * s * fl, 'rgba(255,140,60,0.5)');
    for (let i = 0; i < 7; i++) {
      const fx = x - 42 * s + i * 14 * s;
      const fh = (44 + 22 * Math.sin(t / 100 + i * 1.9)) * s;
      poly(ctx, [[fx - 9 * s, y + 22 * s], [fx, y + 22 * s - fh], [fx + 9 * s, y + 22 * s]], i % 2 ? '#ffb85c' : '#ff8a3c');
    }
  },
};

function drawScene(ctx, room, state, t) {
  drawBackdrop(ctx, room.theme, t);
  for (const [type, x, y, s] of room.props) {
    const painter = PROPS[type];
    if (painter) painter(ctx, x, y, s, t, state);
  }
  // drifting fog wisps in every room, thicker outdoors
  const outdoor = THEMES[room.theme] && THEMES[room.theme].outdoor;
  const bands = outdoor ? 5 : 2;
  for (let i = 0; i < bands; i++) {
    const fy = 470 + i * 52 + Math.sin(t / 2200 + i * 2.4) * 10;
    const fx = 640 + Math.sin(t / 5200 + i * 1.7) * 160;
    ctx.fillStyle = `rgba(190,206,228,${outdoor ? 0.13 : 0.06})`;
    ctx.beginPath(); ctx.ellipse(fx, fy, 720, 34 + i * 7, 0, 0, Math.PI * 2); ctx.fill();
  }
}

/* ---------- title / story backdrop ---------- */
function drawTitle(ctx, t, dawn) {
  const sky = dawn
    ? grad(ctx, 0, 0, 0, 720, [[0, '#2c3a5e'], [0.55, '#7a6a72'], [0.78, '#d9a06a'], [1, '#31496e']])
    : grad(ctx, 0, 0, 0, 720, [[0, '#0a1730'], [0.55, '#16263f'], [0.8, '#23395c'], [1, '#16263f']]);
  rect(ctx, 0, 0, 1280, 720, sky);
  const rnd = seeded(20261222);
  for (let i = 0; i < 170; i++) {
    const x = rnd() * 1280, y = rnd() * 400;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t / 800 + i * 1.31));
    circ(ctx, x, y, 0.6 + rnd() * 1.7, `rgba(235,242,255,${((dawn ? 0.35 : 0.9) * tw).toFixed(3)})`);
  }
  PROPS.moon(ctx, 1110, 108, 1.15, t, null);
  if (dawn) glow(ctx, 640, 560, 520, 'rgba(255,180,100,0.45)');
  // far hills
  poly(ctx, [[0, 520], [220, 420], [430, 500], [660, 430], [900, 510], [1120, 440], [1280, 500], [1280, 720], [0, 720]], 'rgba(10,20,38,0.75)');
  // lighthouse left with sweeping beam
  PROPS.beam(ctx, 640, 300, 1.35, t, null);
  PROPS.lighthouse(ctx, 150, 330, 1.05, t, null);
  // clocktower right of centre
  const tx = 900;
  poly(ctx, [[tx - 86, 620], [tx - 62, 240], [tx + 62, 240], [tx + 86, 620]], '#131e33');
  rect(ctx, tx - 76, 196, 152, 52, '#1a2947');
  poly(ctx, [[tx - 92, 196], [tx, 92], [tx + 92, 196]], '#0d1626');
  line(ctx, tx, 92, tx, 52, 5, '#8fa3bf');
  circ(ctx, tx, 48, 7, '#e8c987');
  circ(ctx, tx, 300, 56, '#efe6d0');
  ring(ctx, tx, 300, 56, 7, '#6b5226');
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    line(ctx, tx + Math.cos(a) * 44, 300 + Math.sin(a) * 44, tx + Math.cos(a) * 52, 300 + Math.sin(a) * 52, 3.4, '#3a2f1a');
  }
  line(ctx, tx, 300, tx + 22, 272, 6, '#241c0e');
  line(ctx, tx, 300, tx - 10, 258, 4.4, '#241c0e');
  glow(ctx, tx, 300, 130, 'rgba(255,230,180,0.35)');
  for (let i = 0; i < 4; i++) rect(ctx, tx - 12, 396 + i * 54, 24, 34, '#ffd9a0');
  rect(ctx, tx - 24, 556, 48, 64, '#0a1220');
  // town silhouette
  const rnd2 = seeded(5150);
  let x = -10;
  while (x < 1300) {
    const w = 62 + rnd2() * 96, h = 56 + rnd2() * 104;
    if (x + w > tx - 110 && x < tx + 110) { x += w + 6; continue; }
    rect(ctx, x, 622 - h, w, h, '#0b1526');
    poly(ctx, [[x - 5, 622 - h], [x + w / 2, 622 - h - 30], [x + w + 5, 622 - h]], '#081020');
    for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 3; wx++) {
      if (rnd2() > 0.5) rect(ctx, x + 10 + wx * (w / 3.1), 622 - h + 14 + wy * 30, 9, 13, 'rgba(255,196,110,0.9)');
    }
    x += w + 7;
  }
  // sea + reflections
  rect(ctx, 0, 622, 1280, 98, grad(ctx, 0, 622, 0, 720, [[0, '#16304e'], [1, '#0a1a2e']]));
  for (let i = 0; i < 60; i++) {
    const rnd3 = seeded(i * 41 + 7);
    const wx = rnd3() * 1280, wy = 632 + rnd3() * 78;
    const shimmer = 0.3 + 0.7 * Math.abs(Math.sin(t / 650 + i * 1.7));
    line(ctx, wx, wy, wx + 22 + rnd3() * 54, wy, 2.4, `rgba(255,205,140,${(0.5 * shimmer).toFixed(3)})`);
  }
  PROPS.boats(ctx, 520, 636, 0.62, t, null);
  // fog bands
  for (let i = 0; i < 5; i++) {
    const fy = 430 + i * 56 + Math.sin(t / 2400 + i * 2.2) * 12;
    const fx = 640 + Math.sin(t / 5600 + i * 1.9) * 190;
    ctx.fillStyle = `rgba(196,212,234,${dawn ? 0.10 : 0.15})`;
    ctx.beginPath(); ctx.ellipse(fx, fy, 760, 36 + i * 8, 0, 0, Math.PI * 2); ctx.fill();
  }
}

window.FHScenes = { drawScene, drawTitle, THEMES };
