import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyGesture, computeTrajectoryCurvature } from '../src/math/geometry.ts';
import {
  applyResonanceDelta,
  computePlayerStats,
  DEFAULT_ENCOUNTER_MODIFIER,
  DEFAULT_RESONANCE
} from '../src/data/resonance.ts';
import { TAFEL_VIII_STORY } from '../src/data/storyTafel8.ts';
import type { TimedPoint, Vec2 } from '../src/types.ts';

test('classifyGesture erkennt geschlossenen Schutzkreis zuverlässig', () => {
  const circlePts: Vec2[] = [];
  const cx = 420;
  const cy = 310;
  const r = 74;
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    circlePts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }

  const res = classifyGesture(circlePts);
  assert.equal(res.kind, 'circle');
  assert.ok(Math.abs(res.center.x - cx) < 12);
  assert.ok(Math.abs(res.center.y - cy) < 12);
  assert.ok(res.radius >= 58 && res.radius <= 118);
});

test('classifyGesture erkennt offene S-Kurve als Befreiungs-Kurve', () => {
  const curvePts: Vec2[] = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    curvePts.push({
      x: 200 + t * 220,
      y: 300 + Math.sin(t * Math.PI * 1.35) * 95
    });
  }

  const res = classifyGesture(curvePts);
  assert.equal(res.kind, 'curve');
  assert.ok(res.curvatureScore >= 0.35);
});

test('classifyGesture weist starre Gerade als line ab (Tafel-VIII-Regel)', () => {
  const linePts: Vec2[] = [];
  for (let i = 0; i <= 18; i++) {
    linePts.push({ x: 120 + i * 14, y: 200 + i * 2 });
  }

  const res = classifyGesture(linePts);
  assert.equal(res.kind, 'line');
});

test('computeTrajectoryCurvature trennt Kurvenlauf sauber von Geradenlauf', () => {
  const straight: TimedPoint[] = [];
  const curved: TimedPoint[] = [];
  for (let i = 0; i < 12; i++) {
    straight.push({ x: 100 + i * 14, y: 200, t: i * 0.04 });
    const ang = i * 0.16;
    curved.push({
      x: 300 + Math.cos(ang) * 110,
      y: 300 + Math.sin(ang) * 110,
      t: i * 0.04
    });
  }

  assert.ok(computeTrajectoryCurvature(straight) < 0.12);
  assert.ok(computeTrajectoryCurvature(curved) >= 0.32);
});

test('4 Resonanz-Achsen begrenzen Werte auf [-100, +100] und skalieren Spielerwerte', () => {
  const shifted = applyResonanceDelta(DEFAULT_RESONANCE, {
    wille: 150,
    geist: -140,
    form: 60,
    bewegung: 55
  });
  assert.equal(shifted.wille, 100);
  assert.equal(shifted.geist, -100);

  const baseStats = computePlayerStats(DEFAULT_RESONANCE, DEFAULT_ENCOUNTER_MODIFIER, []);
  const buffedStats = computePlayerStats(shifted, DEFAULT_ENCOUNTER_MODIFIER, [
    'atem_keor',
    'kruemmung_licht'
  ]);

  assert.ok(buffedStats.circleDurationSec > baseStats.circleDurationSec);
  assert.ok(buffedStats.dashSpeed > baseStats.dashSpeed);
  assert.ok(buffedStats.maxHp > baseStats.maxHp);
});

test('Story-Graph von Tafel VIII hat keine toten Knoten-Verweise', () => {
  for (const stage of Object.values(TAFEL_VIII_STORY)) {
    assert.ok(stage.choices.length >= 1, `Stage ${stage.id} hat keine Auswahloptionen`);
    for (const choice of stage.choices) {
      assert.ok(
        choice.nextStageId === 'START_ARENA' || Boolean(TAFEL_VIII_STORY[choice.nextStageId]),
        `Ungültiges Ziel ${choice.nextStageId} in ${stage.id}/${choice.id}`
      );
    }
  }
});

test('Headless Arena-Orakel prüft Kurven-Dash, Schutzkreis, KININIGEN und HUD-Snapshot', () => {
  // Minimaler 2D-Canvas-Mock für deterministischen Headless-Simulationstest
  const noop = () => {};
  const mockCtx = new Proxy(
    {
      createRadialGradient: () => ({ addColorStop: noop })
    },
    {
      get(target, prop) {
        if (prop in target) return (target as Record<string | symbol, unknown>)[prop];
        return noop;
      },
      set() {
        return true;
      }
    }
  );

  const mockCanvas = {
    width: 1040,
    height: 660,
    getContext: () => mockCtx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1040, height: 660 })
  } as unknown as HTMLCanvasElement;

  (globalThis as unknown as { window: unknown }).window = {
    innerWidth: 1040,
    innerHeight: 660,
    devicePixelRatio: 1
  };

  let latestHud: { kurvenFluss: number; gestureModeActive: boolean; wave: number } | null = null;

  // Dynamischer Import nach Window-Stub
  return import('../src/game/arenaEngine.ts').then(async ({ Tafel8ArenaEngine }) => {
    const { HermeticAudioEngine } = await import('../src/audio/hermeticAudio.ts');
    const audio = new HermeticAudioEngine();
    const engine = new Tafel8ArenaEngine(
      mockCanvas,
      audio,
      DEFAULT_RESONANCE,
      { ...DEFAULT_ENCOUNTER_MODIFIER, startingKininigenCharge: 100 },
      ['siegel_untanas'],
      {
        onHudUpdate: (snap) => {
          latestHud = snap;
        },
        onRunFinished: noop
      }
    );

    engine.setMoveInput({ x: 0.7, y: -0.7 });
    engine.triggerCurveDash();
    engine.triggerStaffAttack();
    engine.castGlyph('kininigen');

    // Zeichne einen Schutzkreis direkt im Zentrum
    engine.beginGestureStroke({ x: 520 + 75, y: 330 });
    for (let i = 1; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      engine.extendGestureStroke({
        x: 520 + Math.cos(a) * 75,
        y: 330 + Math.sin(a) * 75
      });
    }
    engine.endGestureStroke();

    assert.ok(latestHud !== null);
    assert.equal(latestHud!.wave, 1);
    assert.equal(latestHud!.gestureModeActive, false);
    assert.ok(latestHud!.kurvenFluss > 25);

    engine.destroy();
  });
});
