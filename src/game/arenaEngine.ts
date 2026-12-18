import { createInitialGlyphStates, SMARAGD_GLYPHS } from '../data/glyphs.ts';
import { computePlayerStats } from '../data/resonance.ts';
import {
  classifyGesture,
  clamp,
  computeTrajectoryCurvature,
  dist,
  distanceToSegment,
  len,
  normalize,
  normalizeAngle,
  rotateVec
} from '../math/geometry.ts';
import type { HermeticAudioEngine } from '../audio/hermeticAudio.ts';
import type {
  ArenaRunSummary,
  BoonId,
  ComputedPlayerStats,
  EncounterModifier,
  EnemyKind,
  GlyphId,
  GlyphRuntimeState,
  ResonanceAxes,
  TimedPoint,
  Vec2
} from '../types.ts';

interface Pillar {
  pos: Vec2;
  radius: number;
  isSanctuary: boolean;
}

interface SacredCircleWard {
  center: Vec2;
  radius: number;
  remainingSec: number;
  maxSec: number;
  rotation: number;
}

interface OrbitingFlame {
  angle: number;
  radius: number;
  remainingSec: number;
  damage: number;
}

interface ShockwaveEffect {
  center: Vec2;
  currentRadius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

interface FloatingCallout {
  pos: Vec2;
  text: string;
  color: string;
  ttl: number;
  maxTtl: number;
}

interface Particle {
  pos: Vec2;
  vel: Vec2;
  color: string;
  size: number;
  ttl: number;
  maxTtl: number;
}

interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name: string;
  pos: Vec2;
  vel: Vec2;
  radius: number;
  hp: number;
  maxHp: number;
  /** Für Schlangenköpfe: anfangs als goldener Priester-Schemen getarnt */
  disguised: boolean;
  /** Für Hunde & Boss: 'stalk' | 'telegraph' | 'blitz' | 'broken' */
  phase: 'stalk' | 'telegraph' | 'blitz' | 'broken';
  phaseTimer: number;
  aimDir: Vec2;
  blitzStart: Vec2;
  blitzTarget: Vec2;
  /** Boss 90°-Winkel-Gitter */
  cageTimer: number;
  cageActiveSec: number;
  cageAngle: number;
  facing: number;
  hitFlashSec: number;
}

export interface ArenaHudSnapshot {
  hp: number;
  maxHp: number;
  wave: number;
  totalWaves: number;
  kurvenFluss: number;
  winkelBindung: number;
  gestureEnergy: number;
  gestureModeActive: boolean;
  gestureTimeLeft: number;
  zinnoberShieldLeft: number;
  glyphs: Record<GlyphId, GlyphRuntimeState>;
  bannerText: string;
  bossName: string | null;
  bossHpRatio: number;
}

export interface ArenaCallbacks {
  onHudUpdate: (snapshot: ArenaHudSnapshot) => void;
  onRunFinished: (summary: ArenaRunSummary) => void;
}

const WORLD_W = 1040;
const WORLD_H = 660;
const WALL_PAD = 44;

const SEVEN_LORDS_RUNES = ['UNTANAS', 'QUERTAS', 'CHIETAL', 'GOYANA', 'HUERTAL', 'SEMVETA', 'ARDAL'];

