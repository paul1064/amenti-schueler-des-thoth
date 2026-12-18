import type {
  AxisMeta,
  BoonId,
  ComputedPlayerStats,
  EncounterModifier,
  FlowerBoon,
  ResonanceAxes,
  ResonanceDelta
} from '../types.ts';

export const DEFAULT_RESONANCE: ResonanceAxes = {
  wille: 10,
  geist: 10,
  form: 0,
  bewegung: 15
};

export const DEFAULT_ENCOUNTER_MODIFIER: EncounterModifier = {
  preUnmaskSerpents: false,
  sanctuaryPillarActive: false,
  staffDamageMultiplier: 1.0,
  extraHoundSpawn: false,
  curveSpeedBonus: 0,
  startingKininigenCharge: 45,
  startingShieldSec: 0,
  narrativeOutcomeTag: 'Ungeprüfter Sucher',
  narrativeSummary: 'Du betrittst den Nebel am Ende der Raum-Zeit ohne Vorwarnung.'
};

export const RESONANCE_META: AxisMeta[] = [
  {
    key: 'wille',
    label: 'Wille',
    polePositive: 'Ordnung (Licht)',
    poleNegative: 'Chaos (Schatten)',
    positiveColor: '#34D399',
    negativeColor: '#C084FC',
    effectHint: 'Ordnung verlängert Schutzkreise & Heilung · Chaos erhöht kritischen Stabschaden'
  },
  {
    key: 'geist',
    label: 'Geist',
    polePositive: 'Stille (Weisheit)',
    poleNegative: 'Stolz (Macht)',
    positiveColor: '#67E8F9',
    negativeColor: '#F59E0B',
    effectHint: 'Stille weitet KININIGEN-Enttarnung · Stolz stärkt Offensivkraft, lockt Schatten an'
  },
  {
    key: 'form',
    label: 'Form',
    polePositive: 'Flamme (Äther / Ba)',
    poleNegative: 'Körper (Erde / Ka)',
    positiveColor: '#FDE047',
    negativeColor: '#10B981',
    effectHint: 'Flamme beschleunigt Bewegung & Kurven-Dash · Körper erhöht Bewusstseins-Stabilität'
  },
  {
    key: 'bewegung',
    label: 'Bewegung',
    polePositive: 'Kurve (Freiheit)',
    poleNegative: 'Winkel (Bindung)',
    positiveColor: '#10B981',
    negativeColor: '#DC2626',
    effectHint: 'Kurve lädt Glyphen im Bogen schneller · Winkel bricht starre Prismen-Panzer härter'
  }
];

export const FLOWER_BOONS: FlowerBoon[] = [
  {
    id: 'atem_keor',
    name: 'Atem von Keor',
    cost: 3,
    description: '+25 Max-Bewusstsein und +20 % Heilung durch den Kreis aus Zinnober.',
    resonanceBonus: { form: -10, wille: 10 }
  },
  {
    id: 'kruemmung_licht',
    name: 'Krümmung des Lichts',
    cost: 4,
    description: '+18 % Kurven-Dash-Tempo und schnellere Glyphen-Aufladung bei Bogenläufen.',
    resonanceBonus: { bewegung: 20, form: 10 }
  },
  {
    id: 'siegel_untanas',
    name: 'Siegel von Untanas',
    cost: 5,
    description: 'Gezeichnete Schutzkreise halten 2,5 s länger und starten jeden Run mit vollem Wort KININIGEN.',
    resonanceBonus: { geist: 15, wille: 15 }
  }
];

export function clampAxis(val: number): number {
  return Math.max(-100, Math.min(100, Math.round(val)));
}

export function applyResonanceDelta(current: ResonanceAxes, delta: ResonanceDelta): ResonanceAxes {
  return {
    wille: clampAxis(current.wille + (delta.wille ?? 0)),
    geist: clampAxis(current.geist + (delta.geist ?? 0)),
    form: clampAxis(current.form + (delta.form ?? 0)),
    bewegung: clampAxis(current.bewegung + (delta.bewegung ?? 0))
  };
}

