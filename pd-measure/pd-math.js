// PD Measure — measurement science.
// Pure functions only (no DOM) so they can be unit-tested in Node.
// Units: mm unless a name ends in Px. Image coordinates: x right, y down,
// un-mirrored (the subject's right eye is on the image's left).

export const CARD_W = 85.6;   // ISO/IEC 7810 ID-1 card width, mm
export const CARD_H = 53.98;  // ID-1 card height, mm

export const DEFAULTS = {
  cardW: CARD_W,
  cardOffset: 10,     // card (on forehead) lies this far in front of the entrance pupils, mm
  hvid: 11.7,         // mean adult horizontal visible iris diameter, mm (iris-only mode)
  crCornea: 13.5,     // centre of rotation of the eye behind the corneal apex, mm
  pupilCornea: 3.0,   // entrance pupil behind the corneal apex, mm
  vertex: 12,         // back vertex distance (cornea to back of lens), mm
  readDist: 400,      // near working distance from the spectacle plane, mm
  fovDiag: 80,        // assumed diagonal field of view of a front camera, degrees
  distOverride: 0,    // measured camera-to-eye distance, mm (0 = estimate)
};

// MediaPipe Face Landmarker indices
export const LM = {
  irisA: [468, 469, 470, 471, 472], // centre, then 4 boundary points
  irisB: [473, 474, 475, 476, 477],
  bridge: [168, 6],                 // midline points on the nasal bridge
  noseTip: 1,
  cheekA: 234, cheekB: 454,         // face width (zygion area)
  canthiOutA: 33, canthiOutB: 263,
  canthiInA: 133, canthiInB: 362,
  browA: [70, 63, 105, 66, 107], browB: [300, 293, 334, 296, 336],
  foreheadTop: 10,
};

export const hyp = (x, y) => Math.sqrt(x * x + y * y);
export const median = a => { const s = [...a].sort((p, q) => p - q), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
export const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
export const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); };

// Focal length in pixels.
// With EXIF FocalLengthIn35mmFilm: f_px = f35 * image diagonal / 43.27 (35 mm frame diagonal).
export function focalPx(w, h, s, f35) {
  const diag = hyp(w, h);
  if (f35 && f35 > 8 && f35 < 200) return f35 * diag / 43.267;
  return (diag / 2) / Math.tan((s.fovDiag * Math.PI / 180) / 2);
}

// Pull the measurement-relevant geometry out of one set of landmarks (pixel units).
export function geometry(lmPx) {
  const P = i => lmPx[i];
  const irisInfo = idx => {
    const c = P(idx[0]), b = idx.slice(1).map(P);
    const cx = (c.x + mean(b.map(p => p.x))) / 2, cy = (c.y + mean(b.map(p => p.y))) / 2;
    // boundary order: [right/outer, top, left/inner, bottom] in image terms — use extremes
    const xs = b.map(p => p.x), ys = b.map(p => p.y);
    return { x: cx, y: cy, z: c.z, dH: Math.max(...xs) - Math.min(...xs), dV: Math.max(...ys) - Math.min(...ys) };
  };
  let a = irisInfo(LM.irisA), b = irisInfo(LM.irisB);
  // Subject's right eye = smaller image x (un-mirrored image)
  const [R, L] = a.x < b.x ? [a, b] : [b, a];
  const br = LM.bridge.map(P);
  const bridge = { x: mean(br.map(p => p.x)), y: mean(br.map(p => p.y)), z: mean(br.map(p => p.z)) };
  const brow = [...LM.browA, ...LM.browB].map(P);
  const cheekW = hyp(P(LM.cheekA).x - P(LM.cheekB).x, P(LM.cheekA).y - P(LM.cheekB).y);
  const outerC = hyp(P(LM.canthiOutA).x - P(LM.canthiOutB).x, P(LM.canthiOutA).y - P(LM.canthiOutB).y);
  const innerC = hyp(P(LM.canthiInA).x - P(LM.canthiInB).x, P(LM.canthiInA).y - P(LM.canthiInB).y);
  return {
    R, L, bridge,
    browY: Math.min(...brow.map(p => p.y)),
    browMidY: mean(brow.map(p => p.y)),
    cheekW, outerC, innerC,
    nose: P(LM.noseTip), cheekA: P(LM.cheekA), cheekB: P(LM.cheekB),
    roll: Math.atan2(L.y - R.y, L.x - R.x),
  };
}

