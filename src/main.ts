import { HermeticAudioEngine } from './audio/hermeticAudio.ts';
import { SMARAGD_GLYPHS } from './data/glyphs.ts';
import {
  applyResonanceDelta,
  DEFAULT_ENCOUNTER_MODIFIER,
  DEFAULT_RESONANCE,
  describeDominantAxis,
  FLOWER_BOONS,
  RESONANCE_META
} from './data/resonance.ts';
import { renderStoryPortraitSvg, TAFEL_VIII_STORY } from './data/storyTafel8.ts';
import { Tafel8ArenaEngine, type ArenaHudSnapshot } from './game/arenaEngine.ts';
import type {
  ArenaRunSummary,
  BoonId,
  EncounterModifier,
  GlyphId,
  PersistentProgress,
  StoryChoice
} from './types.ts';

const STORAGE_KEY = 'amenti_vertical_slice_v1';

function loadProgress(): PersistentProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistentProgress;
      if (parsed && parsed.resonance) return parsed;
    }
  } catch {
    // Fallback auf Standardwerte
  }
  return {
    runsAttempted: 0,
    sealsBroken: 0,
    fragments: 3, // Start-Erkenntnis aus dem Prolog, damit die Blume des Lebens sofort erlebbar ist
    unlockedBoons: [],
    resonance: { ...DEFAULT_RESONANCE }
  };
}

function saveProgress(p: PersistentProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Ignore private mode restrictions
  }
}

class AmentiAppController {
  private progress: PersistentProgress = loadProgress();
  private audio = new HermeticAudioEngine();
  private arena: Tafel8ArenaEngine | null = null;
  private currentModifier: EncounterModifier = { ...DEFAULT_ENCOUNTER_MODIFIER };
  private currentStoryId = 'vorhof_nebel';
  private lastStoryToast = '';

  // Keyboard & Stick state
  private pressedKeys = new Set<string>();
  private stickVec = { x: 0, y: 0 };
  private stickPointerId: number | null = null;
  private drawingPointerId: number | null = null;

  // Screen Elements
  private screenHub = document.getElementById('screen-hub') as HTMLElement;
  private screenStory = document.getElementById('screen-story') as HTMLElement;
  private screenArena = document.getElementById('screen-arena') as HTMLElement;
  private screenResult = document.getElementById('screen-result') as HTMLElement;
  private codexDialog = document.getElementById('codex-dialog') as HTMLDialogElement;

  constructor() {
    this.setupDialogLightDismissFallback();
    this.bindGlobalControls();
    this.bindArenaControls();
    this.renderHub();
    this.updateAudioButtonLabel();
  }

