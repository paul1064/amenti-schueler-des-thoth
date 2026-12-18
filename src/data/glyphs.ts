import type { GlyphDefinition, GlyphId, GlyphRuntimeState } from '../types.ts';

export const SMARAGD_GLYPHS: GlyphDefinition[] = [
  {
    id: 'kininigen',
    name: 'Wort KININIGEN',
    subtitle: 'Klangwort der Enttarnung',
    hotkey: '1',
    tabletOrigin: 'Tafel VIII · Schlüssel der Mysterien',
    color: '#D4AF37',
    accentColor: '#FDE047',
    maxCharge: 100,
    cooldownSec: 4.5,
    chargeHint: 'Lädt durch Bewegung & Stille',
    description:
      'Sendet eine goldene Klangwelle aus: Enttarnt Schlangenköpfe sofort, betäubt Gestaltwandler (3 s) und bricht aktive Winkel-Zielerfassungen.'
  },
  {
    id: 'zinnober',
    name: 'Kreis aus Zinnober',
    subtitle: 'Schild & Winkel-Reflexion',
    hotkey: '2',
    tabletOrigin: 'Tafel VI · Schlüssel der Magie',
    color: '#DC2626',
    accentColor: '#FCA5A5',
    maxCharge: 100,
    cooldownSec: 6.0,
    chargeHint: 'Lädt durch Kurven-Dash & Bogenlauf',
    description:
      'Hüllt dich 4,5 s in einen Zinnober-Schutzring, heilt Bewusstsein, löst Winkel-Bindung und wirft anstürmende Hunde der Schranke betäubt zurück.'
  },
  {
    id: 'unal',
    name: 'Flamme von Unal',
    subtitle: 'Spiral-Licht der 9. Falte',
    hotkey: '3',
    tabletOrigin: 'Tafel V · Resident von Unal',
    color: '#10B981',
    accentColor: '#67E8F9',
    maxCharge: 100,
    cooldownSec: 5.0,
    chargeHint: 'Lädt durch Lichtstab-Treffer',
    description:
      'Entfesselt drei kreisende Smaragd-Äther-Flammen auf einer Fibonacci-Bahn, die entblößte Winkel-Kerne und Schatten-Rüstungen durchschmelzen.'
  }
];

export function createInitialGlyphStates(
  startingKininigenCharge = 45,
  fullKininigenFromBoon = false
): Record<GlyphId, GlyphRuntimeState> {
  return {
    kininigen: {
      id: 'kininigen',
      charge: fullKininigenFromBoon ? 100 : Math.min(100, startingKininigenCharge),
      cooldownRemaining: 0,
      activeRemaining: 0,
      timesCast: 0
    },
    zinnober: {
      id: 'zinnober',
      charge: 55,
      cooldownRemaining: 0,
      activeRemaining: 0,
      timesCast: 0
    },
    unal: {
      id: 'unal',
      charge: 40,
      cooldownRemaining: 0,
      activeRemaining: 0,
      timesCast: 0
    }
  };
}