// Head pose from MediaPipe's facial transformation matrix (column-major 4x4).
// Canonical face: +Y up, +Z out of the face. Returns degrees.
export function poseFromMatrix(m) {
  if (!m || m.length < 16) return null;
  const R = (i, j) => m[j * 4 + i];
  const fx = R(0, 2), fy = R(1, 2), fz = R(2, 2);
  return {
    yaw: Math.atan2(fx, fz) * 180 / Math.PI,                 // + = face turned toward image right
    pitch: Math.atan2(fy, hyp(fx, fz)) * 180 / Math.PI,      // + = chin up
    roll: Math.atan2(R(1, 0), R(0, 0)) * 180 / Math.PI,
    tz: -m[14],                                              // translation (cm, model units)
  };
}

// Yaw-robust split of the pupil distance into monocular parts.
// Uses 3D landmark depth: bridge and pupils sit at different depths, so head yaw
// shifts the projected midline. Rotate back by the measured yaw (radians).
export function monoSplit(g, yawRad) {
  const ux = Math.cos(g.roll), uy = Math.sin(g.roll);
  const proj = p => (p.x - g.R.x) * ux + (p.y - g.R.y) * uy;
  const d = proj(g.L);
  let t = proj(g.bridge);
  // depth (same px scale as x in MediaPipe): z is negative toward camera
  const dz = (g.bridge.z - (g.R.z + g.L.z) / 2);
  // points in front of the pupils (dz < 0) shift toward +x when yaw > 0
  if (Number.isFinite(dz) && Number.isFinite(yawRad)) t += dz * Math.sin(yawRad);
  return { d, monoR: t, monoL: d - t };
}

// Undo convergence: the eye rotates about its centre of rotation (CR) to look at
// the camera. Given the observed pupil x (mm, relative to the facial midline, at
// the pupil plane), camera x, and CR-to-camera distance D, find the pupil x for
// distance (parallel) gaze. r = CR to entrance pupil.
export function undoConvergence(xObs, xCam, D, r) {
  let xe = xObs;
  for (let i = 0; i < 30; i++) {
    const dx = xCam - xe, n = hyp(dx, D);
    const next = xObs - r * dx / n;
    if (Math.abs(next - xe) < 1e-7) { xe = next; break; }
    xe = next;
  }
  return xe;
}

// Near centration (spectacle-plane) for a working distance L from the spectacle plane.
export const nearMono = (mono, s) => mono * s.readDist / (s.readDist + s.vertex + s.crCornea);

// Gaussian-ish rounding to the dispensing step (0.5 mm)
export const half = v => Math.round(v * 2) / 2;

/**
 * Main solver.
 * input = {
 *   w, h,               image size px
 *   frames: [{g, pose}] geometry per frame (first is reference frame for card/frame marks)
 *   pupils?: {R:{x,y}, L:{x,y}}   manual override of pupil centres on reference frame
 *   bridge?: {x,y}                 manual override of midline point
 *   cardPx?: number               measured card width px (perpendicular between edges)
 *   frame?: { R:{top,bottom,nasal,temporal}, L:{...} }  lens boxes (px, image coords)
 *   f35?: number                  EXIF 35 mm-equivalent focal length
 *   mode: 'card' | 'iris'
 * }
 */