export function describeDominantAxis(axes: ResonanceAxes): string {
  const entries: Array<{ title: string; mag: number }> = [
    {
      title: axes.wille >= 0 ? 'Hüter der Ordnung' : 'Wanderer des Chaos',
      mag: Math.abs(axes.wille)
    },
    {
      title: axes.geist >= 0 ? 'Schüler der Stille' : 'Stimme des Stolzes',
      mag: Math.abs(axes.geist)
    },
    {
      title: axes.form >= 0 ? 'Äther-Flamme (Ba)' : 'Erd-Gefäß (Ka)',
      mag: Math.abs(axes.form)
    },
    {
      title: axes.bewegung >= 0 ? 'Meister der Kurve' : 'Brecher der Winkel',
      mag: Math.abs(axes.bewegung)
    }
  ];
  entries.sort((a, b) => b.mag - a.mag);
  return entries[0]?.title ?? 'Unvollendeter Sucher';
}

export function computePlayerStats(
  axes: ResonanceAxes,
  mod: EncounterModifier,
  unlockedBoons: BoonId[]
): ComputedPlayerStats {
  const hasKeor = unlockedBoons.includes('atem_keor');
  const hasKruemmung = unlockedBoons.includes('kruemmung_licht');
  const hasUntanas = unlockedBoons.includes('siegel_untanas');

  // Wille: +Ordnung => Schutzkreis & Heilung; -Chaos => höherer Stabschaden
  const ordnungFactor = Math.max(0, axes.wille) / 100;
  const chaosFactor = Math.max(0, -axes.wille) / 100;

  // Geist: +Stille => KININIGEN-Radius; -Stolz => Offensiv-Multiplikator
  const stilleFactor = Math.max(0, axes.geist) / 100;
  const stolzFactor = Math.max(0, -axes.geist) / 100;

  // Form: +Flamme => Speed & Dash; -Körper => Max HP
  const flammeFactor = Math.max(0, axes.form) / 100;
  const koerperFactor = Math.max(0, -axes.form) / 100;

  // Bewegung: +Kurve => Kurven-Aufladung; -Winkel => Panzerbrecher gegen Gebrochene Winkel
  const kurveFactor = Math.max(0, axes.bewegung) / 100;
  const winkelFactor = Math.max(0, -axes.bewegung) / 100;

  const maxHp = Math.round(100 + koerperFactor * 30 + (hasKeor ? 25 : 0));
  const moveSpeed = Math.round(218 * (1 + flammeFactor * 0.16 + mod.curveSpeedBonus));
  const dashSpeed = Math.round(540 * (1 + flammeFactor * 0.15 + (hasKruemmung ? 0.18 : 0)));
  const dashDurationSec = 0.28 + flammeFactor * 0.05;

  const baseDamage = 24 * (1 + chaosFactor * 0.28 + stolzFactor * 0.2) * mod.staffDamageMultiplier;
  const staffDamage = Math.round(baseDamage);

  const angleBreakMultiplier = Number((1.85 + winkelFactor * 0.65).toFixed(2));
  const circleDurationSec = Number((6.0 + ordnungFactor * 2.8 + (hasUntanas ? 2.5 : 0)).toFixed(1));
  const circleRadius = Math.round(78 + ordnungFactor * 16);
  const zinnoberHeal = Math.round((22 + ordnungFactor * 12) * (hasKeor ? 1.2 : 1.0));
  const kininigenRadius = Math.round(235 + stilleFactor * 85);
  const curveChargeMultiplier = Number((1.0 + kurveFactor * 0.55 + (hasKruemmung ? 0.25 : 0)).toFixed(2));

  return {
    maxHp,
    moveSpeed,
    dashSpeed,
    dashDurationSec,
    staffDamage,
    angleBreakMultiplier,
    circleDurationSec,
    circleRadius,
    zinnoberHeal,
    kininigenRadius,
    curveChargeMultiplier
  };
}
