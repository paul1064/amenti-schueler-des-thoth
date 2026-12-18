export interface Vec2 {
  x: number;
  y: number;
}

export interface TimedPoint extends Vec2 {
  t: number;
}

/**
 * Die 4 hermetischen Resonanz-Achsen aus GDD §2.
 * Wertebereich jeweils [-100, +100]:
 *  - Negativ = Pol B (Chaos / Stolz / Körper-Ka / Winkel-Bindung)
 *  - Positiv = Pol A (Ordnung / Stille / Flamme-Ba / Kurve-Freiheit)
 */
export interface ResonanceAxes {
  /** +100 = Ordnung (Licht), -100 = Chaos (Schatten) */
  wille: number;
  /** +100 = Stille (Weisheit), -100 = Stolz (Macht) */
  geist: number;
  /** +100 = Flamme (Äther / Ba), -100 = Körper (Erde / Ka) */
  form: number;
  /** +100 = Kurve (Freiheit), -100 = Winkel (Bindung) */
  bewegung: number;
}

export type ResonanceKey = keyof ResonanceAxes;

export type ResonanceDelta = Partial<ResonanceAxes>;

export interface AxisMeta {
  key: ResonanceKey;
  label: string;
  polePositive: string;
  poleNegative: string;
  positiveColor: string;
  negativeColor: string;
  effectHint: string;
}

export type GlyphId = 'kininigen' | 'zinnober' | 'unal';

export type GlyphChargeSource = 'movement' | 'curve' | 'hit' | 'gesture';

export interface GlyphDefinition {
  id: GlyphId;
  name: string;
  subtitle: string;
  hotkey: string;
  tabletOrigin: string;
  color: string;
  accentColor: string;
  maxCharge: number;
  cooldownSec: number;
  chargeHint: string;
  description: string;
}

export interface GlyphRuntimeState {
  id: GlyphId;
  charge: number;
  cooldownRemaining: number;
  activeRemaining: number;
  timesCast: number;
}

export interface EncounterModifier {
  preUnmaskSerpents: boolean;
  sanctuaryPillarActive: boolean;
  staffDamageMultiplier: number;
  extraHoundSpawn: boolean;
  curveSpeedBonus: number;
  startingKininigenCharge: number;
  startingShieldSec: number;
  narrativeOutcomeTag: string;
  narrativeSummary: string;
}

export interface StoryChoice {
  id: string;
  label: string;
  axisTag: string;
  resonanceDelta: ResonanceDelta;
  /** Optional minimum axis requirement, e.g. { geist: 10 } */
  requiresMinAxis?: Partial<ResonanceAxes>;
  nextStageId: string | 'START_ARENA';
  outcomeText: string;
  modifierPatch?: Partial<EncounterModifier>;
}

export interface StoryStage {
  id: string;
  tabletBadge: string;
  title: string;
  speaker: string;
  portraitVariant: 'priest_veiled' | 'serpent_unmasked' | 'shadow_pact' | 'astral_echo';
  paragraphs: string[];
  choices: StoryChoice[];
}

export type BoonId = 'atem_keor' | 'kruemmung_licht' | 'siegel_untanas';

export interface FlowerBoon {
  id: BoonId;
  name: string;
  cost: number;
  description: string;
  resonanceBonus: ResonanceDelta;
}

export interface ComputedPlayerStats {
  maxHp: number;
  moveSpeed: number;
  dashSpeed: number;
  dashDurationSec: number;
  staffDamage: number;
  angleBreakMultiplier: number;
  circleDurationSec: number;
  circleRadius: number;
  zinnoberHeal: number;
  kininigenRadius: number;
  curveChargeMultiplier: number;
}

export type GestureKind = 'circle' | 'curve' | 'line' | 'too_short';

export interface GestureResult {
  kind: GestureKind;
  center: Vec2;
  radius: number;
  path: Vec2[];
  windingRadians: number;
  circularityScore: number;
  curvatureScore: number;
}

export type EnemyKind = 'hound' | 'serpent' | 'warden';

export interface ArenaRunSummary {
  victory: boolean;
  waveReached: number;
  totalWaves: number;
  elapsedSec: number;
  houndsBroken: number;
  serpentsUnmasked: number;
  circlesDrawn: number;
  curvesDrawn: number;
  curveDashes: number;
  glyphsCast: number;
  fragmentsEarned: number;
  causeOfReturn?: string;
}

export interface PersistentProgress {
  runsAttempted: number;
  sealsBroken: number;
  fragments: number;
  unlockedBoons: BoonId[];
  resonance: ResonanceAxes;
}