export function solve(input, settings = DEFAULTS) {
  const s = { ...DEFAULTS, ...settings };
  const { w, h, frames, mode } = input;
  const ref = frames[0];
  const g0 = ref.g;
  const r = s.crCornea - s.pupilCornea;            // CR to entrance pupil
  const sLens = s.vertex + s.pupilCornea;           // entrance pupil to back lens plane
  const f = focalPx(w, h, s, input.f35);

  // ---- per-frame binocular PD and monocular split, normalised to the reference frame scale
  const refScale = g0.outerC;
  const per = frames.map(fr => {
    const yaw = fr.pose ? fr.pose.yaw * Math.PI / 180 : 0;
    const sp = monoSplit(fr.g, yaw);
    const k = refScale / fr.g.outerC;
    return { d: sp.d * k / Math.cos(Math.min(Math.abs(yaw), 0.35)), monoR: sp.monoR * k, monoL: sp.monoL * k, iris: (fr.g.R.dH + fr.g.L.dH) / 2 * k };
  });
  let dPx = median(per.map(p => p.d));
  let fracR = median(per.map(p => p.monoR / (p.monoR + p.monoL)));
  const irisPx = median(per.map(p => p.iris));
  const burstSdPx = sd(per.map(p => p.d));

  // Manual pupil / bridge override on the reference frame
  let R = g0.R, L = g0.L, B = g0.bridge;
  if (input.pupils || input.bridge) {
    R = input.pupils ? input.pupils.R : R; L = input.pupils ? input.pupils.L : L; B = input.bridge || B;
    const ux = (L.x - R.x), uy = (L.y - R.y), dd = hyp(ux, uy);
    const yaw = ref.pose ? ref.pose.yaw * Math.PI / 180 : 0;
    const dz = Number.isFinite(g0.bridge.z) ? g0.bridge.z - (g0.R.z + g0.L.z) / 2 : 0;
    let t = ((B.x - R.x) * ux + (B.y - R.y) * uy) / dd;
    t += dz * Math.sin(yaw);
    dPx = dd / Math.cos(Math.min(Math.abs(yaw), 0.35));
    fracR = t / dd;
  }

  // ---- scale (mm per px) at the pupil plane and camera distance
  let scale, Zp, notes = [];
  if (mode === 'card' && input.cardPx > 10) {
    const scaleCard = s.cardW / input.cardPx;
    const Zc = s.distOverride > 0 ? s.distOverride - s.cardOffset : f * s.cardW / input.cardPx;
    Zp = Zc + s.cardOffset;
    scale = scaleCard * Zp / Zc;                    // perspective: pupils are farther than the card
  } else {
    scale = s.hvid / irisPx;
    Zp = s.distOverride > 0 ? s.distOverride : f * s.hvid / irisPx;
  }
  const D = Zp + r;                                 // CR to camera

  // Camera position relative to the face (principal point = image centre)
  const pupMidX = (R.x + L.x) / 2, pupMidY = (R.y + L.y) / 2;
  // (camAtEyes: the photo may be cropped, so assume the camera was centred at eye level)
  const camXmm = input.camAtEyes ? 0 : (w / 2 - (R.x + fracR * (L.x - R.x))) * scale; // relative to midline
  const camYmmR = input.camAtEyes ? 0 : (h / 2 - R.y) * scale, camYmmL = input.camAtEyes ? 0 : (h / 2 - L.y) * scale;

  // ---- near-fixation (as photographed) pupil positions, mm from midline
  const pdNearObs = dPx * scale;
  const xRobs = -fracR * pdNearObs, xLobs = (1 - fracR) * pdNearObs;
  const xR = undoConvergence(xRobs, camXmm, D, r);
  const xL = undoConvergence(xLobs, camXmm, D, r);
  const monoR = -xR, monoL = xL, pd = monoR + monoL;
  const nR = nearMono(monoR, s), nL = nearMono(monoL, s);

  // ---- frame measurements (boxing system) in the lens plane
  let frame = null;
  if (input.frame && input.frame.R && input.frame.L) {
    const Zl = Zp - sLens;
    const scaleL = scale * Zl / Zp;
    const F = input.frame;
    const A_R = (F.R.nasal - F.R.temporal) * scaleL, A_L = (F.L.temporal - F.L.nasal) * scaleL;
    const B_R = (F.R.bottom - F.R.top) * scaleL, B_L = (F.L.bottom - F.L.top) * scaleL;
    const DBL = (F.L.nasal - F.R.nasal) * scaleL;
    // fitting height: pupil (projected to lens plane) to box bottom, corrected for camera
    // height parallax (sLens/Zp) and the eye's vertical rotation toward the camera (r/D)
    const fh = (P, box, camY) => (box.bottom - P.y) * scaleL + camY * (sLens / Zp + r / D);
    const fhR = fh(R, F.R, camYmmR), fhL = fh(L, F.L, camYmmL);
    // frame (box-centre) PD from the frame's own centre line
    const bridgeX = (F.R.nasal + F.L.nasal) / 2;
    frame = { A: (A_R + A_L) / 2, A_R, A_L, B: (B_R + B_L) / 2, DBL, fhR, fhL,
      segR: fhR, segL: fhL, // bifocal segment height reference = fitting height at pupil
      ocR: ((F.R.bottom + F.R.top) / 2 - R.y) * scaleL, ocL: ((F.L.bottom + F.L.top) / 2 - L.y) * scaleL,
      bridgeOffset: (bridgeX - (R.x + fracR * (L.x - R.x))) * scaleL,
      dbc: (A_R + A_L) / 2 + DBL, // distance between lens centres (frame PD)
    };
  }

  // ---- uncertainty budget (1 sigma, mm)
  const parts = [];
  if (mode === 'card' && input.cardPx > 10) {
    parts.push(['card edges', pd * (Math.SQRT2 * 0.6 / input.cardPx)]);
    parts.push(['card depth', pd * 4 / Zp]);
  } else {
    parts.push(['iris size', pd * 0.45 / s.hvid]);
  }
  parts.push(['landmarks', Math.max(burstSdPx / Math.sqrt(frames.length), 0.8) * scale]);
  parts.push(['eye model', 0.25]);
  const yawDeg = ref.pose ? Math.abs(ref.pose.yaw) : 0;
  if (yawDeg > 3) parts.push(['head turn', (yawDeg - 3) * 0.15]);
  const sigma = Math.sqrt(parts.reduce((a, p) => a + p[1] ** 2, 0));
  if (Zp < 250) notes.push('close');
  if (Zp > 650) notes.push('far');

  const hvidR = g0.R.dH * scale, hvidL = g0.L.dH * scale;
  return {
    pd, monoR, monoL,
    pdNear: nR + nL, nearR: nR, nearL: nL,
    pdAsPhotographed: pdNearObs,
    hvidR, hvidL,
    faceW: g0.cheekW * scale,
    canthiIn: g0.innerC * scale, canthiOut: g0.outerC * scale,
    distance: Zp, scale, focalPx: f, frame,
    sigma, sigmaParts: parts,
    grade: sigma <= 0.6 ? 'A' : sigma <= 1.0 ? 'B' : sigma <= 1.8 ? 'C' : 'D',
    notes, nFrames: frames.length,
    camOffset: { x: camXmm, y: (camYmmR + camYmmL) / 2 },
  };
}

