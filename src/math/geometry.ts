import type { GestureResult, TimedPoint, Vec2 } from '../types.ts';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function len(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function normalize(v: Vec2): Vec2 {
  const l = Math.hypot(v.x, v.y);
  if (l < 1e-6) return { x: 0, y: 0 };
  return { x: v.x / l, y: v.y / l };
}

export function rotateVec(v: Vec2, radians: number): Vec2 {
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return {
    x: v.x * c - v.y * s,
    y: v.x * s + v.y * c
  };
}

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = p.x - a.x;
  const wy = p.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = clamp((wx * vx + wy * vy) / lenSq, 0, 1);
  const projX = a.x + t * vx;
  const projY = a.y + t * vy;
  return Math.hypot(p.x - projX, p.y - projY);
}

export function pathLength(points: Vec2[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist(points[i - 1]!, points[i]!);
  }
  return total;
}

export function resamplePath(points: Vec2[], stepPx = 12): Vec2[] {
  if (points.length <= 2) return points.map((p) => ({ ...p }));
  const result: Vec2[] = [{ ...points[0]! }];
  let carry = 0;

  for (let i = 1; i < points.length; i++) {
    let prev = points[i - 1]!;
    const curr = points[i]!;
    let segLen = dist(prev, curr);
    if (segLen < 1e-5) continue;

    while (carry + segLen >= stepPx) {
      const remain = stepPx - carry;
      const ratio = remain / segLen;
      const nextPt = {
        x: prev.x + (curr.x - prev.x) * ratio,
        y: prev.y + (curr.y - prev.y) * ratio
      };
      result.push(nextPt);
      prev = nextPt;
      segLen = dist(prev, curr);
      carry = 0;
    }
    carry += segLen;
  }

  const last = points[points.length - 1]!;
  if (dist(result[result.length - 1]!, last) > 2) {
    result.push({ ...last });
  }
  return result;
}

/**
 * Misst, wie stark sich der Spieler in einer echten Kurve/Spirale statt
 * auf einer starren Geraden bewegt (Tafel VIII: Kurve vs. Hunde der Schranke).
 * Rückgabe in [0, 1]: >= 0.30 gilt als aktiver Kurven-Fluss.
 */
export function computeTrajectoryCurvature(samples: TimedPoint[]): number {
  if (samples.length < 4) return 0;

  let arc = 0;
  let totalTurn = 0;
  let prevAngle: number | null = null;

  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]!;
    const b = samples[i]!;
    const seg = dist(a, b);
    if (seg < 2.5) continue;
    arc += seg;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    if (prevAngle !== null) {
      const dAng = Math.abs(normalizeAngle(ang - prevAngle));
      // Ignoriere 180°-Zickzack-Ruckler; echte Kurven drehen kontinuierlich
      if (dAng < 2.35) {
        totalTurn += dAng;
      }
    }
    prevAngle = ang;
  }

  if (arc < 28) return 0;
  const chord = dist(samples[0]!, samples[samples.length - 1]!);
  const bendRatio = clamp((arc / Math.max(chord, 12) - 1) * 1.4, 0, 1);
  const turnScore = clamp(totalTurn / 1.65, 0, 1);
  return clamp(turnScore * 0.72 + bendRatio * 0.28, 0, 1);
}

/**
 * Geometrischer Zero-Dep-Gesten-Erkenner für Tafel VI & VIII:
 * - 'circle' => Schutzkreis der Sieben (geschlossener / fast geschlossener Ring)
 * - 'curve'  => Befreiungs-Kurve (gebogene Bahn / Spirale durch die Raumfalte)
 * - 'line'   => Starre Gerade (wird von der Schranke abgewiesen!)
 * - 'too_short' => Zu kurzer Tap
 */
export function classifyGesture(rawPoints: Vec2[]): GestureResult {
  const pts = resamplePath(rawPoints, 10);
  const totalLen = pathLength(pts);

  if (pts.length < 5 || totalLen < 75) {
    const fallback = pts[0] ?? { x: 0, y: 0 };
    return {
      kind: 'too_short',
      center: fallback,
      radius: 0,
      path: pts,
      windingRadians: 0,
      circularityScore: 0,
      curvatureScore: 0
    };
  }

  // Schwerpunkt berechnen
  let sumX = 0;
  let sumY = 0;
  for (const p of pts) {
    sumX += p.x;
    sumY += p.y;
  }
  const center = { x: sumX / pts.length, y: sumY / pts.length };

  // Mittlerer Radius & Varianz um den Schwerpunkt
  const radii = pts.map((p) => dist(center, p));
  const meanRadius = radii.reduce((acc, r) => acc + r, 0) / radii.length;
  const radialStd = Math.sqrt(
    radii.reduce((acc, r) => acc + (r - meanRadius) ** 2, 0) / radii.length
  );
  const circularityScore =
    meanRadius > 14 ? clamp(1 - radialStd / (meanRadius * 0.85), 0, 1) : 0;

  // Umlaufwinkel (Winding) um den Schwerpunkt
  let winding = 0;
  for (let i = 1; i < pts.length; i++) {
    const a0 = Math.atan2(pts[i - 1]!.y - center.y, pts[i - 1]!.x - center.x);
    const a1 = Math.atan2(pts[i]!.y - center.y, pts[i]!.x - center.x);
    winding += normalizeAngle(a1 - a0);
  }
  const absWinding = Math.abs(winding);

  // Krümmung entlang der Tangenten
  let tangentTurn = 0;
  let prevTan: number | null = null;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i]!.x - pts[i - 1]!.x;
    const dy = pts[i]!.y - pts[i - 1]!.y;
    if (Math.hypot(dx, dy) < 2) continue;
    const ang = Math.atan2(dy, dx);
    if (prevTan !== null) {
      tangentTurn += Math.abs(normalizeAngle(ang - prevTan));
    }
    prevTan = ang;
  }

  const startEndDist = dist(pts[0]!, pts[pts.length - 1]!);
  const closureRatio = startEndDist / totalLen;
  const arcOverChord = totalLen / Math.max(startEndDist, 10);
  const curvatureScore = clamp(
    (tangentTurn / 1.45) * 0.65 + clamp((arcOverChord - 1.04) * 1.8, 0, 1) * 0.35,
    0,
    1
  );

  // 1. Prüfung auf Schutzkreis
  const isClosedLoop =
    totalLen >= 110 &&
    absWinding >= 4.2 &&
    (closureRatio <= 0.38 || absWinding >= 5.35) &&
    circularityScore >= 0.38 &&
    meanRadius >= 22;

  if (isClosedLoop) {
    return {
      kind: 'circle',
      center,
      radius: clamp(meanRadius, 58, 118),
      path: pts,
      windingRadians: winding,
      circularityScore,
      curvatureScore: Math.max(curvatureScore, 0.85)
    };
  }

  // 2. Prüfung auf Befreiungs-Kurve / Spirale (echte Krümmung statt starrer Gerade)
  const isCurvedPath = tangentTurn >= 0.72 || arcOverChord >= 1.12;
  if (isCurvedPath) {
    return {
      kind: 'curve',
      center,
      radius: meanRadius,
      path: pts,
      windingRadians: winding,
      circularityScore,
      curvatureScore: Math.max(curvatureScore, 0.35)
    };
  }

  // 3. Starre Gerade (in Tafel VIII von den Hunden der Schranke beherrscht!)
  return {
    kind: 'line',
    center,
    radius: meanRadius,
    path: pts,
    windingRadians: winding,
    circularityScore,
    curvatureScore
  };
}