  private setupDialogLightDismissFallback(): void {
    if (!('closedBy' in HTMLDialogElement.prototype) && this.codexDialog) {
      const outside = (e: PointerEvent, dialog: HTMLDialogElement) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      this.codexDialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, this.codexDialog);
      });
      this.codexDialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, this.codexDialog)) {
          this.codexDialog.close();
        }
      });
    }
  }

  private showScreen(target: 'hub' | 'story' | 'arena' | 'result'): void {
    this.screenHub.hidden = target !== 'hub';
    this.screenStory.hidden = target !== 'story';
    this.screenArena.hidden = target !== 'arena';
    this.screenResult.hidden = target !== 'result';
  }

  private bindGlobalControls(): void {
    document.getElementById('btn-audio-toggle')?.addEventListener('click', () => {
      this.audio.toggleMute();
      this.updateAudioButtonLabel();
    });

    document.getElementById('btn-open-codex')?.addEventListener('click', () => {
      this.audio.unlock();
      this.arena?.setPaused(true);
      this.codexDialog.showModal();
    });

    this.codexDialog.addEventListener('close', () => {
      this.codexDialog.returnValue = '';
      this.arena?.setPaused(false);
    });

    document.getElementById('btn-start-run')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiChoice();
      this.beginStoryDescent();
    });

    document.getElementById('btn-quick-arena')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiChoice();
      this.currentModifier = { ...DEFAULT_ENCOUNTER_MODIFIER };
      this.startArenaRun();
    });

    document.getElementById('btn-arena-retreat')?.addEventListener('click', () => {
      this.audio.playUiChoice();
      this.arena?.destroy();
      this.arena = null;
      this.audio.setMood('calm');
      this.renderHub();
      this.showScreen('hub');
    });

    document.getElementById('btn-result-hub')?.addEventListener('click', () => {
      this.audio.playUiChoice();
      this.renderHub();
      this.showScreen('hub');
    });

    document.getElementById('btn-result-retry')?.addEventListener('click', () => {
      this.audio.playUiChoice();
      this.beginStoryDescent();
    });

    window.addEventListener('resize', () => {
      this.arena?.resize();
    });
  }

  private updateAudioButtonLabel(): void {
    const btn = document.getElementById('btn-audio-toggle');
    if (btn) {
      btn.textContent = this.audio.isMuted() ? '🔇 Stumm' : '🔊 Klang';
    }
  }

  // ================== HUB: PYRAMIDEN-KAMMER ==================

  private renderHub(): void {
    const dominant = document.getElementById('dominant-archetype');
    if (dominant) {
      dominant.textContent = describeDominantAxis(this.progress.resonance);
    }

    const fragEl = document.getElementById('fragment-counter');
    if (fragEl) {
      fragEl.textContent = `${this.progress.fragments} Erkenntnis-Splitter`;
    }

    const metaRow = document.getElementById('hub-meta-stats');
    if (metaRow) {
      metaRow.innerHTML = `
        <span class="emerald-tag">Abstiege: ${this.progress.runsAttempted}</span>
        <span class="gold-tag">Gebrochene Tafel-Siegel: ${this.progress.sealsBroken}</span>
      `;
    }

    // 4 Resonanz-Achsen rendern
    const axesContainer = document.getElementById('hub-resonance-list');
    if (axesContainer) {
      axesContainer.innerHTML = RESONANCE_META.map((meta) => {
        const val = this.progress.resonance[meta.key];
        const pct = Math.abs(val) * 0.5;
        const left = val >= 0 ? 50 : 50 - pct;
        const color = val >= 0 ? meta.positiveColor : meta.negativeColor;
        const signed = val > 0 ? `+${val}` : `${val}`;
        return `
          <div class="axis-card">
            <div class="axis-title-row">
              <span>${meta.label}</span>
              <span style="color:${color}">${signed}</span>
            </div>
            <div class="axis-poles-row">
              <span>${meta.poleNegative}</span>
              <span>${meta.polePositive}</span>
            </div>
            <div class="axis-track">
              <div class="axis-center-mark"></div>
              <div class="axis-fill" style="left:${left}%;width:${pct}%;background:${color}"></div>
            </div>
            <p class="axis-hint">${meta.effectHint}</p>
          </div>
        `;
      }).join('');
    }

    // Kalte Blume des Lebens (Meta-Segen)
    const boonsContainer = document.getElementById('hub-boons-list');
    if (boonsContainer) {
      boonsContainer.innerHTML = FLOWER_BOONS.map((boon) => {
        const unlocked = this.progress.unlockedBoons.includes(boon.id);
        const canAfford = this.progress.fragments >= boon.cost;
        return `
          <div class="boon-item ${unlocked ? 'unlocked' : ''}">
            <div class="boon-info">
              <strong>${boon.name}</strong>
              <span>${boon.description}</span>
            </div>
            ${
              unlocked
                ? `<span class="gold-tag">Aktiv</span>`
                : `<button type="button" class="secondary-btn compact-btn" data-boon-id="${boon.id}" ${
                    canAfford ? '' : 'disabled'
                  }>${boon.cost} ◈ Freischalten</button>`
            }
          </div>
        `;
      }).join('');

      boonsContainer.querySelectorAll<HTMLButtonElement>('button[data-boon-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.boonId as BoonId;
          this.unlockBoon(id);
        });
      });
    }

    // 3 Smaragd-Glyphen Vorschau
    const glyphsPreview = document.getElementById('hub-glyphs-preview');
    if (glyphsPreview) {
      glyphsPreview.innerHTML = SMARAGD_GLYPHS.map(
        (g) => `
          <article class="glyph-card">
            <div class="glyph-card-top">
              <h3 style="color:${g.accentColor}">${g.name}</h3>
              <span class="gold-tag">Taste ${g.hotkey}</span>
            </div>
            <small class="subtle-tag">${g.tabletOrigin} · ${g.chargeHint}</small>
            <p>${g.description}</p>
          </article>
        `
      ).join('');
    }
  }

  private unlockBoon(id: BoonId): void {
    const boon = FLOWER_BOONS.find((b) => b.id === id);
    if (!boon || this.progress.unlockedBoons.includes(id)) return;
    if (this.progress.fragments < boon.cost) return;

    this.progress.fragments -= boon.cost;
    this.progress.unlockedBoons.push(id);
    this.progress.resonance = applyResonanceDelta(this.progress.resonance, boon.resonanceBonus);
    saveProgress(this.progress);
    this.audio.playCircleSealed();
    this.renderHub();
  }

  // ================== STORY: 80-DAYS-BEGEGNUNG ==================

  private beginStoryDescent(): void {
    this.currentModifier = { ...DEFAULT_ENCOUNTER_MODIFIER };
    this.currentStoryId = 'vorhof_nebel';
    this.lastStoryToast = '';
    this.audio.setMood('calm');
    this.showScreen('story');
    this.renderStoryStage();
  }

  private renderStoryStage(): void {
    const stage = TAFEL_VIII_STORY[this.currentStoryId];
    if (!stage) {
      this.startArenaRun();
      return;
    }

    const portraitSlot = document.getElementById('story-portrait-slot');
    if (portraitSlot) {
      portraitSlot.innerHTML = renderStoryPortraitSvg(stage.portraitVariant);
    }

    const speakerEl = document.getElementById('story-speaker');
    if (speakerEl) speakerEl.textContent = stage.speaker;

    const badgeEl = document.getElementById('story-badge');
    if (badgeEl) badgeEl.textContent = stage.tabletBadge;

    const titleEl = document.getElementById('story-title');
    if (titleEl) titleEl.textContent = stage.title;

    const toastEl = document.getElementById('story-outcome-toast');
    if (toastEl) {
      if (this.lastStoryToast) {
        toastEl.hidden = false;
        toastEl.textContent = this.lastStoryToast;
      } else {
        toastEl.hidden = true;
      }
    }

    const miniAxes = document.getElementById('story-axes-mini');
    if (miniAxes) {
      miniAxes.innerHTML = RESONANCE_META.map((m) => {
        const v = this.progress.resonance[m.key];
        const pole = v >= 0 ? m.polePositive.split(' ')[0] : m.poleNegative.split(' ')[0];
        return `<div class="mini-axis-row"><span>${m.label}</span><strong>${pole} (${v > 0 ? `+${v}` : v})</strong></div>`;
      }).join('');
    }

    const proseEl = document.getElementById('story-paragraphs');
    if (proseEl) {
      proseEl.innerHTML = stage.paragraphs.map((p) => `<p>${p}</p>`).join('');
    }

    const choicesEl = document.getElementById('story-choices');
    if (choicesEl) {
      choicesEl.innerHTML = '';
      stage.choices.forEach((choice, index) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'story-choice-btn';
        btn.innerHTML = `
          <span class="choice-title">[${index + 1}] ${choice.label}</span>
          <span class="choice-axis">☥ ${choice.axisTag}</span>
        `;
        btn.addEventListener('click', () => this.selectStoryChoice(choice));
        choicesEl.appendChild(btn);
      });
    }
  }

  private selectStoryChoice(choice: StoryChoice): void {
    this.audio.playUiChoice();
    this.progress.resonance = applyResonanceDelta(this.progress.resonance, choice.resonanceDelta);
    saveProgress(this.progress);

    if (choice.modifierPatch) {
      this.currentModifier = {
        ...this.currentModifier,
        ...choice.modifierPatch
      };
    }

    this.lastStoryToast = choice.outcomeText;
    if (choice.nextStageId === 'START_ARENA') {
      this.startArenaRun();
    } else {
      this.currentStoryId = choice.nextStageId;
      this.renderStoryStage();
    }
  }

  // ================== ARENA: TAFEL VIII ==================

  private startArenaRun(): void {
    this.arena?.destroy();
    this.progress.runsAttempted++;
    saveProgress(this.progress);

    this.showScreen('arena');
    const canvas = document.getElementById('arena-canvas') as HTMLCanvasElement;
    this.rebuildGlyphDock();

    this.arena = new Tafel8ArenaEngine(
      canvas,
      this.audio,
      this.progress.resonance,
      this.currentModifier,
      this.progress.unlockedBoons,
      {
        onHudUpdate: (snap) => this.updateArenaHud(snap),
        onRunFinished: (summary) => this.handleRunFinished(summary)
      }
    );

    requestAnimationFrame(() => {
      this.arena?.resize();
      this.arena?.start();
    });
  }

  private rebuildGlyphDock(): void {
    const dock = document.getElementById('arena-glyph-dock');
    if (!dock) return;
    dock.innerHTML = SMARAGD_GLYPHS.map(
      (g) => `
        <button
          type="button"
          class="glyph-btn"
          id="glyph-btn-${g.id}"
          data-glyph="${g.id}"
          aria-label="${g.name} wirken (Taste ${g.hotkey})"
        >
          <span class="glyph-btn-name" style="color:${g.accentColor}">[${g.hotkey}] ${g.name}</span>
          <span class="glyph-btn-status" id="glyph-status-${g.id}">Lädt…</span>
          <div class="glyph-charge-bar" id="glyph-bar-${g.id}" style="background:${g.color};width:0%"></div>
        </button>
      `
    ).join('');

    dock.querySelectorAll<HTMLButtonElement>('button[data-glyph]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.glyph as GlyphId;
        this.arena?.castGlyph(id);
      });
    });
  }

  private updateArenaHud(snap: ArenaHudSnapshot): void {
    const hpText = document.getElementById('hud-hp-text');
    const hpFill = document.getElementById('hud-hp-fill');
    if (hpText) hpText.textContent = `${snap.hp} / ${snap.maxHp}`;
    if (hpFill) hpFill.style.width = `${Math.round((snap.hp / snap.maxHp) * 100)}%`;

    const curveText = document.getElementById('hud-curve-text');
    const curveFill = document.getElementById('hud-curve-fill');
    if (curveText) curveText.textContent = `${snap.kurvenFluss}%`;
    if (curveFill) curveFill.style.width = `${snap.kurvenFluss}%`;

    const angleText = document.getElementById('hud-angle-text');
    const angleFill = document.getElementById('hud-angle-fill');
    if (angleText) angleText.textContent = `${snap.winkelBindung}%`;
    if (angleFill) angleFill.style.width = `${snap.winkelBindung}%`;

    const waveBadge = document.getElementById('hud-wave-badge');
    if (waveBadge) waveBadge.textContent = `Welle ${snap.wave} / ${snap.totalWaves}`;

    const shieldBadge = document.getElementById('hud-shield-badge');
    if (shieldBadge) {
      shieldBadge.hidden = snap.zinnoberShieldLeft <= 0;
      shieldBadge.textContent = `Zinnober ${snap.zinnoberShieldLeft}s`;
    }

    const bossBar = document.getElementById('hud-boss-bar');
    const bossName = document.getElementById('hud-boss-name');
    const bossFill = document.getElementById('hud-boss-fill');
    if (bossBar) {
      bossBar.hidden = !snap.bossName;
      if (snap.bossName && bossName && bossFill) {
        bossName.textContent = snap.bossName;
        bossFill.style.width = `${Math.round(snap.bossHpRatio * 100)}%`;
      }
    }

    const banner = document.getElementById('hud-banner');
    if (banner) banner.textContent = snap.bannerText;

    const gestureBtn = document.getElementById('btn-gesture-mode');
    const gesturePct = document.getElementById('hud-gesture-pct');
    if (gestureBtn) {
      gestureBtn.classList.toggle('active', snap.gestureModeActive);
    }
    if (gesturePct) {
      gesturePct.textContent = snap.gestureModeActive
        ? `${snap.gestureTimeLeft}s ziehen`
        : `${snap.gestureEnergy}% · Q`;
    }

    for (const def of SMARAGD_GLYPHS) {
      const st = snap.glyphs[def.id];
      const btn = document.getElementById(`glyph-btn-${def.id}`) as HTMLButtonElement | null;
      const statusEl = document.getElementById(`glyph-status-${def.id}`);
      const barEl = document.getElementById(`glyph-bar-${def.id}`);
      const ready = st.charge >= def.maxCharge && st.cooldownRemaining <= 0;

      if (btn) {
        btn.classList.toggle('ready', ready);
        btn.disabled = !ready;
      }
      if (barEl) {
        barEl.style.width = `${Math.round(st.charge)}%`;
      }
      if (statusEl) {
        if (st.cooldownRemaining > 0) {
          statusEl.textContent = `${st.cooldownRemaining.toFixed(1)}s`;
        } else if (ready) {
          statusEl.textContent = 'BEREIT!';
        } else {
          statusEl.textContent = `${Math.round(st.charge)}%`;
        }
      }
    }
  }

  private bindArenaControls(): void {
    // 1. Tastatursteuerung (WASD + Pfeiltasten, Space/J, Shift/K, Q/E, 1/2/3)
    window.addEventListener('keydown', (e) => {
      if (this.codexDialog.open) return;

      // Story-Schnellwahl per Taste 1..4
      if (!this.screenStory.hidden && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const stage = TAFEL_VIII_STORY[this.currentStoryId];
        const choice = stage?.choices[idx];
        if (choice) this.selectStoryChoice(choice);
        return;
      }

      if (this.screenArena.hidden || !this.arena) return;

      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.pressedKeys.add(k);
        this.syncMoveInput();
      } else if (k === ' ' || k === 'j') {
        e.preventDefault();
        this.arena.triggerStaffAttack();
      } else if (k === 'shift' || k === 'k') {
        e.preventDefault();
        this.arena.triggerCurveDash();
      } else if (k === 'q' || k === 'e') {
        e.preventDefault();
        this.arena.toggleGestureMode();
      } else if (k === '1') {
        this.arena.castGlyph('kininigen');
      } else if (k === '2') {
        this.arena.castGlyph('zinnober');
      } else if (k === '3') {
        this.arena.castGlyph('unal');
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (this.pressedKeys.delete(k)) {
        this.syncMoveInput();
      }
    });

    // 2. Virtueller Touch-Stick
    const stickZone = document.getElementById('touch-stick-zone') as HTMLElement;
    const stickKnob = document.getElementById('touch-stick-knob') as HTMLElement;
    const maxRadius = 32;

    const updateStickFromEvent = (e: PointerEvent) => {
      const rect = stickZone.querySelector('.stick-base')!.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const distPx = Math.hypot(dx, dy);
      const clamped = Math.min(maxRadius, distPx);
      const ang = Math.atan2(dy, dx);
      const ox = Math.cos(ang) * clamped;
      const oy = Math.sin(ang) * clamped;
      stickKnob.style.transform = `translate(${ox}px, ${oy}px)`;
      this.stickVec = { x: ox / maxRadius, y: oy / maxRadius };
      this.syncMoveInput();
    };

    stickZone.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      this.stickPointerId = e.pointerId;
      stickZone.setPointerCapture(e.pointerId);
      updateStickFromEvent(e);
    });

    stickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickPointerId) {
        updateStickFromEvent(e);
      }
    });

    const resetStick = (e: PointerEvent) => {
      if (e.pointerId === this.stickPointerId) {
        this.stickPointerId = null;
        this.stickVec = { x: 0, y: 0 };
        stickKnob.style.transform = 'translate(0px, 0px)';
        this.syncMoveInput();
      }
    };
    stickZone.addEventListener('pointerup', resetStick);
    stickZone.addEventListener('pointercancel', resetStick);

    // 3. Rechte Aktions-Buttons
    document.getElementById('btn-staff-attack')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      this.arena?.triggerStaffAttack();
    });

    document.getElementById('btn-curve-dash')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      this.arena?.triggerCurveDash();
    });

    document.getElementById('btn-gesture-mode')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      this.arena?.toggleGestureMode();
    });

    // 4. Direktes Zeichnen & Ziel-Angriff auf dem Canvas
    const canvas = document.getElementById('arena-canvas') as HTMLCanvasElement;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.arena) return;
      this.audio.unlock();
      const worldPt = this.arena.screenToWorld(e.clientX, e.clientY);

      // Rechtsklick am Desktop ODER aktiver Zeitlupen-Modus startet direkt das Gesten-Zeichnen!
      const gestureBtnActive = document
        .getElementById('btn-gesture-mode')
        ?.classList.contains('active');

      if (e.button === 2 || gestureBtnActive) {
        this.drawingPointerId = e.pointerId;
        canvas.setPointerCapture(e.pointerId);
        this.arena.beginGestureStroke(worldPt);
      } else {
        // Links-Tap / Klick führt gezielten Lichtstab-Hieb aus
        this.arena.triggerStaffAttack(worldPt);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.arena || e.pointerId !== this.drawingPointerId) return;
      const worldPt = this.arena.screenToWorld(e.clientX, e.clientY);
      this.arena.extendGestureStroke(worldPt);
    });

    const finishCanvasStroke = (e: PointerEvent) => {
      if (e.pointerId === this.drawingPointerId) {
        this.drawingPointerId = null;
        this.arena?.endGestureStroke();
      }
    };
    canvas.addEventListener('pointerup', finishCanvasStroke);
    canvas.addEventListener('pointercancel', finishCanvasStroke);
  }

  private syncMoveInput(): void {
    if (!this.arena) return;
    let kx = 0;
    let ky = 0;
    if (this.pressedKeys.has('a') || this.pressedKeys.has('arrowleft')) kx -= 1;
    if (this.pressedKeys.has('d') || this.pressedKeys.has('arrowright')) kx += 1;
    if (this.pressedKeys.has('w') || this.pressedKeys.has('arrowup')) ky -= 1;
    if (this.pressedKeys.has('s') || this.pressedKeys.has('arrowdown')) ky += 1;

    if (kx !== 0 || ky !== 0) {
      this.arena.setMoveInput({ x: kx, y: ky });
    } else {
      this.arena.setMoveInput(this.stickVec);
    }
  }

  // ================== RUN-ENDE & BLUME DES LEBENS ==================

  private handleRunFinished(summary: ArenaRunSummary): void {
    this.arena?.destroy();
    this.arena = null;

    this.progress.fragments += summary.fragmentsEarned;
    if (summary.victory) {
      this.progress.sealsBroken++;
    }
    saveProgress(this.progress);

    const badge = document.getElementById('result-badge');
    const title = document.getElementById('result-title');
    const lead = document.getElementById('result-lead');
    const quote = document.getElementById('result-quote');
    const grid = document.getElementById('result-stats-grid');

    if (summary.victory) {
      if (badge) badge.textContent = '8. SMARAGDSIEGEL GEBROCHEN · MEILENSTEIN 1';
      if (title) title.textContent = 'Herr der Kurve im Nebel der Schranke';
      if (lead) {
        lead.textContent =
          'Kothars Winkel-Prisma ist zersplittert! Du hast die Schlangenköpfe enttarnt und den Schlüssel der Mysterien in dein Bewusstsein geprägt.';
      }
      if (quote) {
        quote.textContent =
          '„Nur durch Bewegung in Kurven entkommst du den Hunden der Schranke – denn im geschlossenen Kreis ruht das ungebundene Licht.“ — Freie Adaption, Tafel VIII';
      }
    } else {
      if (badge) badge.textContent = 'RÜCKKEHR DURCH DIE KALTE BLUME DES LEBENS';
      if (title) title.textContent = 'Dein Bewusstsein kehrt nach Khem zurück';
      if (lead) {
        lead.textContent = `${
          summary.causeOfReturn ?? 'Die Winkel der Schranke schlossen sich.'
        } Doch kein Abstieg ist verloren: Die Blume des Lebens bewahrt deine gesammelten Erkenntnis-Splitter.`;
      }
      if (quote) {
        quote.textContent =
          '„Tief im Herzen der Erde blüht die Blume des Lebens – wer in ihr erwacht, trägt das Wissen seiner gefallenen Hüllen weiter.“ — Freie Adaption, Tafel II';
      }
    }

    if (grid) {
      grid.innerHTML = `
        <div class="stat-tile"><strong>+${summary.fragmentsEarned} ◈</strong><span>Erkenntnis-Splitter</span></div>
        <div class="stat-tile"><strong>${summary.waveReached} / ${summary.totalWaves}</strong><span>Erreichte Welle</span></div>
        <div class="stat-tile"><strong>${summary.houndsBroken}</strong><span>Winkel gebrochen</span></div>
        <div class="stat-tile"><strong>${summary.serpentsUnmasked}</strong><span>Schlangen enttarnt</span></div>
        <div class="stat-tile"><strong>${summary.circlesDrawn}</strong><span>Schutzkreise</span></div>
        <div class="stat-tile"><strong>${summary.curvesDrawn + summary.curveDashes}</strong><span>Kurven &amp; Bögen</span></div>
      `;
    }

    this.showScreen('result');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new AmentiAppController();
});