// ---------- image helpers (operate on ImageData-like {data,width,height}) ----------
export function toGray(img) {
  const { data, width, height } = img, g = new Float32Array(width * height);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  return { g, w: width, h: height };
}

// Sub-pixel position of the strongest step edge along a horizontal scan line near x0.
function edgeOnRow(G, y, x0, rad) {
  const { g, w } = G, row = y * w;
  let best = -1, bx = -1;
  const xa = Math.max(2, Math.round(x0 - rad)), xb = Math.min(w - 3, Math.round(x0 + rad));
  const gx = x => (g[row + x + 1] - g[row + x - 1]) + 0.5 * ((g[row - w + x + 1] - g[row - w + x - 1]) + (g[row + w + x + 1] - g[row + w + x - 1]));
  for (let x = xa; x <= xb; x++) { const v = Math.abs(gx(x)); if (v > best) { best = v; bx = x; } }
  if (bx < 0) return null;
  const a = Math.abs(gx(bx - 1)), c = Math.abs(gx(bx + 1)), den = a - 2 * best + c;
  const off = den < 0 ? 0.5 * (a - c) / den : 0;
  return { x: bx + Math.max(-0.5, Math.min(0.5, off)), s: best };
}

// Fit a near-vertical edge line x = m*y + c between rows y0..y1, starting from line (p0,p1).
export function snapVerticalEdge(G, p0, p1, rad = 10) {
  const y0 = Math.max(2, Math.round(Math.min(p0.y, p1.y))), y1 = Math.min(G.h - 3, Math.round(Math.max(p0.y, p1.y)));
  const m0 = (p1.x - p0.x) / ((p1.y - p0.y) || 1e-9);
  const pts = [];
  const lo = y0 + Math.round((y1 - y0) * 0.12), hi = y1 - Math.round((y1 - y0) * 0.12);
  for (let y = lo; y <= hi; y++) {
    const e = edgeOnRow(G, y, p0.x + m0 * (y - p0.y), rad);
    if (e && e.s > 6) pts.push({ x: e.x, y, s: e.s });
  }
  if (pts.length < 6) return null;
  // robust line fit: start with median x, iteratively reweight
  let m = 0, c = median(pts.map(p => p.x)), use = pts;
  for (let it = 0; it < 4; it++) {
    const res = use.map(p => Math.abs(p.x - (m * p.y + c)));
    const thr = Math.max(1.2, 2.5 * median(res));
    use = pts.filter(p => Math.abs(p.x - (m * p.y + c)) <= thr);
    if (use.length < 6) return null;
    const n = use.length, sy = use.reduce((a, p) => a + p.y, 0), sx = use.reduce((a, p) => a + p.x, 0);
    const syy = use.reduce((a, p) => a + p.y * p.y, 0), sxy = use.reduce((a, p) => a + p.x * p.y, 0);
    const den = n * syy - sy * sy; if (!den) break;
    m = (n * sxy - sy * sx) / den; c = (sx - m * sy) / n;
  }
  const res = use.map(p => Math.abs(p.x - (m * p.y + c)));
  return { p0: { x: m * p0.y + c, y: p0.y }, p1: { x: m * p1.y + c, y: p1.y }, inliers: use.length / pts.length, rms: Math.sqrt(mean(res.map(v => v * v))), strength: mean(use.map(p => p.s)) };
}