export class Tafel8ArenaEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: HermeticAudioEngine;
  private callbacks: ArenaCallbacks;

  private stats: ComputedPlayerStats;
  private modifier: EncounterModifier;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private paused = false;
  private finished = false;

  // Viewport Transform (Screen <-> World)
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private dpr = 1;

  // Player State
  private playerPos: Vec2 = { x: WORLD_W * 0.5, y: WORLD_H * 0.72 };
  private playerFacing: Vec2 = { x: 0, y: -1 };
  private hp = 100;
  private invulnSec = 0;
  private moveInput: Vec2 = { x: 0, y: 0 };

  // Kurven-Dash & Astral-Kurvenflug
  private dashRemainingSec = 0;
  private dashBaseDir: Vec2 = { x: 0, y: -1 };
  private dashCurveSign = 1;
  private dashCooldownSec = 0;
  private astralCurvePath: Vec2[] = [];
  private astralCurveIndex = 0;

  // Lichtstab-Angriff
  private staffCooldownSec = 0;
  private staffSwingVisSec = 0;
  private staffSwingAngle = -Math.PI / 2;

  // Kurven-Fluss vs. Winkel-Bindung
  private trajectoryHistory: TimedPoint[] = [];
  private historySampleAccum = 0;
  private trailPoints: Array<{ pos: Vec2; curved: boolean; alpha: number }> = [];
  private kurvenFluss = 25;
  private winkelBindung = 0;
  private angleSnareSec = 0;

  // Zeitlupen-Gestenmodus
  private gestureModeActive = false;
  private gestureModeTimer = 0;
  private gestureEnergy = 100;
  private currentStrokeWorld: Vec2[] = [];

  // Aktive Magie & Entitäten
  private glyphs: Record<GlyphId, GlyphRuntimeState>;
  private zinnoberShieldSec = 0;
  private circles: SacredCircleWard[] = [];
  private flames: OrbitingFlame[] = [];
  private pillars: Pillar[] = [];
  private enemies: EnemyEntity[] = [];
  private particles: Particle[] = [];
  private shockwaves: ShockwaveEffect[] = [];
  private callouts: FloatingCallout[] = [];

  // Wellen & Run-Metriken
  private currentWave = 1;
  private readonly totalWaves = 3;
  private waveTransitionSec = 0;
  private elapsedSec = 0;
  private nextEnemyId = 1;
  private bannerText = 'Tafel VIII: Weiche den Hunden in Kurven aus oder zeichne einen Schutzkreis!';
  private bannerTimer = 6.0;
  private hudEmitAccum = 0;
  private sacredRotation = 0;
  private screenShakeSec = 0;

  // Statistik
  private houndsBroken = 0;
  private serpentsUnmasked = 0;
  private circlesDrawn = 0;
  private curvesDrawn = 0;
  private curveDashes = 0;
  private glyphsCast = 0;

  constructor(
    canvas: HTMLCanvasElement,
    audio: HermeticAudioEngine,
    axes: ResonanceAxes,
    modifier: EncounterModifier,
    unlockedBoons: BoonId[],
    callbacks: ArenaCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D Canvas Kontext konnte nicht initialisiert werden.');
    }
    this.ctx = context;
    this.audio = audio;
    this.modifier = modifier;
    this.callbacks = callbacks;

    this.stats = computePlayerStats(axes, modifier, unlockedBoons);
    this.hp = this.stats.maxHp;
    this.zinnoberShieldSec = modifier.startingShieldSec;
    this.glyphs = createInitialGlyphStates(
      modifier.startingKininigenCharge,
      unlockedBoons.includes('siegel_untanas')
    );

    this.setupPillars();
    this.spawnWave(1);
    this.resize();
  }

  private setupPillars(): void {
    this.pillars = [
      { pos: { x: 265, y: 245 }, radius: 30, isSanctuary: false },
      { pos: { x: WORLD_W - 265, y: 245 }, radius: 30, isSanctuary: false },
      {
        pos: { x: WORLD_W * 0.5, y: 425 },
        radius: 32,
        isSanctuary: this.modifier.sanctuaryPillarActive
      }
    ];
  }

  public start(): void {
    this.audio.setMood('combat');
    this.lastFrameMs = performance.now();
    this.emitHud();
    const tick = (now: number) => {
      if (this.finished) return;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;
      if (!this.paused) {
        this.update(rawDt);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    this.finished = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, rect.width || window.innerWidth);
    const cssH = Math.max(260, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);

    const scaleX = cssW / WORLD_W;
    const scaleY = cssH / WORLD_H;
    this.viewScale = Math.min(scaleX, scaleY);
    this.viewOffsetX = (cssW - WORLD_W * this.viewScale) * 0.5;
    this.viewOffsetY = (cssH - WORLD_H * this.viewScale) * 0.5;
  }

  public screenToWorld(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: clamp((localX - this.viewOffsetX) / this.viewScale, WALL_PAD, WORLD_W - WALL_PAD),
      y: clamp((localY - this.viewOffsetY) / this.viewScale, WALL_PAD, WORLD_H - WALL_PAD)
    };
  }

  public setMoveInput(vec: Vec2): void {
    const mag = Math.hypot(vec.x, vec.y);
    if (mag > 1) {
      this.moveInput = { x: vec.x / mag, y: vec.y / mag };
    } else {
      this.moveInput = { x: vec.x, y: vec.y };
    }
  }

  public triggerStaffAttack(aimWorld?: Vec2): void {
    if (this.finished || this.paused || this.staffCooldownSec > 0) return;

    // Auto-Fokus auf nächsten Gegner in Reichweite, falls kein explizites Ziel übergeben
    let dir = { ...this.playerFacing };
    if (aimWorld) {
      const d = normalize({ x: aimWorld.x - this.playerPos.x, y: aimWorld.y - this.playerPos.y });
      if (len(d) > 0.1) dir = d;
    } else {
      let nearest: EnemyEntity | null = null;
      let bestDist = 175;
      for (const e of this.enemies) {
        const d = dist(this.playerPos, e.pos);
        if (d < bestDist) {
          bestDist = d;
          nearest = e;
        }
      }
      if (nearest) {
        dir = normalize({ x: nearest.pos.x - this.playerPos.x, y: nearest.pos.y - this.playerPos.y });
      }
    }

    this.playerFacing = dir;
    this.staffCooldownSec = 0.27;
    this.staffSwingVisSec = 0.18;
    this.staffSwingAngle = Math.atan2(dir.y, dir.x);
    this.audio.playStaffSlash();

    const reach = 108;
    let hitAny = false;
    let hitBroken = false;

    for (const enemy of this.enemies) {
      const toEnemy = { x: enemy.pos.x - this.playerPos.x, y: enemy.pos.y - this.playerPos.y };
      const d = len(toEnemy);
      if (d > reach + enemy.radius) continue;

      const enemyAngle = Math.atan2(toEnemy.y, toEnemy.x);
      const diff = Math.abs(normalizeAngle(enemyAngle - this.staffSwingAngle));
      if (diff <= 1.22 || d < enemy.radius + 26) {
        hitAny = true;
        // Getarnter Schlangenkopf wird durch direkten Schlag enttarnt, kontert aber kurz falls nicht per KININIGEN enttarnt
        if (enemy.disguised) {
          enemy.disguised = false;
          this.serpentsUnmasked++;
          this.addCallout(enemy.pos, 'ENTTARNT!', '#FDE047');
        }

        let dmg = this.stats.staffDamage;
        if (enemy.phase === 'broken') {
          dmg = Math.round(dmg * this.stats.angleBreakMultiplier);
          hitBroken = true;
        } else if (enemy.kind === 'warden') {
          // Gepanzerter Winkel-Kern nimmt reduzierten Frontalschaden solange ungebrochen
          dmg = Math.round(dmg * 0.58);
        }

        this.damageEnemy(enemy, dmg, hitBroken ? '#FDE047' : '#34D399');
        const knock = normalize(toEnemy);
        enemy.pos.x = clamp(enemy.pos.x + knock.x * 16, WALL_PAD + 20, WORLD_W - WALL_PAD - 20);
        enemy.pos.y = clamp(enemy.pos.y + knock.y * 16, WALL_PAD + 20, WORLD_H - WALL_PAD - 20);
      }
    }

    if (hitAny) {
      this.audio.playStaffImpact(hitBroken);
      this.addGlyphCharge('unal', hitBroken ? 24 : 15);
      this.addGlyphCharge('kininigen', 8);
    }
  }

  public triggerCurveDash(): void {
    if (this.finished || this.paused || this.dashCooldownSec > 0 || this.dashRemainingSec > 0) {
      return;
    }

    const base =
      len(this.moveInput) > 0.15 ? normalize(this.moveInput) : normalize(this.playerFacing);
    this.dashBaseDir = len(base) > 0.1 ? base : { x: 0, y: -1 };
    this.dashCurveSign *= -1; // Wechselnde goldene Spiralkrümmung oder passend zur Lenkung
    this.dashRemainingSec = this.stats.dashDurationSec;
    this.dashCooldownSec = 0.62;
    this.invulnSec = Math.max(this.invulnSec, this.stats.dashDurationSec + 0.08);
    this.angleSnareSec = 0;
    this.winkelBindung = Math.max(0, this.winkelBindung - 42);
    this.kurvenFluss = Math.min(100, this.kurvenFluss + 36);
    this.curveDashes++;

    this.addGlyphCharge('zinnober', Math.round(18 * this.stats.curveChargeMultiplier));
    this.audio.playCurveDash();
    this.spawnBurst(this.playerPos, '#34D399', 12);
  }

  public toggleGestureMode(forceState?: boolean): void {
    if (this.finished || this.paused) return;
    const next = forceState ?? !this.gestureModeActive;
    if (next && !this.gestureModeActive) {
      if (this.gestureEnergy < 30) {
        this.addCallout(this.playerPos, 'Fokus lädt…', '#94A3B8');
        return;
      }
      this.gestureModeActive = true;
      this.gestureModeTimer = 3.0;
      this.currentStrokeWorld = [];
      this.audio.playSlowMoEnter();
      this.setBanner('ZEITLUPE AKTIV: Zeichne einen KREIS (Schutz) oder eine KURVE (Befreiung) auf das Feld!', 3.2);
    } else if (!next && this.gestureModeActive) {
      this.gestureModeActive = false;
      this.currentStrokeWorld = [];
    }
    this.emitHud();
  }

  public beginGestureStroke(worldPt: Vec2): void {
    if (this.finished || this.paused) return;
    if (!this.gestureModeActive) {
      if (this.gestureEnergy < 30) return;
      this.gestureModeActive = true;
      this.gestureModeTimer = 3.0;
      this.audio.playSlowMoEnter();
    }
    this.currentStrokeWorld = [worldPt];
  }

  public extendGestureStroke(worldPt: Vec2): void {
    if (!this.gestureModeActive || this.currentStrokeWorld.length === 0) return;
    const last = this.currentStrokeWorld[this.currentStrokeWorld.length - 1]!;
    if (dist(last, worldPt) >= 5) {
      this.currentStrokeWorld.push(worldPt);
    }
  }

  public endGestureStroke(): void {
    if (!this.gestureModeActive) return;
    const stroke = [...this.currentStrokeWorld];
    this.currentStrokeWorld = [];
    this.gestureModeActive = false;

    if (stroke.length < 4) {
      this.emitHud();
      return;
    }

    const result = classifyGesture(stroke);

    if (result.kind === 'circle') {
      this.gestureEnergy = Math.max(0, this.gestureEnergy - 45);
      this.circlesDrawn++;
      this.circles.push({
        center: result.center,
        radius: Math.max(result.radius, this.stats.circleRadius),
        remainingSec: this.stats.circleDurationSec,
        maxSec: this.stats.circleDurationSec,
        rotation: 0
      });
      this.winkelBindung = 0;
      this.angleSnareSec = 0;
      this.addGlyphCharge('kininigen', 22);
      this.addGlyphCharge('zinnober', 20);
      this.audio.playCircleSealed();
      this.shockwaves.push({
        center: result.center,
        currentRadius: 16,
        maxRadius: Math.max(result.radius, this.stats.circleRadius) * 1.35,
        color: '#D4AF37',
        alpha: 0.95
      });
      this.addCallout(result.center, 'SCHUTZKREIS DER SIEBEN!', '#FDE047');

      // Sofortige Enttarnung & Rückstoß im neuen Kreis
      for (const e of this.enemies) {
        if (dist(e.pos, result.center) <= Math.max(result.radius, this.stats.circleRadius) + e.radius) {
          if (e.disguised) {
            e.disguised = false;
            this.serpentsUnmasked++;
          }
          e.phase = 'broken';
          e.phaseTimer = 2.6;
          this.houndsBroken += e.kind === 'hound' ? 1 : 0;
          this.damageEnemy(e, 26, '#FDE047');
        }
      }
    } else if (result.kind === 'curve') {
      this.gestureEnergy = Math.max(0, this.gestureEnergy - 36);
      this.curvesDrawn++;
      this.astralCurvePath = result.path.slice(0, 28);
      this.astralCurveIndex = 0;
      this.invulnSec = Math.max(this.invulnSec, 0.52);
      this.winkelBindung = 0;
      this.angleSnareSec = 0;
      this.kurvenFluss = 100;
      this.addGlyphCharge('zinnober', 24);
      this.audio.playCurveRelease();
      this.addCallout(result.center, 'BEFREIUNGS-KURVE!', '#67E8F9');

      // Alle aktiven Hunde-Zielerfassungen verlieren den Winkel!
      for (const e of this.enemies) {
        if (e.phase === 'telegraph') {
          e.phase = 'stalk';
          e.phaseTimer = 0.8;
        }
      }
    } else if (result.kind === 'line') {
      this.gestureEnergy = Math.max(0, this.gestureEnergy - 12);
      this.addCallout(
        result.center,
        'Gerade Linie! Zeichne KREIS oder KURVE!',
        '#FCA5A5'
      );
    }

    this.emitHud();
  }

  public castGlyph(id: GlyphId): void {
    if (this.finished || this.paused) return;
    const state = this.glyphs[id];
    const def = SMARAGD_GLYPHS.find((g) => g.id === id)!;
    if (state.charge < def.maxCharge || state.cooldownRemaining > 0) return;

    state.charge = 0;
    state.cooldownRemaining = def.cooldownSec;
    state.timesCast++;
    this.glyphsCast++;

    if (id === 'kininigen') {
      state.activeRemaining = 1.2;
      this.audio.playPowerWordKininigen();
      this.screenShakeSec = 0.22;
      this.shockwaves.push({
        center: { ...this.playerPos },
        currentRadius: 20,
        maxRadius: this.stats.kininigenRadius,
        color: '#FDE047',
        alpha: 1.0
      });
      this.addCallout(this.playerPos, '„KININIGEN!“', '#FDE047');

      for (const e of this.enemies) {
        if (dist(this.playerPos, e.pos) <= this.stats.kininigenRadius + e.radius) {
          if (e.disguised) {
            e.disguised = false;
            this.serpentsUnmasked++;
            this.addCallout(e.pos, 'GESTALTWANDLER ENTTARNT!', '#67E8F9');
          }
          e.phase = 'broken';
          e.phaseTimer = e.kind === 'serpent' ? 3.4 : 2.3;
          if (e.kind === 'hound') this.houndsBroken++;
          this.damageEnemy(e, e.kind === 'serpent' ? 42 : 28, '#FDE047');
        }
      }
    } else if (id === 'zinnober') {
      state.activeRemaining = 4.5;
      this.zinnoberShieldSec = 4.5;
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.zinnoberHeal);
      this.winkelBindung = 0;
      this.angleSnareSec = 0;
      this.audio.playZinnoberWard();
      this.shockwaves.push({
        center: { ...this.playerPos },
        currentRadius: 18,
        maxRadius: 120,
        color: '#DC2626',
        alpha: 0.9
      });
      this.addCallout(this.playerPos, `+${this.stats.zinnoberHeal} ZINNOBER-SCHILD`, '#FCA5A5');
    } else if (id === 'unal') {
      state.activeRemaining = 5.5;
      this.audio.playUnalFlame();
      this.addCallout(this.playerPos, 'FLAMME VON UNAL!', '#67E8F9');
      const baseDmg = Math.round(this.stats.staffDamage * 1.15);
      this.flames = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang) => ({
        angle: ang,
        radius: 86,
        remainingSec: 5.5,
        damage: baseDmg
      }));
    }

    this.emitHud();
  }

  private addGlyphCharge(id: GlyphId, amount: number): void {
    const g = this.glyphs[id];
    g.charge = clamp(g.charge + amount, 0, 100);
  }

  private setBanner(text: string, durationSec = 4.5): void {
    this.bannerText = text;
    this.bannerTimer = durationSec;
  }

  private spawnWave(wave: number): void {
    this.currentWave = wave;
    this.enemies = [];

    if (wave === 1) {
      this.spawnEnemy('hound', { x: 170, y: 150 });
      this.spawnEnemy('hound', { x: WORLD_W - 170, y: 150 });
      if (this.modifier.extraHoundSpawn) {
        this.spawnEnemy('hound', { x: WORLD_W * 0.5, y: 120 });
      }
      const serpent = this.spawnEnemy('serpent', { x: WORLD_W * 0.5, y: 210 });
      if (this.modifier.preUnmaskSerpents) {
        serpent.disguised = false;
        serpent.hp = Math.round(serpent.hp * 0.8);
      }
      this.setBanner(
        'Welle 1/3 · Hunde der Schranke jagen in scharfen Geraden – laufe in Kurven oder ziehe einen Schutzkreis!',
        6.0
      );
    } else if (wave === 2) {
      this.spawnEnemy('hound', { x: 150, y: 160 });
      this.spawnEnemy('hound', { x: WORLD_W - 150, y: 160 });
      this.spawnEnemy('hound', { x: WORLD_W * 0.5, y: 120 });
      const s1 = this.spawnEnemy('serpent', { x: 240, y: WORLD_H - 150 });
      const s2 = this.spawnEnemy('serpent', { x: WORLD_W - 240, y: WORLD_H - 150 });
      if (this.modifier.preUnmaskSerpents) {
        s1.disguised = false;
        s2.disguised = false;
      }
      this.setBanner(
        'Welle 2/3 · Achtung: Goldene Schemen sind getarnte Schlangenköpfe! Nutze Wort KININIGEN [1]!',
        5.5
      );
    } else {
      this.spawnEnemy('warden', { x: WORLD_W * 0.5, y: 175 });
      this.spawnEnemy('hound', { x: 165, y: 240 });
      this.spawnEnemy('hound', { x: WORLD_W - 165, y: 240 });
      this.setBanner(
        'Finale Welle 3/3 · KOTHAR, HERR DES SCHARFEN WINKELS! Brich sein Prisma mit Schutzkreis oder Glyphen!',
        6.5
      );
    }
  }

  private spawnEnemy(kind: EnemyKind, pos: Vec2): EnemyEntity {
    const id = this.nextEnemyId++;
    if (kind === 'hound') {
      const e: EnemyEntity = {
        id,
        kind,
        name: 'Hund der Schranke',
        pos: { ...pos },
        vel: { x: 0, y: 0 },
        radius: 19,
        hp: 68,
        maxHp: 68,
        disguised: false,
        phase: 'stalk',
        phaseTimer: 0.9 + Math.random() * 0.6,
        aimDir: { x: 0, y: 1 },
        blitzStart: { ...pos },
        blitzTarget: { ...pos },
        cageTimer: 0,
        cageActiveSec: 0,
        cageAngle: 0,
        facing: 0,
        hitFlashSec: 0
      };
      this.enemies.push(e);
      return e;
    }

    if (kind === 'serpent') {
      const e: EnemyEntity = {
        id,
        kind,
        name: 'Schlangenkopf der Nacht',
        pos: { ...pos },
        vel: { x: 0, y: 0 },
        radius: 20,
        hp: 76,
        maxHp: 76,
        disguised: true,
        phase: 'stalk',
        phaseTimer: 1.4,
        aimDir: { x: 0, y: 1 },
        blitzStart: { ...pos },
        blitzTarget: { ...pos },
        cageTimer: 0,
        cageActiveSec: 0,
        cageAngle: 0,
        facing: 0,
        hitFlashSec: 0
      };
      this.enemies.push(e);
      return e;
    }

    const boss: EnemyEntity = {
      id,
      kind: 'warden',
      name: 'Kothar · Herr des Scharfen Winkels',
      pos: { ...pos },
      vel: { x: 0, y: 0 },
      radius: 32,
      hp: 265,
      maxHp: 265,
      disguised: false,
      phase: 'stalk',
      phaseTimer: 1.5,
      aimDir: { x: 0, y: 1 },
      blitzStart: { ...pos },
      blitzTarget: { ...pos },
      cageTimer: 3.2,
      cageActiveSec: 0,
      cageAngle: 0,
      facing: 0,
      hitFlashSec: 0
    };
    this.enemies.push(boss);
    return boss;
  }

  private update(rawDt: number): void {
    // Zeitlupen-Faktor während Gesten-Zeichnen
    const timeScale = this.gestureModeActive ? 0.2 : 1.0;
    const dt = rawDt * timeScale;

    this.elapsedSec += dt;
    this.sacredRotation += dt * 0.24;
    if (this.screenShakeSec > 0) this.screenShakeSec = Math.max(0, this.screenShakeSec - rawDt);

    if (this.gestureModeActive) {
      this.gestureModeTimer -= rawDt;
      if (this.gestureModeTimer <= 0) {
        this.endGestureStroke();
      }
    } else {
      this.gestureEnergy = clamp(this.gestureEnergy + rawDt * 18, 0, 100);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);
    }

    // Cooldowns & Buffs
    this.invulnSec = Math.max(0, this.invulnSec - rawDt);
    this.dashCooldownSec = Math.max(0, this.dashCooldownSec - rawDt);
    this.staffCooldownSec = Math.max(0, this.staffCooldownSec - rawDt);
    this.staffSwingVisSec = Math.max(0, this.staffSwingVisSec - rawDt);
    this.zinnoberShieldSec = Math.max(0, this.zinnoberShieldSec - dt);
    this.angleSnareSec = Math.max(0, this.angleSnareSec - dt);

    for (const key of Object.keys(this.glyphs) as GlyphId[]) {
      const g = this.glyphs[key];
      g.cooldownRemaining = Math.max(0, g.cooldownRemaining - rawDt);
      g.activeRemaining = Math.max(0, g.activeRemaining - dt);
    }

    this.updatePlayerMovement(rawDt, dt);
    this.updateSacredCircles(dt);
    this.updateOrbitingFlames(dt);
    this.updateEnemies(dt);
    this.updateVisualEffects(rawDt);

    // Wellen-Übergang & Siegprüfung
    if (this.enemies.length === 0 && !this.finished) {
      if (this.currentWave < this.totalWaves) {
        if (this.waveTransitionSec <= 0) {
          this.waveTransitionSec = 1.6;
          this.hp = Math.min(this.stats.maxHp, this.hp + 15);
          this.addCallout(this.playerPos, '+15 Atem der Falte', '#34D399');
        } else {
          this.waveTransitionSec -= rawDt;
          if (this.waveTransitionSec <= 0) {
            this.spawnWave(this.currentWave + 1);
          }
        }
      } else {
        this.finishRun(true);
        return;
      }
    }

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updatePlayerMovement(rawDt: number, dt: number): void {
    const prevPos = { ...this.playerPos };

    // 1. Astraler Kurvenflug nach gezeichneter Befreiungs-Kurve
    if (this.astralCurvePath.length > 0) {
      const target = this.astralCurvePath[this.astralCurveIndex];
      if (target) {
        const toTarget = { x: target.x - this.playerPos.x, y: target.y - this.playerPos.y };
        const d = len(toTarget);
        const step = 920 * rawDt;
        if (d <= step) {
          this.playerPos = { ...target };
          this.astralCurveIndex++;
          // Äther-Schnitt gegen gekreuzte Gegner
          for (const e of this.enemies) {
            if (dist(this.playerPos, e.pos) <= e.radius + 36) {
              this.damageEnemy(e, 18, '#67E8F9');
            }
          }
        } else {
          const dir = normalize(toTarget);
          this.playerPos.x += dir.x * step;
          this.playerPos.y += dir.y * step;
          this.playerFacing = dir;
        }
      } else {
        this.astralCurvePath = [];
      }
    } else if (this.dashRemainingSec > 0) {
      // 2. Aktiver Kurven-Dash (biegt die Bahn kontinuierlich zu einem eleganten Bogen!)
      this.dashRemainingSec = Math.max(0, this.dashRemainingSec - rawDt);
      const progress = 1 - this.dashRemainingSec / this.stats.dashDurationSec;
      const steerBias =
        len(this.moveInput) > 0.2
          ? Math.sign(
              this.dashBaseDir.x * this.moveInput.y - this.dashBaseDir.y * this.moveInput.x
            ) || this.dashCurveSign
          : this.dashCurveSign;
      const bendAngle = (progress - 0.5) * 1.18 * steerBias;
      const curvedDir = rotateVec(this.dashBaseDir, bendAngle);
      this.playerFacing = curvedDir;
      this.playerPos.x += curvedDir.x * this.stats.dashSpeed * rawDt;
      this.playerPos.y += curvedDir.y * this.stats.dashSpeed * rawDt;
    } else {
      // 3. Reguläre Touch-/Stick-/WASD-Bewegung
      const inputMag = len(this.moveInput);
      if (inputMag > 0.06) {
        const dir = normalize(this.moveInput);
        this.playerFacing = dir;
        const snareFactor = this.angleSnareSec > 0 ? 0.52 : 1.0;
        const flowBonus = this.kurvenFluss >= 55 ? 1.12 : 1.0;
        const speed = this.stats.moveSpeed * Math.min(1, inputMag) * snareFactor * flowBonus;
        this.playerPos.x += dir.x * speed * dt;
        this.playerPos.y += dir.y * speed * dt;
      }
    }

    // Wand- & Obelisken-Kollision
    this.playerPos.x = clamp(this.playerPos.x, WALL_PAD + 16, WORLD_W - WALL_PAD - 16);
    this.playerPos.y = clamp(this.playerPos.y, WALL_PAD + 16, WORLD_H - WALL_PAD - 16);
    for (const p of this.pillars) {
      const delta = { x: this.playerPos.x - p.pos.x, y: this.playerPos.y - p.pos.y };
      const d = len(delta);
      const minD = p.radius + 16;
      if (d < minD && d > 0.001) {
        const push = normalize(delta);
        this.playerPos.x = p.pos.x + push.x * minD;
        this.playerPos.y = p.pos.y + push.y * minD;
      }
      // Zufluchts-Säule aus Story-Stille heilt sanft Winkel-Bindung
      if (p.isSanctuary && d < p.radius + 78) {
        this.winkelBindung = Math.max(0, this.winkelBindung - dt * 28);
      }
    }

    // Krümmungs-Sensor & Glyphen-Aufladung durch Bewegung
    const movedPx = dist(prevPos, this.playerPos);
    if (movedPx > 0.6) {
      this.addGlyphCharge('kininigen', (movedPx / 120) * 3.4);
    }

    this.historySampleAccum += dt;
    if (this.historySampleAccum >= 0.04) {
      this.historySampleAccum = 0;
      this.trajectoryHistory.push({
        x: this.playerPos.x,
        y: this.playerPos.y,
        t: this.elapsedSec
      });
      while (
        this.trajectoryHistory.length > 0 &&
        this.elapsedSec - this.trajectoryHistory[0]!.t > 0.58
      ) {
        this.trajectoryHistory.shift();
      }

      const curv = computeTrajectoryCurvature(this.trajectoryHistory);
      const isCurving = curv >= 0.28 || this.dashRemainingSec > 0;
      if (movedPx > 1.0) {
        this.trailPoints.push({
          pos: { ...this.playerPos },
          curved: isCurving,
          alpha: isCurving ? 0.85 : 0.35
        });
        if (this.trailPoints.length > 26) this.trailPoints.shift();
      }

      if (isCurving && movedPx > 0.8) {
        this.kurvenFluss = clamp(this.kurvenFluss + 5.5 * this.stats.curveChargeMultiplier, 0, 100);
        this.winkelBindung = Math.max(0, this.winkelBindung - 4.2);
        this.addGlyphCharge('zinnober', 1.35 * this.stats.curveChargeMultiplier);
      } else if (movedPx > 1.2) {
        // Starres Geradeauslaufen lässt Kurven-Fluss sinken
        this.kurvenFluss = Math.max(0, this.kurvenFluss - 2.4);
        const huntedByHounds = this.enemies.some((e) => e.kind === 'hound' || e.kind === 'warden');
        if (huntedByHounds && !this.isPlayerInsideCircle()) {
          this.winkelBindung = clamp(this.winkelBindung + 2.1, 0, 100);
          if (this.winkelBindung >= 100 && this.angleSnareSec <= 0) {
            this.winkelBindung = 45;
            this.angleSnareSec = 1.15;
            this.addCallout(this.playerPos, 'WINKEL-BINDUNG! Nutze Kurven-Dash!', '#FCA5A5');
          }
        }
      } else {
        // Ruhiges Stehen ("Stille") lädt KININIGEN leicht auf
        this.addGlyphCharge('kininigen', 0.45);
      }
    }
  }

  private isPlayerInsideCircle(): boolean {
    return this.circles.some((c) => dist(this.playerPos, c.center) <= c.radius);
  }

  private updateSacredCircles(dt: number): void {
    for (let i = this.circles.length - 1; i >= 0; i--) {
      const c = this.circles[i]!;
      c.remainingSec -= dt;
      c.rotation += dt * 0.65;
      if (dist(this.playerPos, c.center) <= c.radius) {
        this.winkelBindung = Math.max(0, this.winkelBindung - dt * 45);
        this.angleSnareSec = 0;
      }
      if (c.remainingSec <= 0) {
        this.circles.splice(i, 1);
      }
    }
  }

  private updateOrbitingFlames(dt: number): void {
    for (let i = this.flames.length - 1; i >= 0; i--) {
      const f = this.flames[i]!;
      f.remainingSec -= dt;
      f.angle += dt * 4.4;
      const flamePos = {
        x: this.playerPos.x + Math.cos(f.angle) * f.radius,
        y: this.playerPos.y + Math.sin(f.angle) * f.radius
      };

      for (const e of this.enemies) {
        if (dist(flamePos, e.pos) <= e.radius + 16 && e.hitFlashSec <= 0) {
          if (e.disguised) {
            e.disguised = false;
            this.serpentsUnmasked++;
          }
          const mult = e.phase === 'broken' ? 1.5 : 1.0;
          this.damageEnemy(e, Math.round(f.damage * 0.55 * mult), '#67E8F9');
        }
      }

      if (f.remainingSec <= 0) {
        this.flames.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]!;
      e.hitFlashSec = Math.max(0, e.hitFlashSec - dt);

      if (e.hp <= 0) {
        this.spawnBurst(e.pos, e.kind === 'warden' ? '#FDE047' : '#34D399', 18);
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.phase === 'broken') {
        e.phaseTimer -= dt;
        if (e.phaseTimer <= 0) {
          e.phase = 'stalk';
          e.phaseTimer = 1.0;
        }
        continue;
      }

      if (e.kind === 'hound') {
        this.updateHoundAi(e, dt);
      } else if (e.kind === 'serpent') {
        this.updateSerpentAi(e, dt);
      } else {
        this.updateWardenBossAi(e, dt);
      }
    }
  }

  /**
   * Hunde der Schranke (Tafel VIII):
   * Bewegen sich ausschließlich entlang scharfer 45°/90°-Winkelachsen,
   * peilen eine starre Gerade an und schießen blitzschnell darüber.
   * Prallen sie auf einen Schutzkreis oder Zinnober-Schild -> GEBROCHEN!
   */
  private updateHoundAi(e: EnemyEntity, dt: number): void {
    if (e.phase === 'stalk') {
      e.phaseTimer -= dt;
      // Nähert sich auf geknickten 45°-Schienen (niemals runde Kurven!)
      const raw = { x: this.playerPos.x - e.pos.x, y: this.playerPos.y - e.pos.y };
      const rawAng = Math.atan2(raw.y, raw.x);
      const snappedAng = Math.round(rawAng / (Math.PI / 4)) * (Math.PI / 4);
      const stepDir = { x: Math.cos(snappedAng), y: Math.sin(snappedAng) };
      e.facing = snappedAng;
      e.pos.x = clamp(e.pos.x + stepDir.x * 135 * dt, WALL_PAD + 20, WORLD_W - WALL_PAD - 20);
      e.pos.y = clamp(e.pos.y + stepDir.y * 135 * dt, WALL_PAD + 20, WORLD_H - WALL_PAD - 20);

      if (e.phaseTimer <= 0) {
        e.phase = 'telegraph';
        // Wenn Spieler im Kurven-Fluss ist, zielt der Hund starr auf die alte Tangente -> Kurve weicht elegant aus!
        const aimVec = normalize({
          x: this.playerPos.x - e.pos.x,
          y: this.playerPos.y - e.pos.y
        });
        e.aimDir = len(aimVec) > 0.1 ? aimVec : { x: 1, y: 0 };
        e.facing = Math.atan2(e.aimDir.y, e.aimDir.x);
        e.blitzStart = { ...e.pos };
        e.blitzTarget = {
          x: clamp(e.pos.x + e.aimDir.x * 390, WALL_PAD + 18, WORLD_W - WALL_PAD - 18),
          y: clamp(e.pos.y + e.aimDir.y * 390, WALL_PAD + 18, WORLD_H - WALL_PAD - 18)
        };
        e.phaseTimer = 0.62;
        this.audio.playHoundLock();
      }
    } else if (e.phase === 'telegraph') {
      e.phaseTimer -= dt;
      if (e.phaseTimer <= 0) {
        e.phase = 'blitz';
        e.phaseTimer = 0.42;
      }
    } else if (e.phase === 'blitz') {
      e.phaseTimer -= dt;
      const prev = { ...e.pos };
      const blitzSpeed = 760;
      e.pos.x += e.aimDir.x * blitzSpeed * dt;
      e.pos.y += e.aimDir.y * blitzSpeed * dt;

      // 1. Prüfe Aufprall auf gezeichneten Schutzkreis!
      for (const c of this.circles) {
        if (distanceToSegment(c.center, prev, e.pos) <= c.radius + e.radius) {
          this.shatterEnemyAngle(e, 'WINKEL AM KREIS GEBROCHEN!');
          return;
        }
      }

      // 2. Prüfe Aufprall auf Spieler / Zinnober-Schild
      if (distanceToSegment(this.playerPos, prev, e.pos) <= e.radius + 17) {
        if (this.zinnoberShieldSec > 0) {
          this.shatterEnemyAngle(e, 'ZINNOBER-REFLEXION!');
          return;
        }
        this.hurtPlayer(16, 'Vom Hund der Schranke geschnitten');
      }

      // 3. Prüfe Aufprall auf Wand oder Obelisk bei verfehltem Kurven-Ausweichen
      const hitWall =
        e.pos.x <= WALL_PAD + 18 ||
        e.pos.x >= WORLD_W - WALL_PAD - 18 ||
        e.pos.y <= WALL_PAD + 18 ||
        e.pos.y >= WORLD_H - WALL_PAD - 18;
      const hitPillar = this.pillars.some((p) => dist(e.pos, p.pos) <= p.radius + e.radius);

      e.pos.x = clamp(e.pos.x, WALL_PAD + 18, WORLD_W - WALL_PAD - 18);
      e.pos.y = clamp(e.pos.y, WALL_PAD + 18, WORLD_H - WALL_PAD - 18);

      if (hitWall || hitPillar) {
        if (this.kurvenFluss >= 38) {
          // Spieler hat den Hund durch eine Kurve ins Leere laufen lassen!
          e.phase = 'broken';
          e.phaseTimer = 1.9;
          this.houndsBroken++;
          this.addCallout(e.pos, 'AUSMANÖVRIERT!', '#34D399');
          return;
        }
        e.phase = 'stalk';
        e.phaseTimer = 0.85;
      } else if (e.phaseTimer <= 0) {
        // Scharfer 90°-Haken am Ende des Blitzes
        e.phase = 'stalk';
        e.phaseTimer = 0.9;
      }
    }
  }

  private updateSerpentAi(e: EnemyEntity, dt: number): void {
    const toPlayer = { x: this.playerPos.x - e.pos.x, y: this.playerPos.y - e.pos.y };
    const d = len(toPlayer);
    const dir = normalize(toPlayer);
    e.facing = Math.atan2(dir.y, dir.x);

    // Berührt ein getarnter Schlangenkopf einen Schutzkreis, fliegt die Tarnung sofort auf!
    for (const c of this.circles) {
      if (dist(e.pos, c.center) <= c.radius + e.radius) {
        if (e.disguised) {
          e.disguised = false;
          this.serpentsUnmasked++;
          this.addCallout(e.pos, 'IM KREIS ENTLARVT!', '#FDE047');
        }
        const push = normalize({ x: e.pos.x - c.center.x, y: e.pos.y - c.center.y });
        e.pos.x += push.x * 160 * dt;
        e.pos.y += push.y * 160 * dt;
      }
    }

    if (e.disguised) {
      // Schleicht scheinbar friedlich näher, bis er in Hinterhalt-Distanz zuschnappt
      e.pos.x += dir.x * 102 * dt;
      e.pos.y += dir.y * 102 * dt;
      if (d < 92) {
        e.disguised = false;
        this.serpentsUnmasked++;
        e.phase = 'telegraph';
        e.aimDir = dir;
        e.phaseTimer = 0.42;
        this.addCallout(e.pos, 'HINTERHALT!', '#FCA5A5');
      }
    } else if (e.phase === 'stalk') {
      // Schlängelnde Annäherung
      const perp = { x: -dir.y, y: dir.x };
      const weave = Math.sin(this.elapsedSec * 5.2 + e.id) * 0.55;
      e.pos.x = clamp(e.pos.x + (dir.x + perp.x * weave) * 142 * dt, WALL_PAD + 20, WORLD_W - WALL_PAD - 20);
      e.pos.y = clamp(e.pos.y + (dir.y + perp.y * weave) * 142 * dt, WALL_PAD + 20, WORLD_H - WALL_PAD - 20);
      e.phaseTimer -= dt;
      if (d < 145 && e.phaseTimer <= 0) {
        e.phase = 'telegraph';
        e.aimDir = dir;
        e.phaseTimer = 0.45;
      }
    } else if (e.phase === 'telegraph') {
      e.phaseTimer -= dt;
      if (e.phaseTimer <= 0) {
        e.phase = 'blitz';
        e.phaseTimer = 0.25;
      }
    } else if (e.phase === 'blitz') {
      e.phaseTimer -= dt;
      e.pos.x = clamp(e.pos.x + e.aimDir.x * 480 * dt, WALL_PAD + 20, WORLD_W - WALL_PAD - 20);
      e.pos.y = clamp(e.pos.y + e.aimDir.y * 480 * dt, WALL_PAD + 20, WORLD_H - WALL_PAD - 20);
      if (dist(this.playerPos, e.pos) <= e.radius + 17) {
        if (this.zinnoberShieldSec > 0) {
          this.shatterEnemyAngle(e, 'ZINNOBER-KONTER!');
          return;
        }
        this.hurtPlayer(14, 'Vom Schlangenkopf der Nacht gebissen');
      }
      if (e.phaseTimer <= 0) {
        e.phase = 'stalk';
        e.phaseTimer = 1.2;
      }
    }
  }

  private updateWardenBossAi(e: EnemyEntity, dt: number): void {
    // 90°-Winkel-Gitter (Orthogonale Schranken-Strahlen)
    e.cageTimer -= dt;
    if (e.cageTimer <= 0 && e.cageActiveSec <= 0) {
      e.cageActiveSec = 2.6;
      e.cageTimer = 4.6;
      e.cageAngle = (Math.round(this.elapsedSec) % 2) * (Math.PI / 4);
      this.addCallout(e.pos, '90°-WINKEL-GITTER!', '#FCA5A5');
    }

    if (e.cageActiveSec > 0) {
      e.cageActiveSec -= dt;
      e.cageAngle += dt * 0.42;
      // Prüfe 4 orthogonale Strahlen ab Boss-Zentrum (Schutzkreis schirmt ab!)
      if (!this.isPlayerInsideCircle() && this.zinnoberShieldSec <= 0) {
        for (let k = 0; k < 4; k++) {
          const ang = e.cageAngle + (k * Math.PI) / 2;
          const beamEnd = {
            x: e.pos.x + Math.cos(ang) * 440,
            y: e.pos.y + Math.sin(ang) * 440
          };
          if (distanceToSegment(this.playerPos, e.pos, beamEnd) < 15) {
            this.hurtPlayer(13, 'Vom 90°-Winkel-Gitter Kothars erfasst');
            break;
          }
        }
      }
    }

    // Zusätzlich führt der Boss schwere Winkel-Stürme wie ein Alpha-Hund aus
    this.updateHoundAi(e, dt);
  }

  private shatterEnemyAngle(e: EnemyEntity, label: string): void {
    e.phase = 'broken';
    e.phaseTimer = 2.9;
    this.houndsBroken++;
    // Rückstoß vom Zentrum
    e.pos.x = clamp(e.pos.x - e.aimDir.x * 46, WALL_PAD + 22, WORLD_W - WALL_PAD - 22);
    e.pos.y = clamp(e.pos.y - e.aimDir.y * 46, WALL_PAD + 22, WORLD_H - WALL_PAD - 22);
    this.damageEnemy(e, 26, '#FDE047');
    this.audio.playStaffImpact(true);
    this.addCallout(e.pos, label, '#FDE047');
  }

  private damageEnemy(e: EnemyEntity, amount: number, color: string): void {
    e.hp = Math.max(0, e.hp - amount);
    e.hitFlashSec = 0.14;
    this.spawnBurst(e.pos, color, 7);
    this.addCallout(
      { x: e.pos.x, y: e.pos.y - e.radius - 8 },
      `-${amount}`,
      color
    );
  }

  private hurtPlayer(amount: number, cause: string): void {
    if (this.invulnSec > 0 || this.finished) return;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnSec = 0.72;
    this.screenShakeSec = 0.2;
    this.audio.playPlayerHit();
    this.spawnBurst(this.playerPos, '#DC2626', 14);
    this.addCallout(this.playerPos, `-${amount}`, '#FCA5A5');

    if (this.hp <= 0) {
      this.finishRun(false, cause);
    }
  }

  private finishRun(victory: boolean, causeOfReturn?: string): void {
    if (this.finished) return;
    this.finished = true;
    if (victory) {
      this.audio.playSealVictory();
    }
    this.audio.setMood('calm');

    const fragmentsEarned =
      (victory ? 5 : 2) +
      Math.min(3, Math.floor((this.houndsBroken + this.circlesDrawn + this.curvesDrawn) / 3));

    this.callbacks.onRunFinished({
      victory,
      waveReached: this.currentWave,
      totalWaves: this.totalWaves,
      elapsedSec: Math.round(this.elapsedSec),
      houndsBroken: this.houndsBroken,
      serpentsUnmasked: this.serpentsUnmasked,
      circlesDrawn: this.circlesDrawn,
      curvesDrawn: this.curvesDrawn,
      curveDashes: this.curveDashes,
      glyphsCast: this.glyphsCast,
      fragmentsEarned,
      causeOfReturn
    });
  }

  private addCallout(pos: Vec2, text: string, color: string): void {
    this.callouts.push({
      pos: { x: pos.x, y: pos.y - 10 },
      text,
      color,
      ttl: 1.15,
      maxTtl: 1.15
    });
  }

  private spawnBurst(pos: Vec2, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 165;
      this.particles.push({
        pos: { ...pos },
        vel: { x: Math.cos(ang) * spd, y: Math.sin(ang) * spd },
        color,
        size: 2 + Math.random() * 3,
        ttl: 0.35 + Math.random() * 0.3,
        maxTtl: 0.65
      });
    }
  }

  private updateVisualEffects(rawDt: number): void {
    for (const t of this.trailPoints) {
      t.alpha = Math.max(0, t.alpha - rawDt * 1.45);
    }
    this.trailPoints = this.trailPoints.filter((t) => t.alpha > 0.04);

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i]!;
      s.currentRadius += rawDt * 520;
      s.alpha = Math.max(0, 1 - s.currentRadius / s.maxRadius);
      if (s.currentRadius >= s.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.ttl -= rawDt;
      p.pos.x += p.vel.x * rawDt;
      p.pos.y += p.vel.y * rawDt;
      if (p.ttl <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i]!;
      c.ttl -= rawDt;
      c.pos.y -= rawDt * 26;
      if (c.ttl <= 0) this.callouts.splice(i, 1);
    }
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.kind === 'warden') ?? null;
    this.callbacks.onHudUpdate({
      hp: this.hp,
      maxHp: this.stats.maxHp,
      wave: this.currentWave,
      totalWaves: this.totalWaves,
      kurvenFluss: Math.round(this.kurvenFluss),
      winkelBindung: Math.round(this.winkelBindung),
      gestureEnergy: Math.round(this.gestureEnergy),
      gestureModeActive: this.gestureModeActive,
      gestureTimeLeft: Number(Math.max(0, this.gestureModeTimer).toFixed(1)),
      zinnoberShieldLeft: Number(Math.max(0, this.zinnoberShieldSec).toFixed(1)),
      glyphs: {
        kininigen: { ...this.glyphs.kininigen },
        zinnober: { ...this.glyphs.zinnober },
        unal: { ...this.glyphs.unal }
      },
      bannerText: this.bannerTimer > 0 ? this.bannerText : '',
      bossName: boss ? boss.name : null,
      bossHpRatio: boss ? boss.hp / boss.maxHp : 0
    });
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#070D0B';
    ctx.fillRect(0, 0, w, h);

    const shakeX = this.screenShakeSec > 0 ? (Math.random() - 0.5) * 8 : 0;
    const shakeY = this.screenShakeSec > 0 ? (Math.random() - 0.5) * 8 : 0;

    ctx.translate(
      (this.viewOffsetX + shakeX) * this.dpr,
      (this.viewOffsetY + shakeY) * this.dpr
    );
    ctx.scale(this.viewScale * this.dpr, this.viewScale * this.dpr);

    this.drawSacredArenaFloor(ctx);
    this.drawSacredCircles(ctx);
    this.drawPillars(ctx);
    this.drawPlayerTrail(ctx);
    this.drawEnemies(ctx);
    this.drawPlayer(ctx);
    this.drawOrbitingFlames(ctx);
    this.drawShockwavesAndParticles(ctx);
    this.drawGestureOverlay(ctx);
    this.drawCallouts(ctx);

    ctx.restore();
  }

  private drawSacredArenaFloor(ctx: CanvasRenderingContext2D): void {
    // Dunkles Jade-Obsidian-Kammerfeld
    const grad = ctx.createRadialGradient(
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      40,
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      580
    );
    grad.addColorStop(0, '#0E241E');
    grad.addColorStop(1, '#070D0B');
    ctx.fillStyle = grad;
    ctx.fillRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);

    // Gravierte Blattgold- & Smaragd-Kammergrenze
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.58)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      WALL_PAD + 8,
      WALL_PAD + 8,
      WORLD_W - (WALL_PAD + 8) * 2,
      WORLD_H - (WALL_PAD + 8) * 2
    );

    // Blume des Lebens & Achtfaches Siegel im Kammerzentrum
    const cx = WORLD_W * 0.5;
    const cy = WORLD_H * 0.5;
    const r = 74;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.sacredRotation);

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * r, Math.sin(ang) * r, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Großer Außenring mit 8 Tafel-VIII-Punkten
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.25, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.fillStyle = 'rgba(212, 175, 55, 0.35)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 2.25, Math.sin(a) * r * 2.25, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawPillars(ctx: CanvasRenderingContext2D): void {
    for (const p of this.pillars) {
      if (p.isSanctuary) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(p.pos.x, p.pos.y, p.radius + 74, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#0A1915';
      ctx.strokeStyle = p.isSanctuary ? '#FDE047' : '#10B981';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4 + Math.PI / 8;
        const px = p.pos.x + Math.cos(ang) * p.radius;
        const py = p.pos.y + Math.sin(ang) * p.radius;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.isSanctuary ? '#FDE047' : '#34D399';
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSacredCircles(ctx: CanvasRenderingContext2D): void {
    for (const c of this.circles) {
      const fade = clamp(c.remainingSec / 1.2, 0.25, 1);
      ctx.save();
      ctx.translate(c.center.x, c.center.y);
      ctx.rotate(c.rotation);

      ctx.fillStyle = `rgba(16, 185, 129, ${0.11 * fade})`;
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.88 * fade})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = `rgba(52, 211, 153, ${0.65 * fade})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, c.radius * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      // Heptagramm der Sieben Herren (Tafel VI & VII)
      ctx.beginPath();
      for (let i = 0; i <= 7; i++) {
        const idx = (i * 2) % 7;
        const ang = (idx * Math.PI * 2) / 7;
        const x = Math.cos(ang) * c.radius * 0.8;
        const y = Math.sin(ang) * c.radius * 0.8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(212, 175, 55, ${0.52 * fade})`;
      ctx.stroke();

      // Runen-Punkte der Sieben
      ctx.font = '600 9px system-ui, sans-serif';
      ctx.fillStyle = `rgba(253, 224, 71, ${0.85 * fade})`;
      ctx.textAlign = 'center';
      for (let i = 0; i < 7; i++) {
        const ang = (i * Math.PI * 2) / 7;
        const rx = Math.cos(ang) * (c.radius - 10);
        const ry = Math.sin(ang) * (c.radius - 10);
        ctx.fillText(SEVEN_LORDS_RUNES[i]![0]!, rx, ry + 3);
      }

      ctx.restore();
    }
  }

  private drawPlayerTrail(ctx: CanvasRenderingContext2D): void {
    if (this.trailPoints.length < 2) return;
    for (let i = 1; i < this.trailPoints.length; i++) {
      const a = this.trailPoints[i - 1]!;
      const b = this.trailPoints[i]!;
      ctx.strokeStyle = b.curved
        ? `rgba(52, 211, 153, ${b.alpha})`
        : `rgba(148, 163, 184, ${b.alpha * 0.5})`;
      ctx.lineWidth = b.curved ? 4.5 : 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.pos.x, a.pos.y);
      ctx.lineTo(b.pos.x, b.pos.y);
      ctx.stroke();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.playerPos;

    // Zinnober-Schild-Ring
    if (this.zinnoberShieldSec > 0) {
      ctx.strokeStyle = '#FCA5A5';
      ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 31 + Math.sin(this.elapsedSec * 9) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Winkel-Bindungs-Klammer falls geschnürt
    if (this.angleSnareSec > 0) {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(p.x - 22, p.y - 22, 44, 44);
    }

    // Lichtstab-Schwungbogen
    if (this.staffSwingVisSec > 0) {
      const alpha = this.staffSwingVisSec / 0.18;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 74, this.staffSwingAngle - 1.05, this.staffSwingAngle + 1.05);
      ctx.stroke();

      ctx.strokeStyle = `rgba(52, 211, 153, ${alpha})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 88, this.staffSwingAngle - 0.95, this.staffSwingAngle + 0.95);
      ctx.stroke();
      ctx.restore();
    }

    // Der Schüler des Thoth
    const isAstralGlide = this.astralCurvePath.length > 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(this.playerFacing.y, this.playerFacing.x));

    // Smaragd-Aura
    ctx.fillStyle = isAstralGlide
      ? 'rgba(103, 232, 249, 0.32)'
      : this.kurvenFluss >= 55
        ? 'rgba(52, 211, 153, 0.25)'
        : 'rgba(16, 185, 129, 0.12)';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    // Robe & Kapuze (Gold/Smaragd)
    ctx.fillStyle = isAstralGlide ? '#67E8F9' : '#10B981';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Zerbrochener Lichtstab an der Seite
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, 11);
    ctx.lineTo(24, 11);
    ctx.stroke();
    ctx.fillStyle = '#67E8F9';
    ctx.beginPath();
    ctx.arc(25, 11, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawOrbitingFlames(ctx: CanvasRenderingContext2D): void {
    for (const f of this.flames) {
      const x = this.playerPos.x + Math.cos(f.angle) * f.radius;
      const y = this.playerPos.y + Math.sin(f.angle) * f.radius;

      ctx.fillStyle = 'rgba(103, 232, 249, 0.3)';
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#34D399';
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      // 1. Telegraph-Winkelstrahl für Hunde & Boss
      if (e.phase === 'telegraph') {
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(e.pos.x, e.pos.y);
        ctx.lineTo(e.blitzTarget.x, e.blitzTarget.y);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Boss 90°-Winkel-Gitter
      if (e.kind === 'warden' && e.cageActiveSec > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.82)';
        ctx.lineWidth = 5;
        for (let k = 0; k < 4; k++) {
          const ang = e.cageAngle + (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(e.pos.x, e.pos.y);
          ctx.lineTo(e.pos.x + Math.cos(ang) * 440, e.pos.y + Math.sin(ang) * 440);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(e.pos.x, e.pos.y);
      ctx.rotate(e.facing);

      if (e.kind === 'hound') {
        // Scharfkantiger Tetraeder-Winkel-Jäger
        ctx.fillStyle = e.hitFlashSec > 0 ? '#FFFFFF' : e.phase === 'broken' ? '#1E293B' : '#2A0816';
        ctx.strokeStyle = e.phase === 'broken' ? '#67E8F9' : '#DC2626';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(24, 0);
        ctx.lineTo(-16, -16);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-16, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.kind === 'serpent') {
        if (e.disguised) {
          // Getarnter goldener Priester-Schemen (mit verräterischem violettem Schattenkern!)
          ctx.fillStyle = '#182A22';
          ctx.strokeStyle = '#D4AF37';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Subtiler gespaltener Schattenstreif
          ctx.strokeStyle = '#9333EA';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(-24, -5);
          ctx.moveTo(-14, 0);
          ctx.lineTo(-24, 5);
          ctx.stroke();
        } else {
          // Enttarnter Schlangenkopf
          ctx.fillStyle = e.hitFlashSec > 0 ? '#FFFFFF' : '#23092E';
          ctx.strokeStyle = e.phase === 'broken' ? '#FDE047' : '#C084FC';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(22, 0);
          ctx.quadraticCurveTo(4, -18, -18, -11);
          ctx.lineTo(-12, 0);
          ctx.lineTo(-18, 11);
          ctx.quadraticCurveTo(4, 18, 22, 0);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        // Kothar · Herr des Scharfen Winkels (Doppel-Quadrat-Oktaeder)
        ctx.fillStyle = e.hitFlashSec > 0 ? '#FFFFFF' : '#1F0712';
        ctx.strokeStyle = e.phase === 'broken' ? '#FDE047' : '#EF4444';
        ctx.lineWidth = 3;
        ctx.strokeRect(-22, -22, 44, 44);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-22, -22, 44, 44);
        ctx.strokeRect(-22, -22, 44, 44);
      }

      ctx.restore();

      // HP-Balken & Status über dem Gegner
      const barW = e.kind === 'warden' ? 62 : 38;
      const hpRatio = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(7, 13, 11, 0.85)';
      ctx.fillRect(e.pos.x - barW * 0.5, e.pos.y - e.radius - 14, barW, 5);
      ctx.fillStyle =
        e.phase === 'broken' ? '#FDE047' : e.disguised ? '#D4AF37' : '#EF4444';
      ctx.fillRect(e.pos.x - barW * 0.5, e.pos.y - e.radius - 14, barW * hpRatio, 5);

      if (e.phase === 'broken') {
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.fillStyle = '#FDE047';
        ctx.textAlign = 'center';
        ctx.fillText('GEBROCHEN', e.pos.x, e.pos.y - e.radius - 19);
      }
    }
  }

  private drawShockwavesAndParticles(ctx: CanvasRenderingContext2D): void {
    for (const s of this.shockwaves) {
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = s.alpha;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(s.center.x, s.center.y, s.currentRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = clamp(p.ttl / p.maxTtl, 0, 1);
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawGestureOverlay(ctx: CanvasRenderingContext2D): void {
    if (!this.gestureModeActive) return;

    // Zeitlupen-Smaragdschleier
    ctx.fillStyle = 'rgba(10, 38, 32, 0.24)';
    ctx.fillRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);

    if (this.currentStrokeWorld.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#FDE047';
      ctx.shadowColor = '#34D399';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(this.currentStrokeWorld[0]!.x, this.currentStrokeWorld[0]!.y);
      for (let i = 1; i < this.currentStrokeWorld.length; i++) {
        ctx.lineTo(this.currentStrokeWorld[i]!.x, this.currentStrokeWorld[i]!.y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawCallouts(ctx: CanvasRenderingContext2D): void {
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = clamp(c.ttl / c.maxTtl, 0, 1);
      ctx.fillStyle = '#070D0B';
      ctx.fillText(c.text, c.pos.x + 1, c.pos.y + 1);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.pos.x, c.pos.y);
      ctx.restore();
    }
  }
}
