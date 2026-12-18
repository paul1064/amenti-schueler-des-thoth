import type { StoryStage } from '../types.ts';

export const TAFEL_VIII_STORY: Record<string, StoryStage> = {
  vorhof_nebel: {
    id: 'vorhof_nebel',
    tabletBadge: 'TAFEL VIII · VORHOF DES NEBELS',
    title: 'Der Richter am Rand der Raum-Zeit',
    speaker: 'Menes-Ka, vorgeblicher Hüter der Achten Schwelle',
    portraitVariant: 'priest_veiled',
    paragraphs: [
      'Unter der Großen Pyramide öffnet sich die achte Raumfalte: Ein Korridor aus geschliffenem Obsidian, dessen Wände im scharfen 90-Grad-Takt pulsieren. Vor dem silbergrauen Nebeltor wartet ein hochgewachsener Priester von Khem in Blattgold-Gewändern.',
      '„Später Schüler des Atlanters“, hallt seine Stimme fast zu sanft. „Hinter diesem Schleier jagen die Hunde der Schranke jeden, der ohne festen Winkel wandelt. Kniet nieder und lasst mich Euren Lichtstab mit dem Siegel des Geraden Pfades binden – dann verschonen Euch die Wächter.“',
      'Im Augenwinkel bemerkst du etwas Seltsames: Sein Schatten auf dem Smaragdboden fällt nicht gerade, sondern windet sich wie ein gespaltener Schlangenhals.'
    ],
    choices: [
      {
        id: 'stille_lauschen',
        label: 'Schweigend verharren und auf die Geometrie seines Atems lauschen',
        axisTag: 'Geist +25 (Stille) · Bewegung +15 (Kurve)',
        resonanceDelta: { geist: 25, bewegung: 15 },
        nextStageId: 'entlarvt_durch_stille',
        outcomeText:
          'Dein Schweigen entzieht seiner Illusion den Spiegel. Unter der Goldmaske zuckt die Schuppenhaut eines Bruders der Nacht hervor.',
        modifierPatch: {
          preUnmaskSerpents: true,
          sanctuaryPillarActive: true,
          startingKininigenCharge: 85,
          narrativeOutcomeTag: 'Schweigender Durchschauer',
          narrativeSummary:
            'Durch Stille erkannt: Gestaltwandler starten geschwächt und eine geweihte Zufluchts-Säule leuchtet in der Arena.'
        }
      },
      {
        id: 'wort_kininigen',
        label: 'Das Klangwort „KININIGEN!“ in das Gewölbe schleudern',
        axisTag: 'Wille +25 (Ordnung) · Geist +10',
        resonanceDelta: { wille: 25, geist: 10 },
        nextStageId: 'entlarvt_durch_klang',
        outcomeText:
          'Die Silben treffen die Halle wie eine Glocke aus reinem Smaragd. Das falsche Priesterkleid zerspringt in violetten Rauch!',
        modifierPatch: {
          preUnmaskSerpents: true,
          startingKininigenCharge: 100,
          narrativeOutcomeTag: 'Rufer von KININIGEN',
          narrativeSummary:
            'Klangwort gesprochen: Du startest mit voll geladener KININIGEN-Glyphe und enttarnten Schlangenköpfen.'
        }
      },
      {
        id: 'stolz_entreissen',
        label: 'Den Lichtstab überkreuzen und ihm das Schatten-Siegel gewaltsam entreißen',
        axisTag: 'Geist −30 (Stolz) · Wille −20 (Chaos)',
        resonanceDelta: { geist: -30, wille: -20 },
        nextStageId: 'pakt_des_stolzes',
        outcomeText:
          'Du reißt den glühenden Splitter aus seinen Händen. Dunkle Energie strömt in deinen Stab – doch aus dem Nebel antwortet hungriges Heulen.',
        modifierPatch: {
          staffDamageMultiplier: 1.3,
          extraHoundSpawn: true,
          startingKininigenCharge: 40,
          narrativeOutcomeTag: 'Stolzer Siegelbrecher',
          narrativeSummary:
            'Macht erzwungen: +30 % Lichtstab-Schaden, aber ein zusätzlicher Hund der Schranke wittert deinen Stolz.'
        }
      },
      {
        id: 'astral_blick',
        label: 'Kurz als Ba-Lichtfunke aus dem Körper gleiten und seine wahre Form prüfen',
        axisTag: 'Form +25 (Flamme / Ba) · Bewegung +15 (Kurve)',
        resonanceDelta: { form: 25, bewegung: 15 },
        nextStageId: 'astral_erkenntnis',
        outcomeText:
          'Für einen Herzschlag schwebst du über deinem Körper: Du siehst nicht nur den Schlangenkopf, sondern auch die gekrümmten Äther-Strömungen hinter dem Tor.',
        modifierPatch: {
          curveSpeedBonus: 0.14,
          startingShieldSec: 3.5,
          startingKininigenCharge: 70,
          narrativeOutcomeTag: 'Äther-Kartograph',
          narrativeSummary:
            'Astral-Spur gelesen: +14 % Bewegungs- & Kurvenfluss sowie 3,5 s Zinnober-Schutz zu Kampfbeginn.'
        }
      }
    ]
  },

  entlarvt_durch_stille: {
    id: 'entlarvt_durch_stille',
    tabletBadge: 'TAFEL III × VIII · SCHLÜSSEL DER WEISHEIT',
    title: 'Die Maske fällt im Schweigen',
    speaker: 'Enttarnter Schlangenkopf von Arulu',
    portraitVariant: 'serpent_unmasked',
    paragraphs: [
      'Ohne ein einziges zorniges Wort hast du seine Täuschung ausgehungert. Die goldene Illusion blättert wie Asche von seinem Schädel; darunter funkeln schmale Reptilienaugen im kalten Violett-Schwarz.',
      '„Thoth hat dich gelehrt, nicht auf den Köder des Winkels zu schlagen…“, zischt das Wesen und weicht in den Nebel zurück. „Doch die Hunde der Schranke kennen kein Gespräch. Sie jagen in scharfen Schnitten durch die Raum-Zeit!“',
      'Wie trittst du durch das Nebeltor?'
    ],
    choices: [
      {
        id: 'eintritt_kurve',
        label: 'Im weiten Bogen durch die Schwelle gleiten („Nur in Kurven entkommt der Geist“)',
        axisTag: 'Bewegung +20 (Kurve)',
        resonanceDelta: { bewegung: 20 },
        nextStageId: 'START_ARENA',
        outcomeText: 'Du schneidest keine Ecke, sondern zeichnest eine fließende Spirale in den Staub.'
      },
      {
        id: 'eintritt_schutz',
        label: 'Die Namen der Sieben murmeln und den Lichtstab im Gleichgewicht heben',
        axisTag: 'Wille +15 (Ordnung) · Form −10 (Körper / Ka)',
        resonanceDelta: { wille: 15, form: -10 },
        nextStageId: 'START_ARENA',
        outcomeText: 'Dein Körper verankert sich ruhig wie der Fels unter Khem.'
      }
    ]
  },

  entlarvt_durch_klang: {
    id: 'entlarvt_durch_klang',
    tabletBadge: 'TAFEL VIII · KLANG DER WAHRHEIT',
    title: 'Das Echo von KININIGEN',
    speaker: 'Enttarnter Schlangenkopf von Arulu',
    portraitVariant: 'serpent_unmasked',
    paragraphs: [
      'Noch immer vibrieren die Smaragdfugen der Kammer im Grundton deines Wortes. Der Gestaltwandler taumelt rückwärts in den Nebel, unfähig, seine menschliche Maske wiederherzustellen.',
      'Am Boden vor dem Tor leuchtet eine uralte Gravur von Thoth auf: „Fliehe niemals geradeaus vor den Hunden der Schranke – ziehe den Kreis und wähle die Kurve, wo der Winkel zerbricht.“'
    ],
    choices: [
      {
        id: 'klang_kurve',
        label: 'Die Schwingung halten und im Spiral-Schritt in die Arena eintreten',
        axisTag: 'Bewegung +20 (Kurve)',
        resonanceDelta: { bewegung: 20 },
        nextStageId: 'START_ARENA',
        outcomeText: 'Der Nachhall von KININIGEN begleitet dich über die Schwelle.'
      },
      {
        id: 'klang_winkelbrecher',
        label: 'Den Stab schärfen, um ihre starren Winkel-Kerne frontal nach dem Ausweichen zu spalten',
        axisTag: 'Bewegung −15 (Winkel-Brecher) · Wille +10',
        resonanceDelta: { bewegung: -15, wille: 10 },
        nextStageId: 'START_ARENA',
        outcomeText: 'Du nutzt die Strenge des Winkels gegen seine eigenen Wächter.'
      }
    ]
  },

  pakt_des_stolzes: {
    id: 'pakt_des_stolzes',
    tabletBadge: 'TAFEL VI × VIII · SCHATTENKRIEG',
    title: 'Geborgtes Feuer, lauernde Winkel',
    speaker: 'Stimme aus den Winkeln der Schranke',
    portraitVariant: 'shadow_pact',
    paragraphs: [
      'Der geraubte Zinnober-Splitter brennt heiß in der Fassung deines zerbrochenen Lichtstabs. Der Gestaltwandler lacht kehlig, während er sich in schwarzen Rauch auflöst.',
      '„Stolz ist ein gerader Pfeil, kleiner Kartograph – und alles Gerade gehört den Hunden!“ Aus den Ecken der Decke lösen sich rote Geometrie-Linien und peilen bereits deine Brust an.'
    ],
    choices: [
      {
        id: 'stolz_umlenken',
        label: 'Die rohe Kraft im letzten Moment in eine rotierende Kurve zwingen',
        axisTag: 'Bewegung +15 (Kurve) · Form +10 (Flamme)',
        resonanceDelta: { bewegung: 15, form: 10 },
        nextStageId: 'START_ARENA',
        outcomeText: 'Du biegst den geraden Impuls zu einer glühenden Sichel.'
      },
      {
        id: 'stolz_frontal',
        label: 'Unbeirrt voranschreiten – sollen die Wächter der Schranke doch kommen!',
        axisTag: 'Bewegung −20 (Winkel) · Geist −10 (Stolz)',
        resonanceDelta: { bewegung: -20, geist: -10 },
        nextStageId: 'START_ARENA',
        outcomeText: 'Mit überladenem Stab stößt du das Tor der Achten Falte auf.'
      }
    ]
  },

  astral_erkenntnis: {
    id: 'astral_erkenntnis',
    tabletBadge: 'TAFEL IV × VIII · ÄTHER-BLICK',
    title: 'Strömungen jenseits der Mauer',
    speaker: 'Echo von Thoth im Smaragd-Äther',
    portraitVariant: 'astral_echo',
    paragraphs: [
      'Als dein Lichtfunke in deinen Körper zurückkehrt, ist der falsche Priester bereits enttarnt geflohen. Doch dein inneres Auge sieht nun das Muster der kommenden Arena: Drei alte Obelisken bilden Knotenpunkte für deine Schutzkreise.',
      'Eine stille Erinnerung an Thoths Stimme klingt nach: „Halte die Zeit an, wenn die Schranke sich schließt, und zeichne mit eigener Hand den Kreis oder die befreiende Kurve.“'
    ],
    choices: [
      {
        id: 'astral_eintritt',
        label: 'Leicht wie eine Äther-Flamme in die Achte Raumfalte gleiten',
        axisTag: 'Form +15 (Flamme / Ba) · Wille +15 (Ordnung)',
        resonanceDelta: { form: 15, wille: 15 },
        nextStageId: 'START_ARENA',
        outcomeText: 'Ein schimmernder Türkis-Gold-Schleier schützt deine ersten Schritte.'
      }
    ]
  }
};