// Perpendicular distance between two (near-parallel) lines, averaged at both ends.
export function lineGap(a0, a1, b0, b1) {
  const dist = (p, q0, q1) => { const dx = q1.x - q0.x, dy = q1.y - q0.y; return Math.abs(dy * (p.x - q0.x) - dx * (p.y - q0.y)) / hyp(dx, dy); };
  return (dist(a0, b0, b1) + dist(a1, b0, b1) + dist(b0, a0, a1) + dist(b1, a0, a1)) / 4;
}

// Locate a card held flat on the forehead. Returns {L:[p0,p1], R:[p0,p1]} or a guess.
export function findCard(G, g, s = DEFAULTS) {
  const irisPx = (g.R.dH + g.L.dH) / 2;
  const expW = s.cardW / s.hvid * irisPx, expH = expW * CARD_H / CARD_W;
  const mid = g.bridge.x;
  const bottom = g.browY - 0.04 * expH, top = bottom - expH;
  const guess = {
    L: [{ x: mid - expW / 2, y: top + expH * 0.1 }, { x: mid - expW / 2, y: bottom - expH * 0.1 }],
    R: [{ x: mid + expW / 2, y: top + expH * 0.1 }, { x: mid + expW / 2, y: bottom - expH * 0.1 }],
    found: false,
  };
  if (top < 4) return guess;
  // column profile of |gx| inside the band
  const { g: px, w } = G, y0 = Math.round(top + expH * 0.2), y1 = Math.round(bottom - expH * 0.2);
  const score = x => { let v = 0; for (let y = y0; y <= y1; y++) { const i = y * w + x; v += Math.abs(px[i + 1] - px[i - 1]); } return v / (y1 - y0 + 1); };
  const search = (from, to) => { let best = 0, bx = (from + to) / 2; for (let x = Math.round(from); x <= Math.round(to); x++) { if (x < 2 || x > w - 3) continue; const v = score(x); if (v > best) { best = v; bx = x; } } return { x: bx, v: best }; };
  const l = search(mid - expW * 0.68, mid - expW * 0.3), r = search(mid + expW * 0.3, mid + expW * 0.68);
  const ratio = (r.x - l.x) / expW;
  if (ratio < 0.7 || ratio > 1.35 || Math.min(l.v, r.v) < 8) return guess;
  const pL = [{ x: l.x, y: top + expH * 0.1 }, { x: l.x, y: bottom - expH * 0.1 }];
  const pR = [{ x: r.x, y: top + expH * 0.1 }, { x: r.x, y: bottom - expH * 0.1 }];
  const sl = snapVerticalEdge(G, pL[0], pL[1], 6), sr = snapVerticalEdge(G, pR[0], pR[1], 6);
  return { L: sl ? [sl.p0, sl.p1] : pL, R: sr ? [sr.p0, sr.p1] : pR, found: !!(sl && sr) };
}

// Sharpness (variance of Laplacian) in a region — used to pick the best burst frame.
export function sharpness(G, x0, y0, x1, y1) {
  const { g, w, h } = G; let s = 0, s2 = 0, n = 0;
  x0 = Math.max(1, x0 | 0); y0 = Math.max(1, y0 | 0); x1 = Math.min(w - 2, x1 | 0); y1 = Math.min(h - 2, y1 | 0);
  for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) {
    const i = y * w + x, v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
    s += v; s2 += v * v; n++;
  }
  return n ? s2 / n - (s / n) ** 2 : 0;
}

