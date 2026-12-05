/* Shared Runtime Controller for True Pixel Art Worlds (CaveChapter1 & TruePixelWorlds).
 * Centralizes pointer/keyboard control, equation physics, undo/hint, audio BGM helpers,
 * canvas lifecycle, loop/resize, victory/defeat overlays, and clean stage hooks.
 */
((global) => {
  'use strict';

  const W = 320, H = 180;
  const HW = 640, HH = 360;
  const R = Math.round;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getEngine() {
    return global.TruePixelEngine || {};
  }

  function getDynamicEquationRadius(eq, members = []) {
    if (!eq) return { rx: 30, ry: 20 };
    let count = 0;
    if (Array.isArray(members)) {
      count = members.length;
    } else if (typeof members === 'number') {
      count = members;
    } else if (eq.memberCount !== undefined) {
      count = eq.memberCount;
    }
    const isReceptive = Boolean(eq.expanded || eq.dropHover || eq.removeHover);
    const spacing = (eq.expanded || isReceptive) ? 24 : 18;
    const halfSpan = count > 1 ? ((count - 1) * spacing) * 0.5 : 0;
    const baseRx = isReceptive ? 46 : 30;
    const baseRy = isReceptive ? 28 : 20;
    const rx = Math.max(baseRx, Math.round(halfSpan + (isReceptive ? 26 : 20)));
    const ry = Math.max(baseRy, count >= 3 ? (isReceptive ? 30 : 24) : baseRy);
    return { rx, ry };
  }

  const SHAPE_LABELS = {
    square: 'Quadrado',
    circle: 'Círculo',
    triangle: 'Triângulo',
    rectangle: 'Retângulo',
    trapezoid: 'Trapézio',
    pentagon: 'Pentágono',
    rhombus: 'Losango',
    hexagon: 'Hexágono'
  };

  const TYPE_LABELS = {
    white: 'Quartzo Branco',
    rose: 'Quartzo Rosa',
    opal: 'Opala de Fogo',
    citrine: 'Citrino Solar',
    aqua: 'Água-Marinha',
    emerald: 'Esmeralda',
    topaz: 'Topázio Imperial'
  };

  const proto = {
    // =========================================================================
    // 1. LIFECYCLE STAGE HOOKS (REPLACES FRAGILE MONKEY-PATCHES)
    // =========================================================================
    registerStageHook(id, hooks) {
      if (!id || !hooks || typeof hooks !== 'object') return false;
      if (!Array.isArray(this._stageHooks)) this._stageHooks = [];
      const entry = { id: String(id), ...hooks };
      const idx = this._stageHooks.findIndex((h) => h.id === entry.id);
      if (idx >= 0) {
        this._stageHooks[idx] = entry;
      } else {
        this._stageHooks.push(entry);
      }
      return true;
    },

    unregisterStageHook(id) {
      if (!Array.isArray(this._stageHooks)) return false;
      const before = this._stageHooks.length;
      this._stageHooks = this._stageHooks.filter((h) => h.id !== String(id));
      return this._stageHooks.length < before;
    },

    hasStageHook(id) {
      return Array.isArray(this._stageHooks) && this._stageHooks.some((h) => h.id === String(id));
    },

    getStageHooks() {
      return Array.isArray(this._stageHooks) ? this._stageHooks.slice() : [];
    },

    runStageHook(hookName, ...args) {
      if (!Array.isArray(this._stageHooks) || !this._stageHooks.length) return;
      for (const h of this._stageHooks) {
        const fn = h && h[hookName];
        if (typeof fn === 'function') {
          fn.apply(this, args);
        }
      }
    },

    runStageHookUntilHandled(hookName, ...args) {
      if (!Array.isArray(this._stageHooks) || !this._stageHooks.length) {
        return { handled: false, result: undefined };
      }
      for (const h of this._stageHooks) {
        const fn = h && h[hookName];
        if (typeof fn !== 'function') continue;
        const out = fn.apply(this, args);
        if (out === true) {
          return { handled: true, result: undefined };
        }
        if (out && typeof out === 'object' && out.handled) {
          return { handled: true, result: out.result };
        }
      }
      return { handled: false, result: undefined };
    },

    // =========================================================================
    // 2. CANVAS, RESIZE, TIMERS, LOOP & CAMPAIGN LINK
    // =========================================================================
    isActiveGame() {
      return Boolean(this.running && this.phase !== 'map_iris_in' && this.phase !== 'map_active');
    },

    getCampaignLevel(nodeId = this.campaignNodeId) {
      if (!global.CrystalCampaign?.getLevel) return this.campaignLevel || null;
      return global.CrystalCampaign.getLevel(nodeId) || this.campaignLevel || null;
    },

    syncCampaignLevel(nodeId) {
      const id = Number(nodeId);
      if (Number.isFinite(id) && id >= 1) {
        this.campaignNodeId = id;
      }
      this.campaignLevel = global.CrystalCampaign?.getLevel?.(this.campaignNodeId) || null;
      return this.campaignLevel;
    },

    ensureCanvas() {
      let cv = typeof document !== 'undefined' ? document.getElementById('truePixelScreen') : null;
      if (!cv && typeof document !== 'undefined') {
        cv = document.createElement('canvas');
        cv.id = 'truePixelScreen';
        cv.width = HW;
        cv.height = HH;
        cv.style.cssText = [
          'position:fixed',
          'left:50%',
          'top:50%',
          'transform:translate(-50%,-50%)',
          'display:block',
          'z-index:40',
          'image-rendering:pixelated',
          'image-rendering:crisp-edges',
          'background:#05030f',
          'box-shadow:0 0 0 100vmax #05030f',
          'cursor:pointer',
          'touch-action:none',
          '-webkit-tap-highlight-color:transparent',
          '-webkit-touch-callout:none',
          '-webkit-user-select:none',
          'user-select:none'
        ].join(';');
        document.body.appendChild(cv);
      } else if (cv && (cv.width !== HW || cv.height !== HH)) {
        cv.width = HW;
        cv.height = HH;
      }
      if (cv) {
        this.fitCanvas(cv);
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !cv._resizeHooked) {
          cv._resizeHooked = true;
          window.addEventListener('resize', () => {
            const activeCtrl = global.TruePixelWorlds?.running ? global.TruePixelWorlds : (global.CaveChapter1?.running ? global.CaveChapter1 : this);
            activeCtrl.fitCanvas(cv);
          });
        }
      }
      return cv;
    },

    fitCanvas(cv) {
      if (!cv || !cv.style) return;
      const E = getEngine();
      const vw = typeof window !== 'undefined' && window.innerWidth ? Math.max(320, window.innerWidth) : 320;
      const vh = typeof window !== 'undefined' && window.innerHeight ? Math.max(180, window.innerHeight) : 180;
      const isMapIris = this.phase === 'map_iris_in' || global.CaveChapter1?.phase === 'map_iris_in' || global.TruePixelWorlds?.phase === 'map_iris_in';
      const userFrameScale = isMapIris ? 1 : clamp(Number(global.CrystalFrameScale) || 1, 0.8, 1.2);
      const scale = (isMapIris ? Math.max(vw / W, vh / H) : Math.min(vw / W, vh / H)) * userFrameScale;
      const roundFn = isMapIris ? Math.ceil : Math.round;
      cv.style.width = roundFn(W * scale) + 'px';
      cv.style.height = roundFn(H * scale) + 'px';
      cv.style.display = cv.hidden ? 'none' : 'block';
      E.TextOverlay?.syncLayout?.(cv, true);
    },

    toLogicalCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: clamp(R(((clientX - rect.left) / rect.width) * W), 0, W - 1),
        y: clamp(R(((clientY - rect.top) / rect.height) * H), 0, H - 1)
      };
    },

    prepareCanvasBase(opts = {}) {
      const E = getEngine();
      const { GameHUD, DialogueBox, TutorialModal } = E;
      if (typeof opts.deactivateOther === 'function') {
        opts.deactivateOther();
      }
      if (!this.canvas) this.init();
      if (this.canvas) {
        this.canvas.hidden = false;
        if (this.canvas.style) {
          this.canvas.style.display = 'block';
          this.canvas.style.pointerEvents = 'auto';
          this.canvas.style.background = '#05030f';
          this.canvas.style.boxShadow = '0 0 0 100vmax #05030f';
        }
        this.fitCanvas(this.canvas);
      }

      if (typeof document !== 'undefined') {
        document.body.dataset.screen = 'game';
        for (const secId of ['home', 'map', 'game']) {
          const el = document.getElementById(secId);
          if (el) el.hidden = true;
        }
      }

      DialogueBox?.syncSocketsFromCompleted?.(global.CrystalApp?.state?.completed);
      if (typeof opts.afterSocketsSync === 'function') {
        opts.afterSocketsSync();
      }

      if (GameHUD) {
        if (opts.worldLabel !== undefined) {
          GameHUD.worldLabel = opts.worldLabel;
        }
        GameHUD.onRestart = () => {
          this.restartCurrentPhase();
        };
        GameHUD.onGoMap = () => {
          DialogueBox?.close?.();
          TutorialModal?.close?.();
          this.stopMusicAudio();
          this.enterJourneyMapWithIrisIn(false);
        };
        if (typeof opts.onMuteChange === 'function') {
          GameHUD.onMuteChange = opts.onMuteChange;
        }
        GameHUD.paused = false;
        GameHUD.settingsOpen = false;
        GameHUD.guideOpen = false;
        GameHUD.onUseAbility1 = () => this.triggerGhostHandHint();
        GameHUD.onUseAbility2 = () => this.triggerTimeRewind(this.phase === 'defeat_pause');
        if (typeof GameHUD.resetAbilityCharges === 'function') GameHUD.resetAbilityCharges();
        GameHUD.syncAudio?.();
      }
    },

    deactivateCanvas() {
      const E = getEngine();
      this.clearSceneTimers();
      this.stopMusicAudio();
      if (typeof this.onDeactivateCanvas === 'function') {
        this.onDeactivateCanvas();
      }
      this.phase = 'map_active';
      this.running = false;
      this._inLoop = false;
      this.activePointerId = null;
      if (this._rafId) {
        if (typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(this._rafId);
        }
        this._rafId = null;
      }
      if (E.IrisTransition) {
        E.IrisTransition.active = false;
        E.IrisTransition.onDone = null;
      }
      const mapSec = typeof document !== 'undefined' ? document.getElementById('map') : null;
      if (mapSec) mapSec.classList.remove('iris-entering');
      if (this.canvas) {
        this.canvas.hidden = true;
        if (this.canvas.style) {
          this.canvas.style.display = 'none';
          this.canvas.style.pointerEvents = 'none';
          this.canvas.style.background = 'transparent';
          this.canvas.style.boxShadow = 'none';
        }
        E.TextOverlay?.hide?.(this.canvas);
      }
    },

    scheduleSceneTimer(fn, delayMs) {
      if (!this._sceneTimers) this._sceneTimers = new Set();
      let id = null;
      id = setTimeout(() => {
        this._sceneTimers.delete(id);
        fn();
      }, delayMs);
      this._sceneTimers.add(id);
      return id;
    },

    clearSceneTimers() {
      if (!this._sceneTimers) return;
      for (const id of this._sceneTimers) {
        clearTimeout(id);
      }
      this._sceneTimers.clear();
    },

    stop() {
      this.clearSceneTimers();
      this.deactivateCanvas();
    },

    destroy() {
      this.stop();
    },

    startLoop() {
      if (!this.running) {
        this.running = true;
        this.lastNow = typeof performance !== 'undefined' ? performance.now() : 0;
        if (this._rafId && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(this._rafId);
        }
        this._rafId = requestAnimationFrame((now) => this.loop(now));
      }
    },

    loop(now) {
      this._rafId = null;
      if (!this.running) return;
      this._inLoop = true;
      const currentNow = typeof now === 'number' && Number.isFinite(now)
        ? now
        : (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const perf = global.CrystalPerformance;
      const perfStart = perf?.begin ? perf.begin(currentNow, true) : 0;
      try {
        const prevNow = typeof this.lastNow === 'number' && Number.isFinite(this.lastNow) ? this.lastNow : currentNow;
        const dt = Math.min(0.1, Math.max(0.001, (currentNow - prevNow) / 1000));
        this.lastNow = currentNow;
        this.update(dt);
        this.render();
      } catch (err) {
        console.error(`[${this.runtimeName || 'CrystalWorldRuntime'}.loop]`, err);
      } finally {
        if (perfStart) perf?.end?.(perfStart);
        this._inLoop = false;
        if (this.running) {
          this._rafId = requestAnimationFrame((n) => this.loop(n));
        }
      }
    },

    // =========================================================================
    // 3. AUDIO & JOURNEY MAP RETURN
    // =========================================================================
    playRegularBgm() {
      const E = getEngine();
      const GameHUD = E.GameHUD;
      const cfg = typeof this.getRegularBgmConfig === 'function' ? this.getRegularBgmConfig() : null;
      const src = cfg?.src;
      if (!src || !GameHUD) return;
      const loopStart = cfg.loopStart ?? 0.25;
      const loopEndOffset = cfg.loopEndOffset ?? 0.48;
      const fadeMs = cfg.fadeMs ?? 280;
      const fadeInMs = cfg.fadeInMs ?? 500;
      const startOffset = cfg.startOffset ?? loopStart;
      const minResumeTime = cfg.minResumeTime ?? 0;

      try {
        if (this.musicAudio) {
          try { this.musicAudio.pause(); } catch (_) {}
        }
        global.CrystalAudio?.stopAllMusic?.(this.regularAudio);
        global.CrystalMenuAudio?.pause?.();
        if (cfg.stopCave) {
          global.CaveChapter1?.stopMusicAudio?.();
        }
        if (!this.regularAudio || (cfg.matchSrc && this.regularAudio._src !== src)) {
          if (this.regularAudio && cfg.matchSrc) {
            try { this.regularAudio.pause(); } catch (_) {}
          }
          this.regularAudio = global.CrystalAudio?.acquireCachedAudio?.(src) || new Audio(src);
          this.regularAudio._src = src;
          this.regularAudio.loop = true;
          this.regularAudio.preload = 'auto';
          global.CrystalAudio?.setupSeamlessLoop?.(this.regularAudio, { loopStart, loopEndOffset, fadeMs });
        }
        if (!this.regularAudio._seamlessLoopConfig) {
          global.CrystalAudio?.setupSeamlessLoop?.(this.regularAudio, { loopStart, loopEndOffset, fadeMs });
        }
        const effMus = GameHUD.muted ? 0 : clamp(GameHUD.musicVol / 100, 0, 1);
        this.regularAudio.muted = GameHUD.muted || effMus <= 0;
        const needsStart = this.regularAudio.paused ||
          (minResumeTime > 0 && (!Number.isFinite(this.regularAudio.currentTime) || this.regularAudio.currentTime < minResumeTime));
        if (needsStart) {
          if (global.CrystalAudio?.fadeInTrack) {
            global.CrystalAudio.fadeInTrack(this.regularAudio, effMus, fadeInMs, startOffset);
          } else {
            if (startOffset > 0) {
              try { this.regularAudio.currentTime = startOffset; } catch (_) {}
            }
            this.regularAudio.volume = effMus;
          }
          if (!GameHUD.muted && effMus > 0) {
            this.regularAudio.play().catch(() => {});
          }
        } else {
          this.regularAudio._fadeTargetVol = effMus;
          if (!this.regularAudio._fadingIn && !this.regularAudio._loopFadingOut) {
            this.regularAudio.volume = effMus;
          }
        }
      } catch (_) {}
    },

    stopMusicAudio(opts = {}) {
      if (this.musicAudio) {
        try { this.musicAudio.pause(); } catch (_) {}
      }
      if (this.regularAudio) {
        try { this.regularAudio.pause(); } catch (_) {}
      }
      if (typeof this.onStopMusicAudio === 'function') {
        this.onStopMusicAudio(opts);
      }
    },

    enterJourneyMapWithIrisIn(worldCompleted = true) {
      const E = getEngine();
      const { GameHUD, DialogueBox, TutorialModal, ActorAnimator, IrisTransition, VictoryChoreography } = E;
      const wasInLoop = Boolean(this._inLoop);
      this.clearSceneTimers();
      global.CrystalApp?.clearToast?.();
      DialogueBox?.close?.();
      TutorialModal?.close?.();
      this.stopMusicAudio();
      global.CrystalAudio?.setBgmDucking?.(false);
      global.CrystalMenuAudio?.pause?.();
      if (GameHUD) {
        GameHUD.paused = false;
        GameHUD.settingsOpen = false;
        GameHUD.guideOpen = false;
        if (typeof GameHUD.resetAbilityCharges === 'function') GameHUD.resetAbilityCharges();
      }
      this.draggedPiece = null;
      this.dragStartPos = null;
      this.equationPointer = null;
      this.activePointerId = null;
      this.kbFocusId = null;
      this.kbFocusActive = false;
      this.kbSelectedPieceId = null;
      VictoryChoreography?.resetAnnouncement?.();
      this.clearTrembleStates();

      if (typeof this.onPrepareMapReturn === 'function') {
        this.onPrepareMapReturn(worldCompleted);
      }

      if (global.CrystalApp && typeof global.CrystalApp.goto === 'function') {
        global.CrystalApp.goto('map');
      } else if (typeof document !== 'undefined') {
        document.body.dataset.screen = 'map';
        const homeSec = document.getElementById('home');
        const gameSec = document.getElementById('game');
        const mapSec = document.getElementById('map');
        if (homeSec) homeSec.hidden = true;
        if (gameSec) gameSec.hidden = true;
        if (mapSec) mapSec.hidden = false;
      }

      ActorAnimator?.adaptMapFairyIcon?.();

      if (this.canvas) {
        this.phase = 'map_iris_in';
        this.phaseTime = 0;
        this.canvas.hidden = false;
        if (this.canvas.style) {
          this.canvas.style.display = 'block';
          this.canvas.style.background = 'transparent';
          this.canvas.style.boxShadow = 'none';
          this.canvas.style.pointerEvents = 'none';
        }
        this.fitCanvas(this.canvas);
        const mapSec = typeof document !== 'undefined' ? document.getElementById('map') : null;
        if (mapSec) mapSec.classList.add('iris-entering');
        IrisTransition?.start?.('in', 160, 90, 0.95, () => {
          if (mapSec) mapSec.classList.remove('iris-entering');
          this.deactivateCanvas();
        });
        if (wasInLoop) {
          this._inLoop = true;
        }
        if (!this.running || !wasInLoop) {
          this.running = true;
          this.lastNow = typeof performance !== 'undefined' ? performance.now() : 0;
          if (!wasInLoop) {
            if (this._rafId && typeof cancelAnimationFrame === 'function') {
              cancelAnimationFrame(this._rafId);
            }
            this._rafId = requestAnimationFrame((now) => this.loop(now));
          }
        }
      } else {
        this.phase = 'map_active';
      }
    },

    // =========================================================================
    // 4. EQUATION PHYSICS, COLLISION & ANNULMENT
    // =========================================================================
    getEquationRadius(eq, memberCountOrList) {
      if (memberCountOrList === undefined) {
        if (eq?.memberCount !== undefined && eq.memberCount > 0) {
          memberCountOrList = eq.memberCount;
        } else if (Array.isArray(this.pieces)) {
          const piecesInEq = this.pieces.filter((p) => !p.broken && p.value > 0 && p.inEquation === (eq?.shadow ? 'shadow' : 'pure')).length;
          memberCountOrList = piecesInEq || eq?.memberCount || 0;
        } else {
          memberCountOrList = eq?.memberCount || 0;
        }
      }
      return getDynamicEquationRadius(eq, memberCountOrList);
    },

    isInsideEquationAura(eq, x, y, allowReception = false) {
      if (!eq || eq.broken) return false;
      const testEq = allowReception ? { ...eq, expanded: true } : eq;
      const { rx, ry } = this.getEquationRadius(testEq);
      const dx = (x - eq.x) / rx;
      const dy = (y - eq.y) / ry;
      return dx * dx + dy * dy <= 1.08;
    },

    clearTrembleStates() {
      this.opalDrainTimer = 0;
      for (const p of (this.pieces || [])) p.trembling = false;
    },

    clampCrystalPos(x, y) {
      return {
        x: clamp(x, this.STAGE_MIN_X, this.STAGE_MAX_X),
        y: clamp(y, this.STAGE_MIN_Y, this.STAGE_MAX_Y)
      };
    },

    arePiecesEquivalent(purePiece, shadowPiece) {
      if (!purePiece || !shadowPiece) return false;
      if (purePiece.value !== shadowPiece.value) return false;
      const pShape = purePiece.shape || null;
      const sShape = shadowPiece.shape || null;
      if (pShape !== sShape) return false;
      if (sShape) {
        const pBorder = purePiece.borderType || purePiece.type || 'white';
        const sBorder = shadowPiece.borderType || shadowPiece.type || 'white';
        const pCore = purePiece.coreType || purePiece.type || 'white';
        const sCore = shadowPiece.coreType || shadowPiece.type || 'white';
        if (pBorder !== sBorder || pCore !== sCore) return false;
        if (sShape === 'pentagon') {
          if (shadowPiece.triBorder && (purePiece.triBorder || purePiece.upperType || pCore) !== shadowPiece.triBorder) return false;
          if (shadowPiece.triCore && (purePiece.triCore || purePiece.upperType || pCore) !== shadowPiece.triCore) return false;
          if (shadowPiece.trapBorder && (purePiece.trapBorder || pBorder) !== shadowPiece.trapBorder) return false;
          if (shadowPiece.trapCore && (purePiece.trapCore || purePiece.lowerType || pBorder) !== shadowPiece.trapCore) return false;
          if (shadowPiece.upperType && shadowPiece.lowerType) {
            const pUp = purePiece.upperType || pCore;
            const pLow = purePiece.lowerType || pBorder;
            if (pUp !== shadowPiece.upperType || pLow !== shadowPiece.lowerType) return false;
          }
        }
        return true;
      }
      return purePiece.type === shadowPiece.type;
    },

    isCompatibleShadowTarget(purePiece, candidate, px = purePiece.x, py = purePiece.y) {
      if (this.phase !== 'gameplay') return false;
      if (!purePiece || purePiece.shadow || purePiece.broken || purePiece.value <= 0 || purePiece.inMoldId || purePiece.inFraction) return false;
      if (!candidate || !candidate.shadow || candidate.broken || candidate.value <= 0 || candidate.inEquation) return false;
      if (
        purePiece.inEquation === 'pure' &&
        this.pureEquation &&
        !this.pureEquation.broken &&
        this.isInsideEquationAura(this.pureEquation, px, py, true)
      ) {
        return false;
      }
      return this.arePiecesEquivalent(purePiece, candidate);
    },

    findTouchingCompatibleShadow(purePiece, px = purePiece.x, py = purePiece.y) {
      if (!purePiece || purePiece.shadow || purePiece.broken || purePiece.value <= 0) return null;
      let best = null;
      let bestDist = this.ANNUL_CONTACT_DIST;
      for (let i = 0; i < this.pieces.length; i++) {
        const k = this.pieces[i];
        if (!this.isCompatibleShadowTarget(purePiece, k, px, py)) continue;
        const d = Math.hypot(px - k.x, py - k.y);
        if (d <= bestDist) {
          bestDist = d;
          best = k;
        }
      }
      return best;
    },

    triggerImmediateAnnulment(purePiece, shadowTarget) {
      const E = getEngine();
      const GameHUD = E.GameHUD;
      if (!purePiece || !shadowTarget || purePiece.broken || shadowTarget.broken) return false;
      this.commitActionSnapshot();

      purePiece.dragging = false;
      if (this.draggedPiece === purePiece) {
        this.draggedPiece = null;
        if ('dragStartPos' in this) this.dragStartPos = null;
      }

      const wasInPureEq = purePiece.inEquation === 'pure';
      purePiece.inEquation = null;
      if (typeof this.onBeforePieceAnnul === 'function') {
        this.onBeforePieceAnnul(purePiece);
      }
      if (this.pureEquation) {
        this.pureEquation.dropHover = false;
        this.pureEquation.removeHover = false;
        if (wasInPureEq && !this.pureEquation.broken) {
          this.layoutEquationPieces(this.pureEquation, 'pure');
        }
      }
      this.clearTrembleStates();

      purePiece.broken = true;
      shadowTarget.broken = true;
      GameHUD?.playSfx?.('shatter');
      GameHUD?.playSfx?.('reward');
      E.CanvasA11y?.announce?.(`Anulação realizada! ${this.describePieceForA11y(purePiece)} anulou o cristal sombrio.`, { speak: true });
      const shardSet = typeof this.resolveShardSet === 'function'
        ? this.resolveShardSet(purePiece)
        : (purePiece.type === 'rose' ? 'rose' : (purePiece.type === 'opal' ? 'opal' : 'pure'));
      this.spawnShatter(shadowTarget.x, shadowTarget.y, shardSet, 12);
      this.spawnShatter(shadowTarget.x, shadowTarget.y, 'shadow', 12);

      this.checkIfAllStepTargetsCleared(shadowTarget.x, shadowTarget.y);
      if (this.phase === 'gameplay') {
        this.checkEquationSolved();
        this.triggerDefeatIfImpossible();
      }
      return true;
    },

    moveDraggedPieceWithCollision(piece, rawX, rawY) {
      if (!piece || piece.broken || piece.value <= 0) return { annulled: false };

      const clampedTarget = this.clampCrystalPos(rawX, rawY);
      let curX = clamp(piece.x, this.STAGE_MIN_X, this.STAGE_MAX_X);
      let curY = clamp(piece.y, this.STAGE_MIN_Y, this.STAGE_MAX_Y);

      const initialHit = this.findTouchingCompatibleShadow(piece, curX, curY);
      if (initialHit) {
        piece.x = curX;
        piece.y = curY;
        this.triggerImmediateAnnulment(piece, initialHit);
        return { annulled: true };
      }

      const totalDx = clampedTarget.x - curX;
      const totalDy = clampedTarget.y - curY;
      const totalDist = Math.hypot(totalDx, totalDy);
      if (totalDist < 1e-4) {
        piece.x = curX;
        piece.y = curY;
        return { annulled: false };
      }

      const minD = this.SOLID_MIN_DIST;
      const steps = Math.max(1, Math.ceil(totalDist / 1.25));
      const stepDx = totalDx / steps;
      const stepDy = totalDy / steps;

      const getEffMinD = (other) => {
        if (typeof this.getEffectiveSolidDist === 'function') {
          return this.getEffectiveSolidDist(piece, other, minD);
        }
        return minD;
      };

      const shouldSkipOther = (other, nx, ny) => {
        if (
          other === piece ||
          other.broken ||
          other.value <= 0 ||
          other.inFraction ||
          other.inMoldId ||
          this.isCompatibleShadowTarget(piece, other, nx, ny)
        ) {
          return true;
        }
        return false;
      };

      for (let s = 0; s < steps; s++) {
        let nx = clamp(curX + stepDx, this.STAGE_MIN_X, this.STAGE_MAX_X);
        let ny = clamp(curY + stepDy, this.STAGE_MIN_Y, this.STAGE_MAX_Y);

        const shadowHit = this.findTouchingCompatibleShadow(piece, nx, ny);
        if (shadowHit) {
          piece.x = nx;
          piece.y = ny;
          this.triggerImmediateAnnulment(piece, shadowHit);
          return { annulled: true };
        }

        let blockedDead = false;
        for (let iter = 0; iter < 6; iter++) {
          let anyOverlap = false;
          for (let i = 0; i < this.pieces.length; i++) {
            const other = this.pieces[i];
            if (shouldSkipOther(other, nx, ny)) continue;
            const effMinD = getEffMinD(other);
            const dx = nx - other.x;
            const dy = ny - other.y;
            const d = Math.hypot(dx, dy);
            if (d < effMinD) {
              anyOverlap = true;
              let ux, uy;
              if (d > 1e-4) {
                ux = dx / d;
                uy = dy / d;
              } else {
                const fdx = curX - other.x;
                const fdy = curY - other.y;
                const fd = Math.hypot(fdx, fdy);
                ux = fd > 1e-4 ? fdx / fd : 1;
                uy = fd > 1e-4 ? fdy / fd : 0;
              }

              if (iter === 0) {
                const mvX = nx - curX;
                const mvY = ny - curY;
                const vn = mvX * ux + mvY * uy;
                if (vn < 0) {
                  const vtX = mvX - vn * ux;
                  const vtY = mvY - vn * uy;
                  if (Math.hypot(vtX, vtY) <= Math.abs(vn) * 0.25) {
                    const od = Math.hypot(curX - other.x, curY - other.y);
                    if (od <= effMinD + 0.05) {
                      blockedDead = true;
                      break;
                    }
                  }
                }
              }

              nx = other.x + ux * effMinD;
              ny = other.y + uy * effMinD;
            }
          }
          nx = clamp(nx, this.STAGE_MIN_X, this.STAGE_MAX_X);
          ny = clamp(ny, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
          if (blockedDead || !anyOverlap) break;
        }

        if (blockedDead) break;

        let valid = true;
        for (let i = 0; i < this.pieces.length; i++) {
          const other = this.pieces[i];
          if (shouldSkipOther(other, nx, ny)) continue;
          const effMinD = getEffMinD(other);
          if (Math.hypot(nx - other.x, ny - other.y) < effMinD - 0.04) {
            valid = false;
            break;
          }
        }
        if (!valid) break;

        curX = nx;
        curY = ny;
        piece.x = curX;
        piece.y = curY;

        if (typeof this.onPieceDragStep === 'function') {
          const stepRes = this.onPieceDragStep(piece, curX, curY);
          curX = piece.x;
          curY = piece.y;
          if (stepRes && stepRes.abortDrag) {
            return { annulled: true };
          }
        }

        const postHit = this.findTouchingCompatibleShadow(piece, curX, curY);
        if (postHit) {
          piece.x = curX;
          piece.y = curY;
          this.triggerImmediateAnnulment(piece, postHit);
          return { annulled: true };
        }
      }

      piece.x = curX;
      piece.y = curY;
      return { annulled: false };
    },

    moveEquationWithCollision(rawEqX, rawEqY) {
      const eq = this.pureEquation;
      if (!eq || eq.broken) return;
      const members = this.pieces.filter((p) => !p.broken && p.value > 0 && p.inEquation === 'pure');
      const spacing = eq.expanded ? 24 : 18;
      const halfSpan = members.length > 1 ? ((members.length - 1) * spacing) * 0.5 : 0;
      const minEqX = Math.max(44, this.STAGE_MIN_X + halfSpan);
      const maxEqX = Math.min(W - 44, this.STAGE_MAX_X - halfSpan);
      const targetX = clamp(rawEqX, minEqX, maxEqX);
      const targetY = clamp(rawEqY, this.STAGE_MIN_Y, this.STAGE_MAX_Y);

      const totalDx = targetX - eq.x;
      const totalDy = targetY - eq.y;
      const totalDist = Math.hypot(totalDx, totalDy);
      if (totalDist < 1e-4) return;

      const minD = this.SOLID_MIN_DIST;
      const others = this.pieces.filter((p) => !p.broken && p.value > 0 && p.inEquation !== 'pure');
      const canShiftBy = (dx, dy) => {
        for (let m = 0; m < members.length; m++) {
          const mx = members[m].x + dx;
          const my = members[m].y + dy;
          if (mx < this.STAGE_MIN_X || mx > this.STAGE_MAX_X || my < this.STAGE_MIN_Y || my > this.STAGE_MAX_Y) {
            return false;
          }
          for (let o = 0; o < others.length; o++) {
            if (Math.hypot(mx - others[o].x, my - others[o].y) < minD - 0.04) {
              return false;
            }
          }
        }
        return true;
      };

      const steps = Math.max(1, Math.ceil(totalDist / 1.5));
      const sdx = totalDx / steps;
      const sdy = totalDy / steps;
      for (let s = 0; s < steps; s++) {
        let ax = 0, ay = 0;
        if (canShiftBy(sdx, sdy)) { ax = sdx; ay = sdy; }
        else if (Math.abs(sdx) > 1e-4 && canShiftBy(sdx, 0)) ax = sdx;
        else if (Math.abs(sdy) > 1e-4 && canShiftBy(0, sdy)) ay = sdy;
        else break;
        eq.x += ax;
        eq.y += ay;
        for (let m = 0; m < members.length; m++) {
          members[m].x += ax;
          members[m].y += ay;
        }
      }
    },

    resolveFreeCrystalCollisions() {
      const minD = this.SOLID_MIN_DIST;
      for (let iter = 0; iter < 6; iter++) {
        for (let i = 0; i < this.pieces.length; i++) {
          const p = this.pieces[i];
          if (p.broken || p.value <= 0 || p.shadow || p.inEquation || p.inFraction || p.inMoldId) continue;
          p.x = clamp(p.x, this.STAGE_MIN_X, this.STAGE_MAX_X);
          p.y = clamp(p.y, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
          for (let j = 0; j < this.pieces.length; j++) {
            if (i === j) continue;
            const o = this.pieces[j];
            if (o.broken || o.value <= 0 || o.inMoldId) continue;
            const dx = p.x - o.x;
            const dy = p.y - o.y;
            const d = Math.hypot(dx, dy);
            if (d < minD) {
              const ux = d > 1e-4 ? dx / d : 0;
              const uy = d > 1e-4 ? dy / d : -1;
              if (!o.shadow && !o.inEquation && !o.inFraction && !o.inMoldId) {
                const push = (minD - d) * 0.5;
                p.x = clamp(p.x + ux * push, this.STAGE_MIN_X, this.STAGE_MAX_X);
                p.y = clamp(p.y + uy * push, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
                o.x = clamp(o.x - ux * push, this.STAGE_MIN_X, this.STAGE_MAX_X);
                o.y = clamp(o.y - uy * push, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
              } else {
                p.x = clamp(o.x + ux * minD, this.STAGE_MIN_X, this.STAGE_MAX_X);
                p.y = clamp(o.y + uy * minD, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
              }
            }
          }
        }
      }
    },

    layoutEquationPieces(eq, tag) {
      if (!eq || eq.broken) return;
      const members = this.pieces.filter((p) => !p.broken && p.value > 0 && p.inEquation === tag);
      eq.memberCount = members.length;
      const spacing = eq.expanded ? 24 : 18;
      const halfSpan = members.length > 1 ? ((members.length - 1) * spacing) * 0.5 : 0;
      if (this.phase !== 'equation_magnetic') {
        eq.x = clamp(eq.x, this.STAGE_MIN_X + halfSpan, this.STAGE_MAX_X - halfSpan);
        eq.y = clamp(eq.y, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
      }
      const startX = eq.x - halfSpan;
      members.forEach((m, idx) => {
        m.x = R(startX + idx * spacing);
        m.y = R(eq.y);
      });
      if (this.phase === 'gameplay') {
        this.resolveFreeCrystalCollisions();
      }
    },

    // =========================================================================
    // 5. CRYSTAL FX, OPAL PROXIMITY, CLEAR & DEFEAT
    // =========================================================================
    spawnShadowSmokePuff(x, y) {
      const E = getEngine();
      if (!Array.isArray(this.shadowSmokePuffs)) this.shadowSmokePuffs = [];
      if (typeof E.ActorAnimator?.spawnShadowSmokePuff === 'function') {
        E.ActorAnimator.spawnShadowSmokePuff(this.shadowSmokePuffs, x, y, this.t);
      }
    },

    triggerShadowCrystalBlocked(piece) {
      const E = getEngine();
      if (!piece) return;
      piece.rejectUntil = this.t + 0.36;
      this.spawnShadowSmokePuff(piece.x, piece.y);
      E.GameHUD?.playSfx?.('shadowBlocked');
      E.CanvasA11y?.announce?.('Cristal sombrio preso pelas sombras. Aproxime um cristal puro equivalente para anular.', { speak: true });
    },

    spawnShatter(cx, cy, setKey = 'pure', count = 12) {
      const rnd = mulberry(R(cx * 31 + cy * 17 + (this.t || 0) * 100));
      for (let i = 0; i < count; i++) {
        const a = rnd() * Math.PI * 2;
        const sp = 42 + rnd() * 65;
        this.shards.push({
          t0: this.t,
          x0: cx,
          y0: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 46,
          floorY: 138 + Math.floor(rnd() * 4),
          set: setKey,
          v: i & 3
        });
      }
      if (this.shards.length > 96) {
        this.shards.splice(0, this.shards.length - 96);
      }
    },

    updateOpalProximity(dt) {
      const E = getEngine();
      const { GameHUD, TutorialModal, DialogueBox } = E;
      if (this.phase !== 'gameplay' || TutorialModal?.isOpen || DialogueBox?.isOpen || this.disableOpalDrain) {
        if (this.disableOpalDrain) this.clearTrembleStates();
        return;
      }

      if (typeof this.canRunOpalProximity === 'function' && !this.canRunOpalProximity()) {
        this.clearTrembleStates();
        return;
      }

      for (const p of this.pieces) p.trembling = false;

      const canManipulate = (p) => {
        if (!p || p.broken || p.shadow || p.shape || p.inMoldId || p.value <= 0) return false;
        if (p.inEquation === 'pure' && (!this.pureEquation || !this.pureEquation.expanded)) return false;
        return true;
      };

      const minTargetValue = typeof this.getOpalMinTargetValue === 'function' ? this.getOpalMinTargetValue() : 1;
      const opals = this.pieces.filter((p) => canManipulate(p) && p.type === 'opal');
      const targets = this.pieces.filter((p) => canManipulate(p) && p.type !== 'opal' && p.value >= minTargetValue);

      let activeOpal = null;
      let activeTarget = null;
      let bestDist = 26;

      for (const op of opals) {
        for (const tg of targets) {
          if (!op.dragging && !tg.dragging) continue;
          const d = Math.hypot(op.x - tg.x, op.y - tg.y);
          if (d <= bestDist) {
            bestDist = d;
            activeOpal = op;
            activeTarget = tg;
          }
        }
      }

      if (!activeOpal || !activeTarget) {
        this.opalDrainTimer = 0;
        return;
      }

      activeOpal.trembling = true;
      activeTarget.trembling = true;
      GameHUD?.playSfx?.('opalPulse');
      this.opalDrainTimer += dt;

      if (this.opalDrainTimer >= this.opalStepInterval) {
        this.opalDrainTimer -= this.opalStepInterval;
        this.commitActionSnapshot();
        this._gestureSnapshot = null;
        this._gestureCommitted = false;
        activeTarget.value -= 1;
        activeOpal.value -= 1;
        activeTarget.lastValChangeAt = this.t;
        activeOpal.lastValChangeAt = this.t;
        GameHUD?.playSfx?.('opalSubtract');

        this.spawnShatter(
          (activeOpal.x + activeTarget.x) * 0.5,
          (activeOpal.y + activeTarget.y) * 0.5,
          'opal',
          6
        );

        const hadTargetFrac = Boolean(activeTarget.inFraction);
        const hadOpalFrac = Boolean(activeOpal.inFraction);
        if (activeTarget.value <= 0) {
          if (activeTarget.inFraction && typeof this.onBeforePieceAnnul === 'function') {
            this.onBeforePieceAnnul(activeTarget);
          }
          activeTarget.broken = true;
          activeTarget.dragging = false;
          if (this.draggedPiece === activeTarget) this.draggedPiece = null;
        }
        if (activeOpal.value <= 0) {
          if (activeOpal.inFraction && typeof this.onBeforePieceAnnul === 'function') {
            this.onBeforePieceAnnul(activeOpal);
          }
          activeOpal.broken = true;
          activeOpal.dragging = false;
          if (this.draggedPiece === activeOpal) this.draggedPiece = null;
        }
        if (activeTarget.broken || activeOpal.broken) {
          GameHUD?.playSfx?.('shatter');
          this.clearTrembleStates();
        }
        if (typeof this.onAfterOpalStep === 'function') {
          this.onAfterOpalStep(hadTargetFrac || hadOpalFrac, activeTarget, activeOpal);
        }

        const tryAnnulAfterDrain = (piece) => {
          if (!piece || piece.broken || piece.value <= 0) return false;
          const hit = this.findTouchingCompatibleShadow(piece, piece.x, piece.y);
          if (!hit) return false;
          const prevCommitting = this._committingAction;
          this._committingAction = true;
          try {
            this.triggerImmediateAnnulment(piece, hit);
          } finally {
            this._committingAction = prevCommitting;
          }
          return true;
        };

        if (tryAnnulAfterDrain(activeTarget) || tryAnnulAfterDrain(activeOpal)) {
          return;
        }
        this.checkEquationSolved();
        this.triggerDefeatIfImpossible();
      }
    },

    checkIfAllStepTargetsCleared(originX, originY) {
      const remainingShadows = this.pieces.some((k) => k.shadow && !k.broken);
      const remainingShadowEq = this.shadowEquation && !this.shadowEquation.broken;
      if (!remainingShadows && !remainingShadowEq) {
        this.onStepCleared(originX, originY);
      }
    },

    checkEquationSolved() {
      const E = getEngine();
      if (this.phase !== 'gameplay' || !this.pureEquation || !this.shadowEquation) return;
      if (this.pureEquation.broken || this.shadowEquation.broken) return;

      const pureMembers = this.pieces.filter((p) => !p.broken && !p.shadow && p.value > 0 && p.inEquation === 'pure');
      const shadowMembers = this.pieces.filter((p) => !p.broken && p.shadow && p.value > 0 && p.inEquation === 'shadow');
      if (pureMembers.length !== shadowMembers.length || shadowMembers.length === 0) return;

      const pool = pureMembers.slice();
      for (const sm of shadowMembers) {
        const idx = pool.findIndex((pm) => this.arePiecesEquivalent(pm, sm));
        if (idx < 0) return;
        pool.splice(idx, 1);
      }

      this.pureEquation.expanded = false;
      this.layoutEquationPieces(this.pureEquation, 'pure');
      this.layoutEquationPieces(this.shadowEquation, 'shadow');
      E.GameHUD?.playSfx?.('equationMagnetic');
      E.CanvasA11y?.announce?.('Equações correspondentes! Anulação em sequência iniciada.', { speak: true });

      this.phase = 'equation_magnetic';
      this.phaseTime = 0;
      this.magneticAnim = {
        pStartX: this.pureEquation.x,
        pStartY: this.pureEquation.y,
        sStartX: this.shadowEquation.x,
        sStartY: this.shadowEquation.y,
        midX: R((this.pureEquation.x + this.shadowEquation.x) * 0.5),
        midY: R((this.pureEquation.y + this.shadowEquation.y) * 0.5)
      };
    },

    triggerDefeatIfImpossible() {
      const E = getEngine();
      const GameHUD = E.GameHUD;
      if (this.phase !== 'gameplay') return;
      const remainingShadows = this.pieces.some((k) => k.shadow && !k.broken && k.value > 0);
      if (!remainingShadows) return;

      if (!this.isStepStillSolvable()) {
        if (this.draggedPiece) {
          this.draggedPiece.dragging = false;
          this.draggedPiece = null;
        }
        if ('dragStartPos' in this) this.dragStartPos = null;
        this.equationPointer = null;
        if (this.pureEquation) {
          this.pureEquation.dropHover = false;
          this.pureEquation.removeHover = false;
        }
        this.clearTrembleStates();
        GameHUD?.playSfx?.('error');
        E.CanvasA11y?.announce?.('Equilíbrio perdido. Os cristais restantes não formam o valor exigido.', { speak: true });
        this.deadEndAutoRewindPending = Boolean(
          this.actionHistory &&
          this.actionHistory.length > 0 &&
          typeof GameHUD?.canUseAbility === 'function' &&
          GameHUD.canUseAbility(2)
        );
        this.phase = 'defeat_pause';
        this.phaseTime = 0;
      }
    },

    onStepCleared(originX, originY) {
      const E = getEngine();
      this.targetObstacleDecay = this.currentStep / this.totalSteps;
      const fxPos = typeof this.getStepClearEffectConfig === 'function'
        ? this.getStepClearEffectConfig()
        : { x: 260, y: 110 };
      this.spawnShatter(fxPos.x, fxPos.y, 'rock', 14);

      if (this.currentStep < this.totalSteps) {
        this.phase = 'next_step_pause';
        this.phaseTime = 0;
      } else if (typeof this.onFinalStepCleared === 'function') {
        this.onFinalStepCleared(originX, originY);
      } else {
        this.waveOrigin = { x: originX, y: originY };
        this.waveActive = true;
        this.waveRadius = 1;
        this.phase = 'step_resolving';
        this.phaseTime = 0;
        this.protag.state = 'celebrate';
        E.GameHUD?.playSfx?.('victoryFanfare');
      }
    },

    // =========================================================================
    // 6. UNDO (TIME REWIND) & GHOST HAND HINT
    // =========================================================================
    captureStepSnapshot() {
      const cloneFn = typeof this.clonePieceState === 'function'
        ? (p) => this.clonePieceState(p)
        : (p) => ({
            id: p.id,
            type: p.type,
            value: p.value,
            shadow: Boolean(p.shadow),
            broken: Boolean(p.broken),
            inEquation: p.inEquation || null,
            x: p.x,
            y: p.y
          });

      const base = {
        pieces: (this.pieces || []).map(cloneFn),
        pureEquation: this.pureEquation ? { ...this.pureEquation } : null,
        shadowEquation: this.shadowEquation ? { ...this.shadowEquation } : null
      };
      if (typeof this.captureExtraSnapshot === 'function') {
        Object.assign(base, this.captureExtraSnapshot());
      }
      return base;
    },

    commitActionSnapshot(snap = null) {
      if (this._committingAction) return;
      const entry = snap || this._gestureSnapshot || this.captureStepSnapshot();
      if (!entry) return;
      if (!this.actionHistory) this.actionHistory = [];
      this.actionHistory.push(entry);
      if (this.actionHistory.length > 24) {
        this.actionHistory.shift();
      }
      this._gestureCommitted = true;
    },

    restoreStepSnapshot(snap, isAutoDeadEnd = false) {
      const E = getEngine();
      if (!snap) return false;
      const visType = (p) => (p.type === 'opal' ? 'opal' : (p.shadow ? 'shadow' : (p.type === 'white' ? 'pure' : p.type)));
      const curById = new Map((this.pieces || []).map((p) => [p.id, p]));
      const trails = [];
      for (const sp of snap.pieces) {
        if (sp.broken || sp.shadow) continue;
        const cur = curById.get(sp.id);
        if (cur && (cur.broken || Math.hypot((cur.x || 0) - sp.x, (cur.y || 0) - sp.y) >= 4 || cur.value !== sp.value || cur.shape !== sp.shape)) {
          trails.push({
            fromX: cur.x ?? sp.x,
            fromY: cur.y ?? sp.y,
            toX: sp.x,
            toY: sp.y,
            pieceType: visType(sp),
            pieceValue: sp.value
          });
        }
      }

      const cloneFn = typeof this.clonePieceState === 'function'
        ? (p) => this.clonePieceState(p)
        : (p) => ({ ...p });
      this.pieces = (snap.pieces || []).map((p) => ({
        ...cloneFn(p),
        dragging: false,
        trembling: false
      }));
      this.pureEquation = snap.pureEquation ? { ...snap.pureEquation, dropHover: false, removeHover: false } : null;
      this.shadowEquation = snap.shadowEquation ? { ...snap.shadowEquation } : null;
      if (typeof this.restoreExtraSnapshot === 'function') {
        this.restoreExtraSnapshot(snap);
      }

      if ('selectedPiece' in this) this.selectedPiece = null;
      this.draggedPiece = null;
      if ('dragStartPos' in this) this.dragStartPos = null;
      this.equationPointer = null;
      this.activePointerId = null;
      this.kbFocusId = null;
      this.kbFocusActive = false;
      this.kbSelectedPieceId = null;
      if ('_lastCloudThoughtStage' in this) this._lastCloudThoughtStage = -1;
      if ('_lastGuardianThoughtKey' in this) this._lastGuardianThoughtKey = '';
      E.VictoryChoreography?.resetAnnouncement?.();
      this.magneticAnim = null;
      this.equationShockEffect = null;
      this.ghostHandAnim = null;
      this.opalDrainTimer = 0;
      this._gestureSnapshot = null;
      this._gestureCommitted = false;
      this.deadEndAutoRewindPending = false;
      this.clearTrembleStates();

      this.phase = 'gameplay';
      this.phaseTime = 0;
      this.protag.state = 'idle';
      this.rewindAnim = {
        t: 0,
        duration: 0.75,
        isAutoDeadEnd: Boolean(isAutoDeadEnd),
        label: isAutoDeadEnd ? 'BECO SEM SAÍDA DESFEITO!' : 'VOLTANDO NO TEMPO!',
        trails
      };
      this.spawnShatter(160, 96, this.rewindShatterSet || 'pure', 10);
      return true;
    },

    triggerTimeRewind(isAutoDeadEnd = false) {
      const E = getEngine();
      const { GameHUD, TutorialModal, DialogueBox } = E;
      const canRunAuto = Boolean(isAutoDeadEnd) && this.phase === 'defeat_pause';
      if (this.phase !== 'gameplay' && !canRunAuto) return false;
      if (TutorialModal?.isOpen || DialogueBox?.isOpen) return false;
      if (typeof this.isMinigameOverlayActive === 'function' && this.isMinigameOverlayActive()) return false;
      if (!this.actionHistory || this.actionHistory.length === 0) return false;

      const prevSnap = this.actionHistory.pop();
      this.restoreStepSnapshot(prevSnap, canRunAuto);
      GameHUD?.playSfx?.('timeRewind');
      return true;
    },

    triggerGhostHandHint() {
      const E = getEngine();
      const { GameHUD, TutorialModal, DialogueBox } = E;
      if (this.phase !== 'gameplay' || TutorialModal?.isOpen || DialogueBox?.isOpen) return false;
      if (typeof this.isMinigameOverlayActive === 'function' && this.isMinigameOverlayActive()) return false;
      const step = this.computeNextGhostStep();
      if (!step) return false;
      this.ghostHandAnim = {
        ...step,
        t: 0,
        duration: step.kind === 'tap' ? 1.8 : 2.2
      };
      GameHUD?.playSfx?.('Select');
      return true;
    },

    // =========================================================================
    // 7. ACCESSIBILITY & KEYBOARD NAVIGATION
    // =========================================================================
    describePieceForA11y(p) {
      if (!p) return '';
      const base = p.shape
        ? (SHAPE_LABELS[p.shape] || p.shape)
        : (TYPE_LABELS[p.type] || 'Cristal');
      const side = p.shadow ? ' Sombrio' : '';
      const val = p.value === 1 ? '1 unidade' : `${p.value} unidades`;
      const ctxInfo = p.inEquation
        ? ', dentro da equação'
        : (p.inFraction === 'top' ? ', no topo da fração' : (p.inFraction === 'bottom' ? ', na base da fração' : ''));
      return `${base}${side}, ${val}${ctxInfo}`;
    },

    getFocusedTarget() {
      const targets = this.getKeyboardTargets();
      if (!targets.length) return null;
      return targets.find((t) => t.id === this.kbFocusId) || targets[0];
    },

    moveKeyboardFocus(dirOrDelta) {
      const E = getEngine();
      const targets = this.getKeyboardTargets();
      if (!targets.length) return null;
      this.kbFocusActive = true;
      let curIdx = targets.findIndex((t) => t.id === this.kbFocusId);
      if (curIdx < 0) curIdx = 0;
      let nextTarget = targets[curIdx];

      if (typeof dirOrDelta === 'number') {
        nextTarget = targets[(curIdx + dirOrDelta + targets.length) % targets.length];
      } else {
        const cur = targets[curIdx];
        const vec = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dirOrDelta];
        if (vec) {
          let best = null;
          let bestScore = Infinity;
          for (const cand of targets) {
            if (cand.id === cur.id) continue;
            const dx = cand.x - cur.x;
            const dy = cand.y - cur.y;
            const proj = dx * vec[0] + dy * vec[1];
            if (proj <= 2) continue;
            const perp = Math.abs(dx * vec[1] - dy * vec[0]);
            const score = proj + perp * 1.8;
            if (score < bestScore) {
              bestScore = score;
              best = cand;
            }
          }
          nextTarget = best || targets[(curIdx + (dirOrDelta === 'left' || dirOrDelta === 'up' ? -1 : 1) + targets.length) % targets.length];
        }
      }
      this.kbFocusId = nextTarget.id;
      E.GameHUD?.playSfx?.('click');
      E.CanvasA11y?.announce?.(nextTarget.label, { speak: true });
      return nextTarget;
    },

    handleKeyboardConnect() {
      const E = getEngine();
      const GameHUD = E.GameHUD;
      if (this.phase !== 'gameplay') return false;
      if (!this.pureEquation || this.pureEquation.broken) {
        E.CanvasA11y?.announce?.('Não há Equação Cristalina ativa nesta etapa.', { speak: true });
        return false;
      }
      const sel = this.kbSelectedPieceId
        ? this.pieces.find((p) => p.id === this.kbSelectedPieceId && !p.broken && !p.shadow && p.value > 0)
        : null;
      const focused = this.getFocusedTarget();
      const piece = sel || (focused?.kind === 'pure_piece' ? focused.ref : null);
      if (piece) {
        this.commitActionSnapshot();
        if (piece.inEquation === 'pure') {
          piece.inEquation = null;
          piece.x = clamp(this.pureEquation.x - 42, this.STAGE_MIN_X, this.STAGE_MAX_X);
          piece.y = clamp(this.pureEquation.y + 30, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
          GameHUD?.playSfx?.('equationRemove');
          this.layoutEquationPieces(this.pureEquation, 'pure');
          E.CanvasA11y?.announce?.(`${this.describePieceForA11y(piece)} desconectado da equação.`, { speak: true });
        } else {
          if (typeof this.onBeforeKeyboardConnectPiece === 'function') {
            this.onBeforeKeyboardConnectPiece(piece);
          }
          piece.inEquation = 'pure';
          GameHUD?.playSfx?.('equationInsert');
          this.layoutEquationPieces(this.pureEquation, 'pure');
          E.CanvasA11y?.announce?.(`${this.describePieceForA11y(piece)} conectado à equação.`, { speak: true });
        }
        this.kbSelectedPieceId = null;
        if ('selectedPiece' in this) this.selectedPiece = null;
        this.checkEquationSolved();
        this.triggerDefeatIfImpossible();
        return true;
      }
      this.commitActionSnapshot();
      this.pureEquation.expanded = !this.pureEquation.expanded;
      GameHUD?.playSfx?.(this.pureEquation.expanded ? 'equationExpand' : 'equationCollapse');
      this.layoutEquationPieces(this.pureEquation, 'pure');
      E.CanvasA11y?.announce?.(`Equação Cristalina ${this.pureEquation.expanded ? 'aberta' : 'fechada'}.`, { speak: true });
      return true;
    },

    handleKeyAction(e) {
      if (!e) return false;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return false;
      const hookInput = this.runStageHookUntilHandled('onStageInput', 'keydown', e);
      if (hookInput.handled) return Boolean(hookInput.result !== false);

      if (typeof this.onWorldKeyActionBefore === 'function') {
        const beforeRes = this.onWorldKeyActionBefore(e);
        if (beforeRes && beforeRes.handled) return Boolean(beforeRes.result);
      }

      const E = getEngine();
      const { GameHUD, DialogueBox, TutorialModal } = E;
      const key = e.key || '';
      const code = e.code || '';

      if (key === 'Escape') {
        if (GameHUD?.settingsOpen || GameHUD?.guideOpen) {
          GameHUD.settingsOpen = false;
          GameHUD.guideOpen = false;
          E.CrystalNarrator?.stop?.();
          GameHUD?.playSfx?.('click');
          e.preventDefault?.();
          return true;
        }
        if (this.kbSelectedPieceId) {
          this.kbSelectedPieceId = null;
          if ('selectedPiece' in this) this.selectedPiece = null;
          GameHUD?.playSfx?.('click');
          E.CanvasA11y?.announce?.('Seleção cancelada.', { speak: true });
          e.preventDefault?.();
          return true;
        }
      }

      if (key === 'r' || key === 'R') {
        if (this.isActiveGame()) {
          e.preventDefault?.();
          this.restartCurrentPhase();
          return true;
        }
      }

      if (key === 'd' || key === 'D' || (key === '1' && this.phase === 'gameplay')) {
        if (this.phase === 'gameplay' && !GameHUD?.isSpecialOrModalActive?.(false)) {
          e.preventDefault?.();
          GameHUD?.useAbility?.('vision');
          return true;
        }
      }

      if (key === '2' && this.phase === 'gameplay') {
        if (!GameHUD?.isSpecialOrModalActive?.(false)) {
          e.preventDefault?.();
          GameHUD?.useAbility?.('rewind');
          return true;
        }
      }

      if ((key === 'c' || key === 'C') && this.phase === 'gameplay') {
        if (!GameHUD?.isSpecialOrModalActive?.(false)) {
          e.preventDefault?.();
          return this.handleKeyboardConnect();
        }
      }

      if ((key === 'q' || key === 'Q') && this.phase === 'gameplay') {
        if (typeof this.handleKeyboardSplit === 'function') {
          if (!GameHUD?.isSpecialOrModalActive?.(false)) {
            e.preventDefault?.();
            return this.handleKeyboardSplit();
          }
        } else if (this.kbSelectedPieceId) {
          e.preventDefault?.();
          this.kbSelectedPieceId = null;
          GameHUD?.playSfx?.('click');
          E.CanvasA11y?.announce?.('Seleção cancelada.', { speak: true });
          return true;
        }
      }

      const allowNav = typeof this.canAllowKeyboardNav === 'function'
        ? this.canAllowKeyboardNav()
        : (this.phase === 'gameplay' && !GameHUD?.isSpecialOrModalActive?.(false) && !DialogueBox?.isOpen && !TutorialModal?.isOpen);

      if (allowNav) {
        if (key === 'Tab' || code === 'Tab') {
          e.preventDefault?.();
          this.moveKeyboardFocus(e.shiftKey ? -1 : 1);
          return true;
        }
        if (key === 'ArrowRight' || code === 'ArrowRight') { e.preventDefault?.(); this.moveKeyboardFocus('right'); return true; }
        if (key === 'ArrowLeft' || code === 'ArrowLeft') { e.preventDefault?.(); this.moveKeyboardFocus('left'); return true; }
        if (key === 'ArrowUp' || code === 'ArrowUp') { e.preventDefault?.(); this.moveKeyboardFocus('up'); return true; }
        if (key === 'ArrowDown' || code === 'ArrowDown') { e.preventDefault?.(); this.moveKeyboardFocus('down'); return true; }
      }

      if (code === 'Space' || key === ' ' || code === 'Enter' || key === 'Enter') {
        if (GameHUD?.guideIntroActive) {
          e.preventDefault?.();
          GameHUD?.playSfx?.('tutorialClose');
          GameHUD?.dismissGuideIntro?.(false);
          return true;
        }
        if (DialogueBox?.isOpen) {
          e.preventDefault?.();
          GameHUD?.playSfx?.('click');
          DialogueBox?.advance?.();
          return true;
        }
        if (TutorialModal?.isOpen) {
          e.preventDefault?.();
          if (typeof TutorialModal.isPageLocked === 'function' && TutorialModal.isPageLocked()) return false;
          TutorialModal?.nextStep?.();
          return true;
        }
        if (this.phase === 'celebrate_complete' || this.phase === 'world_celebrate_complete') {
          e.preventDefault?.();
          GameHUD?.playSfx?.('click');
          if (typeof this.onAdvanceCompletionOverlay === 'function') {
            this.onAdvanceCompletionOverlay();
          }
          return true;
        }
        if (allowNav) {
          e.preventDefault?.();
          return this.activateKeyboardTarget();
        }
      }
      return false;
    },

    // =========================================================================
    // 8. SHARED BACKGROUND, SHARDS & OVERLAY RENDERING
    // =========================================================================
    resolveBgMode() {
      if (this.phase === 'musical_part1_shadows') {
        return this.musicalDarkBgMode || 'cinematic';
      }
      if (typeof this.isWorldBrightPhase === 'function' && this.isWorldBrightPhase()) {
        return 'lit';
      }
      if (!this.waveActive || this.waveRadius <= 0) {
        return 'dark';
      }
      if (this.waveRadius >= 360) {
        return 'lit';
      }
      return 'wave';
    },

    composeBackground(bgSet) {
      const E = getEngine();
      const hc = Boolean(E.CanvasA11y?.isHighContrast?.());
      const mode = this.resolveBgMode();
      if (typeof this.getCachedBgCanvas === 'function') {
        return this.getCachedBgCanvas(mode === 'wave' ? 'dark' : mode, hc, bgSet);
      }
      return null;
    },

    drawShards(ctx) {
      const G = 260;
      const sprites = typeof this.getShardSprites === 'function' ? this.getShardSprites() : null;
      if (!sprites) return;
      for (const s of this.shards) {
        const tau = this.t - s.t0;
        if (tau < 0 || tau > 1.4) continue;
        const x = s.x0 + s.vx * tau;
        const y = Math.min(s.floorY, s.y0 + s.vy * tau + 0.5 * G * tau * tau);
        const frame = (s.v + Math.floor(tau * 12)) & 3;
        const sprSet = sprites[s.set] || sprites.pure;
        if (sprSet && sprSet[frame]) {
          ctx.drawImage(sprSet[frame], R(x), R(y));
        }
      }
    },

    drawCompletionOverlay(ctx, isWorldFinale = false) {
      const E = getEngine();
      const data = typeof this.getCompletionOverlayData === 'function'
        ? this.getCompletionOverlayData(isWorldFinale)
        : null;
      if (!data) return;
      E.VictoryChoreography?.renderCompletionOverlay?.(ctx, {
        ...data,
        isWorldFinale,
        buttonRect: this.completeBtnRect,
        phaseTime: this.phaseTime,
        t: this.t,
        reducedMotion: Boolean(E.GameHUD?.reducedMotion)
      });
    },

    drawGameOverOverlay(ctx) {
      const E = getEngine();
      const { TextOverlay, drawParchmentBox, drawPixelTextCentered } = E;
      const style = typeof this.getGameOverButtonStyle === 'function'
        ? this.getGameOverButtonStyle()
        : {
            titleColor: '#ffea31',
            bodyColor: '#ffffff',
            borderBg: '#2c221e',
            fillActive: '#9e3328',
            fillIdle: '#7a251c',
            rimActive: '#f2cc6b',
            rimIdle: '#d9a85b'
          };
      ctx.fillStyle = 'rgba(10, 8, 6, 0.58)';
      ctx.fillRect(0, 20, W, H - 20);
      TextOverlay?.dimLogicalRect?.(ctx, 0, 20, W, H - 20, 'rgba(10, 8, 6, 0.58)');

      const bx = 34, by = 28, bw = 252, bh = 116;
      drawParchmentBox?.(ctx, bx, by, bw, bh, { headerH: 17, headerBg: '#59221c' });
      drawPixelTextCentered?.(ctx, 'Equilíbrio Perdido!', bx + bw / 2, by + 8, style.titleColor, '#000000', bw - 16, 9);
      drawPixelTextCentered?.(
        ctx,
        'Os cristais perderam o equilíbrio e não podem mais formar o valor exigido nesta etapa.',
        bx + bw / 2,
        by + 28,
        style.bodyColor,
        '#000000',
        bw - 24,
        10
      );
      drawPixelTextCentered?.(
        ctx,
        'Recomece a fase para tentar novamente!',
        bx + bw / 2,
        by + 64,
        '#92e8ff',
        '#000000',
        bw - 24,
        9
      );

      const b = this.gameOverBtnRect;
      const pulse = (Math.floor(this.t * 6) & 1) === 0;
      ctx.fillStyle = style.borderBg;
      ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
      ctx.fillStyle = pulse ? style.fillActive : style.fillIdle;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = pulse ? style.rimActive : style.rimIdle;
      ctx.fillRect(b.x, b.y, b.w, 1);
      ctx.fillRect(b.x, b.y + b.h - 1, b.w, 1);
      drawPixelTextCentered?.(ctx, '↻ Reiniciar Fase', b.x + b.w / 2, b.y + 4, '#ffffff', '#000000', b.w - 8, 9);
    },

    renderMusicalElements(ctx, tq) {
      if (typeof this.renderWorldMusicalElements === 'function') {
        this.renderWorldMusicalElements(ctx, tq);
      }
      const E = getEngine();
      const cap = typeof this.getMusicalCaptionData === 'function' ? this.getMusicalCaptionData() : null;
      if (cap && Array.isArray(cap.captions)) {
        for (const [t0, t1, text] of cap.captions) {
          if (cap.capTime >= t0 && cap.capTime <= t1) {
            E.drawParchmentBox?.(ctx, 10, 155, 300, 21);
            E.drawPixelTextCentered?.(ctx, text, 160, 162, '#ffea31', '#000000', 286, 9);
            break;
          }
        }
      }
    }
  };

  const SHARED_METHOD_NAMES = Object.freeze(Object.keys(proto));

  function createController(stateDefaults = {}, overrides = {}) {
    const ctrl = Object.create(proto);
    ctrl._sceneTimers = new Set();
    ctrl._stageHooks = [];
    ctrl.activePointerId = null;
    ctrl.kbFocusId = null;
    ctrl.kbFocusActive = false;
    ctrl.kbSelectedPieceId = null;
    ctrl.shards = [];
    ctrl.shadowSmokePuffs = [];
    ctrl.actionHistory = [];
    ctrl._gestureSnapshot = null;
    ctrl._gestureCommitted = false;
    ctrl._committingAction = false;
    ctrl.rewindAnim = null;
    ctrl.deadEndAutoRewindPending = false;
    ctrl.DEAD_END_REWIND_DELAY = 1.75;
    ctrl.running = false;
    ctrl._inLoop = false;
    ctrl._rafId = null;
    ctrl.t = 0;
    ctrl.lastNow = 0;
    ctrl.phase = 'idle';
    ctrl.phaseTime = 0;
    ctrl.campaignLevel = null;
    Object.assign(ctrl, stateDefaults, overrides);
    return ctrl;
  }

  global.CrystalWorldRuntime = {
    proto,
    SHARED_METHOD_NAMES,
    createController,
    getDynamicEquationRadius
  };
})(typeof window !== 'undefined' ? window : globalThis);