/**
 * Erzeugt ein handgefertigtes 2D-Vektorporträt im Stil „Lebendige Smaragd-Gravur“
 * (Obsidian, Smaragdgrün, Blattgold & Zinnober-Schatten).
 */
export function renderStoryPortraitSvg(
  variant: StoryStage['portraitVariant']
): string {
  const isSerpent = variant === 'serpent_unmasked';
  const isShadow = variant === 'shadow_pact';
  const isAstral = variant === 'astral_echo';

  const primary = isSerpent ? '#DC2626' : isShadow ? '#C084FC' : isAstral ? '#67E8F9' : '#10B981';
  const gold = '#D4AF37';
  const eyeColor = isSerpent || isShadow ? '#EF4444' : isAstral ? '#67E8F9' : '#FDE047';

  return `
  <svg viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="story-portrait-svg">
    <defs>
      <radialGradient id="bgGlow" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="${primary}" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="#070D0B" stop-opacity="0.98"/>
      </radialGradient>
    </defs>
    <rect x="4" y="4" width="212" height="212" rx="16" fill="url(#bgGlow)" stroke="${gold}" stroke-width="2" stroke-opacity="0.65"/>
    <!-- Heilige Geometrie im Hintergrund -->
    <circle cx="110" cy="100" r="76" fill="none" stroke="${primary}" stroke-width="1" stroke-opacity="0.4" stroke-dasharray="5 4"/>
    <circle cx="110" cy="100" r="56" fill="none" stroke="${gold}" stroke-width="1" stroke-opacity="0.35"/>
    <polygon points="110,24 176,138 44,138" fill="none" stroke="${primary}" stroke-width="1.2" stroke-opacity="0.35"/>
    <polygon points="110,176 176,62 44,62" fill="none" stroke="${gold}" stroke-width="1" stroke-opacity="0.25"/>

    <!-- Gespaltener Schlangen-Schatten im Hintergrund (Hinweis für aufmerksame Spieler!) -->
    <path d="M110 188 C92 162, 134 140, 106 112 C88 92, 128 66, 114 40"
          fill="none" stroke="${isSerpent ? '#DC2626' : '#3B0764'}" stroke-width="${isSerpent ? '8' : '5'}" stroke-opacity="0.65" stroke-linecap="round"/>

    <!-- Schulterkragen von Khem -->
    <path d="M44 198 C56 154, 164 154, 176 198 Z" fill="#0D1F1A" stroke="${gold}" stroke-width="2"/>
    <path d="M64 188 Q110 164 156 188" fill="none" stroke="${primary}" stroke-width="2"/>

    ${
      isSerpent
        ? `
      <!-- Enttarnter Schlangenkopf -->
      <path d="M110 52 C142 56, 152 88, 136 122 L110 150 L84 122 C68 88, 78 56, 110 52 Z"
            fill="#19091E" stroke="#DC2626" stroke-width="2.4"/>
      <path d="M92 92 L103 97 L94 102 Z" fill="${eyeColor}"/>
      <path d="M128 92 L117 97 L126 102 Z" fill="${eyeColor}"/>
      <path d="M110 148 L110 166 M110 166 L103 175 M110 166 L117 175" stroke="#EF4444" stroke-width="2" fill="none"/>
    `
        : isAstral
          ? `
      <!-- Äther-Echo des Thoth / Sternen-Silhouette -->
      <path d="M110 46 L134 78 L128 134 L110 152 L92 134 L86 78 Z"
            fill="#0A2229" stroke="#67E8F9" stroke-width="2.2"/>
      <circle cx="110" cy="76" r="6" fill="#FDE047"/>
      <circle cx="98" cy="98" r="3.5" fill="${eyeColor}"/>
      <circle cx="122" cy="98" r="3.5" fill="${eyeColor}"/>
      <path d="M82 64 Q110 34 138 64" fill="none" stroke="${gold}" stroke-width="2"/>
    `
          : `
      <!-- Verhüllter Priester-Richter mit Nemes-Kopftuch & Goldmaske -->
      <path d="M70 138 L62 78 L110 48 L158 78 L150 138 L128 148 L92 148 Z"
            fill="#0D1F1A" stroke="${gold}" stroke-width="2.2"/>
      <path d="M86 68 L134 68 L128 132 L110 146 L92 132 Z"
            fill="#112821" stroke="${primary}" stroke-width="1.8"/>
      <ellipse cx="97" cy="96" rx="6" ry="3.2" fill="${eyeColor}"/>
      <ellipse cx="123" cy="96" rx="6" ry="3.2" fill="${eyeColor}"/>
      <!-- Subtiler Riss in der Goldmaske -->
      <path d="M123 100 L129 116 L122 127" fill="none" stroke="#DC2626" stroke-width="1.5"/>
    `
    }
  </svg>`;
}