// Minimal EXIF reader: orientation and 35 mm-equivalent focal length.
export function readExif(buf) {
  const v = new DataView(buf); const out = {};
  if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return out;
  let o = 2;
  while (o + 4 < v.byteLength) {
    const mk = v.getUint16(o); if ((mk & 0xFF00) !== 0xFF00) break;
    const len = v.getUint16(o + 2);
    if (mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
      const t = o + 10, le = v.getUint16(t) === 0x4949;
      const u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
      const ifd = (p, cb) => { if (p + 2 > v.byteLength) return; const n = u16(p); for (let i = 0; i < n; i++) { const e = p + 2 + i * 12; if (e + 12 > v.byteLength) return; cb(u16(e), u16(e + 2), e + 8); } };
      ifd(t + u32(t + 4), (tag, type, vp) => {
        if (tag === 0x0112) out.orientation = u16(vp);
        if (tag === 0x8769) ifd(t + u32(vp), (tg, ty, p2) => {
          if (tg === 0xA405) out.f35 = u16(p2);
          if (tg === 0x920A) { const q = t + u32(p2); out.focal = u32(q) / (u32(q + 4) || 1); }
        });
        if (tag === 0x0110) { /* model string, not needed */ }
      });
      break;
    }
    o += 2 + len;
  }
  return out;
}

// Find the spectacle frame's rims around each eye (boxing system) by looking for thin dark lines.
// pxmm: image pixels per mm near the eyes. Returns {R:{top,bottom,nasal,temporal}, L:{...}} or the guess.
export function findFrame(G, g, pxmm, guess) {
  const { g: I, w, h } = G;
  const at = (x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= w || y >= h ? NaN : I[y * w + x]; };
  const band = Math.max(1, Math.round(2 * pxmm));       // neighbour offset: rims are ~1-3 mm thick
  // mean intensity along a horizontal (or vertical) segment
  const lineMean = (horiz, q, a0, a1) => { let s = 0, n = 0; for (let a = a0; a <= a1; a += 1) { const v = horiz ? at(a, q) : at(q, a); if (v === v) { s += v; n++; } } return n ? s / n : NaN; };
  const best = (horiz, q0, q1, a0, a1) => {
    let bq = null, bs = 0;
    for (let q = Math.round(q0); q <= Math.round(q1); q++) {
      const c = lineMean(horiz, q, a0, a1), n1 = lineMean(horiz, q - band, a0, a1), n2 = lineMean(horiz, q + band, a0, a1);
      const s = (n1 + n2) / 2 - c;                     // darker than both neighbours
      if (s > bs) { bs = s; bq = q; }
    }
    return bs > 10 ? bq : null;
  };
  const out = { R: { ...guess.R }, L: { ...guess.L } };
  let found = 0;
  for (const e of ['R', 'L']) {
    const P = g[e], sgn = e === 'R' ? -1 : 1, mm = v => v * pxmm, b = out[e];
    const xa = Math.min(P.x - mm(14), P.x + mm(14)), xb = Math.max(P.x - mm(14), P.x + mm(14));
    const bot = best(true, P.y + mm(12), P.y + mm(34), xa, xb);
    const top = best(true, P.y - mm(24), P.y - mm(7), xa, xb);
    if (bot != null) { b.bottom = bot; found++; }
    if (top != null) { b.top = top; found++; }
    const ya = (b.top + b.bottom) / 2 - mm(6), yb = (b.top + b.bottom) / 2 + mm(6);
    const nasal = best(false, Math.min(g.bridge.x + sgn * mm(3), g.bridge.x + sgn * mm(13)), Math.max(g.bridge.x + sgn * mm(3), g.bridge.x + sgn * mm(13)), ya, yb);
    const temporal = best(false, Math.min(g.bridge.x + sgn * mm(40), g.bridge.x + sgn * mm(66)), Math.max(g.bridge.x + sgn * mm(40), g.bridge.x + sgn * mm(66)), ya, yb);
    if (nasal != null) { b.nasal = nasal; found++; }
    if (temporal != null) { b.temporal = temporal; found++; }
  }
  out.found = found;
  return out;
}
