'use strict';
/**
 * MUNDOS 2, 3, 4 E PORTÃO FINAL (NÓS 6..21) — CONTINUAÇÃO EM TRUE PIXEL ART (640x360 / 320x180)
 * Mantém 100% da temática, direção de arte Hi-Bit estilo Owlboy, HUD, Caixa de Diálogo Global
 * (com os 4 encaixes de gemas no topo e retratos somente de rosto em losango), Tutorial Paginado,
 * mecânicas táteis de cristais, Show Musical em 2 atos (Teatro de Sombras + Nuvem + Animais de Pedra Neon
 * + Tambor Mágico + Panorama) e Transição Iris Out/In para o Mapa de `CaveChapter1`.
 */
(function (global) {
  const E = global.TruePixelEngine;
  if (!E) return;

  const {
    W, H, SPRITE_FPS, SIM_HZ, bay, mulberry, c32, mk, fromMap, silhouette, bakeBufferToCanvas, ensureSpriteModules,
    P1, drawRing, drawStar, measurePixelText, drawPixelChar, drawPixelText, drawPixelTextCentered, drawParchmentBox,
    TextOverlay,
    ActorAnimator, IrisTransition, DialogueBox, TutorialModal, GameHUD, VictoryChoreography, StandardTutorialCards
  } = E;
  const WORLD_SPRITES = (typeof ensureSpriteModules === 'function'
    ? ensureSpriteModules(
        ['SHARD_ROWS', 'SHARD_PALETTES', 'WORLD_GEM_PALETTES', 'EXTERNAL_ORB_ARCS_WORLDS', 'SHAPE_COLOR_MAP', 'SHAPE_BANNERS', 'BIOME_PALETTES'],
        ['world-sprites.js']
      )
    : global.TruePixelSprites) || {};

  const R = Math.round;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  const HW = 640, HH = 360;
  const RH = (v) => Math.round(v * 2) * 0.5;

  function gcdInt(a, b) {
    let x = Math.abs(Math.round(a));
    let y = Math.abs(Math.round(b));
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x || 1;
  }

  function toExactRational(v) {
    if (v && typeof v === 'object' && Number.isFinite(v.n) && Number.isFinite(v.d) && v.d !== 0) {
      let n = Math.round(v.n);
      let d = Math.round(v.d);
      if (d < 0) { n = -n; d = -d; }
      const g = gcdInt(n, d);
      return { n: n / g, d: d / g };
    }
    const num = Number(v);
    if (!Number.isFinite(num)) return { n: 0, d: 1 };
    if (Number.isInteger(num)) return { n: num, d: 1 };
    const scale = 1000000;
    const n = Math.round(num * scale);
    const g = gcdInt(n, scale);
    return { n: n / g, d: scale / g };
  }

  function addRationals(a, b) {
    const qa = toExactRational(a);
    const qb = toExactRational(b);
    const n = qa.n * qb.d + qb.n * qa.d;
    const d = qa.d * qb.d;
    const g = gcdInt(n, d);
    return { n: n / g, d: d / g };
  }

  function areFractionsEquivalent(numA, denA, numB = 1, denB = 1) {
    const a = toExactRational(numA);
    const b = toExactRational(denA);
    const c = toExactRational(numB);
    const d = toExactRational(denB);
    if (a.n <= 0 || b.n <= 0 || c.n <= 0 || d.n <= 0) return false;
    return (a.n * b.d * d.n * c.d) === (b.n * a.d * c.n * d.d);
  }

  // ============================================================================
  // 1. SPRITES HI-BIT DE CRISTAIS, ALTAR DE ESMERALDA E FRAGMENTOS (34x42 FÍSICOS)
  // ============================================================================
  function buildHiBitWorldGem(shape, pal) {
    const GW = 34, GH = 42;
    const c = document.createElement('canvas');
    c.width = GW;
    c.height = GH;
    c.hib = true;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;

    const put = (px, py, col) => {
      if (px >= 0 && py >= 0 && px < GW && py < GH) {
        x.fillStyle = col;
        x.fillRect(px, py, 1, 1);
      }
    };

    const cx = 16.5, cy = 20.5;
    for (let py = 2; py < GH - 2; py++) {
      const dy = (py - cy) / 18.5;
      const ny = Math.abs(dy);
      let maxHalfW;
      if (shape === 'opal') {
        maxHalfW = dy < 0 ? (1 - Math.pow(ny, 0.82)) * 14.5 : (1 - Math.pow(ny, 1.35)) * 14.5;
      } else if (shape === 'aqua') {
        // Gota cristalina lapidada para Água-Marinha
        maxHalfW = dy < 0 ? (1 - Math.pow(ny, 0.72)) * 12.2 : (1 - Math.pow(ny, 1.65)) * 14.6;
      } else if (shape === 'citrine') {
        // Prisma solar hexagonal para Citrino
        maxHalfW = ny < 0.52 ? 13.8 - ny * 2.4 : (1 - (ny - 0.52) / 0.48) * 12.5;
      } else {
        maxHalfW = ny < 0.36 ? 13.5 - ny * 4.5 : (1 - (ny - 0.36) / 0.64) * 11.8;
      }

      const hw = Math.round(maxHalfW);
      if (hw <= 0) continue;

      for (let px = Math.round(cx - hw); px <= Math.round(cx + hw); px++) {
        const dx = (px - cx) / Math.max(1, hw);
        const adx = Math.abs(dx);
        let col = pal.M;

        if (adx > 0.88 || ny > 0.91) {
          col = (dx < 0 && dy < 0) ? pal.L : pal.K;
        } else if (shape === 'opal') {
          const coreD = Math.hypot(dx * 1.15, (dy - 0.06) * 1.25);
          if (coreD < 0.32) col = pal.W;
          else if (coreD < 0.56) col = ((px + py) & 1) ? pal.H : pal.W;
          else if (coreD < 0.78) col = (dx < 0 || ((px + py) & 1)) ? pal.L : pal.M;
          else col = dx < 0 ? pal.M : pal.D;
        } else {
          const inTable = adx < 0.46 && ny < 0.48;
          if (inTable) {
            if (dx + dy < -0.32) col = pal.W;
            else if (dx + dy < 0.08) col = ((px + py) & 1) ? pal.H : pal.L;
            else if (dx + dy < 0.42) col = pal.L;
            else col = pal.M;
          } else {
            const ridge = Math.abs(adx - 0.46) < 0.09 || Math.abs(ny - 0.48) < 0.06;
            if (ridge && dx < 0.25 && dy < 0.25) col = pal.H;
            else if (dx < -0.35 && dy < 0.25) col = ((px + py) & 1) ? pal.W : pal.H;
            else if (dx < 0 && dy < 0) col = pal.L;
            else if (dx > 0.32 && dy > 0.15) col = ((px + py) & 1) ? pal.K : pal.D;
            else if (dx > 0 || dy > 0.35) col = pal.D;
            else col = pal.M;
          }
        }
        put(px, py, col);
      }
    }

    put(11, 9, '#ffffff');
    put(12, 9, '#ffffff');
    put(11, 10, '#ffffff');
    put(10, 9, pal.W);
    put(11, 8, pal.W);
    return c;
  }

  const GEM_PALETTES = WORLD_SPRITES.WORLD_GEM_PALETTES || {};

  const GEM_SPRITES = {
    white_pure: buildHiBitWorldGem('quartz', GEM_PALETTES.white_pure),
    white_shadow: buildHiBitWorldGem('quartz', GEM_PALETTES.white_shadow),
    rose_pure: buildHiBitWorldGem('quartz', GEM_PALETTES.rose_pure),
    rose_shadow: buildHiBitWorldGem('quartz', GEM_PALETTES.rose_shadow),
    opal_pure: buildHiBitWorldGem('opal', GEM_PALETTES.opal_pure),
    opal_shadow: buildHiBitWorldGem('opal', GEM_PALETTES.opal_shadow),
    citrine_pure: buildHiBitWorldGem('citrine', GEM_PALETTES.citrine_pure),
    citrine_shadow: buildHiBitWorldGem('citrine', GEM_PALETTES.citrine_shadow),
    aqua_pure: buildHiBitWorldGem('aqua', GEM_PALETTES.aqua_pure),
    aqua_shadow: buildHiBitWorldGem('aqua', GEM_PALETTES.aqua_shadow),
    emerald_core: buildHiBitWorldGem('quartz', GEM_PALETTES.emerald_core),
    emerald_pure: buildHiBitWorldGem('quartz', GEM_PALETTES.emerald_pure),
    shadow_bomb: buildHiBitWorldGem('quartz', GEM_PALETTES.shadow_bomb)
  };

  const SHARD_ROWS = WORLD_SPRITES.SHARD_ROWS || [];
  const SHARD_PALETTES = WORLD_SPRITES.SHARD_PALETTES || {};
  const SHARD_SPR = {
    pure: SHARD_ROWS.map((r) => fromMap(r, SHARD_PALETTES.pure)),
    rose: SHARD_ROWS.map((r) => fromMap(r, SHARD_PALETTES.rose)),
    opal: SHARD_ROWS.map((r) => fromMap(r, SHARD_PALETTES.opal)),
    citrine: SHARD_ROWS.map((r) => fromMap(r, SHARD_PALETTES.citrine)),
    aqua: SHARD_ROWS.map((r) => fromMap(r, SHARD_PALETTES.aqua)),
    emerald: SHARD_ROWS.map((r) => fromMap(r, SHARD_PALETTES.emerald)),
    shadow: SHARD_ROWS.map((r) => fromMap(r, SHARD_PALETTES.shadow)),
    rock: SHARD_ROWS.map((r) => fromMap(r, SHARD_PALETTES.rock))
  };

  const MAX_REGULAR_VALUE = 8;
  const MAX_SPLITTABLE_EVEN_VALUE = 12;
  function getMaxPieceValue(typeOrPiece, candidateVal = 8) {
    const t = typeof typeOrPiece === 'string' ? typeOrPiece : typeOrPiece?.type;
    if ((t === 'citrine' || t === 'aqua') && candidateVal % 2 === 0) {
      return MAX_SPLITTABLE_EVEN_VALUE;
    }
    return MAX_REGULAR_VALUE;
  }

  const EXTERNAL_ORB_ARCS = WORLD_SPRITES.EXTERNAL_ORB_ARCS_WORLDS || {};

  function drawExternalOrb(ctx, ox, oy, coreCol, midCol, rimCol, pulse = false, specCol = '#ffffff', pieceType = 'white', isShadow = false) {
    if (E.CanvasA11y && typeof E.CanvasA11y.drawCodedOrb === 'function') {
      E.CanvasA11y.drawCodedOrb(ctx, ox, oy, {
        type: pieceType,
        shadow: isShadow,
        coreCol,
        midCol,
        rimCol,
        specCol,
        pulse
      });
      return;
    }
    ox = RH(ox);
    oy = RH(oy);
    const r = pulse ? 3.0 : 2.5;
    if (pulse) {
      ctx.fillStyle = '#fff6cc';
      ctx.fillRect(ox - 3.5, oy - 1.5, 7, 3);
      ctx.fillRect(ox - 1.5, oy - 3.5, 3, 7);
    }
    ctx.fillStyle = rimCol;
    ctx.fillRect(ox - r, oy - r + 0.5, r * 2, r * 2 - 1);
    ctx.fillRect(ox - r + 0.5, oy - r, r * 2 - 1, r * 2);
    ctx.fillStyle = midCol;
    ctx.fillRect(ox - r + 0.5, oy - r + 0.5, r * 2 - 1, r * 2 - 1);
    ctx.fillStyle = coreCol;
    ctx.fillRect(ox - 1, oy - 1, 2, 2);
    ctx.fillStyle = specCol;
    ctx.fillRect(ox - 1, oy - 1.5, 1, 1);
  }

  function getPieceSprite(piece) {
    const key = `${piece.type || 'white'}_${piece.shadow ? 'shadow' : 'pure'}`;
    return GEM_SPRITES[key] || (piece.shadow ? GEM_SPRITES.white_shadow : GEM_SPRITES.white_pure);
  }

  function getOrbPalette(piece) {
    if (piece.shadow) {
      return {
        core: '#0d0317',
        mid: piece.type === 'rose' ? '#4a153b' : (piece.type === 'opal' ? '#4f1e14' : (piece.type === 'citrine' ? '#4d370e' : (piece.type === 'aqua' ? '#123b45' : '#241442'))),
        rim: piece.type === 'rose' ? '#be4b82' : (piece.type === 'opal' ? '#c26238' : (piece.type === 'citrine' ? '#b89028' : (piece.type === 'aqua' ? '#2c8596' : '#9333ea'))),
        spec: piece.type === 'rose' ? '#f472b6' : (piece.type === 'opal' ? '#fb923c' : (piece.type === 'citrine' ? '#facc15' : (piece.type === 'aqua' ? '#67e8f9' : '#c084fc'))),
        link: '#4c1d95',
        isShadow: true
      };
    }
    if (piece.type === 'opal') return { core: '#fffdf2', mid: '#f7b259', rim: '#4a1912', spec: '#ffffff', link: '#e68a49' };
    if (piece.type === 'rose') return { core: '#fffdf2', mid: '#f29bb8', rim: '#4f1e35', spec: '#ffffff', link: '#d97a9c' };
    if (piece.type === 'citrine') return { core: '#fffdf2', mid: '#f5cf64', rim: '#4d2e0a', spec: '#ffffff', link: '#d9a43b' };
    if (piece.type === 'aqua') return { core: '#fffdf2', mid: '#7be3eb', rim: '#143f4a', spec: '#ffffff', link: '#4bb2bf' };
    return { core: '#fffdf2', mid: '#7fd4e6', rim: '#1e3a4d', spec: '#ffffff', link: '#569bb0' };
  }

  const SHAPE_COLOR_MAP = WORLD_SPRITES.SHAPE_COLOR_MAP || {};
  const SHAPE_BANNERS = WORLD_SPRITES.SHAPE_BANNERS || {};

  function getShapeTone(typeKey, isShadow = false) {
    let base = SHAPE_COLOR_MAP[typeKey] || SHAPE_COLOR_MAP.white;
    if (E.CanvasA11y?.isColorblind?.() && typeKey !== 'shadow') {
      const prof = E.CanvasA11y.getGemAccessibilityProfile(typeKey, false);
      if (prof && prof.mid) {
        base = { hi: prof.core, mid: prof.mid, lo: prof.rim, rim: E.CanvasA11y.isHighContrast() ? '#ffffff' : prof.rim };
      }
    }
    if (!isShadow) {
      return E.CanvasA11y?.isHighContrast?.() ? { ...base, rim: '#ffffff' } : base;
    }
    // Mantém as cores reais da borda e do núcleo 100% legíveis mesmo nas peças sombrias,
    // adicionando contorno violeta profundo (e halo sombrio externo na renderização).
    return {
      hi: base.hi,
      mid: base.mid,
      lo: base.lo,
      rim: E.CanvasA11y?.isHighContrast?.() ? '#ffea31' : '#2e1065'
    };
  }

  function drawOrbsForValue(ctx, x, y, rawVal, pal, recentlyChanged, pieceType = 'white') {
    const total = clamp(Math.round(rawVal || 1), 1, MAX_SPLITTABLE_EVEN_VALUE);
    const arcs = EXTERNAL_ORB_ARCS[total] || EXTERNAL_ORB_ARCS[1];
    const splitIdx = total <= 6 ? arcs.length : Math.ceil(total / 2);
    const minOrbY = (E.SAFE_ZONES?.CONTENT_MIN_Y || 24) + 2;
    const linkCol = (E.CanvasA11y?.getGemAccessibilityProfile?.(pieceType, Boolean(pal.isShadow))?.link) || pal.link;
    const drawArcLinks = (list) => {
      ctx.fillStyle = linkCol;
      for (let i = 0; i < list.length; i++) {
        const [ox, oy] = list[i];
        const py = Math.max(minOrbY, y + oy);
        ctx.fillRect(RH(x + ox * 0.65), RH(y + (py - y) * 0.72), 1, 1);
        if (pal.isShadow) {
          ctx.fillRect(RH(x + ox * 0.45), RH(y + (py - y) * 0.55), 1, 1);
        }
        if (i < list.length - 1) {
          const [nx, ny] = list[i + 1];
          const npy = Math.max(minOrbY, y + ny);
          ctx.fillRect(RH(x + (ox + nx) * 0.5), RH((py + npy) * 0.5), 1, 1);
        }
      }
    };
    drawArcLinks(arcs.slice(0, splitIdx));
    if (splitIdx < arcs.length) {
      drawArcLinks(arcs.slice(splitIdx));
    }
    for (let i = 0; i < arcs.length; i++) {
      const [ox, oy] = arcs[i];
      drawExternalOrb(ctx, x + ox, Math.max(minOrbY, y + oy), pal.core, pal.mid, pal.rim, recentlyChanged, pal.spec || '#ffffff', pieceType, Boolean(pal.isShadow));
    }
  }

  function drawMaterializedShapePiece(ctx, piece, x, y, t) {
    const shape = piece.shape;
    const isShadow = Boolean(piece.shadow);
    const bPal = getShapeTone(piece.borderType || piece.type || 'white', isShadow);
    const cPal = getShapeTone(piece.coreType || piece.type || 'white', isShadow);
    const highContrast = typeof document !== 'undefined' && document.body?.classList?.contains('high-contrast');
    const f12 = Math.floor(t * SPRITE_FPS);
    const cx = R(x), cy = R(y);

    const rot = Number(piece.rotAngle) || 0;
    const hasRot = Math.abs(rot) > 0.01 && typeof ctx.save === 'function' && typeof ctx.rotate === 'function';
    const ox = hasRot ? 0 : cx;
    const oy = hasRot ? 0 : cy;
    if (hasRot) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
    }

    if (shape === 'circle') {
      // Circunferência pontilhada composta por múltiplos cristais orbitais + núcleo circular facetado
      drawRing(ctx, ox, oy, 8, bPal.rim);
      for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -6; dx <= 6; dx++) {
          const d = Math.hypot(dx, dy);
          if (d <= 6.2) {
            ctx.fillStyle = d > 4.2 ? bPal.mid : (dx + dy < -2 ? cPal.hi : (dx + dy > 2 ? cPal.lo : cPal.mid));
            ctx.fillRect(ox + dx, oy + dy, 1, 1);
          }
        }
      }
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + (isShadow ? -1 : 1) * (f12 * 0.18);
        const rx = R(ox + Math.cos(ang) * 9.5);
        const ry = R(oy + Math.sin(ang) * 9.5);
        ctx.fillStyle = bPal.rim;
        ctx.fillRect(rx - 1, ry - 1, 3, 3);
        P1(ctx, rx, ry, (k & 1) ? bPal.hi : bPal.mid);
      }
    } else if (shape === 'square' || shape === 'rectangle') {
      const hw = shape === 'rectangle' ? 11 : 8;
      const hh = shape === 'rectangle' ? 7 : 8;
      const isJoinedSquares = shape === 'rectangle' && (
        piece.joinedSquares ||
        (piece.components && piece.components.length === 2 && piece.components[0].shape === 'square')
      );
      ctx.fillStyle = bPal.rim;
      ctx.fillRect(ox - hw - 1, oy - hh - 1, (hw + 1) * 2, (hh + 1) * 2);
      // Borda externa (3px) determinada pelo 1º elemento
      ctx.fillStyle = bPal.mid;
      ctx.fillRect(ox - hw, oy - hh, hw * 2, hh * 2);
      ctx.fillStyle = bPal.hi;
      ctx.fillRect(ox - hw, oy - hh, hw * 2, 2);
      ctx.fillRect(ox - hw, oy - hh, 2, hh * 2);
      ctx.fillStyle = bPal.lo;
      ctx.fillRect(ox - hw, oy + hh - 2, hw * 2, 2);
      ctx.fillRect(ox + hw - 2, oy - hh, 2, hh * 2);
      // Núcleo interno determinado pelo 2º elemento
      const iw = hw - 3, ih = hh - 3;
      for (let dy = -ih; dy < ih; dy++) {
        for (let dx = -iw; dx < iw; dx++) {
          if (isJoinedSquares && Math.abs(dx) <= 1) {
            // Costura vertical de junção mostrando claramente os 2 quadrados unidos lado a lado ([■|■])
            ctx.fillStyle = dx === 0 ? '#ffffff' : bPal.mid;
          } else {
            let col = cPal.mid;
            if (dx + dy < -2) col = cPal.hi;
            else if (dx + dy > 2) col = cPal.lo;
            ctx.fillStyle = col;
          }
          ctx.fillRect(ox + dx, oy + dy, 1, 1);
        }
      }
    } else if (shape === 'triangle' && (!piece.subTriangles || piece.subTriangles <= 1)) {
      const h = 15;
      for (let row = 0; row < h; row++) {
        const py = oy - 7 + row;
        const hw = Math.max(1, R((row / (h - 1)) * 9));
        ctx.fillStyle = bPal.rim;
        ctx.fillRect(ox - hw - 1, py, (hw + 1) * 2 + 1, 1);
        for (let dx = -hw; dx <= hw; dx++) {
          const isBorder = row < 3 || row >= h - 3 || Math.abs(dx) >= hw - 2;
          const pal = isBorder ? bPal : cPal;
          const col = dx < -2 ? pal.hi : (dx > 2 ? pal.lo : pal.mid);
          ctx.fillStyle = col;
          ctx.fillRect(ox + dx, py, 1, 1);
        }
      }
    } else if (shape === 'trapezoid') {
      for (let dy = -7; dy <= 7; dy++) {
        const tRatio = (dy + 7) / 14;
        const hw = R(5 + tRatio * 5);
        ctx.fillStyle = bPal.rim;
        ctx.fillRect(ox - hw - 1, oy + dy, (hw + 1) * 2 + 1, 1);
        for (let dx = -hw; dx <= hw; dx++) {
          const isBorder = dy <= -5 || dy >= 5 || Math.abs(dx) >= hw - 2;
          const pal = isBorder ? bPal : cPal;
          ctx.fillStyle = dx < -2 ? pal.hi : (dx > 2 ? pal.lo : pal.mid);
          ctx.fillRect(ox + dx, oy + dy, 1, 1);
        }
      }
    } else if (shape === 'rhombus') {
      // Losango formado visivelmente por 2 Triângulos unidos pela base (▲ em cima + ▼ girado 180° embaixo)
      const r = 9;
      for (let dy = -r; dy <= r; dy++) {
        const hw = r - Math.abs(dy);
        ctx.fillStyle = bPal.rim;
        ctx.fillRect(ox - hw - 1, oy + dy, (hw + 1) * 2 + 1, 1);
        for (let dx = -hw; dx <= hw; dx++) {
          if (dy === 0) {
            ctx.fillStyle = Math.abs(dx) >= hw - 1 ? bPal.hi : '#ffffff';
          } else {
            const isBorder = Math.abs(dx) >= hw - 2 || Math.abs(dy) >= r - 1;
            const pal = isBorder ? bPal : cPal;
            ctx.fillStyle = dx < -1 ? pal.hi : (dx > 1 ? pal.lo : pal.mid);
          }
          ctx.fillRect(ox + dx, oy + dy, 1, 1);
        }
      }
    } else if (shape === 'pentagon') {
      // Pentágono: preserva 100% as cores do Triângulo no topo (dy < -1) e do Trapézio na base (dy > -1)
      const triBorderPal = getShapeTone(piece.triBorder || piece.upperType || piece.coreType || 'white', isShadow);
      const triCorePal   = getShapeTone(piece.triCore   || piece.upperType || piece.coreType || 'white', isShadow);
      const trapBorderPal = getShapeTone(piece.trapBorder || piece.borderType || piece.type || 'citrine', isShadow);
      const trapCorePal   = getShapeTone(piece.trapCore   || piece.lowerType  || piece.coreType || 'aqua', isShadow);
      for (let dy = -9; dy <= 8; dy++) {
        const hw = dy < -1 ? R(2 + ((dy + 9) / 8) * 8) : R(10 - ((dy + 1) / 9) * 3);
        const halfRim = dy < -1 ? triBorderPal.rim : trapBorderPal.rim;
        ctx.fillStyle = halfRim;
        ctx.fillRect(ox - hw - 1, oy + dy, (hw + 1) * 2 + 1, 1);
        for (let dx = -hw; dx <= hw; dx++) {
          if (dy === -1) {
            // Linha de junção luminosa onde o Triângulo assenta sobre o Trapézio
            ctx.fillStyle = Math.abs(dx) >= hw - 1 ? trapBorderPal.hi : '#ffffff';
          } else if (dy < -1) {
            // Metade superior = Triângulo com sua borda e seu núcleo exatos
            const isBorder = dy <= -7 || Math.abs(dx) >= hw - 2;
            const pal = isBorder ? triBorderPal : triCorePal;
            ctx.fillStyle = dx < -2 ? pal.hi : (dx > 2 ? pal.lo : pal.mid);
          } else {
            // Metade inferior = Trapézio com sua borda e seu núcleo exatos
            const isBorder = dy >= 6 || Math.abs(dx) >= hw - 2;
            const pal = isBorder ? trapBorderPal : trapCorePal;
            ctx.fillStyle = dx < -2 ? pal.hi : (dx > 2 ? pal.lo : pal.mid);
          }
          ctx.fillRect(ox + dx, oy + dy, 1, 1);
        }
      }
    } else if (shape === 'hexagon' || (shape === 'triangle' && piece.subTriangles > 1)) {
      // Hexágono (ou construção progressiva de 2..5 fatias triangulares radiais de 60°)
      const slices = shape === 'hexagon' ? 6 : clamp(piece.subTriangles || 2, 2, 6);
      for (let dy = -9; dy <= 9; dy++) {
        const ady = Math.abs(dy);
        const hw = ady <= 4 ? 10 : R(10 - (ady - 4) * 1.2);
        for (let dx = -hw; dx <= hw; dx++) {
          // Determina em qual das 6 fatias radiais de 60° o pixel (dx, dy) está
          let ang = Math.atan2(dy, dx) + Math.PI / 2;
          if (ang < 0) ang += Math.PI * 2;
          const sector = Math.floor((ang / (Math.PI * 2)) * 6) % 6;
          if (sector >= slices) {
            // Guia pontilhada das fatias restantes para completar o Hexágono
            if ((ady === 8 || Math.abs(dx) === hw) && ((dx + dy) & 1) === 0) {
              ctx.fillStyle = '#FBBF24';
              ctx.fillRect(ox + dx, oy + dy, 1, 1);
            }
            continue;
          }
          const isOuterRim = ady >= 9 || Math.abs(dx) >= hw;
          const isBorder = ady >= 7 || Math.abs(dx) >= hw - 2;
          const isRadialSeam = dy === 0 || Math.abs(Math.abs(dx) - Math.round(ady * 0.58)) <= 0;
          if (isOuterRim) {
            ctx.fillStyle = bPal.rim;
          } else if (isRadialSeam && !isBorder) {
            ctx.fillStyle = '#ffffff';
          } else {
            const pal = isBorder ? bPal : cPal;
            ctx.fillStyle = (dx + dy < 0) ? pal.hi : pal.mid;
          }
          ctx.fillRect(ox + dx, oy + dy, 1, 1);
        }
      }
      P1(ctx, ox, oy, '#FBBF24');
    }

    if (hasRot) {
      ctx.restore();
    }

    if (highContrast) {
      // Padrão de hachura + sublinhado de alto contraste para acessibilidade daltônica
      ctx.fillStyle = isShadow ? '#ffffff' : '#FBBF24';
      ctx.fillRect(cx - 7, cy + 10, 14, 1);
      for (let hx = -4; hx <= 4; hx += 4) {
        P1(ctx, cx + hx, cy, '#ffffff');
      }
    }
  }

  function drawElectricShapeNode(ctx, node, t) {
    if (!node || node.used) return;
    const cx = R(node.x), cy = R(node.y);
    const f18 = Math.floor(t * 18);
    const isRejected = Boolean(node.barrierUntil && t < node.barrierUntil);
    const highContrast = typeof document !== 'undefined' && document.body?.classList?.contains('high-contrast');
    const mainCol = isRejected ? '#ef4444' : (node.hover ? '#ffffff' : '#FBBF24');
    const subCol = isRejected ? '#fca5a5' : '#D97706';

    // Quando o 1º cristal já foi colocado no molde, desenha a BORDA da forma na cor e valor dele,
    // deixando o interior oco com contorno elétrico pulsante aguardando o 2º cristal!
    if (node.borderType) {
      const bPal = getShapeTone(node.borderType, false);
      if (node.shape === 'square' || node.shape === 'rectangle') {
        const hw = node.shape === 'rectangle' ? 11 : 8;
        const hh = node.shape === 'rectangle' ? 7 : 8;
        ctx.fillStyle = bPal.rim;
        ctx.fillRect(cx - hw - 1, cy - hh - 1, (hw + 1) * 2, (hh + 1) * 2);
        ctx.fillStyle = bPal.mid;
        ctx.fillRect(cx - hw, cy - hh, hw * 2, hh * 2);
        ctx.fillStyle = bPal.hi;
        ctx.fillRect(cx - hw, cy - hh, hw * 2, 2);
        ctx.fillRect(cx - hw, cy - hh, 2, hh * 2);
        ctx.fillStyle = bPal.lo;
        ctx.fillRect(cx - hw, cy + hh - 2, hw * 2, 2);
        ctx.fillRect(cx + hw - 2, cy - hh, 2, hh * 2);
        const iw = hw - 3, ih = hh - 3;
        ctx.fillStyle = node.hover ? '#2b2240' : '#141022';
        ctx.fillRect(cx - iw, cy - ih, iw * 2, ih * 2);
      } else if (node.shape === 'triangle') {
        const h = 15;
        for (let row = 0; row < h; row++) {
          const py = cy - 7 + row;
          const hw = Math.max(1, R((row / (h - 1)) * 9));
          ctx.fillStyle = bPal.rim;
          ctx.fillRect(cx - hw - 1, py, (hw + 1) * 2 + 1, 1);
          for (let dx = -hw; dx <= hw; dx++) {
            const isBorder = row < 3 || row >= h - 3 || Math.abs(dx) >= hw - 2;
            if (isBorder) {
              ctx.fillStyle = dx < -2 ? bPal.hi : (dx > 2 ? bPal.lo : bPal.mid);
            } else {
              ctx.fillStyle = node.hover ? '#2b2240' : '#141022';
            }
            ctx.fillRect(cx + dx, py, 1, 1);
          }
        }
      } else if (node.shape === 'trapezoid') {
        for (let dy = -7; dy <= 7; dy++) {
          const tRatio = (dy + 7) / 14;
          const hw = R(5 + tRatio * 5);
          ctx.fillStyle = bPal.rim;
          ctx.fillRect(cx - hw - 1, cy + dy, (hw + 1) * 2 + 1, 1);
          for (let dx = -hw; dx <= hw; dx++) {
            const isBorder = dy <= -5 || dy >= 5 || Math.abs(dx) >= hw - 2;
            if (isBorder) {
              ctx.fillStyle = dx < -2 ? bPal.hi : (dx > 2 ? bPal.lo : bPal.mid);
            } else {
              ctx.fillStyle = node.hover ? '#2b2240' : '#141022';
            }
            ctx.fillRect(cx + dx, cy + dy, 1, 1);
          }
        }
      }
      if (node.firstValue > 0) {
        const orbPal = getOrbPalette({ type: node.borderType, shadow: false });
        drawOrbsForValue(ctx, cx, cy, node.firstValue, orbPal, false);
      }
    }

    const plotPerimeter = (px, py, idx) => {
      if (((idx + f18) % 3) !== 0 || node.hover || isRejected) {
        P1(ctx, px, py, ((idx + f18) & 1) ? mainCol : subCol);
      }
      if (highContrast && (idx & 3) === 0) {
        P1(ctx, px, py + 1, '#ffffff');
      }
    };

    let idx = 0;
    if (node.shape === 'circle') {
      const r = 13;
      for (let a = 0; a < 36; a++) {
        const ang = (a / 36) * Math.PI * 2;
        plotPerimeter(R(cx + Math.cos(ang) * r), R(cy + Math.sin(ang) * r), idx++);
      }
    } else if (node.shape === 'square' || node.shape === 'rectangle') {
      const hw = node.shape === 'rectangle' ? 15 : 12;
      const hh = node.shape === 'rectangle' ? 10 : 12;
      for (let dx = -hw; dx <= hw; dx++) {
        plotPerimeter(cx + dx, cy - hh, idx++);
        plotPerimeter(cx + dx, cy + hh, idx++);
      }
      for (let dy = -hh; dy <= hh; dy++) {
        plotPerimeter(cx - hw, cy + dy, idx++);
        plotPerimeter(cx + hw, cy + dy, idx++);
      }
    } else if (node.shape === 'triangle') {
      const h = 22;
      for (let row = 0; row <= h; row++) {
        const py = cy - 11 + row;
        const hw = R((row / h) * 13);
        plotPerimeter(cx - hw, py, idx++);
        plotPerimeter(cx + hw, py, idx++);
        if (row === h) {
          for (let dx = -hw; dx <= hw; dx++) plotPerimeter(cx + dx, py, idx++);
        }
      }
    } else if (node.shape === 'trapezoid') {
      for (let dy = -10; dy <= 10; dy++) {
        const hw = R(7 + ((dy + 10) / 20) * 7);
        plotPerimeter(cx - hw, cy + dy, idx++);
        plotPerimeter(cx + hw, cy + dy, idx++);
        if (dy === -10 || dy === 10) {
          for (let dx = -hw; dx <= hw; dx++) plotPerimeter(cx + dx, cy + dy, idx++);
        }
      }
    }

    // Pequenos arcos de eletricidade estática a 12-24 FPS
    const sparkAng = (f18 * 0.9) % (Math.PI * 2);
    const sx = R(cx + Math.cos(sparkAng) * 12);
    const sy = R(cy + Math.sin(sparkAng) * 10);
    P1(ctx, sx, sy, '#FEF3C7');
    P1(ctx, sx + ((f18 & 1) ? 1 : -1), sy - 1, '#FBBF24');

    // Barreira de eletricidade estática amarela quando uma entrada inválida é bloqueada (Seção 2.2)
    if (isRejected) {
      for (let dy = -9; dy <= 9; dy += 3) {
        for (let dx = -11; dx <= 11; dx += 2) {
          const jitter = ((dx + dy + f18) & 1) ? 1 : -1;
          P1(ctx, cx + dx, cy + dy + jitter, (dx & 2) ? '#FBBF24' : '#FEF3C7');
        }
      }
    }

    if (highContrast) {
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(cx - 10, cy + 14, 20, 1);
    }
  }

  function drawFloatingBanners(ctx, banners, t) {
    if (!banners || !banners.length) return;
    for (const b of banners) {
      const elapsed = t - b.t0;
      if (elapsed < 0 || elapsed > 1.35) continue;
      const p = clamp(elapsed / 1.35, 0, 1);
      const bx = R(b.x), by = R(b.y - p * 18);
      const textW = typeof measurePixelText === 'function' ? measurePixelText(b.text, 9) : String(b.text || '').length * 6;
      const bw = Math.max(58, textW + 14);
      ctx.fillStyle = '#2c221e';
      ctx.fillRect(bx - R(bw / 2) - 1, by - 7, bw + 2, 13);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(bx - R(bw / 2), by - 6, bw, 11);
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(bx - R(bw / 2), by - 6, bw, 1);
      ctx.fillRect(bx - R(bw / 2), by + 4, bw, 1);
      drawPixelTextCentered(ctx, b.text, bx, by - 4, '#FEF3C7', '#2c221e', bw - 4, 9);
      if ((Math.floor(t * 16) & 1) === 0) {
        drawStar(ctx, bx - R(bw / 2) - 4, by - 2, 2, '#ffffff', '#FBBF24');
        drawStar(ctx, bx + R(bw / 2) + 4, by - 2, 2, '#ffffff', '#FBBF24');
      }
    }
  }

  function drawCrystalPiece(ctx, piece, t, isSelected = false, isTutorialHighlight = false) {
    if (!piece || piece.broken || piece.value <= 0) return;
    if (piece.inMoldId && !piece.dragging) return;

    const isTrembling = Boolean(piece.trembling) || Boolean(piece.rejectUntil && t < piece.rejectUntil);
    const [tx, ty] = ActorAnimator.getCrystalTrembleOffset(t, isTrembling, ctx, piece.x, piece.y);
    const idle = ActorAnimator.getCrystalIdleAnim(piece, t);
    const x = RH(piece.x + tx), y = RH(piece.y + ty + idle.bobY);

    if (piece.shadow) {
      ActorAnimator.drawShadowCrystalAura(ctx, x, y, t, idle.phase, piece.shape ? 13 : 11.5);
    }

    if (E.CanvasA11y?.isHighContrast?.()) {
      drawRing(ctx, R(x), R(y), piece.shape ? 13 : 11, piece.shadow ? '#ffea31' : '#ffffff');
    }

    if (isTutorialHighlight && !piece.shadow) {
      const pulseR = 14 + (Math.floor(t * 8) & 1) * 2;
      drawRing(ctx, R(x), R(y), pulseR, '#FBBF24');
      drawRing(ctx, R(x), R(y), pulseR + 2, '#FEF3C7');
    }

    if (piece.dragging || isSelected) {
      drawRing(ctx, R(x), R(y), 14, isSelected ? '#c084fc' : '#e6cf9c');
    } else if (!piece.shadow && !piece.shape && (piece.type === 'citrine' || piece.type === 'aqua') && piece.value >= 2 && piece.value % 2 === 0) {
      // Halo sutil indicando que o cristal par pode ser dividido com um toque rápido
      if ((Math.floor(t * 6) & 1) === 0) {
        P1(ctx, R(x - 10), R(y), piece.type === 'citrine' ? '#f7df86' : '#a8f0f0');
        P1(ctx, R(x + 10), R(y), piece.type === 'citrine' ? '#f7df86' : '#a8f0f0');
      }
    }

    if (piece.shape) {
      drawMaterializedShapePiece(ctx, piece, x, y, t);
    } else {
      const spr = getPieceSprite(piece);
      const gw = spr.width * 0.5, gh = spr.height * 0.5;
      ctx.drawImage(spr, RH(x - gw / 2), RH(y - gh / 2), gw, gh);
      if (idle.sparkleActive) {
        P1(ctx, R(x + idle.sparkleCorner * 4), R(y - 5), piece.shadow ? '#d8b4fe' : '#ffffff');
      }
    }

    // Selo dourado-esmeralda caso o cristal já tenha sido abençoado pelo Altar de Esmeralda
    if (piece.boosted && !piece.shadow) {
      drawStar(ctx, R(x), R(y + 9), 2, '#ffffff', '#8ed46a');
    }

    const recentlyChanged = Boolean(piece.lastValChangeAt && (t - piece.lastValChangeAt) < 0.28);
    const pal = getOrbPalette(piece);
    const rawVal = Number(piece.value || 0);
    if (!piece.shape && rawVal > 0 && rawVal < 1) {
      // Representação visual DragonBox para frações menores que 1 (ex: 1/2, 1/4, 3/4) sem algarismos
      const gaugeW = 14, gaugeH = 5;
      const gx = R(x - gaugeW / 2), gy = R(y - 15);
      const qVal = toExactRational(rawVal);
      const parts = clamp(qVal.d <= 4 ? qVal.d : 4, 2, 4);
      const filledParts = clamp(Math.round((rawVal) * parts), 1, parts);
      ctx.fillStyle = piece.shadow ? '#1e1035' : '#0f1d2e';
      ctx.fillRect(gx - 1, gy - 1, gaugeW + 2, gaugeH + 2);
      const segW = Math.floor((gaugeW - (parts - 1)) / parts);
      let cxSeg = gx;
      for (let s = 0; s < parts; s++) {
        const isLit = s < filledParts;
        ctx.fillStyle = isLit ? (piece.shadow ? '#a855f7' : '#67e8f9') : (piece.shadow ? '#2b194d' : '#1b3147');
        ctx.fillRect(cxSeg, gy, segW, gaugeH);
        if (isLit) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cxSeg, gy, segW, 1);
        }
        cxSeg += segW + 1;
      }
    } else {
      drawOrbsForValue(ctx, x, y - (piece.shape ? 2 : 0), piece.value || 1, pal, recentlyChanged, piece.type || 'white');
    }
    if (!piece.shape) {
      E.CanvasA11y?.drawGemTypeBadge?.(ctx, x, y + 9, piece.type || 'white', Boolean(piece.shadow));
    }
  }

  function drawEmeraldAltar(ctx, altar, t) {
    if (!altar) return;
    const f12 = Math.floor(t * SPRITE_FPS);
    const ax = R(altar.x), ay = R(altar.y);
    const bob = (f12 & 2) ? -1 : 0;
    const hc = Boolean(E.CanvasA11y?.isHighContrast?.());

    // Pedestal de pedra esculpida com musgo
    ctx.fillStyle = hc ? '#000000' : '#262020';
    ctx.fillRect(ax - 11, ay + 6, 22, 8);
    ctx.fillStyle = hc ? '#111827' : '#524846';
    ctx.fillRect(ax - 10, ay + 7, 20, 6);
    ctx.fillStyle = hc ? '#52ff9b' : '#539e43';
    ctx.fillRect(ax - 10, ay + 6, 20, 2);

    // Aura de duplicação em anel esmeralda
    drawRing(ctx, ax, ay - 2, 14 + (f12 & 1), hc ? '#52ff9b' : '#7ec456');
    const spr = GEM_SPRITES.emerald_core;
    const gw = spr.width * 0.5, gh = spr.height * 0.5;
    ctx.drawImage(spr, RH(ax - gw / 2), RH(ay - 4 + bob - gh / 2), gw, gh);
    if ((f12 & 1) === 0) {
      drawStar(ctx, ax - 9, ay - 10, 2, '#ffffff', '#a5e06c');
      drawStar(ctx, ax + 9, ay - 8, 2, '#ffffff', '#f2cc6b');
    }
  }

  function drawFractionPlatform(ctx, fp, t) {
    if (!fp || fp.broken) return;
    const f12 = Math.floor(t * SPRITE_FPS);
    const fx = R(fp.x), fy = R(fp.y);
    const fw = fp.w || 74, fh = fp.h || 78;
    const halfW = R(fw * 0.5), halfH = R(fh * 0.5);
    const isGlowing = Boolean(fp.glowing);
    const glowWave = Math.sin(t * 8) * 0.5 + 0.5;
    const hc = Boolean(E.CanvasA11y?.isHighContrast?.());

    // Fundo da plataforma: pedra cristalina esculpida do rio
    ctx.fillStyle = hc ? '#ffea31' : '#101724';
    ctx.fillRect(fx - halfW - 2, fy - halfH - 2, fw + 4, fh + 4);

    // Corpo interno texturizado
    ctx.fillStyle = hc ? '#050814' : (isGlowing ? '#24142a' : '#182436');
    ctx.fillRect(fx - halfW, fy - halfH, fw, fh);

    // Bordas de cantos em relevo
    const cornerCol = isGlowing ? '#ff79c6' : '#57d1de';
    const darkCorner = isGlowing ? '#9e2d67' : '#23606e';
    ctx.fillStyle = darkCorner;
    ctx.fillRect(fx - halfW, fy - halfH, 6, 2);
    ctx.fillRect(fx - halfW, fy - halfH, 2, 6);
    ctx.fillRect(fx + halfW - 6, fy - halfH, 6, 2);
    ctx.fillRect(fx + halfW - 2, fy - halfH, 2, 6);
    ctx.fillRect(fx - halfW, fy + halfH - 2, 6, 2);
    ctx.fillRect(fx - halfW, fy + halfH - 6, 2, 6);
    ctx.fillRect(fx + halfW - 6, fy + halfH - 2, 6, 2);
    ctx.fillRect(fx + halfW - 2, fy + halfH - 6, 2, 6);

    ctx.fillStyle = cornerCol;
    ctx.fillRect(fx - halfW + 1, fy - halfH + 1, 4, 1);
    ctx.fillRect(fx - halfW + 1, fy - halfH + 1, 1, 4);
    ctx.fillRect(fx + halfW - 5, fy - halfH + 1, 4, 1);
    ctx.fillRect(fx + halfW - 2, fy - halfH + 1, 1, 4);
    ctx.fillRect(fx - halfW + 1, fy + halfH - 2, 4, 1);
    ctx.fillRect(fx - halfW + 1, fy + halfH - 5, 1, 4);
    ctx.fillRect(fx + halfW - 5, fy + halfH - 2, 4, 1);
    ctx.fillRect(fx + halfW - 2, fy + halfH - 5, 1, 4);

    // Receptores / slots para Topo e Fundo (em cima e embaixo)
    const topHov = Boolean(fp.topHover);
    const hasTop = Array.isArray(fp.topPieces) && fp.topPieces.length > 0;
    const hasBot = Array.isArray(fp.bottomPieces) && fp.bottomPieces.length > 0;
    const topSlotY = fy - halfH + 4;
    const topSlotH = halfH - 10;
    const botSlotY = fy + 7;
    const botSlotH = halfH - 11;

    ctx.fillStyle = topHov ? '#2c425e' : (isGlowing ? '#381c3e' : '#1c2838');
    ctx.fillRect(fx - halfW + 4, topSlotY, fw - 8, topSlotH);
    if (topHov) {
      ctx.strokeStyle = '#6fe4f5';
      ctx.lineWidth = 1;
      ctx.strokeRect(fx - halfW + 4.5, topSlotY + 0.5, fw - 9, topSlotH - 1);
    }

    const botHov = Boolean(fp.bottomHover);
    ctx.fillStyle = botHov ? '#2c425e' : (isGlowing ? '#381c3e' : '#1c2838');
    ctx.fillRect(fx - halfW + 4, botSlotY, fw - 8, botSlotH);
    if (botHov) {
      ctx.strokeStyle = '#6fe4f5';
      ctx.lineWidth = 1;
      ctx.strokeRect(fx - halfW + 4.5, botSlotY + 0.5, fw - 9, botSlotH - 1);
    }

    // Colunas de preenchimento cristalino proporcional nas laterais internas de TOPO e BASE
    const topVal = Number(fp.topSum || 0);
    const botVal = Number(fp.bottomSum || 0);
    const refScale = Math.max(1, topVal, botVal, Number(fp.targetNum || 1), Number(fp.targetDen || 1));
    const drawGaugeBar = (bx, by, bh, ratio, fillCol, hiCol) => {
      ctx.fillStyle = '#0c131f';
      ctx.fillRect(bx, by, 3, bh);
      const fillH = clamp(Math.round(bh * ratio), 0, bh);
      if (fillH > 0) {
        ctx.fillStyle = fillCol;
        ctx.fillRect(bx, by + bh - fillH, 3, fillH);
        ctx.fillStyle = hiCol;
        ctx.fillRect(bx, by + bh - fillH, 3, 1);
      }
    };
    drawGaugeBar(fx - halfW + 5, topSlotY + 2, topSlotH - 4, topVal / refScale, isGlowing ? '#ff69b4' : '#38bdf8', '#ffffff');
    drawGaugeBar(fx + halfW - 8, topSlotY + 2, topSlotH - 4, topVal / refScale, isGlowing ? '#ff69b4' : '#38bdf8', '#ffffff');
    drawGaugeBar(fx - halfW + 5, botSlotY + 2, botSlotH - 4, botVal / refScale, isGlowing ? '#4ade80' : '#fbbf24', '#ffffff');
    drawGaugeBar(fx + halfW - 8, botSlotY + 2, botSlotH - 4, botVal / refScale, isGlowing ? '#4ade80' : '#fbbf24', '#ffffff');

    // Guias visuais intuitivas de TOPO e BASE (silhueta pontilhada quando vazio + rótulo claro sem sobrepor cristais)
    if (!hasTop) {
      const sy = topSlotY + Math.round(topSlotH * 0.5) - 2;
      ctx.fillStyle = topHov ? '#92e8ff' : '#3f627d';
      ctx.fillRect(fx - 5, sy - 4, 10, 1);
      ctx.fillRect(fx - 5, sy + 4, 10, 1);
      ctx.fillRect(fx - 5, sy - 4, 1, 9);
      ctx.fillRect(fx + 4, sy - 4, 1, 9);
      drawPixelTextCentered(ctx, 'TOPO', fx, topSlotY + topSlotH - 10, '#67e8f9', '#0f172a', 46, 7);
    } else {
      const topLblY = Math.max(24, fy - halfH - 8);
      drawPixelTextCentered(ctx, 'TOPO', fx, topLblY, '#67e8f9', '#0f172a', 40, 7);
    }

    if (!hasBot) {
      const sy = botSlotY + Math.round(botSlotH * 0.5) - 2;
      ctx.fillStyle = botHov ? '#fde68a' : '#6b5a34';
      ctx.fillRect(fx - 5, sy - 4, 10, 1);
      ctx.fillRect(fx - 5, sy + 4, 10, 1);
      ctx.fillRect(fx - 5, sy - 4, 1, 9);
      ctx.fillRect(fx + 4, sy - 4, 1, 9);
      drawPixelTextCentered(ctx, 'BASE', fx, botSlotY + botSlotH - 10, '#fbbf24', '#0f172a', 46, 7);
    } else {
      drawPixelTextCentered(ctx, 'BASE', fx, fy + halfH + 2, '#fbbf24', '#0f172a', 40, 7);
    }

    // Marcador '=' + indicador visual proporcional do alvo à direita da barra (estilo DragonBox sem álgebra pesada)
    const tNum = Math.max(1, Math.round(fp.targetNum || 1));
    const tDen = Math.max(1, Math.round(fp.targetDen || 1));
    const eqX = fx + halfW + 4;
    const eqCol = isGlowing ? '#ff85c8' : '#8ce8f5';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(eqX - 1, fy - 4, 9, 9);
    ctx.fillStyle = eqCol;
    ctx.fillRect(eqX, fy - 2, 7, 2);
    ctx.fillRect(eqX, fy + 1, 7, 2);

    const badgeX = eqX + 9;
    const badgeW = 14;
    const badgeH = 22;
    const badgeY = fy - Math.round(badgeH * 0.5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(badgeX - 1, badgeY - 1, badgeW + 2, badgeH + 2);
    ctx.fillStyle = isGlowing ? '#2c1336' : '#182638';
    ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
    ctx.fillStyle = isGlowing ? '#ff79c6' : '#57d1de';
    ctx.fillRect(badgeX, badgeY, badgeW, 1);
    ctx.fillRect(badgeX, badgeY + badgeH - 1, badgeW, 1);

    if (tNum === tDen) {
      // Alvo 1:1 (mesmo valor no TOPO e na BASE -> 1 cristal inteiro)
      const mini = GEM_SPRITES[fp.resultType === 'white' ? 'white_pure' : 'aqua_pure'];
      if (mini) {
        ctx.drawImage(mini, badgeX + 1, badgeY + 4, 12, 15);
      }
      P1(ctx, badgeX + 7, badgeY + 2, '#ffffff');
    } else {
      // Alvo proporcional (ex: 1/2 -> metade do vaso cristalino acesa)
      const segCount = clamp(tDen, 2, 6);
      const litCount = clamp(tNum, 1, segCount);
      const innerH = badgeH - 4;
      const segH = Math.max(2, Math.floor((innerH - (segCount - 1)) / segCount));
      let curY = badgeY + badgeH - 2 - segH;
      for (let s = 0; s < segCount; s++) {
        const lit = s < litCount;
        ctx.fillStyle = lit ? (isGlowing ? '#ff79c6' : '#67e8f9') : '#24364d';
        ctx.fillRect(badgeX + 2, curY, badgeW - 4, segH);
        if (lit) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(badgeX + 2, curY, badgeW - 4, 1);
        }
        curY -= (segH + 1);
      }
    }

    // Barra de fração centralizada
    const barW = fw - 10;
    if (isGlowing) {
      drawRing(ctx, fx, fy, 28 + glowWave * 4, '#ff69b4');
      drawRing(ctx, fx, fy, 38 + glowWave * 6, '#ffaae5');
      ctx.fillStyle = '#ff2a8d';
      ctx.fillRect(fx - R(barW * 0.5) - 1, fy - 2, barW + 2, 4);
      ctx.fillStyle = '#ff85c8';
      ctx.fillRect(fx - R(barW * 0.5), fy - 1, barW, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(fx - R(barW * 0.5) + 4, fy, barW - 8, 1);

      if ((f12 & 3) === 0) {
        drawStar(ctx, fx - 22 + (f12 % 5) * 11, fy - 14 - (f12 % 3) * 4, 2, '#ffffff', '#ff69b4');
      }
      if ((f12 & 3) === 2) {
        drawStar(ctx, fx - 16 + ((f12 + 2) % 5) * 8, fy + 12 + (f12 % 4) * 3, 2, '#ffffff', '#ffaae5');
      }

      const btnW = 44, btnH = 11;
      const bbx = fx - R(btnW * 0.5), bby = fy - 5;
      ctx.fillStyle = '#3a0d24';
      ctx.fillRect(bbx - 1, bby - 1, btnW + 2, btnH + 2);
      ctx.fillStyle = (f12 & 2) ? '#ff409a' : '#ff6eb5';
      ctx.fillRect(bbx, bby, btnW, btnH);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bbx + 1, bby + 1, btnW - 2, 1);
      drawPixelTextCentered(ctx, 'DIVIDIR!', fx, bby + 2, '#ffffff', '#3a0d24');
    } else {
      ctx.fillStyle = '#0f1a24';
      ctx.fillRect(fx - R(barW * 0.5) - 1, fy - 2, barW + 2, 4);
      ctx.fillStyle = '#3ba7b8';
      ctx.fillRect(fx - R(barW * 0.5), fy - 1, barW, 2);
      ctx.fillStyle = '#8ce8f5';
      ctx.fillRect(fx - R(barW * 0.5) + 6, fy - 1, barW - 12, 1);
    }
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

  function drawEquationAura(ctx, eq, t, members = []) {
    if (!eq || eq.broken) return;
    const f12 = Math.floor(t * SPRITE_FPS);
    const isReceptive = Boolean(eq.expanded || eq.dropHover || eq.removeHover);
    const { rx, ry } = getDynamicEquationRadius(eq, members);
    const cx = R(eq.x), cy = R(eq.y);
    const hc = Boolean(E.CanvasA11y?.isHighContrast?.());

    if (isReceptive || hc) {
      const fillCol = hc ? '#050814' : (eq.dropHover ? '#243c4a' : (eq.shadow ? '#241836' : '#1c2c3d'));
      ctx.fillStyle = fillCol;
      for (let dy = -ry + 2; dy <= ry - 2; dy++) {
        for (let dx = -rx + 2; dx <= rx - 2; dx++) {
          if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 0.92 && (hc || bay(cx + dx, cy + dy) < (eq.dropHover ? 9 : 6))) {
            ctx.fillRect(cx + dx, cy + dy, 1, 1);
          }
        }
      }
    }

    const rimA = eq.dropHover
      ? '#f2cc6b'
      : eq.removeHover
        ? '#e68a49'
        : (hc ? (eq.shadow ? '#ffea31' : '#ffffff') : (eq.shadow ? '#b8a6d9' : (eq.expanded ? '#a8d8e6' : '#d9c398')));
    const rimB = eq.dropHover
      ? '#a8d8e6'
      : eq.removeHover
        ? '#c45131'
        : (hc ? (eq.shadow ? '#c084fc' : '#92e8ff') : (eq.shadow ? '#5e4d82' : (eq.expanded ? '#5e96ab' : '#8c7248')));

    const numDots = Math.max(76, Math.round(rx * 1.8));
    for (let a = 0; a < numDots; a++) {
      const ang = (a / numDots) * Math.PI * 2;
      const wave = Math.sin(ang * 4 + f12 * 0.6) * (isReceptive ? 1.2 : 0.7);
      const px = R(cx + Math.cos(ang) * (rx + wave));
      const py = R(cy + Math.sin(ang) * (ry + wave * 0.6));
      P1(ctx, px, py, ((a + f12) & 1) ? rimA : rimB);
    }

    if (members && members.length > 0) {
      const sorted = members.slice().sort((a, b) => a.x - b.x);
      const beamHi = eq.shadow ? '#e2d4f7' : '#fff6cc';
      const beamLo = eq.shadow ? '#8572ab' : '#68b8c4';
      for (let i = 0; i < sorted.length - 1; i++) {
        const p1 = sorted[i], p2 = sorted[i + 1];
        const x1 = R(p1.x), y1 = R(p1.y);
        const x2 = R(p2.x), y2 = R(p2.y);
        const steps = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const lx = R(x1 + (x2 - x1) * u);
          const ly = R(y1 + (y2 - y1) * u + Math.sin(u * Math.PI * 2 + f12 * 0.8) * 1.1);
          P1(ctx, lx, ly, ((s + f12) & 1) ? beamHi : beamLo);
          P1(ctx, lx, ly + 1, beamLo);
        }
      }
      for (const m of sorted) {
        drawRing(ctx, R(m.x), R(m.y), 11, eq.shadow ? '#8572ab' : '#68b8c4');
      }
    } else if (!isReceptive) {
      const lineY = cy + ((f12 & 1) ? 0 : 1);
      for (let x = cx - rx + 6; x <= cx + rx - 6; x += 2) {
        P1(ctx, x, lineY, eq.shadow ? '#8572ab' : '#a8d8e6');
      }
    }

    if (eq.dropHover || eq.removeHover) {
      const label = eq.dropHover ? 'Solte para adicionar' : 'Solte para retirar';
      const bw = 96, bh = 13;
      const bx = clamp(R(cx - bw / 2), 6, W - bw - 6);
      const by = Math.max(22, R(cy - ry - 16));
      drawParchmentBox(ctx, bx, by, bw, bh);
      drawPixelTextCentered(ctx, label, bx + bw / 2, by + 3, eq.dropHover ? '#3e7338' : '#8c2d1f', null, bw - 6, 9);
    }
  }

  // ============================================================================
  // 2. CRISTAL GIGANTE DE CADA GUARDIÃ + OBSTÁCULOS + PORTÃO ANCESTRAL FINAL
  // ============================================================================
  const GIANT_BIOME_CRYSTAL_CACHE = {};

  function buildGiantBiomeCrystal(biomeKey, guardianKey, pal, crackStage = 0, flashMode = false) {
    const CW = 136, CH = 104;
    const c = document.createElement('canvas');
    c.width = CW;
    c.height = CH;
    c.hib = true;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const put = (px, py, col) => {
      if (px >= 0 && py >= 0 && px < CW && py < CH) {
        x.fillStyle = col;
        x.fillRect(px, py, 1, 1);
      }
    };

    const cx = 68;
    const drawSpire = (sx, sy, sw, sh, tilt) => {
      for (let py = 0; py < sh; py++) {
        const hw = Math.max(1, Math.round(sw * (1 - py / sh)));
        const ox = Math.round((py / sh) * tilt);
        for (let dx = -hw; dx <= hw; dx++) {
          const px = sx + ox + dx, y = sy + py;
          if (flashMode) { put(px, y, '#ffffff'); continue; }
          const ndx = dx / Math.max(1, hw);
          let col = pal.M;
          if (Math.abs(ndx) > 0.85) col = ndx < 0 ? pal.H : pal.K;
          else if (ndx < -0.25) col = ((px + y) & 1) ? pal.L : pal.M;
          else if (ndx > 0.35) col = pal.D;
          put(px, y, col);
        }
      }
    };
    drawSpire(cx - 46, 0, 14, 54, -12);
    drawSpire(cx + 46, 0, 14, 54, 12);
    drawSpire(cx - 32, 0, 13, 70, -6);
    drawSpire(cx + 32, 0, 13, 70, 6);

    const maxHW = 46;
    for (let py = 0; py < 100; py++) {
      let hw = maxHW;
      if (py < 16) hw = Math.round(32 + (py / 16) * 14);
      else if (py > 56) hw = Math.max(3, Math.round(maxHW * (1 - (py - 56) / 44)));

      for (let dx = -hw; dx <= hw; dx++) {
        const px = cx + dx;
        if (flashMode) { put(px, py, '#ffffff'); continue; }
        const ndx = dx / Math.max(1, hw);
        const adx = Math.abs(ndx);
        let col = pal.M;
        if (adx > 0.92 || py === 99) col = ndx < 0 ? pal.W : pal.K;
        else if (Math.abs(adx - 0.48) < 0.05) col = pal.H;
        else if (ndx < -0.48) col = ((px + py) & 1) ? pal.H : pal.L;
        else if (ndx < 0) col = ((px + py) & 1) ? pal.L : pal.M;
        else if (ndx < 0.48) col = pal.D;
        else col = pal.K;
        put(px, py, col);
      }
    }

    const actorSet = E.SpriteBank && E.SpriteBank[guardianKey];
    if (!flashMode && actorSet && actorSet.back_silhouette) {
      const silSpr = actorSet.back_silhouette[0];
      if (biomeKey === 'river') {
        // Realce luminoso interno atrás da silhueta da Irecê para máximo contraste no cristal turquesa
        x.fillStyle = 'rgba(215, 255, 255, 0.28)';
        x.fillRect(cx - 24, 18, 48, 56);
      }
      x.globalAlpha = 0.96;
      x.drawImage(silSpr, cx - Math.round(silSpr.width / 2), 14);
      x.globalAlpha = 1.0;

      const crackPaths = [
        [[-10, 14], [-7, 24], [-3, 34], [2, 44], [6, 54], [3, 66], [0, 76]],
        [[18, 18], [14, 28], [8, 38], [2, 46], [-8, 56], [-15, 68], [-10, 82]],
        [[-24, 26], [-18, 36], [-10, 46], [0, 54], [12, 64], [20, 76], [8, 90]]
      ];
      for (let s = 0; s < crackStage; s++) {
        const path = crackPaths[s];
        for (let i = 0; i < path.length - 1; i++) {
          const [x0, y0] = path[i], [x1, y1] = path[i + 1];
          const steps = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
          for (let k = 0; k <= steps; k++) {
            const u = k / steps;
            const rx = Math.round(cx + x0 + (x1 - x0) * u);
            const ry = Math.round(y0 + (y1 - y0) * u);
            put(rx, ry, '#ffffff');
            put(rx + 1, ry, pal.H);
          }
        }
      }
    }
    return c;
  }

  function getGiantBiomeCrystalFrames(biomeKey) {
    if (GIANT_BIOME_CRYSTAL_CACHE[biomeKey]) return GIANT_BIOME_CRYSTAL_CACHE[biomeKey];
    const cfg = biomeKey === 'forest'
      ? { actor: 'araci', pal: { W: '#ebffe6', H: '#9be884', L: '#63b54d', M: '#3a7a2c', D: '#24521c', K: '#143310' } }
      : biomeKey === 'river'
        ? { actor: 'irece', pal: { W: '#ebffff', H: '#aef5fa', L: '#6dd0de', M: '#42a3b8', D: '#2a7587', K: '#154454' } }
        : { actor: 'jurema', pal: { W: '#fff6d9', H: '#f7c272', L: '#d97a41', M: '#9e4724', D: '#6b2914', K: '#3d1409' } };
    GIANT_BIOME_CRYSTAL_CACHE[biomeKey] = [
      buildGiantBiomeCrystal(biomeKey, cfg.actor, cfg.pal, 0, false),
      buildGiantBiomeCrystal(biomeKey, cfg.actor, cfg.pal, 1, false),
      buildGiantBiomeCrystal(biomeKey, cfg.actor, cfg.pal, 2, false),
      buildGiantBiomeCrystal(biomeKey, cfg.actor, cfg.pal, 3, false),
      buildGiantBiomeCrystal(biomeKey, cfg.actor, cfg.pal, 0, true)
    ];
    return GIANT_BIOME_CRYSTAL_CACHE[biomeKey];
  }

  function drawGiantBiomeCrystal(ctx, biomeKey, crackRatio, flashMode, broken, t) {
    if (broken) return;
    const frames = getGiantBiomeCrystalFrames(biomeKey);
    const stage = clamp(Math.floor(crackRatio * 3), 0, 3);
    const spr = flashMode ? frames[4] : frames[stage];
    const w = spr.width * 0.5, h = spr.height * 0.5;
    const crystalY = Math.max(22, E.SAFE_ZONES?.HUD_TOP_MAX_Y || 22);
    ctx.drawImage(spr, RH(176 - w / 2), crystalY, w, h);
    if (!flashMode && (Math.floor(t * SPRITE_FPS) & 1) === 0) {
      P1(ctx, 176, crystalY + 20, '#ffffff');
    }
  }

  function drawBiomeObstacle(ctx, biomeKey, decayRatio, t) {
    if (decayRatio >= 1) return;
    const f12 = Math.floor(t * SPRITE_FPS);
    const maxH = R((1 - decayRatio) * 94);
    if (maxH <= 2) return;
    const baseX = 282, baseY = 142;

    if (biomeKey === 'forest') {
      // Muralha de raízes entrelaçadas, tronco musgoso e cipós (Mundo 2 — Floresta)
      const barkDark = '#1a110d', barkMid = '#362319', barkHi = '#543928';
      const mossDark = '#21471f', mossMid = '#3d7a36', mossHi = '#78c958';
      const vineCol = '#4ca13f', sapCol = '#8ff582';

      for (let dy = 0; dy < maxH; dy++) {
        const y = baseY - dy;
        const flare = dy < 18 ? (18 - dy) * 0.45 : 0;
        const tap = 1 - (dy / 110) * 0.35;
        const hw = Math.max(5, R(16 * tap + flare + Math.sin(dy * 0.19) * 2.2));
        for (let dx = -hw; dx <= hw; dx++) {
          const x = baseX + dx;
          const groove = Math.abs((dx + Math.round(Math.sin(dy * 0.14) * 3)) % 7);
          let col = barkMid;
          if (Math.abs(dx) >= hw - 1 || dy === maxH - 1 || groove === 0) col = barkDark;
          else if (dx < -hw * 0.2 && groove >= 3) col = barkHi;

          // Musgo orgânico agarrado à casca e no topo
          const mossWave = Math.sin(dx * 0.35 + dy * 0.22);
          if (dy > maxH - 6 || (mossWave > 0.68 && dx < hw * 0.45)) {
            col = dy > maxH - 3 ? mossHi : (dx < 0 ? mossMid : mossDark);
          }
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
        // Cipós entrelaçados e folhinhas saindo dos flancos
        if (dy > 8 && dy < maxH - 6 && (dy % 11 === 0)) {
          const vx = baseX + Math.round(Math.sin(dy * 0.15) * 11);
          ctx.fillStyle = vineCol;
          ctx.fillRect(vx - 3, y, 7, 2);
          P1(ctx, vx - 4, y + 1, mossHi);
          P1(ctx, vx + 4, y - 1, mossDark);
        }
        if (decayRatio > 0.15 && dy % 8 === 0) {
          P1(ctx, baseX + ((dy * 3) % 11) - 5, y, (f12 & 1) ? '#ffffff' : sapCol);
        }
      }
      return;
    }

    if (biomeKey === 'river') {
      // Barragem de pedras de rio polidas/arredondadas com musgo úmido e filetes d'água (Mundo 3 — Rio)
      const stones = [
        { ox: -8, oy: 7, rx: 13, ry: 8 },
        { ox: 9, oy: 6, rx: 12, ry: 7 },
        { ox: 0, oy: 17, rx: 16, ry: 8 },
        { ox: -10, oy: 28, rx: 11, ry: 7 },
        { ox: 8, oy: 29, rx: 12, ry: 7 },
        { ox: -1, oy: 40, rx: 14, ry: 8 },
        { ox: -8, oy: 52, rx: 10, ry: 7 },
        { ox: 7, oy: 53, rx: 10, ry: 7 },
        { ox: 0, oy: 65, rx: 12, ry: 7 },
        { ox: -3, oy: 77, rx: 10, ry: 6 },
        { ox: 2, oy: 87, rx: 8, ry: 5 }
      ];
      const stRim = '#162330', stDark = '#293e52', stMid = '#46647d', stHi = '#7398b5', stWet = '#bcecf5';
      const mossCol = '#2c7d6b', foamCol = '#d9fcff';

      for (let idx = 0; idx < stones.length; idx++) {
        const s = stones[idx];
        if (s.oy - s.ry >= maxH) continue;
        const cx = baseX + s.ox;
        const cy = baseY - s.oy;
        for (let py = -s.ry; py <= s.ry; py++) {
          const wy = cy + py;
          if (wy < baseY - maxH) continue;
          for (let px = -s.rx; px <= s.rx; px++) {
            const d = (px * px) / (s.rx * s.rx) + (py * py) / (s.ry * s.ry);
            if (d > 1) continue;
            let col = stMid;
            if (d > 0.78) col = stRim;
            else if (px < -s.rx * 0.25 && py < -s.ry * 0.2) col = d < 0.35 ? stWet : stHi;
            else if (px > s.rx * 0.2 || py > s.ry * 0.3) col = stDark;
            else if (py < -s.ry * 0.45 && ((px + idx) & 3) === 0) col = mossCol;
            P1(ctx, cx + px, wy, col);
          }
        }
      }
      // Filetes d'água escorrendo pelas frestas das pedras polidas
      for (let stream = 0; stream < 2; stream++) {
        const sx = baseX + (stream === 0 ? -5 : 6);
        for (let dy = 2; dy < Math.min(maxH - 4, 72); dy += 4) {
          const dropY = baseY - dy + (f12 % 4);
          if (dropY <= baseY) {
            P1(ctx, sx, dropY, ((dy + f12) & 2) ? foamCol : '#57d1de');
          }
        }
      }
      if (decayRatio > 0.15) {
        for (let dy = 6; dy < maxH; dy += 10) {
          P1(ctx, baseX + ((dy * 5) % 13) - 6, baseY - dy, (f12 & 1) ? '#ffffff' : '#6bd4db');
        }
      }
      return;
    }

    // Rocha sertaneja estratificada em ocre/terracota com mandacaru lateral (Mundo 4 — Caatinga)
    const sandRim = '#301912', sandDark = '#613020', sandMid = '#8f4c31', sandOchre = '#bd7042', sandHi = '#e39c62';
    for (let dy = 0; dy < maxH; dy++) {
      const y = baseY - dy;
      const ledge = (dy % 18) < 3 ? 2 : 0;
      const tap = 1 - (dy / 108) * 0.38;
      const hw = Math.max(5, R(19 * tap + ledge + (Math.sin(dy * 0.22) > 0.3 ? 1 : -1)));
      const stratum = Math.floor(dy / 7) % 3;
      for (let dx = -hw; dx <= hw; dx++) {
        const x = baseX + dx;
        let col = stratum === 0 ? sandMid : (stratum === 1 ? sandOchre : sandDark);
        if (Math.abs(dx) >= hw - 1 || dy === maxH - 1 || dy % 18 === 0) col = sandRim;
        else if (dx < -hw * 0.28) col = stratum === 1 ? sandHi : sandOchre;
        else if (dx > hw * 0.32) col = sandDark;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
      if (decayRatio > 0.15 && dy % 9 === 0) {
        P1(ctx, baseX + ((dy * 3) % 11) - 5, y, (f12 & 1) ? '#ffffff' : '#ff9100');
      }
    }
    // Mandacaru estilizado acoplado ao flanco esquerdo da rocha sertaneja
    if (maxH > 32) {
      const cx = baseX - 21;
      const ch = Math.min(34, maxH - 12);
      ctx.fillStyle = '#244a1c';
      ctx.fillRect(cx - 2, baseY - ch, 5, ch);
      ctx.fillStyle = '#4f8f38';
      ctx.fillRect(cx - 1, baseY - ch + 1, 3, ch - 2);
      ctx.fillStyle = '#8ed46a';
      ctx.fillRect(cx - 1, baseY - ch + 2, 1, ch - 4);
      // Braço esquerdo do mandacaru
      ctx.fillStyle = '#244a1c';
      ctx.fillRect(cx - 7, baseY - 22, 5, 4);
      ctx.fillRect(cx - 7, baseY - 30, 4, 10);
      ctx.fillStyle = '#4f8f38';
      ctx.fillRect(cx - 6, baseY - 29, 2, 8);
      // Flor sertaneja no topo
      P1(ctx, cx, baseY - ch - 1, '#fff8db');
      P1(ctx, cx - 1, baseY - ch, '#ffb35c');
    }
  }

  function drawBiomeAmbientFX(ctx, biomeKey, tq, isLit = false, reducedMotion = false) {
    const f12 = reducedMotion ? 0 : Math.floor(tq * SPRITE_FPS);
    if (biomeKey === 'river') {
      // Reflexos d'água animados em grade inteira na superfície do rio (y = 152..177)
      const streakCols = isLit ? ['#ffffff', '#aef5fa', '#6dd0de'] : ['#76b8c4', '#4a8594', '#335d6e'];
      for (let i = 0; i < 14; i++) {
        const rowY = 153 + (i % 6) * 4;
        const speed = (i % 3) + 1;
        const rawX = (i * 29 + f12 * speed * ((i & 1) ? 1 : -1)) % (W + 16);
        const rx = rawX < -8 ? rawX + W + 16 : rawX;
        const rw = 4 + (i % 4) * 2;
        ctx.fillStyle = streakCols[i % streakCols.length];
        ctx.fillRect(R(rx), rowY, rw, 1);
      }
      // Espuma animada nas duas cachoeiras laterais (x = 40..58 e x = 258..278)
      const foamCol = isLit ? '#ffffff' : '#9ee5ed';
      for (const baseFx of [44, 264]) {
        for (let k = 0; k < 5; k++) {
          const fx = baseFx + ((k * 5) % 14);
          const fy = 46 + ((k * 17 + f12 * 3) % 90);
          ctx.fillStyle = foamCol;
          ctx.fillRect(fx, fy, 1, 3);
        }
        // Borrifo na base da queda
        ctx.fillStyle = isLit ? '#e6ffff' : '#6caac4';
        ctx.fillRect(baseFx + (f12 & 1), 139, 10, 1);
      }
    } else if (biomeKey === 'forest') {
      // Pontos suaves de luz filtrada no dossel e no musgo (fora do miolo das gemas)
      const moteCol = isLit ? '#d4ff9e' : '#7ec456';
      const coords = [
        [28, 30], [74, 34], [254, 32], [292, 36],
        [46, 138], [148, 140], [232, 139]
      ];
      for (let i = 0; i < coords.length; i++) {
        const [bx, by] = coords[i];
        const dx = reducedMotion ? 0 : ((f12 + i * 3) % 5) - 2;
        const dy = reducedMotion ? 0 : (((f12 >> 1) + i) & 1) * -1;
        if (((f12 + i) % 3) !== 0 || reducedMotion) {
          P1(ctx, bx + dx, by + dy, (i & 1) ? moteCol : '#fff6cc');
        }
      }
    } else if (biomeKey === 'caatinga') {
      // Cintilação solar dourada no topo direito e pedrinhas quentes na borda do solo
      const glintCol = isLit ? '#fff8db' : '#d9964e';
      const glints = [[254, 32], [268, 38], [246, 40], [64, 140], [184, 141], [238, 139]];
      for (let i = 0; i < glints.length; i++) {
        const [gx, gy] = glints[i];
        if (reducedMotion || ((f12 + i) % 4) < 2) {
          P1(ctx, gx, gy, (i < 3 && isLit) ? '#ffffff' : glintCol);
        }
      }
    }
  }

  const SANCTUARY_GATE = Object.freeze({
    gx: 274,
    gy: 26,
    gw: 61,
    gh: 116,
    frameX: 244,
    frameY: 26,
    frameW: 61,
    frameH: 116,
    lintelX: 246,
    lintelY: 28,
    lintelW: 57,
    lintelH: 11,
    innerX: 248,
    innerY: 39,
    innerW: 53,
    innerH: 103
  });

  const SANCTUARY_DOOR_SOCKETS = Object.freeze({
    forest:   { x: 256, y: 33, col: '#69f0ae', hi: '#b9f6ca', dark: '#1b5e20', label: 'Esmeralda Primordial', threshold: 0.25 },
    river:    { x: 268, y: 32, col: '#40c4ff', hi: '#b3e5fc', dark: '#01579b', label: 'Turmalina Paraíba Primordial', threshold: 0.50 },
    caatinga: { x: 280, y: 32, col: '#ff9100', hi: '#ffe082', dark: '#bf360c', label: 'Opala de Fogo Primordial', threshold: 0.75 },
    fairy:    { x: 292, y: 33, col: '#e040fb', hi: '#f3e5f5', dark: '#6a1b9a', label: 'Gema da Fada', threshold: 0.99 }
  });

  function drawBeginningCaveInteriorClipped(ctx, t) {
    const f12 = Math.floor(t * SPRITE_FPS);
    const { gx, innerX, innerY, innerW, innerH } = SANCTUARY_GATE;

    // Interior mostra exatamente o INÍCIO DA CAVERNA (feixe de luz vertical da queda inicial + musgo da Fase 1)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(innerX, innerY, innerW, innerH);
    ctx.fillStyle = 'rgba(158, 240, 255, 0.28)';
    ctx.fillRect(gx - 12, innerY, 24, innerH - 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(gx - 5, innerY, 10, innerH - 10);

    // Base de pedra e musgo da entrada inicial da caverna dentro do vão
    ctx.fillStyle = '#2d2428';
    ctx.fillRect(innerX, innerY + innerH - 8, innerW, 8);
    ctx.fillStyle = '#3e7338';
    ctx.fillRect(innerX, innerY + innerH - 12, innerW, 5);
    ctx.fillStyle = '#7ec456';
    ctx.fillRect(innerX, innerY + innerH - 12, innerW, 2);

    // Poeira cristalina na fresta de luz inicial
    ctx.fillStyle = '#9ef0ff';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(gx - 9 + i * 6, innerY + 12 + ((f12 + i * 5) % 48), 2, 2);
    }
  }

  function drawAncientSanctuaryGate(ctx, sealRatio, openRatio, t, customSockets = null, useCaveInterior = false) {
    const f12 = Math.floor(t * SPRITE_FPS);
    const {
      gx, frameX, frameY, frameW, frameH,
      lintelX, lintelY, lintelW, lintelH,
      innerX, innerY, innerW, innerH
    } = SANCTUARY_GATE;

    // Paleta monumental índigo + dourado alinhada à arte do Menu e do Mapa
    const INDIGO_DEEP = '#090e26';
    const INDIGO_DARK = '#132052';
    const INDIGO_MID = '#1f367d';
    const INDIGO_LIGHT = '#3154b0';
    const INDIGO_HI = '#5c88e6';
    const GOLD_DARK = '#7d5010';
    const GOLD_MID = '#c98d22';
    const GOLD_HI = '#f7c948';
    const GOLD_CREAM = '#fff3b0';

    const clampFill = (x, y, w, h, col) => {
      const x0 = Math.max(frameX, R(x));
      const y0 = Math.max(frameY, R(y));
      const x1 = Math.min(frameX + frameW, R(x + w));
      const y1 = Math.min(frameY + frameH, R(y + h));
      if (x1 > x0 && y1 > y0) {
        ctx.fillStyle = col;
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
    };

    const socketEntries = Object.entries(SANCTUARY_DOOR_SOCKETS);
    const socketState = {};
    let litCount = 0;
    for (const [key, s] of socketEntries) {
      const isLit = customSockets ? Boolean(customSockets[key]) : (sealRatio >= s.threshold);
      socketState[key] = isLit;
      if (isLit) litCount++;
    }

    // 1. Silhueta arqueada escalonada do Arco Monumental (substitui o bloco marrom plano)
    for (let row = 0; row < 13; row++) {
      const y = frameY + row;
      const inset = row < 2 ? 12 - row * 3 : (row < 6 ? Math.max(2, 7 - row) : (row < 10 ? 1 : 0));
      const rowX = frameX + inset;
      const rowW = frameW - inset * 2;
      clampFill(rowX, y, rowW, 1, row === 0 ? GOLD_DARK : INDIGO_DEEP);
      if (row >= 1 && rowW > 4) {
        clampFill(rowX + 1, y, rowW - 2, 1, row <= 2 ? INDIGO_LIGHT : INDIGO_DARK);
      }
      // Filete dourado acompanhando a curvatura externa do arco
      if (row >= 1 && row <= 11) {
        clampFill(rowX + 1, y, 1, 1, row < 5 ? GOLD_HI : GOLD_MID);
        clampFill(rowX + rowW - 2, y, 1, 1, row < 5 ? GOLD_HI : GOLD_MID);
      }
    }
    // Corpo principal dos pilares laterais + soleira monumental (y = 39..142)
    clampFill(frameX, innerY, 4, innerH, INDIGO_DEEP);
    clampFill(frameX + frameW - 4, innerY, 4, innerH, INDIGO_DEEP);
    clampFill(frameX, frameY + frameH - 6, frameW, 6, INDIGO_DEEP);
    clampFill(frameX + 1, frameY + frameH - 5, frameW - 2, 4, INDIGO_DARK);
    clampFill(frameX + 2, frameY + frameH - 5, frameW - 4, 1, INDIGO_LIGHT);
    clampFill(frameX + 6, frameY + frameH - 6, frameW - 12, 1, GOLD_MID);

    // Pilares laterais esculpidos com capitéis dourados, folhas/runas em relevo e cristais na base
    for (const px of [frameX + 1, frameX + frameW - 4]) {
      clampFill(px, innerY, 3, innerH - 5, INDIGO_MID);
      clampFill(px + 1, innerY + 2, 1, innerH - 9, INDIGO_LIGHT);
      // Capitel dourado superior
      clampFill(px, innerY, 3, 4, GOLD_MID);
      clampFill(px, innerY, 3, 1, GOLD_HI);
      clampFill(px + 1, innerY + 1, 1, 1, GOLD_CREAM);
      // Relevos rúnicos ao longo da coluna
      for (let ry = innerY + 10; ry < innerY + innerH - 22; ry += 11) {
        clampFill(px, ry, 3, 1, INDIGO_HI);
        clampFill(px + 1, ry + 1, 1, 3, INDIGO_HI);
        clampFill(px + 1, ry + 2, 1, 1, GOLD_MID);
      }
      // Pequenos cristais luminosos nos pedestais dos pilares (como no Menu)
      const baseCryY = innerY + innerH - 13;
      clampFill(px, baseCryY, 3, 7, INDIGO_DARK);
      clampFill(px + 1, baseCryY + 1, 1, 5, '#40c4ff');
      clampFill(px + 1, baseCryY + 1, 1, 2, '#ffffff');
      clampFill(px, baseCryY + 3, 1, 3, '#e040fb');
      clampFill(px + 2, baseCryY + 4, 1, 2, '#69f0ae');
    }

    // 2. Interior revelado quando o portão desliza ao abrir (clipado estritamente ao vão interno)
    const clampedOpen = clamp(openRatio, 0, 1);
    if (clampedOpen > 0.02) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(innerX, innerY, innerW, innerH);
      ctx.clip();
      if (useCaveInterior) {
        drawBeginningCaveInteriorClipped(ctx, t);
      } else {
        drawNextBiomePanorama(ctx, 'kingdom', clampedOpen, t, innerX, innerY, innerW, innerH);
      }
      ctx.restore();
    }

    // 3. Folhas duplas monumentais índigo & dourado com insígnia da Fada e runas cristalinas
    const split = R(easeInOut(clampedOpen) * 24);
    const leafW = Math.max(2, 26 - split);
    const runeCols = [
      socketState.forest ? '#69f0ae' : INDIGO_LIGHT,
      socketState.river ? '#40c4ff' : INDIGO_LIGHT,
      socketState.caatinga ? '#ff9100' : INDIGO_LIGHT,
      socketState.fairy ? '#e040fb' : INDIGO_LIGHT
    ];

    for (const side of [-1, 1]) {
      const lx = side < 0 ? innerX : (innerX + innerW - leafW);
      clampFill(lx, innerY, leafW, innerH - 6, INDIGO_DARK);
      if (leafW > 4) {
        clampFill(lx + 1, innerY + 1, leafW - 2, innerH - 8, INDIGO_MID);
      }
      // Moldura interna em filigrana dourada
      if (leafW > 6) {
        clampFill(lx + 2, innerY + 2, leafW - 4, 1, GOLD_MID);
        clampFill(lx + 2, innerY + innerH - 9, leafW - 4, 1, GOLD_MID);
        clampFill(side < 0 ? lx + 2 : lx + leafW - 3, innerY + 2, 1, innerH - 10, GOLD_DARK);
      }

      // Asas da Fada/Borboleta em filigrana dourada no alto de cada folha (separam ao abrir!)
      if (leafW >= 12) {
        const seamX = side < 0 ? (lx + leafW - 2) : (lx + 1);
        const wingDir = side;
        for (let wy = 0; wy < 14; wy++) {
          const span = wy < 4 ? wy + 3 : (wy < 9 ? 7 - (wy - 4) : (wy < 12 ? 4 : 2));
          for (let wx = 1; wx <= span; wx++) {
            const px = seamX + wingDir * wx;
            const py = innerY + 8 + wy;
            const isEdge = wx === span || wy === 0 || wy === 13;
            const col = isEdge ? GOLD_HI : (socketState.fairy ? '#e040fb' : INDIGO_HI);
            clampFill(px, py, 1, 1, col);
          }
        }
        // Núcleo central da insígnia dividido na junção
        clampFill(seamX, innerY + 11, 1, 8, socketState.fairy ? GOLD_CREAM : GOLD_MID);

        // Medalhões rúnicos verticais abaixo da asa (acendem conforme os 4 encaixes!)
        const runeCx = side < 0 ? lx + R(leafW * 0.45) : lx + R(leafW * 0.55);
        const topRuneCol = side < 0 ? runeCols[0] : runeCols[1];
        const botRuneCol = side < 0 ? runeCols[2] : runeCols[3];
        const topLit = side < 0 ? socketState.forest : socketState.river;
        const botLit = side < 0 ? socketState.caatinga : socketState.fairy;

        for (const [ry, rCol, rLit] of [[innerY + 36, topRuneCol, topLit], [innerY + 62, botRuneCol, botLit]]) {
          // Moldura losango dourada
          clampFill(runeCx - 4, ry - 4, 9, 9, GOLD_DARK);
          clampFill(runeCx - 3, ry - 3, 7, 7, GOLD_MID);
          clampFill(runeCx - 2, ry - 2, 5, 5, INDIGO_DEEP);
          clampFill(runeCx - 1, ry - 1, 3, 3, rLit ? rCol : INDIGO_DARK);
          if (rLit) {
            clampFill(runeCx, ry, 1, 1, '#ffffff');
            clampFill(runeCx - 3, ry - 3, 1, 1, GOLD_CREAM);
            // Linha energética rúnica vertical ligando ao arco
            clampFill(runeCx, ry - 9, 1, 4, rCol);
            clampFill(runeCx, ry + 6, 1, 4, rCol);
          }
        }
      }

      // Fenda central dourada entre as duas folhas
      const seamCol = litCount >= 4 ? ((f12 & 1) ? GOLD_CREAM : GOLD_HI) : (litCount > 0 ? GOLD_HI : GOLD_MID);
      clampFill(side < 0 ? lx + leafW - 2 : lx, innerY, 2, innerH - 6, seamCol);
    }

    // 4. Verga superior em Arco Índigo e Dourado abrigando os 4 Relicários Primordiais
    clampFill(lintelX, lintelY, lintelW, lintelH, INDIGO_DARK);
    clampFill(lintelX + 2, lintelY, lintelW - 4, 1, GOLD_HI);
    clampFill(lintelX + 1, lintelY + 1, lintelW - 2, 1, INDIGO_HI);
    clampFill(lintelX, lintelY + lintelH - 2, lintelW, 1, GOLD_MID);
    clampFill(lintelX, lintelY + lintelH - 1, lintelW, 1, GOLD_DARK);

    // Crista central no topo da verga (estritamente dentro de frameY..frameY+frameH)
    clampFill(gx - 2, frameY + 1, 5, 2, GOLD_HI);
    clampFill(gx - 1, frameY + 1, 3, 1, GOLD_CREAM);

    // 4 Encaixes das Gemas Primordiais cravados na verga superior
    for (let i = 0; i < socketEntries.length; i++) {
      const [key, s] = socketEntries[i];
      const rx = s.x;
      const ry = s.y;
      const unlocked = socketState[key];

      // Engaste octogonal dourado
      clampFill(rx - 4, ry - 4, 9, 9, INDIGO_DEEP);
      clampFill(rx - 3, ry - 4, 7, 9, GOLD_DARK);
      clampFill(rx - 4, ry - 3, 9, 7, GOLD_DARK);
      clampFill(rx - 3, ry - 3, 7, 7, unlocked ? GOLD_HI : GOLD_MID);
      clampFill(rx - 3, ry - 3, 1, 1, GOLD_CREAM);

      if (unlocked) {
        clampFill(rx - 2, ry - 2, 5, 5, s.dark);
        clampFill(rx - 2, ry - 2, 4, 4, s.col);
        clampFill(rx - 2, ry - 2, 2, 2, s.hi);
        clampFill(rx - 1, ry - 1, 1, 1, '#ffffff');
        // Brilho cintilante estritamente contido dentro da moldura (y >= frameY)
        if (((f12 + i) & 3) === 0) {
          clampFill(rx, Math.max(frameY, ry - 4), 1, 1, '#ffffff');
          clampFill(rx - 4, ry, 1, 1, s.hi);
          clampFill(rx + 4, ry, 1, 1, s.hi);
        }
      } else {
        // Cavidade vazia com leve runa indicativa da cor aguardada
        clampFill(rx - 2, ry - 2, 5, 5, INDIGO_DEEP);
        clampFill(rx - 2, ry - 2, 5, 1, '#050814');
        clampFill(rx, ry, 1, 1, s.dark);
      }
    }
  }

  // ============================================================================
  // 3. CENÁRIOS HI-BIT 640x360 PROCEDURAIS (CACHE LAZY POR BIOMA)
  // ============================================================================
  const BIOME_PALETTES = WORLD_SPRITES.BIOME_PALETTES || {};

  const BIOME_BG_CACHE = {};

  function paintBackgroundSkyBands(put, skyBands, maxSkyY = 290) {
    for (let y = 0; y < HH; y++) {
      const t = clamp(y / maxSkyY, 0, 0.999) * 3;
      const b0 = Math.floor(t);
      const frac = t - b0;
      for (let x = 0; x < HW; x++) {
        let b = b0;
        if (b < 3 && bay(x, y) / 16 < frac) b++;
        put(x, y, skyBands[b]);
      }
    }
  }

  function renderForestBg(put, P, mode, rnd) {
    paintBackgroundSkyBands(put, P.sky, 285);

    // 1. Raios diagonais suaves de dossel luminoso (baixo ruído atrás das gemas)
    for (const [rayX, rayW] of [[170, 26], [340, 34], [486, 24]]) {
      for (let y = 20; y < 284; y++) {
        const cx = rayX + Math.round((y - 20) * 0.22);
        for (let dx = -rayW; dx <= rayW; dx++) {
          const edge = 1 - Math.abs(dx) / rayW;
          if (edge > 0.25 && bay(cx + dx, y) / 16 < edge * (mode === 'lit' ? 0.34 : 0.18)) {
            put(cx + dx, y, P.sky[3]);
          }
        }
      }
    }

    // 2. Troncos gigantes com raízes sapopemas alargadas na base
    for (const [cx, hw] of [[68, 26], [202, 22], [434, 24], [556, 28]]) {
      for (let y = 26; y < 286; y++) {
        const rootFlare = y > 224 ? Math.round(Math.pow((y - 224) / 62, 1.5) * 26) : 0;
        const sway = Math.round(Math.sin(y * 0.03 + cx) * 2);
        const curHW = hw + rootFlare;
        for (let dx = -curHW; dx <= curHW; dx++) {
          const px = cx + dx + sway;
          const mistFade = (y - 228) / 58;
          if (mistFade > 0 && y < 268 && bay(px, y) / 16 < mistFade * 0.45) continue;
          const isLitEdge = dx < -curHW * 0.38 && ((px + y) & 1) === 0;
          put(px, y, isLitEdge ? P.midHi : P.far);
        }
      }
    }

    // 3. Troncos médios enquadrando as bordas laterais + casca vertical
    for (const [cx, hw] of [[18, 22], [622, 22]]) {
      for (let y = 0; y < 292; y++) {
        const flare = y > 236 ? Math.round((y - 236) * 0.35) : 0;
        for (let dx = -(hw + flare); dx <= hw + flare; dx++) {
          const px = cx + dx;
          const grain = Math.abs((dx * 3 + Math.round(Math.sin(y * 0.09) * 2)) % 9);
          const col = grain < 2 ? P.bark[0] : (dx < 0 && grain > 5 ? P.bark[2] : P.bark[1]);
          put(px, y, col);
        }
      }
    }

    // 4. Dossel frondoso superior e cipós pendentes principalmente nas laterais
    for (let x = 0; x < HW; x++) {
      const sideArch = (x < 118 || x > 522) ? 26 : 0;
      const archH = Math.round(24 + sideArch + Math.sin(x * 0.035) * 6 + Math.cos(x * 0.09) * 3);
      for (let y = 0; y < archH; y++) {
        const d = (archH - y) / Math.max(1, archH);
        const leafBunch = ((Math.floor(x / 10) + Math.floor(y / 6)) & 1) === 0;
        let col = P.canopy[1];
        if (d < 0.22) col = leafBunch ? P.canopy[3] : P.canopy[2];
        else if (d < 0.55) col = P.canopy[2];
        else if (d > 0.85) col = P.canopy[0];
        put(x, y, col);
      }
      if ((x < 134 || x > 506) && (x % 13) < 2) {
        const vLen = 10 + ((x * 7) % 24);
        for (let vy = 0; vy < vLen; vy++) {
          const swayX = x + Math.round(Math.sin(vy * 0.25) * 2);
          put(swayX, archH + vy, vy < vLen - 4 ? P.vine[1] : P.vine[2]);
          if (vy % 6 === 2) put(swayX + ((vy & 1) ? 1 : -1), archH + vy, P.moss[3]);
        }
      }
    }

    // 5. Solo florestal orgânico (terra/húmus + raízes entrelaçadas, SEM tijolos de pedra!)
    for (let y = 284; y < HH; y++) {
      const depth = (y - 284) / (HH - 284);
      for (let x = 0; x < HW; x++) {
        const wave = Math.sin(x * 0.035) * 4 + Math.cos(x * 0.09) * 2;
        const d = clamp(depth + wave * 0.025, 0, 1);
        let col = P.soil[2];
        if (d > 0.78) col = P.soil[0];
        else if (d > 0.42) col = bay(x, y) < 8 ? P.soil[1] : P.soil[2];
        else col = bay(x, y) < 6 ? P.soil[3] : P.soil[2];
        put(x, y, col);
      }
    }
    // Raízes entrelaçadas atravessando o solo florestal
    for (const [phase, amp, baseY, thick] of [[0, 10, 306, 4], [2.1, 12, 326, 5], [4.3, 8, 342, 3]]) {
      for (let x = 0; x < HW; x++) {
        const ry = Math.round(baseY + Math.sin(x * 0.022 + phase) * amp + Math.cos(x * 0.051) * 3);
        for (let dy = -thick; dy <= thick; dy++) {
          const col = dy <= -thick + 1 ? P.root[2] : (dy >= thick - 1 ? P.root[0] : P.root[1]);
          put(x, ry + dy, col);
        }
      }
    }
    // Tapete de musgo denso, samambaias e pequenas flores no topo (y = 277..295)
    for (let x = 0; x < HW; x++) {
      const topY = 280 - Math.round(Math.sin(x * 0.11) * 2.5 + ((x * 5) % 3));
      const botY = 290 + Math.round(Math.cos(x * 0.08) * 3);
      for (let y = topY; y <= botY; y++) {
        const t = (y - topY) / Math.max(1, botY - topY);
        const col = t < 0.25 ? (((x + y) & 1) ? P.moss[3] : P.moss[2]) : (t < 0.65 ? P.moss[2] : (t < 0.88 ? P.moss[1] : P.moss[0]));
        put(x, y, col);
      }
      if (mode === 'lit' && x > 40 && x < HW - 40 && (x % 37 === 0)) {
        put(x, topY - 1, P.bloom);
        put(x + 1, topY - 1, '#ffffff');
      }
    }
    void rnd;
  }

  function renderRiverBg(put, P, mode, rnd) {
    paintBackgroundSkyBands(put, P.sky, 278);

    // 1. Encostas / margens distantes ao longo dos flancos (centro aberto e limpo)
    for (const [cx, hw, topY] of [[64, 58, 72], [178, 36, 128], [462, 38, 124], [574, 62, 68]]) {
      for (let y = topY; y < 284; y++) {
        const stepW = hw + Math.round((y - topY) * 0.14);
        for (let dx = -stepW; dx <= stepW; dx++) {
          const px = cx + dx;
          const mistFade = (y - 220) / 64;
          if (mistFade > 0 && bay(px, y) / 16 < mistFade * 0.55) continue;
          put(px, y, (dx < -stepW * 0.3 && ((px + y) & 1) === 0) ? P.midHi : P.far);
        }
      }
    }

    // 2. Duas cachoeiras laterais (fora do miolo das gemas/frações)
    for (const [fx, fw] of [[96, 18], [538, 20]]) {
      for (let y = 76; y < 280; y++) {
        for (let dx = -fw; dx <= fw; dx++) {
          const edge = Math.abs(dx) / fw;
          if (edge < 0.9 || bay(fx + dx, y) < 10) {
            const streak = ((dx * 2 + Math.floor(y / 6)) % 5) === 0;
            put(fx + dx, y, streak ? P.fallHi : P.fallCol);
          }
        }
      }
      // Espuma na base da queda
      for (let dy = 0; dy < 12; dy++) {
        for (let dx = -fw - 8; dx <= fw + 8; dx++) {
          if (bay(fx + dx, 274 + dy) < 9) put(fx + dx, 274 + dy, P.fallHi);
        }
      }
    }

    // 3. Vegetação ribeirinha nas bordas externas (taboas e folhas nas extremidades)
    for (const [rx, count] of [[18, 5], [588, 5]]) {
      for (let i = 0; i < count; i++) {
        const bx = rx + i * 7;
        const h = 34 + (i % 3) * 14;
        for (let dy = 0; dy < h; dy++) {
          put(bx + Math.round(Math.sin(dy * 0.12) * 2), 282 - dy, dy > h - 10 ? P.reed[2] : P.reed[1]);
        }
        if (i % 2 === 0) {
          for (let cy = 0; cy < 7; cy++) {
            put(bx - 1, 282 - h + 6 + cy, P.reed[0]);
            put(bx, 282 - h + 6 + cy, P.reed[0]);
          }
        }
      }
    }

    // 4. Margem úmida + pedras de rio polidas/arredondadas (y = 278..304)
    for (let y = 278; y < 306; y++) {
      for (let x = 0; x < HW; x++) {
        const bankRim = 282 + Math.round(Math.sin(x * 0.06) * 2);
        if (y < bankRim) continue;
        const t = (y - bankRim) / 22;
        put(x, y, t < 0.28 ? P.moss[2] : (t < 0.62 ? P.bank[2] : P.bank[1]));
      }
    }
    // Seixos e pedras de rio ovais polidas ao longo da margem
    for (let sx = 12; sx < HW - 12; sx += 26) {
      const rx = 10 + ((sx * 7) % 8);
      const ry = 5 + ((sx * 3) % 3);
      const cy = 287 + ((sx >> 3) % 5);
      for (let py = -ry; py <= ry; py++) {
        for (let px = -rx; px <= rx; px++) {
          const d = (px * px) / (rx * rx) + (py * py) / (ry * ry);
          if (d > 1) continue;
          let col = P.pebble[2];
          if (d > 0.78) col = P.pebble[0];
          else if (px < -rx * 0.25 && py < -ry * 0.2) col = P.pebble[3];
          else if (px > rx * 0.25 || py > ry * 0.3) col = P.pebble[1];
          put(sx + px, cy + py, col);
        }
      }
    }

    // 5. Espelho d'água e leito do rio (y = 302..360) com pedras submersas e reflexos
    for (let y = 302; y < HH; y++) {
      const band = clamp((y - 302) / (HH - 302), 0, 0.999) * 3;
      const b0 = Math.floor(band);
      const frac = band - b0;
      for (let x = 0; x < HW; x++) {
        let b = b0;
        if (b < 3 && bay(x, y) / 16 < frac) b++;
        put(x, y, P.water[3 - b]);
      }
    }
    // Borda de espuma/linha d'água onde a margem encontra o rio
    for (let x = 0; x < HW; x++) {
      const wy = 302 + Math.round(Math.sin(x * 0.08) * 1.5);
      put(x, wy, (x % 7 < 4) ? P.fallHi : P.water[3]);
    }
    void rnd;
  }

  function renderCaatingaBg(put, P, mode, rnd) {
    paintBackgroundSkyBands(put, P.sky, 276);

    // 1. Sol dourado sertanejo no quadrante superior direito (x = 524, y = 70)
    const sunX = 524, sunY = 70;
    for (let dy = -34; dy <= 34; dy++) {
      for (let dx = -34; dx <= 34; dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= 15) put(sunX + dx, sunY + dy, P.sunCore);
        else if (d <= 32 && bay(sunX + dx, sunY + dy) / 16 < (1 - (d - 15) / 17) * 0.72) {
          put(sunX + dx, sunY + dy, P.sunHalo);
        }
      }
    }

    // 2. Chapadas e serras sertanejas de topo plano ao fundo
    const mesas = [
      [82, 74, 166], [234, 62, 188], [416, 68, 178], [558, 72, 162]
    ];
    for (const [cx, topHW, topY] of mesas) {
      for (let y = topY; y < 284; y++) {
        const slope = Math.round((y - topY) * 0.36);
        const hw = topHW + slope;
        for (let dx = -hw; dx <= hw; dx++) {
          const px = cx + dx;
          const mistFade = (y - 236) / 48;
          if (mistFade > 0 && bay(px, y) / 16 < mistFade * 0.45) continue;
          const strata = ((y - topY) % 16) < 2;
          put(px, y, strata ? P.mid : (dx < -hw * 0.25 ? P.midHi : P.far));
        }
      }
    }

    // 3. Lajedos sertanejos nas extremidades + Mandacarus estilizados em pixel art
    for (const [lx, lw, lh] of [[24, 34, 46], [612, 36, 52]]) {
      for (let dy = 0; dy < lh; dy++) {
        const hw = Math.round(lw * (1 - (dy / lh) * 0.42));
        for (let dx = -hw; dx <= hw; dx++) {
          const strata = (dy % 10) < 2;
          put(lx + dx, 284 - dy, strata ? P.rock[0] : (dx < -hw * 0.2 ? P.rock[3] : P.rock[1]));
        }
      }
    }
    for (const [mx, my, mh] of [[68, 284, 64], [122, 284, 46], [504, 284, 56], [576, 284, 68]]) {
      for (let dy = 0; dy < mh; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
          const rib = Math.abs(dx) === 2;
          put(mx + dx, my - dy, dx < -1 ? P.cactus[2] : (rib ? P.cactus[0] : P.cactus[1]));
        }
      }
      for (const side of [-1, 1]) {
        const armY = side < 0 ? 22 : 16;
        for (let ay = armY; ay < armY + 20; ay++) {
          for (let dx = 0; dx < 12; dx++) {
            if (ay < armY + 6 || dx >= 7) {
              put(mx + side * (5 + dx), my - ay, dx === 8 ? P.cactus[2] : P.cactus[1]);
            }
          }
        }
        if (mode === 'lit') {
          put(mx + side * 14, my - (armY + 21), '#ffffff');
          put(mx + side * 15, my - (armY + 21), P.flower);
        }
      }
      if (mode === 'lit') {
        put(mx, my - mh - 1, '#ffffff');
        put(mx - 1, my - mh, P.flower);
      }
    }

    // 4. Solo árido rachado em ocre/terracota (células orgânicas de barro seco — SEM tijolos!)
    const crackSeeds = [];
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 18; gx++) {
        crackSeeds.push([
          gx * 36 + 8 + Math.floor(rnd() * 20),
          286 + gy * 20 + Math.floor(rnd() * 14)
        ]);
      }
    }
    for (let y = 284; y < HH; y++) {
      const depth = (y - 284) / (HH - 284);
      const gyCenter = Math.floor((y - 284) / 20);
      for (let x = 0; x < HW; x++) {
        const gxCenter = Math.floor(x / 36);
        let d1 = 1e9, d2 = 1e9;
        for (let sy = Math.max(0, gyCenter - 1); sy <= Math.min(3, gyCenter + 1); sy++) {
          for (let sx = Math.max(0, gxCenter - 1); sx <= Math.min(17, gxCenter + 1); sx++) {
            const [px, py] = crackSeeds[sy * 18 + sx];
            const dist = Math.hypot(x - px, y - py);
            if (dist < d1) { d2 = d1; d1 = dist; }
            else if (dist < d2) { d2 = dist; }
          }
        }
        const isCrack = (d2 - d1) < 1.5;
        let col = P.soil[2];
        if (isCrack || y > 350) col = P.crack;
        else if (depth < 0.28) col = bay(x, y) < 8 ? P.soil[3] : P.soil[2];
        else if (depth > 0.65) col = P.soil[1];
        put(x, y, col);
      }
    }
    // Borda superior do solo árido + moitas baixas da Caatinga
    for (let x = 0; x < HW; x++) {
      const edgeY = 284 + Math.round(Math.sin(x * 0.07) * 1.5);
      put(x, edgeY, P.soil[3]);
      put(x, edgeY + 1, P.soil[2]);
      if (x % 44 === 12) {
        for (let bx = -5; bx <= 5; bx++) {
          put(x + bx, edgeY - Math.max(0, 3 - Math.abs(bx)), P.moss[mode === 'lit' ? 2 : 1]);
        }
        if (mode === 'lit') put(x, edgeY - 4, P.flower);
      }
    }
  }

  function renderSanctuaryBg(put, P, mode, rnd) {
    paintBackgroundSkyBands(put, P.sky, 290);
    for (const [cx, hw, maxH] of [[56, 36, 290], [156, 46, 286], [282, 50, 292], [418, 46, 288], [542, 38, 290]]) {
      for (let y = 22; y < maxH; y++) {
        const curHW = hw + Math.round(Math.sin(y * 0.04) * 3);
        for (let x = cx - curHW; x <= cx + curHW; x++) {
          const mistFade = (y - 212) / 78;
          if (mistFade > 0 && bay(x, y) / 16 < mistFade) continue;
          put(x, y, P.far);
        }
      }
    }
    for (const [cx, hw, maxH] of [[26, 28, 298], [104, 24, 294], [608, 34, 302]]) {
      for (let y = 16; y < maxH; y++) {
        for (let dx = -hw; dx <= hw; dx++) {
          const px = cx + dx;
          const mistFade = (y - 236) / 66;
          if (mistFade > 0 && bay(px, y) / 16 < mistFade) continue;
          put(px, y, (dx < -hw * 0.35 && ((px + y) & 1) === 0) ? P.midHi : P.mid);
        }
      }
    }
    for (let x = 0; x < HW; x++) {
      const archH = Math.round(30 + Math.sin(x * 0.028) * 7 + (x < 84 || x > 556 ? 18 : 0));
      for (let y = 0; y < archH; y++) {
        const d = (archH - y) / archH;
        put(x, y, d < 0.22 ? P.rock[0] : (d < 0.55 ? P.rock[1] : P.rock[2]));
      }
    }
    for (let y = 284; y < HH; y++) {
      for (let x = 0; x < HW; x++) {
        const fx = ((x + Math.sin(y * 0.06) * 4) % 44 + 44) % 44;
        const fy = (y - 284) % 24;
        const seam = fx < 2 || fy < 2;
        let col = P.rock[1];
        if (seam || y > 348) col = P.rock[0];
        else if (fx + fy < 22) col = ((x + y) & 1) === 0 ? P.rock[3] : P.rock[2];
        put(x, y, col);
      }
    }
    for (const [cx, cy, ch] of [[16, 284, 16], [626, 284, 16]]) {
      for (let dy = 0; dy < ch; dy++) {
        const hw = Math.max(1, Math.round((1 - dy / ch) * 6));
        for (let dx = -hw; dx <= hw; dx++) {
          put(cx + dx, cy - dy, dx < 0 ? P.cHi : (dx === 0 ? P.cA : P.cLo));
        }
      }
    }
    for (let i = 0; i < 10; i++) {
      const sx = Math.floor(rnd() * HW);
      const sy = i < 5 ? (42 + Math.floor(rnd() * 24)) : (252 + Math.floor(rnd() * 26));
      if (mode !== 'dark') put(sx, sy, P.cA);
    }
  }

  function buildBiomeBackgroundMode(biomeKey, mode) {
    const cfg = BIOME_PALETTES[biomeKey] || BIOME_PALETTES.forest;
    const P = cfg[mode] || cfg.dark;
    const rnd = mulberry(cfg.seed);
    const buf = new Uint32Array(HW * HH);

    const put = (x, y, h) => {
      x = R(x); y = R(y);
      if (x < 0 || y < 0 || x >= HW || y >= HH) return;
      buf[y * HW + x] = c32(h);
    };

    if (biomeKey === 'forest') renderForestBg(put, P, mode, rnd);
    else if (biomeKey === 'river') renderRiverBg(put, P, mode, rnd);
    else if (biomeKey === 'caatinga') renderCaatingaBg(put, P, mode, rnd);
    else renderSanctuaryBg(put, P, mode, rnd);

    return buf;
  }

  function getBiomeBgSet(biomeKey) {
    const key = BIOME_PALETTES[biomeKey] ? biomeKey : 'forest';
    if (!BIOME_BG_CACHE[key]) {
      BIOME_BG_CACHE[key] = {
        biomeKey: key,
        buffers: {},
        canvases: new Map()
      };
    }
    return BIOME_BG_CACHE[key];
  }

  function getBiomeBgCanvas(bgSet, mode, highContrast = false) {
    const cacheKey = `${mode}|hc:${highContrast ? 1 : 0}`;
    let cv = bgSet.canvases.get(cacheKey);
    if (!cv) {
      if (!bgSet.buffers[mode]) {
        bgSet.buffers[mode] = buildBiomeBackgroundMode(bgSet.biomeKey, mode);
      }
      cv = typeof bakeBufferToCanvas === 'function'
        ? bakeBufferToCanvas(bgSet.buffers[mode], HW, HH, highContrast, 0.52)
        : mk(HW, HH)[0];
      bgSet.canvases.set(cacheKey, cv);
    }
    return cv;
  }

  // ============================================================================
  // 4. ELEMENTOS DO SHOW MUSICAL EM 2 PARTES (TEATRO DE SOMBRAS, NUVEM, TAMBOR E PANORAMA)
  // ============================================================================
  function isWorldChorusActive(mt) {
    return (mt >= 25.0 && mt <= 31.0) || (mt >= 39.0 && mt <= 45.0) || (mt >= 48.0 && mt <= 55.5);
  }

  function drawBiomeShadowPlay(ctx, biomeKey, mt, tq, gx, gy) {
    const f12 = Math.floor(tq * SPRITE_FPS);
    const wallX = 56, wallY = 36, wallW = 208, wallH = 74;

    // Feixes suaves de luz cristalina projetando o mural de sombras na parede
    const rimCol = biomeKey === 'forest' ? '#68c958' : (biomeKey === 'river' ? '#57d1de' : '#e6783e');
    const silDark = '#090d14';
    const silGlow = biomeKey === 'forest' ? '#a5e06c' : (biomeKey === 'river' ? '#9ef0ff' : '#ffd35a');

    ctx.fillStyle = 'rgba(18, 28, 38, 0.42)';
    ctx.fillRect(wallX, wallY, wallW, wallH);
    ctx.fillStyle = rimCol;
    ctx.fillRect(wallX, wallY, wallW, 1);
    ctx.fillRect(wallX, wallY + wallH - 1, wallW, 1);

    if (mt < 8.5) {
      // Ato 1 do mural: A harmonia ancestral da Guardiã com seu bioma
      for (let i = 0; i < 4; i++) {
        const sx = wallX + 32 + i * 46;
        const sy = wallY + 54;
        ctx.fillStyle = silGlow;
        ctx.fillRect(sx - 6, sy - 26, 12, 26);
        drawStar(ctx, sx, sy - 32 - ((f12 + i) & 1), 3, '#ffffff', rimCol);
      }
    } else if (mt < 16.5) {
      // Ato 2 do mural: Fumaça, seca e desordem cobrindo os cristais do bioma
      for (let k = 0; k < 7; k++) {
        const wx = wallX + 18 + k * 28 + Math.round(Math.sin(tq * 2 + k) * 4);
        const wy = wallY + 20 + ((k * 11) % 34);
        ctx.fillStyle = silDark;
        ctx.fillRect(wx - 10, wy - 6, 20, 12);
        P1(ctx, wx, wy, rimCol);
      }
    } else {
      // Ato 3 do mural: A semente de luz resistindo no cristal até o despertar
      const r = 10 + Math.round(Math.sin(tq * 3) * 4);
      drawRing(ctx, wallX + wallW / 2, wallY + 38, r, silGlow);
      drawRing(ctx, wallX + wallW / 2, wallY + 38, r + 6, rimCol);
      drawStar(ctx, wallX + wallW / 2, wallY + 38, 4, '#ffffff', silGlow);
    }

    // Feixe sutil entre a Guardiã em silhueta e o mural
    P1(ctx, R((gx + 160) * 0.5), R((gy - 18 + wallY + wallH) * 0.5), silGlow);
  }

  function drawGuardianCloudStory(ctx, biomeKey, mt, tq, gx, gy) {
    const bx = 94, by = 28, bw = 132, bh = 54;
    // Pequenas bolhas de pensamento subindo da Guardiã até a nuvem
    ctx.fillStyle = '#f4eedf';
    ctx.fillRect(R(gx + 6), R(gy - 36), 4, 4);
    ctx.fillRect(R((gx + bx + 20) * 0.5), R(by + bh + 3), 6, 5);

    // Moldura de nuvem em pixel art estilo Owlboy
    ctx.fillStyle = '#2c221e';
    ctx.fillRect(bx - 2, by, bw + 4, bh);
    ctx.fillRect(bx, by - 2, bw, bh + 4);
    ctx.fillStyle = '#f4eedf';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#d9cfb8';
    ctx.fillRect(bx + 2, by + bh - 3, bw - 4, 2);

    // Cena interna ilustrando a restauração do bioma
    const skyCol = biomeKey === 'forest' ? '#84ba86' : (biomeKey === 'river' ? '#87c4de' : '#fae09e');
    const landCol = biomeKey === 'forest' ? '#367030' : (biomeKey === 'river' ? '#2c6880' : '#a66238');
    ctx.fillStyle = skyCol;
    ctx.fillRect(bx + 6, by + 6, bw - 12, bh - 12);
    ctx.fillStyle = landCol;
    ctx.fillRect(bx + 6, by + bh - 18, bw - 12, 12);

    const f12 = Math.floor(tq * SPRITE_FPS);
    for (let i = 0; i < 3; i++) {
      drawStar(ctx, bx + 28 + i * 38, by + 20 + ((f12 + i) & 1) * 2, 3, '#ffffff', '#f2cc6b');
    }
  }

  function drawCloudPopParticles(ctx, elapsed) {
    const r = R(12 + elapsed * 52);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const px = R(160 + Math.cos(ang) * r);
      const py = R(54 + Math.sin(ang) * (r * 0.55));
      ctx.fillStyle = '#f4eedf';
      ctx.fillRect(px - 2, py - 2, 4, 4);
    }
  }

  function drawMagicCrystalDrum(ctx, cx, cy, tq) {
    // Projeção mágica de tambor feita por dois cristais com duas pedras manipuladas por magia
    const f12 = Math.floor(tq * SPRITE_FPS);
    const beat = (f12 % 4) === 0;
    ctx.drawImage(GEM_SPRITES.white_pure, RH(cx - 22), RH(cy - 6), 17, 21);
    ctx.drawImage(GEM_SPRITES.rose_pure, RH(cx + 5), RH(cy - 6), 17, 21);

    // Membrana translúcida de luz entre os dois cristais
    ctx.fillStyle = beat ? '#ffffff' : '#9ef0ff';
    ctx.fillRect(cx - 10, cy, 20, 3);
    if (beat) drawRing(ctx, cx, cy + 1, 12, '#f2cc6b');

    // Duas pedras flutuantes batendo alternadamente por magia
    const leftY = cy - 10 + ((f12 % 4 === 0) ? 7 : 0);
    const rightY = cy - 10 + ((f12 % 4 === 2) ? 7 : 0);
    ctx.fillStyle = '#6e635f';
    ctx.fillRect(cx - 8, leftY, 5, 5);
    ctx.fillRect(cx + 3, rightY, 5, 5);
    P1(ctx, cx - 6, leftY - 1, '#f2cc6b');
    P1(ctx, cx + 5, rightY - 1, '#f2cc6b');
  }

  function drawNextBiomePanorama(ctx, nextBiome, openProgress, tq, px = 228, py = 34, pw = 86, ph = 108) {
    const p = clamp(openProgress, 0, 1);
    if (p <= 0) return;
    const w = Math.max(4, R(pw * easeInOut(p)));
    const x0 = px + (pw - w);

    const sky = nextBiome === 'river' ? '#87c4de' : (nextBiome === 'caatinga' ? '#f5c77e' : '#9be8c8');
    const mid = nextBiome === 'river' ? '#3ca1b0' : (nextBiome === 'caatinga' ? '#c46835' : '#539e43');
    const low = nextBiome === 'river' ? '#236c7a' : (nextBiome === 'caatinga' ? '#8c3f23' : '#2f6328');

    ctx.fillStyle = '#241c19';
    ctx.fillRect(x0 - 2, py - 2, w + 4, ph + 4);
    ctx.fillStyle = sky;
    ctx.fillRect(x0, py, w, ph);
    ctx.fillStyle = mid;
    ctx.fillRect(x0, py + R(ph * 0.52), w, R(ph * 0.48));
    ctx.fillStyle = low;
    ctx.fillRect(x0, py + R(ph * 0.76), w, R(ph * 0.24));

    const f12 = Math.floor(tq * SPRITE_FPS);
    if (w > 24) {
      drawStar(ctx, x0 + R(w * 0.5), py + 22, 4, '#ffffff', '#fff6cc');
      if ((f12 & 1) === 0) {
        P1(ctx, x0 + R(w * 0.35), py + R(ph * 0.62), '#ffffff');
        P1(ctx, x0 + R(w * 0.7), py + R(ph * 0.68), '#ffffff');
      }
    }
  }

  // ============================================================================
  // 5. DADOS COMPLETOS DOS MUNDOS 2, 3, 4 E PORTÃO FINAL (NÓS 6..21)
  // ============================================================================
  const WORLD_META = (key) => (E.getWorldMeta ? E.getWorldMeta(key) : null);

  const WORLD_SPECS = {
    forest: {
      key: 'forest',
      worldIndex: 2,
      worldName: WORLD_META('forest')?.name || 'Floresta',
      worldTitle: WORLD_META('forest')?.title || 'Mundo 2 — Floresta',
      worldSubtitle: WORLD_META('forest')?.subtitle || 'O coração da terra',
      hudLabel: WORLD_META('forest')?.hudLabel || 'Floresta',
      guardianKey: 'araci',
      guardianName: 'Araci',
      guardianPortrait: 'portrait_araci',
      socketKey: 'forest',
      nextBiome: 'river',
      nextWorldButton: 'Ir ao Rio >',
      worldClearedTitle: 'Floresta Restaurada!',
      worldClearedLine1: 'Araci despertou a Esmeralda Primordial!',
      worldClearedLine2: 'Rumo ao Rio!',
      phaseClearedLine: 'As raízes da Floresta abriram passagem!',
      nodeSyncByLevel: {
        1: { ids: [6], next: 7 },
        2: { ids: [6, 7], next: 8 },
        3: { ids: [6, 7, 8], next: 9 },
        4: { ids: [6, 7, 8, 9], next: 10 },
        5: { ids: [6, 7, 8, 9, 10], next: 11 }
      },
      introDialogues: {
        1: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Atchim! Que cheiro de folha molhada... mas cadê o verde dessa floresta?!', protagState: 'shock' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Shhh! Escuta só... tem alguém cantando lá atrás dessas raízes gigantes!' },
          { speaker: 'Voz Misteriosa', portrait: 'portrait_mystery_silhouette', text: 'Por favor... a mata inteira adormeceu... me ajudem a acordar as raízes!' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Ouvimos alto e claro! Bora lá, pequeno gafanhoto — olha os cristais ali!', pointRight: true }
        ],
        4: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Uau, essas raízes ficaram ENORMES! Parece que a floresta inteira travou aqui!', protagState: 'shock' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Sinal de que estamos coladinhos no coração da mata! Mostra o que você aprendeu!', pointRight: true }
        ],
        5: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Olha lá no alto!! Outro cristal gigante?!', shake: true, protagState: 'shock' },
          { speaker: 'Voz Misteriosa', portrait: 'portrait_mystery_silhouette', text: 'A fumaça me prendeu aqui em cima! Quebrem esse silêncio antes que a mata apague!' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Segura firme aí em cima! Hora de mostrar reflexo de mestre, pequeno gafanhoto!' }
        ]
      },
      postDialogues: {
        1: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Uou! Você viu?! As folhas começaram a abrir sozinhas!', protagState: 'celebrate' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Eu disse que você leva jeito! E isso foi só o aquecimento!' }
        ],
        2: [
          { speaker: 'Voz Misteriosa', portrait: 'portrait_mystery_silhouette', text: 'Ah... esse cheirinho de mato fresco! O sol está voltando a passar pelas copas!' }
        ],
        3: [
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Aí sim! Mais um empurrãozinho e a gente atravessa esse paredão de raízes!' }
        ],
        4: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Passagem livre!! E a música lá na frente ficou bem mais alta!', protagState: 'celebrate' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'É agora! Vamos tirar a Guardiã da Floresta de lá!' }
        ],
        5: [
          { speaker: 'Araci', portrait: 'portrait_araci', text: 'Ah, que alívio esticar as asas! Muito obrigada — eu sou Araci, Guardiã da Floresta!' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Foi por pouco, hein! E a mata toda ficou linda de novo!', protagState: 'celebrate' },
          { speaker: 'Araci', portrait: 'portrait_araci', text: 'Com a Esmeralda acesa, até os passarinhos voltaram a fofocar nas árvores!' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Duas gemas já brilham no brasão! Próxima parada: o Rio das Águas Claras!' }
        ]
      },
      tutorialsByLevel: {
        1: 'FOREST_EMERALD',
        2: 'FOREST_CITRINE',
        5: 'FOREST_SLICING_NINJA'
      },
      musicalCaptions: [
        [0.5, 8.0, 'Era uma mata inteira a cantar, onde cada folha sabia dançar...'],
        [8.5, 16.0, 'Mas cinza e fumaça cobriram o chão, calando o pulsar do seu coração...'],
        [16.5, 23.5, 'Na semente oculta guardei minha voz, esperando a luz despertar entre nós!'],
        [24.5, 32.5, 'E você veio com a Ordem brilhar, fazendo as raízes voltarem ao ar!'],
        [33.0, 41.5, 'Duplica a energia, reparte o calor, cada cristal faz brotar uma flor!'],
        [42.0, 47.0, 'Bate o maracá no tambor de cristal, a mata renasce em acorde vital!'],
        [47.5, 55.5, 'Abre-se a trilha das Águas Claras: a Esmeralda voltou a cantar!']
      ],
      levels: {
        1: [
          {
            emeraldAltar: { x: 156, y: 104 },
            pieces: [
              { id: 'fo1_1_q', type: 'white', value: 2, shadow: false, x: 96, y: 96 },
              { id: 'fo1_1_s', type: 'white', value: 4, shadow: true, x: 214, y: 96 }
            ]
          },
          {
            emeraldAltar: { x: 156, y: 106 },
            pieces: [
              { id: 'fo1_2_q', type: 'white', value: 1, shadow: false, x: 92, y: 78 },
              { id: 'fo1_2_r', type: 'rose', value: 2, shadow: false, x: 92, y: 112 },
              { id: 'fo1_2_sq', type: 'white', value: 2, shadow: true, x: 216, y: 78 },
              { id: 'fo1_2_sr', type: 'rose', value: 4, shadow: true, x: 216, y: 112 }
            ]
          }
        ],
        2: [
          {
            pieces: [
              { id: 'fo2_1_c', type: 'citrine', value: 4, shadow: false, x: 108, y: 96 },
              { id: 'fo2_1_s1', type: 'citrine', value: 2, shadow: true, x: 206, y: 78 },
              { id: 'fo2_1_s2', type: 'citrine', value: 2, shadow: true, x: 206, y: 114 }
            ]
          },
          {
            emeraldAltar: { x: 154, y: 104 },
            pieces: [
              { id: 'fo2_2_c', type: 'citrine', value: 4, shadow: false, x: 94, y: 96 },
              { id: 'fo2_2_s1', type: 'citrine', value: 4, shadow: true, x: 216, y: 78 },
              { id: 'fo2_2_s2', type: 'citrine', value: 4, shadow: true, x: 216, y: 114 }
            ]
          },
          {
            pieces: [
              { id: 'fo2_3_c', type: 'citrine', value: 6, shadow: false, x: 96, y: 88 },
              { id: 'fo2_3_o', type: 'opal', value: 1, shadow: false, x: 138, y: 116 },
              { id: 'fo2_3_s1', type: 'citrine', value: 3, shadow: true, x: 214, y: 78 },
              { id: 'fo2_3_s2', type: 'citrine', value: 2, shadow: true, x: 214, y: 114 }
            ]
          }
        ],
        3: [
          {
            emeraldAltar: { x: 156, y: 108 },
            pieces: [
              { id: 'fo3_1_c', type: 'citrine', value: 4, shadow: false, x: 74, y: 78 },
              { id: 'fo3_1_q', type: 'white', value: 2, shadow: false, x: 74, y: 114 },
              { id: 'fo3_1_s1', type: 'citrine', value: 4, shadow: true, x: 238, y: 66 },
              { id: 'fo3_1_s2', type: 'citrine', value: 2, shadow: true, x: 238, y: 96 },
              { id: 'fo3_1_s3', type: 'white', value: 4, shadow: true, x: 238, y: 122 }
            ]
          },
          {
            pureEq: { x: 92, y: 66, expanded: false },
            shadowEq: { x: 236, y: 66, expanded: false },
            pieces: [
              { id: 'fo3_2_c', type: 'citrine', value: 4, shadow: false, x: 72, y: 114 },
              { id: 'fo3_2_r', type: 'rose', value: 3, shadow: false, x: 124, y: 114 },
              { id: 'fo3_2_sc1', type: 'citrine', value: 2, shadow: true, x: 226, y: 66, inEquation: 'shadow' },
              { id: 'fo3_2_sr1', type: 'rose', value: 3, shadow: true, x: 246, y: 66, inEquation: 'shadow' },
              { id: 'fo3_2_sc2', type: 'citrine', value: 2, shadow: true, x: 236, y: 116 }
            ]
          },
          {
            emeraldAltar: { x: 162, y: 114 },
            pureEq: { x: 92, y: 66, expanded: false },
            shadowEq: { x: 236, y: 66, expanded: false },
            pieces: [
              { id: 'fo3_3_q', type: 'white', value: 2, shadow: false, x: 68, y: 114 },
              { id: 'fo3_3_c', type: 'citrine', value: 4, shadow: false, x: 116, y: 114 },
              { id: 'fo3_3_sq', type: 'white', value: 4, shadow: true, x: 226, y: 66, inEquation: 'shadow' },
              { id: 'fo3_3_sc', type: 'citrine', value: 2, shadow: true, x: 246, y: 66, inEquation: 'shadow' },
              { id: 'fo3_3_sl', type: 'citrine', value: 2, shadow: true, x: 236, y: 116 }
            ]
          }
        ],
        4: [
          {
            emeraldAltar: { x: 154, y: 108 },
            pieces: [
              { id: 'fo4_1_c', type: 'citrine', value: 4, shadow: false, x: 96, y: 102 },
              { id: 'fo4_1_s1', type: 'citrine', value: 4, shadow: true, x: 216, y: 84 },
              { id: 'fo4_1_s2', type: 'citrine', value: 2, shadow: true, x: 216, y: 116 }
            ]
          },
          {
            emeraldAltar: { x: 162, y: 114 },
            pureEq: { x: 92, y: 66, expanded: false },
            shadowEq: { x: 236, y: 66, expanded: false },
            pieces: [
              { id: 'fo4_2_c', type: 'citrine', value: 6, shadow: false, x: 70, y: 114 },
              { id: 'fo4_2_r', type: 'rose', value: 2, shadow: false, x: 114, y: 114 },
              { id: 'fo4_2_sc', type: 'citrine', value: 3, shadow: true, x: 226, y: 66, inEquation: 'shadow' },
              { id: 'fo4_2_sr', type: 'rose', value: 4, shadow: true, x: 246, y: 66, inEquation: 'shadow' },
              { id: 'fo4_2_sl', type: 'citrine', value: 3, shadow: true, x: 236, y: 116 }
            ]
          },
          {
            emeraldAltar: { x: 162, y: 114 },
            pureEq: { x: 92, y: 66, expanded: false },
            shadowEq: { x: 236, y: 66, expanded: false },
            pieces: [
              { id: 'fo4_3_c', type: 'citrine', value: 4, shadow: false, x: 68, y: 114 },
              { id: 'fo4_3_q', type: 'white', value: 3, shadow: false, x: 96, y: 114 },
              { id: 'fo4_3_o', type: 'opal', value: 1, shadow: false, x: 124, y: 94 },
              { id: 'fo4_3_sc', type: 'citrine', value: 4, shadow: true, x: 226, y: 66, inEquation: 'shadow' },
              { id: 'fo4_3_sq', type: 'white', value: 2, shadow: true, x: 246, y: 66, inEquation: 'shadow' },
              { id: 'fo4_3_sl', type: 'citrine', value: 2, shadow: true, x: 236, y: 116 }
            ]
          }
        ],
        5: [
          {
            pieces: [
              { id: 'fo5_ninja_stage1_emerald', type: 'emerald', value: 2, shadow: false, x: 120, y: 104 },
              { id: 'fo5_ninja_stage1_quartz', type: 'white', value: 2, shadow: false, x: 196, y: 104 }
            ]
          },
          {
            pieces: [
              { id: 'fo5_ninja_stage2_emerald', type: 'emerald', value: 2, shadow: false, x: 120, y: 104 },
              { id: 'fo5_ninja_stage2_quartz', type: 'white', value: 2, shadow: false, x: 196, y: 104 }
            ]
          },
          {
            pieces: [
              { id: 'fo5_ninja_stage3_emerald', type: 'emerald', value: 2, shadow: false, x: 120, y: 104 },
              { id: 'fo5_ninja_stage3_quartz', type: 'white', value: 2, shadow: false, x: 196, y: 104 }
            ]
          },
          {
            pieces: [
              { id: 'fo5_ninja_stage4_emerald', type: 'emerald', value: 2, shadow: false, x: 120, y: 104 },
              { id: 'fo5_ninja_stage4_quartz', type: 'white', value: 2, shadow: false, x: 196, y: 104 }
            ]
          }
        ]
      }
    },

    river: {
      key: 'river',
      worldIndex: 3,
      worldName: WORLD_META('river')?.name || 'Rio',
      worldTitle: WORLD_META('river')?.title || 'Mundo 3 — Rio',
      worldSubtitle: WORLD_META('river')?.subtitle || 'O canto das nascentes',
      hudLabel: WORLD_META('river')?.hudLabel || 'Rio',
      guardianKey: 'irece',
      guardianName: 'Irecê',
      guardianPortrait: 'portrait_irece',
      socketKey: 'river',
      nextBiome: 'caatinga',
      nextWorldButton: 'Ir à Caatinga >',
      worldClearedTitle: 'Rio Restaurado!',
      worldClearedLine1: 'Irecê despertou a Turmalina Paraíba Primordial!',
      worldClearedLine2: 'Rumo à Caatinga!',
      phaseClearedLine: 'As águas claras abriram caminho!',
      nodeSyncByLevel: {
        1: { ids: [11], next: 12 },
        2: { ids: [11, 12], next: 13 },
        3: { ids: [11, 12, 13], next: 14 },
        4: { ids: [11, 12, 13, 14], next: 15 },
        5: { ids: [11, 12, 13, 14, 15], next: 16 }
      },
      introDialogues: {
        1: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Nossa, que ar fresquinho! Pena que a cachoeira parece congelada no tempo...' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Opa, olha aquela pedra brilhando no meio do rio! Nunca vi nada igual!', pointRight: true },
          { speaker: 'Voz Misteriosa', portrait: 'portrait_mystery_silhouette', text: 'Psiu... a correnteza ficou presa em mim... devolvam o equilíbrio às águas!' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Calma aí, já estamos indo! Deixa com a gente!' }
        ],
        2: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Ei, a água começou a mexer de novo! Mas essa pedra ainda tá trancada...' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'É porque a correnteza ficou exigente! Confia no olho e vai com tudo!' }
        ],
        3: [
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Ih, o rio resolveu misturar tudo agora! Mas pra quem já domou a mata, isso é fichinha!' }
        ],
        4: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Espera... a nascente inteira tá presa naquele cristal azul gigante?!', protagState: 'shock' },
          { speaker: 'Voz Misteriosa', portrait: 'portrait_mystery_silhouette', text: 'Socorro... não consigo nem cantar com esse silêncio pesado em volta!' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Aguenta só mais um pouquinho! A gente já tá quebrando a última trava!' }
        ],
        5: [
          { speaker: 'Irecê', portrait: 'portrait_irece', text: 'Vocês chegaram! Escutem... até as gotinhas estão afinando a voz!' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Uau, os cristais estão flutuando sobre a água?! Que incrível!', protagState: 'celebrate' },
          { speaker: 'Irecê', portrait: 'portrait_irece', text: 'Cantem comigo, nota por nota, e vamos fazer essa cachoeira dançar!' }
        ]
      },
      postDialogues: {
        1: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'SPLASH! Ei, molhou minha bota — mas a água voltou a brilhar!', protagState: 'celebrate' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Hihi, água limpa dá sorte! Continua assim, pequeno gafanhoto!' }
        ],
        2: [
          { speaker: 'Voz Misteriosa', portrait: 'portrait_mystery_silhouette', text: 'Que som gostoso... já dá até para ouvir as corredeiras rindo lá embaixo!' }
        ],
        3: [
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Olha só a força dessa correnteza! Você tá pegando o ritmo rápido demais!' }
        ],
        4: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Conseguimos abrir a passagem! Olha o tamanho daquela cachoeira!', protagState: 'celebrate' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Bora lá! Tá na hora de ouvir a voz da Guardiã do Rio!' }
        ],
        5: [
          { speaker: 'Irecê', portrait: 'portrait_irece', text: 'Que acorde lindo! Obrigada de coração — eu sou Irecê, Guardiã das Águas Claras!' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Nossa, sua música deixou o ar todo leve! A água tá transparente igual espelho!', protagState: 'celebrate' },
          { speaker: 'Irecê', portrait: 'portrait_irece', text: 'Quando a gente escuta com calma, até o rio vira canção. Leve essa brisa com você!' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Só falta UMA Gema Primordial! Prepara o chapéu, que agora a gente vai pra Caatinga!' }
        ]
      },
      tutorialsByLevel: {
        1: 'RIVER_FRACTION_PLATFORM',
        2: 'RIVER_AQUA',
        5: 'RIVER_MELODY_SIMON'
      },
      musicalCaptions: [
        [0.5, 8.0, 'Corria o rio em turquesa e cristal, levando canções pelo vale ancestral...'],
        [8.5, 16.0, 'Mas lama e silêncio travaram a foz, prendendo no prisma o eco da voz...'],
        [16.5, 23.5, 'Nas gotas partidas guardei a maré, esperando um amigo guiado por fé!'],
        [24.5, 32.5, 'Reparte a corrente, reúne o esplendor, a água desperta limpando o rancor!'],
        [33.0, 41.5, 'A flauta de Irecê faz a fonte saltar, espelhos de luz começam a dançar!'],
        [42.0, 47.0, 'No tambor cristalino repica o trovão, cachoeira liberta em pura canção!'],
        [47.5, 55.5, 'Brilha no horizonte o sol do sertão: rumo à Caatinga de coração!']
      ],
      levels: {
        1: [
          {
            fractionPlatform: { x: 154, y: 96, resultType: 'aqua', resultValue: 1 },
            pieces: [
              { id: 'ri1_1_top', type: 'aqua', value: 2, shadow: false, inFraction: 'top' },
              { id: 'ri1_1_free', type: 'aqua', value: 2, shadow: false, x: 74, y: 96 },
              { id: 'ri1_1_s', type: 'aqua', value: 1, shadow: true, x: 236, y: 96 }
            ]
          },
          {
            fractionPlatform: { x: 154, y: 96, resultType: 'aqua', resultValue: 1 },
            pieces: [
              { id: 'ri1_2_top', type: 'aqua', value: 4, shadow: false, inFraction: 'top' },
              { id: 'ri1_2_free1', type: 'aqua', value: 2, shadow: false, x: 74, y: 80 },
              { id: 'ri1_2_free2', type: 'aqua', value: 2, shadow: false, x: 74, y: 114 },
              { id: 'ri1_2_s', type: 'aqua', value: 1, shadow: true, x: 236, y: 96 }
            ]
          }
        ],
        2: [
          {
            fractionPlatform: { x: 154, y: 96, resultType: 'aqua', resultValue: 1 },
            pieces: [
              { id: 'ri2_1_a4', type: 'aqua', value: 4, shadow: false, x: 74, y: 76 },
              { id: 'ri2_1_a2a', type: 'aqua', value: 2, shadow: false, x: 74, y: 100 },
              { id: 'ri2_1_a2b', type: 'aqua', value: 2, shadow: false, x: 74, y: 124 },
              { id: 'ri2_1_s', type: 'aqua', value: 1, shadow: true, x: 236, y: 96 }
            ]
          },
          {
            fractionPlatform: { x: 154, y: 96, resultType: 'aqua', resultValue: 1, targetNum: 1, targetDen: 2 },
            pieces: [
              { id: 'ri2_2_top', type: 'aqua', value: 2, shadow: false, inFraction: 'top' },
              { id: 'ri2_2_bot', type: 'aqua', value: 2, shadow: false, inFraction: 'bottom' },
              { id: 'ri2_2_free', type: 'aqua', value: 2, shadow: false, x: 74, y: 96 },
              { id: 'ri2_2_s', type: 'aqua', value: 1, shadow: true, x: 236, y: 96 }
            ]
          },
          {
            fractionPlatform: { x: 154, y: 96, resultType: 'white', resultValue: 1 },
            pieces: [
              { id: 'ri2_3_top', type: 'white', value: 2, shadow: false, inFraction: 'top' },
              { id: 'ri2_3_free_w2', type: 'white', value: 2, shadow: false, x: 74, y: 84 },
              { id: 'ri2_3_free_w1', type: 'white', value: 1, shadow: false, x: 74, y: 116 },
              { id: 'ri2_3_s', type: 'white', value: 2, shadow: true, x: 236, y: 96 }
            ]
          }
        ],
        3: [
          {
            fractionPlatform: { x: 168, y: 88, resultType: 'aqua', resultValue: 1 },
            pureEq: { x: 88, y: 64, expanded: false },
            shadowEq: { x: 242, y: 64, expanded: false },
            pieces: [
              { id: 'ri3_1_top', type: 'aqua', value: 3, shadow: false, inFraction: 'top' },
              { id: 'ri3_1_a3', type: 'aqua', value: 3, shadow: false, x: 68, y: 114 },
              { id: 'ri3_1_q2', type: 'white', value: 2, shadow: false, x: 108, y: 114 },
              { id: 'ri3_1_sa', type: 'aqua', value: 1, shadow: true, x: 232, y: 64, inEquation: 'shadow' },
              { id: 'ri3_1_sq', type: 'white', value: 2, shadow: true, x: 252, y: 64, inEquation: 'shadow' }
            ]
          },
          {
            fractionPlatform: { x: 168, y: 88, resultType: 'aqua', resultValue: 1 },
            emeraldAltar: { x: 64, y: 114 },
            pureEq: { x: 90, y: 64, expanded: false },
            shadowEq: { x: 242, y: 64, expanded: false },
            pieces: [
              { id: 'ri3_2_top', type: 'aqua', value: 2, shadow: false, inFraction: 'top' },
              { id: 'ri3_2_a2', type: 'aqua', value: 2, shadow: false, x: 94, y: 114 },
              { id: 'ri3_2_q2', type: 'white', value: 2, shadow: false, x: 122, y: 114 },
              { id: 'ri3_2_sa', type: 'aqua', value: 2, shadow: true, x: 232, y: 64, inEquation: 'shadow' },
              { id: 'ri3_2_sq', type: 'white', value: 2, shadow: true, x: 252, y: 64, inEquation: 'shadow' }
            ]
          }
        ],
        4: [
          {
            fractionPlatform: { x: 154, y: 96, resultType: 'white', resultValue: 1 },
            pieces: [
              { id: 'ri4_1_top', type: 'white', value: 4, shadow: false, inFraction: 'top' },
              { id: 'ri4_1_q5', type: 'white', value: 5, shadow: false, x: 74, y: 84 },
              { id: 'ri4_1_o1', type: 'opal', value: 1, shadow: false, x: 74, y: 118 },
              { id: 'ri4_1_s', type: 'white', value: 1, shadow: true, x: 236, y: 96 }
            ]
          },
          {
            fractionPlatform: { x: 168, y: 88, resultType: 'aqua', resultValue: 1 },
            pureEq: { x: 88, y: 64, expanded: false },
            shadowEq: { x: 242, y: 64, expanded: false },
            pieces: [
              { id: 'ri4_2_top', type: 'aqua', value: 4, shadow: false, inFraction: 'top' },
              { id: 'ri4_2_a4', type: 'aqua', value: 4, shadow: false, x: 70, y: 114 },
              { id: 'ri4_2_q3', type: 'white', value: 3, shadow: false, x: 96, y: 114 },
              { id: 'ri4_2_o1', type: 'opal', value: 1, shadow: false, x: 122, y: 114 },
              { id: 'ri4_2_sa', type: 'aqua', value: 1, shadow: true, x: 232, y: 64, inEquation: 'shadow' },
              { id: 'ri4_2_sq', type: 'white', value: 2, shadow: true, x: 252, y: 64, inEquation: 'shadow' }
            ]
          }
        ],
        5: [
          {
            pieces: [
              { id: 'ri_bell_0', type: 'aqua', value: 1, shadow: false, x: 76, y: 110, bellIndex: 0 },
              { id: 'ri_bell_1', type: 'emerald', value: 1, shadow: false, x: 118, y: 110, bellIndex: 1 },
              { id: 'ri_bell_2', type: 'citrine', value: 1, shadow: false, x: 160, y: 110, bellIndex: 2 },
              { id: 'ri_bell_3', type: 'opal', value: 1, shadow: false, x: 202, y: 110, bellIndex: 3 },
              { id: 'ri_bell_4', type: 'rose', value: 1, shadow: false, x: 244, y: 110, bellIndex: 4 }
            ]
          }
        ]
      }
    },

    caatinga: {
      key: 'caatinga',
      worldIndex: 4,
      worldName: WORLD_META('caatinga')?.name || 'Caatinga',
      worldTitle: WORLD_META('caatinga')?.title || 'Mundo 4 — Caatinga',
      worldSubtitle: WORLD_META('caatinga')?.subtitle || 'O florescer do sertão',
      hudLabel: WORLD_META('caatinga')?.hudLabel || 'Caatinga',
      guardianKey: 'jurema',
      guardianName: 'Jurema',
      guardianPortrait: 'portrait_jurema',
      socketKey: 'caatinga',
      nextBiome: 'kingdom',
      nextWorldButton: 'Ir à Porta Ancestral >',
      worldClearedTitle: 'Caatinga Restaurada!',
      worldClearedLine1: 'Jurema acendeu a Opala de Fogo Primordial!',
      worldClearedLine2: 'As 4 Gemas abrem a Porta Ancestral!',
      phaseClearedLine: 'As formas de luz abriram caminho no sertão!',
      nodeSyncByLevel: {
        1: { ids: [16], next: 17 },
        2: { ids: [16, 17], next: 18 },
        3: { ids: [16, 17, 18], next: 19 },
        4: { ids: [16, 17, 18, 19], next: 20 },
        5: { ids: [16, 17, 18, 19, 20], next: 21 }
      },
      introDialogues: {
        1: [
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Bem, chegamos à Caatinga!' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Uf... uf... uf...', protagState: 'panting' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'QUE CALOR!!!', shake: true, protagState: 'shock' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Desde quando existe um Deserto do Saara no Brasil?! Só vejo areia e rochas aqui...' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Bem, na verdade a Caatinga não era assim...' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'No caminho eu explico... Olha aquele anel brilhante! Leve um cristal até ele!', pointRight: true }
        ],
        2: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Ei, aqueles desenhos no chão tão dando faísca! Como eles funcionam?', protagState: 'shock' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Leve 2 cristais pra dentro do desenho: o 1º pinta a borda e o 2º pinta o miolo!', pointRight: true }
        ],
        3: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Uau! Os desenhos prontos se juntam igual peças de quebra-cabeça?!' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Isso mesmo! Encoste dois iguais ou encaixe o Triângulo no Trapézio!' }
        ],
        4: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Olha aquela muralha gigante... é a última parede antes do santuário!' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Junte os Triângulos iguais e leve as formas prontas pra roda brilhante!' }
        ],
        5: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Achei a Opala de Fogo!! Ué... por que esses potinhos estão mexendo?!', protagState: 'shock' },
          { speaker: 'Voz Misteriosa', portrait: 'portrait_mystery_silhouette', text: 'Haha, o sertão guarda seus tesouros! Quero ver você seguir os potinhos na areia!' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Olho vivo! Acompanhe o potinho certo quando eles deslizarem!' }
        ]
      },
      postDialogues: {
        1: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Ufa! Bateu um ventinho bom agora... e olha, nasceu uma florzinha ali!', protagState: 'celebrate' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Eu te disse que a Caatinga é cheia de vida! Vamos continuar!' }
        ],
        2: [
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Uau, que encaixe bonito! Até as rochas deram uma suspirada de alívio!' }
        ],
        3: [
          { speaker: 'Voz Misteriosa', portrait: 'portrait_mystery_silhouette', text: 'Eita, que dupla arretada! Já sinto a água voltando pras raízes daqui!' }
        ],
        4: [
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'A muralha caiu!! O caminho pro santuário tá aberto!', protagState: 'celebrate' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'É a reta final! Bora despertar a última Guardiã!' }
        ],
        5: [
          { speaker: 'Jurema', portrait: 'portrait_jurema', text: 'Oxente, até que enfim! Eu sou Jurema — e vocês devolveram o fogo bom do meu sertão!' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Uau!! Os mandacarus floresceram tudo de uma vez! Que coisa mais linda!', protagState: 'celebrate' },
          { speaker: 'Jurema', portrait: 'portrait_jurema', text: 'Viu só? A Caatinga nunca foi deserto — só precisava de quem acreditasse na raiz dela!' },
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'AS QUATRO GEMAS ESTÃO ACESAS!! Volta pra Caverna, pequeno gafanhoto — a Porta Ancestral espera!', shake: true }
        ]
      },
      tutorialsByLevel: {
        1: 'CAATINGA_CIRCLE',
        2: 'CAATINGA_SQUARE',
        3: 'CAATINGA_TESSELLATION',
        4: 'CAATINGA_NESTED',
        5: 'CAATINGA_SHELL_GAME'
      },
      musicalCaptions: [
        [0.5, 8.0, 'Sob o céu do sertão reluzia o calor, cada flor de mandacaru tinha seu valor...'],
        [8.5, 16.0, 'Veio a sombra cruel ressecar o torrão, trancando a rabeca na pedra em carvão...'],
        [16.5, 23.5, 'Mas quem guarda raiz nunca perde o cantar, esperando o orvalho voltar a brilhar!'],
        [24.5, 32.5, 'Com a Ordem, a mata e as águas na mão, você trouxe harmonia pro meu coração!'],
        [33.0, 41.5, 'Canta a rabeca acordando o luar, brota água cristalina em todo lugar!'],
        [42.0, 47.0, 'No tambor de opala ressoa o baião, floresce a Caatinga em plena estação!'],
        [47.5, 55.5, 'Quatro gemas acesas num só esplendor: o Portão Ancestral vai se abrir com amor!']
      ],
      levels: {
        // FASE 1 (Nó 16): O Despertar do Deserto & O Círculo Sagrado
        1: [
          {
            // Etapa 1: Opala de Fogo (3) + Pequeno Círculo Elétrico -> Círculo de Opala (3) -> Anula Círculo Sombrio de Opala (3)
            tutorialHighlightId: 'ca1_1_o',
            disableOpalDrain: true,
            electricShapes: [
              { id: 'ca1_1_ec', shape: 'circle', x: 148, y: 96 }
            ],
            pieces: [
              { id: 'ca1_1_o', type: 'opal', value: 3, shadow: false, x: 92, y: 96 },
              { id: 'ca1_1_s', type: 'opal', value: 3, shadow: true, shape: 'circle', borderType: 'opal', coreType: 'opal', x: 214, y: 96 }
            ]
          },
          {
            // Etapa 2: Fusão de Quartzos + Círculos Elétricos
            electricShapes: [
              { id: 'ca1_2_ec1', shape: 'circle', x: 150, y: 78 },
              { id: 'ca1_2_ec2', shape: 'circle', x: 150, y: 114 }
            ],
            pieces: [
              { id: 'ca1_2_q1', type: 'white', value: 2, shadow: false, x: 86, y: 68 },
              { id: 'ca1_2_q2', type: 'white', value: 2, shadow: false, x: 86, y: 96 },
              { id: 'ca1_2_r', type: 'rose', value: 3, shadow: false, x: 112, y: 116 },
              { id: 'ca1_2_sq', type: 'white', value: 4, shadow: true, shape: 'circle', borderType: 'white', coreType: 'white', x: 214, y: 78 },
              { id: 'ca1_2_sr', type: 'rose', value: 3, shadow: true, shape: 'circle', borderType: 'rose', coreType: 'rose', x: 214, y: 114 }
            ]
          },
          {
            // Etapa 3: Subtração com Opala de Fogo antes da entrada no Círculo Elétrico
            electricShapes: [
              { id: 'ca1_3_ec1', shape: 'circle', x: 154, y: 78 },
              { id: 'ca1_3_ec2', shape: 'circle', x: 154, y: 114 }
            ],
            pieces: [
              { id: 'ca1_3_q', type: 'white', value: 5, shadow: false, x: 86, y: 78 },
              { id: 'ca1_3_o', type: 'opal', value: 2, shadow: false, x: 116, y: 78 },
              { id: 'ca1_3_c', type: 'citrine', value: 4, shadow: false, x: 96, y: 114 },
              { id: 'ca1_3_sq', type: 'white', value: 3, shadow: true, shape: 'circle', borderType: 'white', coreType: 'white', x: 216, y: 78 },
              { id: 'ca1_3_sc', type: 'citrine', value: 4, shadow: true, shape: 'circle', borderType: 'citrine', coreType: 'citrine', x: 216, y: 114 }
            ]
          }
        ],
        // FASE 2 (Nó 17): Quadriláteros & A Ordem dos Fatores (Preenchimento Direto no Molde Elétrico)
        2: [
          {
            // Etapa 1: Quartzo Branco (2) + Quartzo Rosa (2) direto no Quadrado Elétrico (1º = borda, 2º = interior)
            electricShapes: [
              { id: 'ca2_1_es', shape: 'square', x: 160, y: 94 }
            ],
            pieces: [
              { id: 'ca2_1_q', type: 'white', value: 2, shadow: false, x: 78, y: 78 },
              { id: 'ca2_1_r', type: 'rose', value: 2, shadow: false, x: 78, y: 112 },
              { id: 'ca2_1_ss', type: 'white', value: 4, shadow: true, shape: 'square', borderType: 'white', coreType: 'rose', x: 234, y: 94 }
            ]
          },
          {
            // Etapa 2: Quartzo Branco (3) + Opala (6) direto no Retângulo Elétrico (exige valores diferentes: Base != Altura)
            stepTutorial: 'CAATINGA_RECTANGLE',
            disableOpalDrain: true,
            electricShapes: [
              { id: 'ca2_2_er', shape: 'rectangle', x: 160, y: 94 }
            ],
            pieces: [
              { id: 'ca2_2_q', type: 'white', value: 3, shadow: false, x: 78, y: 78 },
              { id: 'ca2_2_o', type: 'opal', value: 6, shadow: false, x: 78, y: 112 },
              { id: 'ca2_2_sr', type: 'white', value: 9, shadow: true, shape: 'rectangle', borderType: 'white', coreType: 'opal', x: 234, y: 94 }
            ]
          },
          {
            // Etapa 3: Trapézio Elétrico + Círculo Elétrico em preenchimento direto
            stepTutorial: 'CAATINGA_TRAPEZOID',
            electricShapes: [
              { id: 'ca2_3_et', shape: 'trapezoid', x: 160, y: 74 },
              { id: 'ca2_3_ec', shape: 'circle', x: 160, y: 114 }
            ],
            pieces: [
              { id: 'ca2_3_c', type: 'citrine', value: 2, shadow: false, x: 74, y: 54 },
              { id: 'ca2_3_a', type: 'aqua', value: 4, shadow: false, x: 74, y: 82 },
              { id: 'ca2_3_r', type: 'rose', value: 3, shadow: false, x: 74, y: 114 },
              { id: 'ca2_3_st', type: 'citrine', value: 6, shadow: true, shape: 'trapezoid', borderType: 'citrine', coreType: 'aqua', x: 234, y: 74 },
              { id: 'ca2_3_sc', type: 'rose', value: 3, shadow: true, shape: 'circle', borderType: 'rose', coreType: 'rose', x: 234, y: 114 }
            ]
          }
        ],
        // FASE 3 (Nó 18): A Arte do Encaixe (Tesselação Básica)
        3: [
          {
            // Etapa 1: Quadrado + Quadrado -> Encaixe gerando Retângulo Cristalino -> Anula Retângulo Cristalino Sombrio
            pieces: [
              { id: 'ca3_1_sq1', type: 'citrine', value: 4, shadow: false, shape: 'square', borderType: 'citrine', coreType: 'rose', x: 94, y: 78 },
              { id: 'ca3_1_sq2', type: 'citrine', value: 4, shadow: false, shape: 'square', borderType: 'citrine', coreType: 'rose', x: 94, y: 114 },
              { id: 'ca3_1_sr', type: 'citrine', value: 8, shadow: true, shape: 'rectangle', borderType: 'citrine', coreType: 'rose', joinedSquares: true, x: 232, y: 94 }
            ]
          },
          {
            // Etapa 2: Síntese direta de Triângulo no Molde + conexão com Trapézio existente -> Forma Pentágono -> Anula Pentágono Sombrio
            electricShapes: [
              { id: 'ca3_2_etr', shape: 'triangle', x: 146, y: 72 }
            ],
            pieces: [
              { id: 'ca3_2_q', type: 'white', value: 2, shadow: false, x: 74, y: 58 },
              { id: 'ca3_2_r', type: 'rose', value: 2, shadow: false, x: 74, y: 90 },
              { id: 'ca3_2_trap', type: 'citrine', value: 5, shadow: false, shape: 'trapezoid', borderType: 'citrine', coreType: 'aqua', x: 146, y: 114 },
              { id: 'ca3_2_sp', type: 'citrine', value: 9, shadow: true, shape: 'pentagon', borderType: 'citrine', coreType: 'white', upperType: 'white', lowerType: 'aqua', triBorder: 'white', triCore: 'rose', trapBorder: 'citrine', trapCore: 'aqua', x: 234, y: 94 }
            ]
          },
          {
            // Etapa 3: Fusão de cristais + Quadrado Elétrico direto + Tesselação em cadeia
            electricShapes: [
              { id: 'ca3_3_es', shape: 'square', x: 158, y: 74 },
              { id: 'ca3_3_ec', shape: 'circle', x: 158, y: 116 }
            ],
            pieces: [
              { id: 'ca3_3_q1', type: 'white', value: 1, shadow: false, x: 68, y: 56 },
              { id: 'ca3_3_q2', type: 'white', value: 1, shadow: false, x: 96, y: 56 },
              { id: 'ca3_3_r', type: 'rose', value: 2, shadow: false, x: 82, y: 84 },
              { id: 'ca3_3_sq2', type: 'white', value: 4, shadow: false, shape: 'square', borderType: 'white', coreType: 'rose', x: 112, y: 116 },
              { id: 'ca3_3_c', type: 'citrine', value: 3, shadow: false, x: 74, y: 116 },
              { id: 'ca3_3_sr', type: 'white', value: 8, shadow: true, shape: 'rectangle', borderType: 'white', coreType: 'rose', joinedSquares: true, x: 234, y: 74 },
              { id: 'ca3_3_sc', type: 'citrine', value: 3, shadow: true, shape: 'circle', borderType: 'citrine', coreType: 'citrine', x: 234, y: 116 }
            ]
          }
        ],
        // FASE 4 (Nó 19): Geometria Avançada & Equações Aninhadas
        4: [
          {
            // Etapa 1: Múltiplos triângulos conectados aos pares para formar Losangos e anular pares sombrios
            pieces: [
              { id: 'ca4_1_t1', type: 'white', value: 3, shadow: false, shape: 'triangle', borderType: 'white', coreType: 'aqua', x: 88, y: 64 },
              { id: 'ca4_1_t2', type: 'white', value: 3, shadow: false, shape: 'triangle', borderType: 'white', coreType: 'aqua', x: 122, y: 64 },
              { id: 'ca4_1_t3', type: 'rose', value: 4, shadow: false, shape: 'triangle', borderType: 'rose', coreType: 'citrine', x: 88, y: 118 },
              { id: 'ca4_1_t4', type: 'rose', value: 4, shadow: false, shape: 'triangle', borderType: 'rose', coreType: 'citrine', x: 122, y: 118 },
              { id: 'ca4_1_sr1', type: 'white', value: 6, shadow: true, shape: 'rhombus', borderType: 'white', coreType: 'aqua', x: 216, y: 64 },
              { id: 'ca4_1_sr2', type: 'rose', value: 8, shadow: true, shape: 'rhombus', borderType: 'rose', coreType: 'citrine', x: 216, y: 118 }
            ]
          },
          {
            // Etapa 2: Construção progressiva de um Hexágono completo a partir de 6 triângulos equiláteros conectados radialmente
            pieces: [
              { id: 'ca4_2_t1', type: 'citrine', value: 2, shadow: false, shape: 'triangle', borderType: 'citrine', coreType: 'white', subTriangles: 1, x: 82, y: 68 },
              { id: 'ca4_2_t2', type: 'citrine', value: 2, shadow: false, shape: 'triangle', borderType: 'citrine', coreType: 'white', subTriangles: 1, x: 114, y: 68 },
              { id: 'ca4_2_t3', type: 'citrine', value: 2, shadow: false, shape: 'triangle', borderType: 'citrine', coreType: 'white', subTriangles: 1, x: 146, y: 68 },
              { id: 'ca4_2_t4', type: 'citrine', value: 2, shadow: false, shape: 'triangle', borderType: 'citrine', coreType: 'white', subTriangles: 1, x: 82, y: 112 },
              { id: 'ca4_2_t5', type: 'citrine', value: 2, shadow: false, shape: 'triangle', borderType: 'citrine', coreType: 'white', subTriangles: 1, x: 114, y: 112 },
              { id: 'ca4_2_t6', type: 'citrine', value: 2, shadow: false, shape: 'triangle', borderType: 'citrine', coreType: 'white', subTriangles: 1, x: 146, y: 112 },
              { id: 'ca4_2_sh', type: 'citrine', value: 12, shadow: true, shape: 'hexagon', borderType: 'citrine', coreType: 'white', x: 216, y: 92 }
            ]
          },
          {
            // Etapa 3: Quebra-cabeça mestre com Equações Aninhadas em Formas (formas geométricas dentro da Equação Cristalina)
            pureEq: { x: 116, y: 72, expanded: false },
            shadowEq: { x: 210, y: 72, expanded: false },
            electricShapes: [
              { id: 'ca4_3_ec', shape: 'circle', x: 148, y: 114 }
            ],
            pieces: [
              { id: 'ca4_3_t1', type: 'aqua', value: 2, shadow: false, shape: 'triangle', borderType: 'aqua', coreType: 'white', x: 78, y: 114 },
              { id: 'ca4_3_t2', type: 'aqua', value: 2, shadow: false, shape: 'triangle', borderType: 'aqua', coreType: 'white', x: 104, y: 114 },
              { id: 'ca4_3_c', type: 'rose', value: 3, shadow: false, x: 126, y: 114 },
              { id: 'ca4_3_sr', type: 'aqua', value: 4, shadow: true, shape: 'rhombus', borderType: 'aqua', coreType: 'white', x: 200, y: 72, inEquation: 'shadow' },
              { id: 'ca4_3_sc', type: 'rose', value: 3, shadow: true, shape: 'circle', borderType: 'rose', coreType: 'rose', x: 220, y: 72, inEquation: 'shadow' }
            ]
          }
        ],
        // FASE 5 (Nó 20): Sala do Minigame Final da Caatinga — O Desafio das Areias (6 Rodadas das Cúpulas)
        5: [
          {
            pieces: [
              { id: 'ca5_shell_opal_left', type: 'opal', value: 1, shadow: false, x: 116, y: 104 },
              { id: 'ca5_shell_opal_right', type: 'opal', value: 1, shadow: false, x: 204, y: 104 }
            ]
          }
        ]
      }
    },

    sanctuary: {
      key: 'sanctuary',
      worldIndex: 5,
      worldName: WORLD_META('sanctuary')?.name || 'Porta Ancestral',
      worldTitle: WORLD_META('sanctuary')?.title || 'Porta Ancestral',
      worldSubtitle: WORLD_META('sanctuary')?.subtitle || 'A sinfonia final',
      hudLabel: WORLD_META('sanctuary')?.hudLabel || 'Porta Ancestral',
      customHudTitle: WORLD_META('sanctuary')?.hudLabel || 'Porta Ancestral',
      guardianKey: 'ordem',
      guardianName: 'Ordem',
      guardianPortrait: 'portrait_ordem',
      socketKey: null,
      nextBiome: 'kingdom',
      nextWorldButton: 'Voltar ao Mapa >',
      worldClearedTitle: 'Sinfonia Completa!',
      worldClearedLine1: 'A Porta Ancestral abriu o Reino!',
      worldClearedLine2: 'Todos os quatro biomas cantam em paz!',
      phaseClearedLine: 'A Porta Ancestral despertou!',
      nodeSyncByLevel: {
        1: { ids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21], next: 21 }
      },
      introDialogues: {
        1: [
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'Voltamos para onde tudo começou... e olha o brasão brilhando inteiro!' },
          { speaker: 'Araci', portrait: 'portrait_araci', text: 'A floresta inteira veio na ponta das minhas asas torcer por você.' },
          { speaker: 'Irecê', portrait: 'portrait_irece', text: 'E cada gota do rio está pronta pro grande acorde final!' },
          { speaker: 'Jurema', portrait: 'portrait_jurema', text: 'Pois bora abrir esse portão logo, que eu tô doida pra ver o que tem atrás!' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Beleza!! Todo mundo junto — vamos completar a Sinfonia!', protagState: 'celebrate' }
        ]
      },
      postDialogues: {
        1: [
          { speaker: 'Ordem', portrait: 'portrait_ordem', text: 'O Portão se abriu!! O mundo inteiro voltou a cantar junto!' },
          { speaker: 'Protagonista', portrait: 'portrait_protagonist', text: 'Conseguimos! De verdade, conseguimos!!', protagState: 'celebrate' }
        ]
      },
      tutorialsByLevel: {},
      musicalCaptions: [
        [0.5, 9.0, 'Quatro vozes unidas no altar ancestral, despertando a memória de cada cristal!'],
        [9.5, 18.5, 'Da Caverna à Floresta, do Rio ao Sertão, a sombra desfez-se diante da união!'],
        [19.0, 28.0, 'Abre-se o Portão em acordes de luz, a grande sinfonia o Reino conduz!'],
        [28.5, 39.0, 'Ordem, Araci, Irecê e Jurema a cantar: o que um cristal unido é capaz de curar!'],
        [39.5, 55.5, 'Renasce a natureza em perfeita harmonia — viva para sempre a nossa Sinfonia!']
      ],
      levels: {
        1: [
          {
            emeraldAltar: { x: 146, y: 108 },
            pieces: [
              { id: 'sa1_1_q', type: 'white', value: 2, shadow: false, x: 88, y: 82 },
              { id: 'sa1_1_c', type: 'citrine', value: 4, shadow: false, x: 88, y: 114 },
              { id: 'sa1_1_sq', type: 'white', value: 4, shadow: true, x: 204, y: 68 },
              { id: 'sa1_1_sc1', type: 'citrine', value: 2, shadow: true, x: 204, y: 96 },
              { id: 'sa1_1_sc2', type: 'citrine', value: 2, shadow: true, x: 204, y: 122 }
            ]
          },
          {
            emeraldAltar: { x: 146, y: 114 },
            pureEq: { x: 110, y: 74, expanded: false },
            shadowEq: { x: 198, y: 74, expanded: false },
            pieces: [
              { id: 'sa1_2_r', type: 'rose', value: 3, shadow: false, x: 82, y: 114 },
              { id: 'sa1_2_a', type: 'aqua', value: 4, shadow: false, x: 106, y: 114 },
              { id: 'sa1_2_o', type: 'opal', value: 1, shadow: false, x: 124, y: 98 },
              { id: 'sa1_2_sr', type: 'rose', value: 5, shadow: true, x: 190, y: 74, inEquation: 'shadow' },
              { id: 'sa1_2_sa', type: 'aqua', value: 2, shadow: true, x: 208, y: 74, inEquation: 'shadow' },
              { id: 'sa1_2_sl', type: 'aqua', value: 2, shadow: true, x: 204, y: 116 }
            ]
          },
          {
            emeraldAltar: { x: 144, y: 116 },
            pureEq: { x: 108, y: 74, expanded: false },
            shadowEq: { x: 198, y: 74, expanded: false },
            pieces: [
              { id: 'sa1_3_q', type: 'white', value: 2, shadow: false, x: 76, y: 114 },
              { id: 'sa1_3_a', type: 'aqua', value: 2, shadow: false, x: 98, y: 114 },
              { id: 'sa1_3_c', type: 'citrine', value: 6, shadow: false, x: 118, y: 98 },
              { id: 'sa1_3_o', type: 'opal', value: 1, shadow: false, x: 76, y: 88 },
              { id: 'sa1_3_sq', type: 'white', value: 4, shadow: true, x: 190, y: 74, inEquation: 'shadow' },
              { id: 'sa1_3_sc', type: 'citrine', value: 2, shadow: true, x: 208, y: 74, inEquation: 'shadow' },
              { id: 'sa1_3_sl1', type: 'citrine', value: 3, shadow: true, x: 196, y: 116 },
              { id: 'sa1_3_sl2', type: 'aqua', value: 4, shadow: true, x: 214, y: 102 }
            ]
          }
        ]
      }
    }
  };

  // ============================================================================
  // 6. CONTROLADOR DOS MUNDOS 2, 3, 4 E PORTÃO FINAL (`TruePixelWorlds`)
  // ============================================================================
  const TruePixelWorlds = global.CrystalWorldRuntime.createController({
    runtimeName: 'TruePixelWorlds',
    musicalDarkBgMode: 'cinematic',
    rewindShatterSet: 'emerald'
  }, {
    canvas: null,
    ctx: null,
    phase: 'idle',
    phaseTime: 0,
    musicalTime: 0,
    cloudPopTime: -1,
    musicAudio: null,

    worldKey: 'forest',
    currentLevel: 1,
    currentStep: 1,
    totalSteps: 2,
    campaignNodeId: 6,

    protag: { x: 16, y: 142, state: 'idle' },
    ordemCompanion: { x: 42, y: 142, state: 'idle', visible: true, flipX: false },
    guardianActor: { x: 160, y: 142, state: 'idle', visible: false, flipX: false },

    obstacleDecay: 0,
    targetObstacleDecay: 0,
    giantCrystalFlash: false,
    giantCrystalBroken: false,
    gateOpenRatio: 0,
    waveOrigin: { x: 160, y: 90 },
    waveRadius: 0,
    waveActive: false,

    pieces: [],
    electricShapes: [],
    floatingBanners: [],
    selectedPiece: null,
    tutorialHighlightId: null,
    disableOpalDrain: false,
    camPanY: 0,
    shellGame: null,
    shellCalmBtnRect: { x: 6, y: 40, w: 92, h: 12 },
    riverCalmBtnRect: { x: 6, y: 40, w: 88, h: 12 },
    forestNinjaComboBadgeRect: { x: 262, y: 25, w: 52, h: 14 },
    emeraldAltar: null,
    pureEquation: null,
    shadowEquation: null,
    fractionPlatform: null,
    riverMelody: null,
    draggedPiece: null,
    dragStartPos: null,
    dragMovedDist: 0,
    equationPointer: null,
    magneticAnim: null,
    equationShockEffect: null,
    ghostHandAnim: null,
    opalDrainTimer: 0,
    opalStepInterval: 0.42,

    SOLID_MIN_DIST: 18,
    ANNUL_CONTACT_DIST: 19,
    STAGE_MIN_X: 46,
    STAGE_MAX_X: 270,
    STAGE_MIN_Y: 38,
    STAGE_MAX_Y: 126,

    completeBtnRect: { x: 102, y: 114, w: 116, h: 18 },
    skipMusicalBtnRect: { x: 74, y: 2, w: 44, h: 16 },
    gameOverBtnRect: { x: 96, y: 118, w: 128, h: 16 },
    forestSlashBtnRect: null,
    _exitIrisStarted: false,
    _bound: false,
    WORLD_SPECS,

    getSpec() {
      return WORLD_SPECS[this.worldKey] || WORLD_SPECS.forest;
    },
    isWorldFinale() {
      return this.worldKey === 'sanctuary' || this.currentLevel === 5;
    },
    init() {
      this.canvas = this.ensureCanvas();
      this.ctx = this.canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.bindInput();
    },
    // ==========================================================================
    // ROTEAMENTO POR NÓ DO MAPA (6..21) OU POR MUNDO + FASE
    // ==========================================================================
    resolveNodeToWorldLevel(nodeId) {
      const id = Number(nodeId) || 6;
      if (id >= 6 && id <= 10) {
        return { worldKey: 'forest', levelNum: id - 5, nodeId: id };
      }
      if (id >= 11 && id <= 15) {
        return { worldKey: 'river', levelNum: id - 10, nodeId: id };
      }
      if (id >= 16 && id <= 20) {
        return { worldKey: 'caatinga', levelNum: id - 15, nodeId: id };
      }
      return { worldKey: 'sanctuary', levelNum: 1, nodeId: 21 };
    },
    startByCampaignNode(nodeId) {
      const target = this.resolveNodeToWorldLevel(nodeId);
      this.startWorldLevel(target.worldKey, target.levelNum, target.nodeId);
    },
    startFinalGate() {
      this.startWorldLevel('sanctuary', 1, 21);
    },
    startWorldLevel(worldKey, levelNum = 1, nodeId = null) {
      const startHook = this.runStageHookUntilHandled('onStageStart', worldKey, levelNum, nodeId);
      if (startHook.handled) return startHook.result;
      this.worldKey = WORLD_SPECS[worldKey] ? worldKey : 'forest';
      global.AssetPreloader?.preloadWorldAudio?.(this.worldKey);
      const spec = this.getSpec();
      const maxLvl = this.worldKey === 'sanctuary' ? 1 : 5;
      this.currentLevel = clamp(levelNum, 1, maxLvl);
      const stepList = spec.levels[this.currentLevel] || spec.levels[1];
      this.totalSteps = stepList.length;
      this.currentStep = 1;
      this.campaignNodeId = nodeId || (spec.nodeSyncByLevel[this.currentLevel]?.ids?.slice(-1)[0] || 6);
      this.syncCampaignLevel(this.campaignNodeId);

      this.prepareCanvasForGame();
      this.clearSceneTimers();
      DialogueBox.close();
      TutorialModal.close();
      this.stopMusicAudio();
      this.stopRegularBgm();

      this.phase = 'cutscene_enter';
      this.phaseTime = 0;
      this.obstacleDecay = 0;
      this.targetObstacleDecay = 0;
      this.giantCrystalFlash = false;
      this.giantCrystalBroken = false;
      this.gateOpenRatio = 0;
      this.waveActive = false;
      this.waveRadius = 0;
      this.pieces = [];
      this.electricShapes = [];
      this.floatingBanners = [];
      this.selectedPiece = null;
      this.shellGame = null;
      this.riverMelody = null;
      global.CrystalAudio?.setBgmDucking?.(false);
      this.forestNinja = null;
      this.fractionPlatform = null;
      this.equationShockEffect = null;
      this.ghostHandAnim = null;
      this.actionHistory = [];
      this._gestureSnapshot = null;
      this._gestureCommitted = false;
      this._committingAction = false;
      this.rewindAnim = null;
      this.deadEndAutoRewindPending = false;
      this.camPanY = (this.worldKey === 'caatinga' && this.currentLevel === 1) ? -14 : 0;
      this.emeraldAltar = null;
      this.pureEquation = null;
      this.shadowEquation = null;
      this.magneticAnim = null;
      this.draggedPiece = null;
      this.equationPointer = null;
      this.shards = [];
      this.shadowSmokePuffs = [];
      this.setupStep(1);

      if (this.phase === 'cutscene_enter') {
        this.protag.x = -12;
        this.protag.y = 142;
        this.protag.state = 'walk';
        this.ordemCompanion.visible = true;
        this.ordemCompanion.x = -28;
        this.ordemCompanion.y = 142;
        this.ordemCompanion.state = 'walk';
        this.ordemCompanion.flipX = false;
      } else {
        this.protag.x = 16;
        this.protag.y = 142;
        this.protag.state = 'idle';
        this.ordemCompanion.visible = true;
        this.ordemCompanion.x = 42;
        this.ordemCompanion.y = 142;
        this.ordemCompanion.state = 'idle';
        this.ordemCompanion.flipX = false;
      }
      this.guardianActor.visible = false;

      IrisTransition.start('in', 44, 126, 0.65);
      if (this.currentLevel < maxLvl) {
        this.playRegularBgm();
      } else {
        this.playSpecialBgm();
      }

      this.startLoop();
    },
    restartCurrentPhase() {
      const restartHook = this.runStageHookUntilHandled('onStageRestart');
      if (restartHook.handled) return restartHook.result;
      this.prepareCanvasForGame();
      this.clearSceneTimers();
      global.CrystalApp?.clearToast?.();
      DialogueBox.close();
      TutorialModal.close();
      this.stopMusicAudio();
      this.stopRegularBgm();
      GameHUD.paused = false;
      GameHUD.settingsOpen = false;
      GameHUD.guideOpen = false;
      if (typeof GameHUD.resetAbilityCharges === 'function') GameHUD.resetAbilityCharges();
      this.draggedPiece = null;
      this.dragStartPos = null;
      this.equationPointer = null;
      this.magneticAnim = null;
      this.equationShockEffect = null;
      this.ghostHandAnim = null;
      this.actionHistory = [];
      this._gestureSnapshot = null;
      this._gestureCommitted = false;
      this._committingAction = false;
      this.rewindAnim = null;
      this.deadEndAutoRewindPending = false;
      this.clearTrembleStates();
      this.shards = [];
      this.shadowSmokePuffs = [];
      this.waveActive = false;
      this.waveRadius = 0;
      this.obstacleDecay = 0;
      this.targetObstacleDecay = 0;
      this.giantCrystalFlash = false;
      this.giantCrystalBroken = false;
      this.gateOpenRatio = 0;
      this.guardianActor.visible = false;

      if (this.phase === 'musical_part1_shadows' || this.phase === 'musical_part2_bright') {
        this.startMusicalShow();
        IrisTransition.start('in', 160, 90, 0.45);
        return;
      }

      this.stopMusicAudio();
      this.shellGame = null;
      this.riverMelody = null;
      global.CrystalAudio?.setBgmDucking?.(false);
      this.forestNinja = null;
      this.fractionPlatform = null;
      this.selectedPiece = null;

      if (this.worldKey === 'forest' && this.currentLevel === 5) {
        this.startForestNinjaGame();
        IrisTransition.start('in', 160, 90, 0.45);
        return;
      }
      if (this.worldKey === 'river' && this.currentLevel === 5) {
        this.startRiverMelodyGame();
        IrisTransition.start('in', 160, 90, 0.45);
        return;
      }
      if (this.worldKey === 'caatinga' && this.currentLevel === 5) {
        this.startShellGame();
        IrisTransition.start('in', 160, 90, 0.45);
        return;
      }
      this.floatingBanners = [];
      this.camPanY = 0;
      this.currentStep = 1;
      this.protag.x = 16;
      this.protag.y = 142;
      this.protag.state = 'idle';
      this.ordemCompanion.visible = true;
      this.ordemCompanion.x = 42;
      this.ordemCompanion.y = 142;
      this.ordemCompanion.state = 'idle';

      this.setupStep(1);
      this.phase = 'gameplay';
      this.phaseTime = 0;
      this.spawnShatter(160, 90, 'pure', 14);
      GameHUD.playSfx('start');
      IrisTransition.start('in', 160, 90, 0.45);
      const maxLvl = this.worldKey === 'sanctuary' ? 1 : 5;
      if (this.currentLevel < maxLvl) {
        this.playRegularBgm();
      } else {
        this.playSpecialBgm();
      }

      this.startLoop();
    },
    setupStep(stepNum) {
      const spec = this.getSpec();
      const stepList = spec.levels[this.currentLevel] || spec.levels[1];
      this.totalSteps = stepList.length;
      this.currentStep = clamp(stepNum, 1, this.totalSteps);
      const stepDef = stepList[this.currentStep - 1];

      if (this.currentLevel < 5 && this.worldKey !== 'sanctuary') {
        this.shellGame = null;
        this.riverMelody = null;
        this.forestNinja = null;
      }

      this.opalDrainTimer = 0;
      this.magneticAnim = null;
      this.equationShockEffect = null;
      this.ghostHandAnim = null;
      this.actionHistory = [];
      this._gestureSnapshot = null;
      this._gestureCommitted = false;
      this._committingAction = false;
      this.kbFocusId = null;
      this.kbFocusActive = false;
      this.kbSelectedPieceId = null;
      this._lastGuardianThoughtKey = '';
      E.VictoryChoreography?.resetAnnouncement?.();
      this.rewindAnim = null;
      this.deadEndAutoRewindPending = false;
      this.selectedPiece = null;
      this.tessellationPreview = null;
      this.tutorialHighlightId = stepDef.tutorialHighlightId || null;
      this.disableOpalDrain = Boolean(stepDef.disableOpalDrain);
      this.emeraldAltar = stepDef.emeraldAltar ? { x: stepDef.emeraldAltar.x, y: stepDef.emeraldAltar.y } : null;
      this.pureEquation = stepDef.pureEq ? { x: stepDef.pureEq.x, y: stepDef.pureEq.y, expanded: Boolean(stepDef.pureEq.expanded) } : null;
      this.shadowEquation = stepDef.shadowEq ? { x: stepDef.shadowEq.x, y: stepDef.shadowEq.y, expanded: Boolean(stepDef.shadowEq.expanded) } : null;
      this.fractionPlatform = stepDef.fractionPlatform ? {
        x: stepDef.fractionPlatform.x,
        y: stepDef.fractionPlatform.y,
        topY: stepDef.fractionPlatform.y - 25,
        bottomY: stepDef.fractionPlatform.y + 25,
        w: stepDef.fractionPlatform.w || 74,
        h: stepDef.fractionPlatform.h || 78,
        resultType: stepDef.fractionPlatform.resultType || 'aqua',
        resultValue: stepDef.fractionPlatform.resultValue || 1,
        targetNum: stepDef.fractionPlatform.targetNum ?? 1,
        targetDen: stepDef.fractionPlatform.targetDen ?? 1,
        autoDivide: stepDef.fractionPlatform.autoDivide !== false,
        autoDividePending: false,
        autoDivideTimer: 0,
        autoDivideDelay: stepDef.fractionPlatform.autoDivideDelay ?? 0.42,
        glowing: false,
        broken: false,
        topHover: false,
        bottomHover: false,
        topPieces: [],
        bottomPieces: [],
        topSum: 0,
        bottomSum: 0,
        topRational: { n: 0, d: 1 },
        bottomRational: { n: 0, d: 1 }
      } : null;
      this.electricShapes = (stepDef.electricShapes || []).map((es) => ({
        id: es.id,
        shape: es.shape,
        x: es.x,
        y: es.y,
        used: false,
        barrierUntil: 0,
        hover: false,
        firstPieceId: null,
        borderType: null,
        firstValue: 0
      }));
      this.pieces = (stepDef.pieces || []).map((p) => ({
        id: p.id,
        type: p.type,
        value: p.value,
        shadow: Boolean(p.shadow),
        boosted: Boolean(p.boosted),
        inEquation: p.inEquation || null,
        inFraction: p.inFraction || null,
        inMoldId: p.inMoldId || null,
        restorableEquation: null,
        shape: p.shape || null,
        borderType: p.borderType || null,
        coreType: p.coreType || null,
        upperType: p.upperType || null,
        lowerType: p.lowerType || null,
        triBorder: p.triBorder || null,
        triCore: p.triCore || null,
        trapBorder: p.trapBorder || null,
        trapCore: p.trapCore || null,
        joinedSquares: Boolean(p.joinedSquares),
        subTriangles: p.subTriangles || 0,
        rotAngle: 0,
        targetRotAngle: 0,
        components: p.components ? p.components.map((c) => ({ ...c })) : null,
        sourceNodeId: p.sourceNodeId || null,
        x: p.x,
        y: p.y
      }));

      if (this.fractionPlatform) {
        this.fractionPlatform.topPieces = this.pieces.filter((p) => p.inFraction === 'top');
        this.fractionPlatform.bottomPieces = this.pieces.filter((p) => p.inFraction === 'bottom');
        this.layoutFractionPieces();
        this.updateFractionPlatformState();
      }
      if (this.worldKey === 'river' && this.currentLevel === 5) {
        this.startRiverMelodyGame();
      }
      if (this.worldKey === 'forest' && this.currentLevel === 5) {
        this.startForestNinjaGame();
      }
      if (this.worldKey === 'caatinga' && this.currentLevel === 5) {
        this.startShellGame();
      }

      if (this.pureEquation) this.layoutEquationPieces(this.pureEquation, 'pure');
      if (this.shadowEquation) this.layoutEquationPieces(this.shadowEquation, 'shadow');
      this.resolveFreeCrystalCollisions();

      if (stepNum > 1 && stepDef.stepTutorial && StandardTutorialCards[stepDef.stepTutorial]) {
        const cards = StandardTutorialCards[stepDef.stepTutorial];
        if (cards && cards.length) {
          this.phase = 'tutorial';
          TutorialModal.open(cards, () => {
            if (!this.pieces || this.pieces.length === 0) {
              this.setupStep(this.currentStep || 1);
            }
            this.phase = 'gameplay';
            this.phaseTime = 0;
          }, true);
        }
      }
    },
    openIntroIfAny() {
      const spec = this.getSpec();
      const lines = spec.introDialogues && spec.introDialogues[this.currentLevel];
      const tutKey = spec.tutorialsByLevel && spec.tutorialsByLevel[this.currentLevel];

      const launchTutorialOrPlay = () => {
        if (this.worldKey === 'forest' && this.currentLevel === 5) {
          this.startForestNinjaGame();
          return;
        }
        if (this.worldKey === 'river' && this.currentLevel === 5) {
          this.startRiverMelodyGame();
          return;
        }
        if (this.worldKey === 'caatinga' && this.currentLevel === 5) {
          this.startShellGame();
          return;
        }
        this.setupStep(1);
        const cards = tutKey && StandardTutorialCards[tutKey];
        if (cards && cards.length) {
          this.phase = 'tutorial';
          TutorialModal.open(cards, () => {
            if (!this.pieces || this.pieces.length === 0) {
              this.setupStep(this.currentStep || 1);
            }
            this.phase = 'gameplay';
            this.phaseTime = 0;
          }, true);
        } else {
          this.phase = 'gameplay';
          this.phaseTime = 0;
        }
      };

      if (lines && lines.length) {
        this.phase = 'intro_dialogue';
        this.phaseTime = 0;
        this.protag.state = this.currentLevel === 5 ? 'shock' : 'idle';
        DialogueBox.open(lines, () => {
          this.protag.state = 'idle';
          launchTutorialOrPlay();
        });
      } else {
        launchTutorialOrPlay();
      }
    },
    // ==========================================================================
    // FÍSICA TÁTIL DE CRISTAIS, ALTAR DE ESMERALDA, DIVISÃO E EQUAÇÕES
    // ==========================================================================
    _lastGuardianThoughtKey: '',

    getKeyboardTargets() {
      const targets = [];
      if (this.phase === 'river_melody_game' && this.riverMelody?.phase === 'player_input') {
        const list = this.riverMelody.crystals || [];
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          targets.push({
            id: `rm:${i}`,
            kind: 'river_crystal',
            index: i,
            ref: c,
            x: c.x,
            y: c.baseY - (c.liftY || 0),
            r: 15,
            label: `Cristal Musical ${i + 1}`
          });
        }
        return targets;
      }

      if (this.phase === 'shell_game_pick' && this.shellGame?.cups) {
        const cups = this.shellGame.cups || [];
        for (let i = 0; i < cups.length; i++) {
          const c = cups[i];
          targets.push({
            id: `cup:${i}`,
            kind: 'shell_cup',
            index: i,
            ref: c,
            x: c.x,
            y: c.y - (c.liftY || 0),
            r: 16,
            label: `Cúpula de areia ${i + 1}`
          });
        }
        return targets;
      }

      for (const p of this.pieces) {
        if (!p || p.broken || p.value <= 0 || p.inMoldId) continue;
        if (p.inEquation === 'pure' && this.pureEquation && !this.pureEquation.expanded) continue;
        if (p.inEquation === 'shadow' && this.shadowEquation && !this.shadowEquation.expanded) continue;
        targets.push({
          id: `piece:${p.id}`,
          kind: p.shadow ? 'shadow_piece' : 'pure_piece',
          ref: p,
          x: p.x,
          y: p.y,
          r: 14,
          label: this.describePieceForA11y(p)
        });
      }

      if (this.pureEquation && !this.pureEquation.broken) {
        const mems = this.pieces.filter(p => !p.broken && p.value > 0 && p.inEquation === 'pure');
        const { rx, ry } = this.getEquationRadius(this.pureEquation, mems);
        targets.push({
          id: 'eq:pure',
          kind: 'pure_equation',
          ref: this.pureEquation,
          x: this.pureEquation.x,
          y: this.pureEquation.y,
          rx: rx + 2,
          ry: ry + 2,
          label: `Equação Cristalina Pura (${this.pureEquation.expanded ? 'aberta' : 'fechada'}, ${mems.length} cristais)`
        });
      }
      if (this.shadowEquation && !this.shadowEquation.broken) {
        const mems = this.pieces.filter(p => !p.broken && p.value > 0 && p.inEquation === 'shadow');
        const { rx, ry } = this.getEquationRadius(this.shadowEquation, mems);
        targets.push({
          id: 'eq:shadow',
          kind: 'shadow_equation',
          ref: this.shadowEquation,
          x: this.shadowEquation.x,
          y: this.shadowEquation.y,
          rx: rx + 2,
          ry: ry + 2,
          label: `Equação Sombria (${mems.length} cristais)`
        });
      }
      if (this.emeraldAltar) {
        targets.push({
          id: 'altar:emerald',
          kind: 'emerald_altar',
          ref: this.emeraldAltar,
          x: this.emeraldAltar.x,
          y: this.emeraldAltar.y,
          r: 16,
          label: 'Altar de Esmeralda (dobra o valor de um cristal puro 1 vez)'
        });
      }
      if (this.fractionPlatform && !this.fractionPlatform.broken) {
        const fp = this.fractionPlatform;
        const tNum = fp.targetNum ?? 1;
        const tDen = fp.targetDen ?? 1;
        const targetLabel = tNum === tDen ? 'topo igual à base' : `proporção ${tNum} para ${tDen}`;
        targets.push({
          id: 'frac:top',
          kind: 'frac_top',
          ref: fp,
          x: fp.x,
          y: fp.y - 16,
          r: 15,
          label: `Plataforma de Fração, topo (soma ${fp.topSum || 0})`
        });
        targets.push({
          id: 'frac:bottom',
          kind: 'frac_bottom',
          ref: fp,
          x: fp.x,
          y: fp.y + 16,
          r: 15,
          label: `Plataforma de Fração, base (soma ${fp.bottomSum || 0})`
        });
        if (fp.glowing) {
          targets.push({
            id: 'frac:divide',
            kind: 'frac_divide',
            ref: fp,
            x: fp.x,
            y: fp.y,
            r: 16,
            label: `Botão Dividir da Plataforma de Fração (${targetLabel})`
          });
        }
      }
      if (this.electricShapes && this.electricShapes.length > 0) {
        for (const es of this.electricShapes) {
          if (es.used) continue;
          const shapeName = SHAPE_BANNERS[es.shape]?.replace('!', '') || es.shape;
          targets.push({
            id: `mold:${es.id}`,
            kind: 'electric_mold',
            ref: es,
            x: es.x,
            y: es.y,
            r: 16,
            label: `Molde elétrico ${shapeName}`
          });
        }
      }
      return targets;
    },
    activateKeyboardTarget() {
      const target = this.getFocusedTarget();
      if (!target) return false;
      this.kbFocusActive = true;
      this.kbFocusId = target.id;

      if (target.kind === 'river_crystal') {
        const ok = this.clickRiverMelodyCrystal(target.index);
        E.CanvasA11y?.announce?.(ok ? `Cristal Musical ${target.index + 1} ativado!` : `Nota incorreta no Cristal ${target.index + 1}.`, { speak: true });
        return ok;
      }
      if (target.kind === 'shell_cup') {
        const ok = this.pickShellCup(target.index);
        if (ok) {
          E.CanvasA11y?.announce?.(this.shellGame?.lastSuccess ? 'Acertou! A Opala estava nesta cúpula!' : 'Errou desta vez, tente novamente na próxima rodada.', { speak: true });
        }
        return ok;
      }
      if (this.phase !== 'gameplay') return false;

      const sel = this.kbSelectedPieceId
        ? this.pieces.find(p => p.id === this.kbSelectedPieceId && !p.broken && p.value > 0)
        : null;

      if (!sel) {
        if (target.kind === 'pure_piece') {
          this.kbSelectedPieceId = target.ref.id;
          this.selectedPiece = target.ref;
          GameHUD.playSfx(target.ref.type === 'opal' ? 'opalGrab' : (target.ref.type === 'rose' ? 'roseGrab' : 'quartzGrab'));
          E.CanvasA11y?.announce?.(`${target.label} selecionado. Use Tab ou Setas e confirme com Espaço ou Enter.`, { speak: true });
          return true;
        }
        if (target.kind === 'pure_equation') {
          this.commitActionSnapshot();
          this.pureEquation.expanded = !this.pureEquation.expanded;
          GameHUD.playSfx(this.pureEquation.expanded ? 'equationExpand' : 'equationCollapse');
          this.layoutEquationPieces(this.pureEquation, 'pure');
          E.CanvasA11y?.announce?.(`Equação Cristalina ${this.pureEquation.expanded ? 'expandida' : 'recolhida'}.`, { speak: true });
          return true;
        }
        if (target.kind === 'frac_divide') {
          this.triggerFractionDivide();
          E.CanvasA11y?.announce?.('Fração dividida com sucesso!', { speak: true });
          return true;
        }
        if (target.kind === 'shadow_piece') {
          this.triggerShadowCrystalBlocked(target.ref);
          return true;
        }
        if (target.kind === 'shadow_equation') {
          this.spawnShadowSmokePuff(this.shadowEquation.x, this.shadowEquation.y);
          GameHUD.playSfx('shadowBlocked');
          E.CanvasA11y?.announce?.('Equação Sombria bloqueada. Monte a equação equivalente no campo puro.', { speak: true });
          return true;
        }
        E.CanvasA11y?.announce?.(`${target.label}. Selecione um cristal puro primeiro.`, { speak: true });
        return false;
      }

      this.selectedPiece = null;
      if (target.kind === 'pure_piece' && target.ref.id === sel.id) {
        this.kbSelectedPieceId = null;
        if ((sel.type === 'citrine' || sel.type === 'aqua') && sel.value >= 2 && sel.value % 2 === 0 && !sel.shape) {
          if (this.trySplitCrystalOnTap(sel)) {
            E.CanvasA11y?.announce?.('Cristal dividido em duas metades iguais!', { speak: true });
            return true;
          }
        }
        GameHUD.playSfx('click');
        E.CanvasA11y?.announce?.('Seleção cancelada.', { speak: true });
        return true;
      }

      if (target.kind === 'emerald_altar') {
        const prevX = sel.x, prevY = sel.y;
        sel.x = this.emeraldAltar.x;
        sel.y = this.emeraldAltar.y;
        const blessed = this.checkEmeraldAltarBlessing(sel);
        this.kbSelectedPieceId = null;
        if (!blessed) {
          sel.x = prevX;
          sel.y = prevY;
          GameHUD.playSfx('error');
          E.CanvasA11y?.announce?.('Este cristal não pode mais ser dobrado pelo Altar de Esmeralda.', { speak: true });
          return false;
        }
        E.CanvasA11y?.announce?.(`Altar de Esmeralda dobrou o cristal para ${sel.value} unidades!`, { speak: true });
        this.checkEquationSolved();
        this.triggerDefeatIfImpossible();
        return true;
      }

      if (target.kind === 'frac_top' || target.kind === 'frac_bottom') {
        const fp = this.fractionPlatform;
        if (!fp || fp.broken || sel.type === 'opal' || sel.shape) {
          this.kbSelectedPieceId = null;
          GameHUD.playSfx('error');
          E.CanvasA11y?.announce?.('Este cristal não pode ser colocado na plataforma de fração.', { speak: true });
          return false;
        }
        this.commitActionSnapshot();
        this._removePieceFromFraction(sel);
        sel.inEquation = null;
        const slot = target.kind === 'frac_top' ? 'top' : 'bottom';
        sel.inFraction = slot;
        if (slot === 'top') fp.topPieces.push(sel);
        else fp.bottomPieces.push(sel);
        this.layoutFractionPieces();
        this.updateFractionPlatformState();
        this.kbSelectedPieceId = null;
        GameHUD.playSfx('quartzDrop');
        E.CanvasA11y?.announce?.(`Cristal colocado no ${slot === 'top' ? 'topo' : 'base'} da fração.${fp.glowing ? ' Topo e base iguais! Pronto para dividir.' : ''}`, { speak: true });
        return true;
      }

      if (target.kind === 'frac_divide') {
        this.kbSelectedPieceId = null;
        this.triggerFractionDivide();
        E.CanvasA11y?.announce?.('Fração dividida com sucesso!', { speak: true });
        return true;
      }

      if (target.kind === 'electric_mold') {
        this.kbSelectedPieceId = null;
        const res = this.tryEnterElectricShapeNode(target.ref, [sel]);
        if (res) {
          E.CanvasA11y?.announce?.('Cristal encaixado no molde elétrico!', { speak: true });
          this.checkEquationSolved();
          this.triggerDefeatIfImpossible();
        } else {
          E.CanvasA11y?.announce?.('Entrada rejeitada no molde elétrico.', { speak: true });
        }
        return Boolean(res);
      }

      if (target.kind === 'pure_equation') {
        this.commitActionSnapshot();
        if (sel.inEquation === 'pure') {
          sel.inEquation = null;
          sel.x = clamp(this.pureEquation.x - 42, this.STAGE_MIN_X, this.STAGE_MAX_X);
          sel.y = clamp(this.pureEquation.y + 30, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
          GameHUD.playSfx('equationRemove');
          this.layoutEquationPieces(this.pureEquation, 'pure');
          E.CanvasA11y?.announce?.(`${this.describePieceForA11y(sel)} removido da equação.`, { speak: true });
        } else {
          if (sel.inFraction) {
            this._removePieceFromFraction(sel);
            this.layoutFractionPieces();
            this.updateFractionPlatformState();
          }
          sel.inEquation = 'pure';
          GameHUD.playSfx('equationInsert');
          this.layoutEquationPieces(this.pureEquation, 'pure');
          E.CanvasA11y?.announce?.(`${this.describePieceForA11y(sel)} conectado à equação.`, { speak: true });
        }
        this.kbSelectedPieceId = null;
        this.checkEquationSolved();
        this.triggerDefeatIfImpossible();
        return true;
      }

      if (target.kind === 'pure_piece') {
        const dst = target.ref;
        this.kbSelectedPieceId = null;
        if (sel.shape && dst.shape && this.tryTessellateShapes(sel, dst)) {
          E.CanvasA11y?.announce?.('Formas geométricas combinadas!', { speak: true });
          this.checkEquationSolved();
          this.triggerDefeatIfImpossible();
          return true;
        }
        if (sel.type === 'opal' || dst.type === 'opal') {
          const opal = sel.type === 'opal' ? sel : dst;
          const quartz = sel.type === 'opal' ? dst : sel;
          if (quartz.type === 'opal') {
            GameHUD.playSfx('error');
            E.CanvasA11y?.announce?.('Duas Opalas de Fogo não podem subtrair entre si.', { speak: true });
            return false;
          }
          this.commitActionSnapshot();
          opal.value -= 1;
          quartz.value -= 1;
          opal.lastValChangeAt = this.t;
          quartz.lastValChangeAt = this.t;
          if (opal.value <= 0) opal.broken = true;
          if (quartz.value <= 0) quartz.broken = true;
          GameHUD.playSfx('opalTick');
          const hitQ = !quartz.broken ? this.findTouchingCompatibleShadow(quartz, quartz.x, quartz.y) : null;
          if (hitQ) this.triggerImmediateAnnulment(quartz, hitQ);
          this.checkEquationSolved();
          this.triggerDefeatIfImpossible();
          E.CanvasA11y?.announce?.(`Subtração realizada! Cristal agora tem ${Math.max(0, quartz.value)} unidades.`, { speak: true });
          return true;
        }
        if (this._mergeSameColorPieces(dst, sel)) {
          this.kbFocusId = `piece:${dst.id}`;
          this.checkEquationSolved();
          this.triggerDefeatIfImpossible();
          E.CanvasA11y?.announce?.(`Cristais fundidos! Novo valor: ${dst.value} unidades.`, { speak: true });
          return true;
        }
        sel.rejectUntil = this.t + 0.35;
        dst.rejectUntil = this.t + 0.35;
        GameHUD.playSfx('error');
        E.CanvasA11y?.announce?.('Cristais incompatíveis para fusão direta.', { speak: true });
        return false;
      }

      if (target.kind === 'shadow_piece') {
        const sp = target.ref;
        this.kbSelectedPieceId = null;
        if (sel.inFraction) {
          this._removePieceFromFraction(sel);
          this.layoutFractionPieces();
          this.updateFractionPlatformState();
        }
        if (this.isCompatibleShadowTarget(sel, sp, sp.x, sp.y)) {
          sel.x = sp.x;
          sel.y = sp.y;
          this.triggerImmediateAnnulment(sel, sp);
          return true;
        }
        sel.rejectUntil = this.t + 0.35;
        sp.rejectUntil = this.t + 0.35;
        GameHUD.playSfx('error');
        E.CanvasA11y?.announce?.('Valores ou tipos diferentes. Não foi possível anular o cristal sombrio.', { speak: true });
        return false;
      }

      this.kbSelectedPieceId = null;
      return false;
    },
    handleKeyboardSplit() {
      if (this.phase !== 'gameplay') return false;
      if (this.fractionPlatform?.glowing && !this.fractionPlatform.broken) {
        this.triggerFractionDivide();
        E.CanvasA11y?.announce?.('Fração dividida com sucesso!', { speak: true });
        return true;
      }
      const focused = this.getFocusedTarget();
      const sel = this.kbSelectedPieceId
        ? this.pieces.find(p => p.id === this.kbSelectedPieceId && !p.broken && !p.shadow && p.value > 0)
        : null;
      const piece = sel || (focused?.kind === 'pure_piece' ? focused.ref : null);
      if (piece) {
        if (this.tryDisassembleShapeOnTap(piece)) {
          this.kbSelectedPieceId = null;
          this.selectedPiece = null;
          E.CanvasA11y?.announce?.('Forma geométrica desmontada!', { speak: true });
          return true;
        }
        if (this.trySplitCrystalOnTap(piece)) {
          this.kbSelectedPieceId = null;
          this.selectedPiece = null;
          E.CanvasA11y?.announce?.('Cristal dividido em duas partes iguais!', { speak: true });
          return true;
        }
      }
      if (this.kbSelectedPieceId) {
        this.kbSelectedPieceId = null;
        this.selectedPiece = null;
        GameHUD.playSfx('click');
        E.CanvasA11y?.announce?.('Seleção cancelada.', { speak: true });
        return true;
      }
      return false;
    },
    _removePieceFromFraction(piece) {
      if (!piece) return false;
      const had = Boolean(piece.inFraction);
      piece.inFraction = null;
      if (this.fractionPlatform) {
        this.fractionPlatform.topPieces = (this.fractionPlatform.topPieces || []).filter((p) => p !== piece && !p.broken && p.value > 0);
        this.fractionPlatform.bottomPieces = (this.fractionPlatform.bottomPieces || []).filter((p) => p !== piece && !p.broken && p.value > 0);
      }
      return had;
    },
    checkEmeraldAltarBlessing(piece) {
      if (!this.emeraldAltar || !piece || piece.shadow || piece.broken || piece.value <= 0 || piece.inFraction) return false;
      const doubled = piece.value * 2;
      const maxVal = getMaxPieceValue(piece, doubled);
      if (piece.type === 'opal' || piece.boosted || doubled > maxVal) return false;
      if (Math.hypot(piece.x - this.emeraldAltar.x, piece.y - this.emeraldAltar.y) <= 22) {
        this.commitActionSnapshot();
        piece.value = clamp(doubled, 1, maxVal);
        piece.boosted = true;
        piece.lastValChangeAt = this.t;
        GameHUD.playSfx('reward');
        this.spawnShatter(this.emeraldAltar.x, this.emeraldAltar.y, 'emerald', 10);
        const hit = this.findTouchingCompatibleShadow(piece, piece.x, piece.y);
        if (hit) {
          const prevCommitting = this._committingAction;
          this._committingAction = true;
          try {
            this.triggerImmediateAnnulment(piece, hit);
          } finally {
            this._committingAction = prevCommitting;
          }
        }
        return true;
      }
      return false;
    },
    trySplitCrystalOnTap(piece) {
      if (!piece || piece.shadow || piece.broken || piece.inMoldId || piece.shape || piece.value < 2 || piece.value % 2 !== 0) return false;
      if (piece.type !== 'citrine' && piece.type !== 'aqua') return false;
      if (this.selectedPiece === piece) this.selectedPiece = null;

      this.commitActionSnapshot();
      const half = piece.value / 2;
      piece.value = half;
      piece.lastValChangeAt = this.t;
      const origX = piece.x, origY = piece.y;
      piece.x = clamp(origX - 10, this.STAGE_MIN_X, this.STAGE_MAX_X);

      const inFracSlot = piece.inFraction || null;
      const clone = {
        id: `${piece.id}_sp_${Math.floor(this.t * 1000)}_${this.pieces.length}`,
        type: piece.type,
        value: half,
        shadow: false,
        boosted: Boolean(piece.boosted),
        inEquation: piece.inEquation || null,
        inFraction: inFracSlot,
        lastValChangeAt: this.t,
        x: clamp(origX + 10, this.STAGE_MIN_X, this.STAGE_MAX_X),
        y: origY
      };
      this.pieces.push(clone);

      GameHUD.playSfx('shatter');
      this.spawnShatter(origX, origY, piece.type === 'citrine' ? 'citrine' : 'aqua', 8);

      if (inFracSlot && this.fractionPlatform && !this.fractionPlatform.broken) {
        const list = inFracSlot === 'top' ? this.fractionPlatform.topPieces : this.fractionPlatform.bottomPieces;
        const idx = list.indexOf(piece);
        if (idx >= 0) {
          list.splice(idx + 1, 0, clone);
        } else {
          list.push(clone);
        }
        this.layoutFractionPieces();
        this.updateFractionPlatformState();
      } else if (piece.inEquation === 'pure' && this.pureEquation && !this.pureEquation.broken) {
        this.layoutEquationPieces(this.pureEquation, 'pure');
      } else {
        this.resolveFreeCrystalCollisions();
      }

      const prevCommitting = this._committingAction;
      this._committingAction = true;
      try {
        for (const candidate of [piece, clone]) {
          if (!candidate.broken && !candidate.inFraction) {
            const hit = this.findTouchingCompatibleShadow(candidate, candidate.x, candidate.y);
            if (hit) this.triggerImmediateAnnulment(candidate, hit);
          }
        }
      } finally {
        this._committingAction = prevCommitting;
      }
      if (this.phase === 'gameplay') {
        this.checkEquationSolved();
        this.triggerDefeatIfImpossible();
      }
      return true;
    },
    ensurePureEquation(x = 110, y = 76) {
      if (!this.pureEquation || this.pureEquation.broken) {
        this.pureEquation = {
          x: clamp(R(x), this.STAGE_MIN_X + 18, this.STAGE_MAX_X - 18),
          y: clamp(R(y), this.STAGE_MIN_Y + 8, this.STAGE_MAX_Y - 8),
          expanded: false,
          broken: false,
          dropHover: false,
          removeHover: false
        };
      }
      return this.pureEquation;
    },
    breakPureEquation() {
      if (!this.pureEquation || this.pureEquation.broken) return false;
      const members = this.pieces.filter((p) => !p.broken && !p.shadow && p.value > 0 && p.inEquation === 'pure');
      members.forEach((m, idx) => {
        m.inEquation = null;
        m.x = clamp(this.pureEquation.x + (idx - (members.length - 1) * 0.5) * 24, this.STAGE_MIN_X, this.STAGE_MAX_X);
        m.y = clamp(this.pureEquation.y, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
      });
      GameHUD.playSfx('equationRemove');
      this.resolveFreeCrystalCollisions();
      return true;
    },
    spawnFloatingBanner(arg1, arg2, arg3) {
      let text, x, y;
      if (typeof arg1 === 'number') {
        x = arg1;
        y = arg2;
        text = typeof arg3 === 'string' ? arg3 : 'DIVISÃO!';
      } else {
        text = SHAPE_BANNERS[arg1] || String(arg1 || 'FORMA!');
        x = arg2;
        y = arg3;
      }
      this.floatingBanners.push({
        text,
        x: clamp(R(x || 160), 42, W - 42),
        y: clamp(R((y || 80) - 12), 28, H - 24),
        t0: this.t
      });
      if (this.floatingBanners.length > 8) {
        this.floatingBanners.shift();
      }
      GameHUD.playSfx('shapeMaterialize');
      GameHUD.playSfx('shapeBanner');
    },
    snapshotPiece(p) {
      return {
        type: p.type,
        value: p.value,
        boosted: Boolean(p.boosted),
        shape: p.shape || null,
        borderType: p.borderType || null,
        coreType: p.coreType || null,
        upperType: p.upperType || null,
        lowerType: p.lowerType || null,
        triBorder: p.triBorder || null,
        triCore: p.triCore || null,
        trapBorder: p.trapBorder || null,
        trapCore: p.trapCore || null,
        joinedSquares: Boolean(p.joinedSquares),
        subTriangles: p.subTriangles || 0,
        sourceNodeId: p.sourceNodeId || null,
        restorableEquation: p.restorableEquation ? { ...p.restorableEquation } : null,
        components: p.components ? p.components.map((c) => ({ ...c })) : null
      };
    },
    getTessellationMatch(target, dragged) {
      if (!target || !dragged || target === dragged) return null;
      if (target.broken || dragged.broken || target.shadow || dragged.shadow) return null;
      if (!target.shape || !dragged.shape) return null;

      const s1 = target.shape, s2 = dragged.shape;

      // 0. 2 Círculos da mesma cor -> Círculo único com a soma das unidades
      if (
        s1 === 'circle' &&
        s2 === 'circle' &&
        (target.borderType || target.type) === (dragged.borderType || dragged.type) &&
        (target.coreType || target.type) === (dragged.coreType || dragged.type) &&
        (target.value + dragged.value) <= getMaxPieceValue(target.borderType || target.type, target.value + dragged.value)
      ) {
        return {
          resultShape: 'circle',
          targetRotAngle: 0,
          label: 'CÍRCULO + CÍRCULO = CÍRCULO MAIOR!'
        };
      }

      // 1. 2 Quadrados idênticos -> Retângulo Cristalino (gira 90° e encaixa lado a lado [■|■])
      if (
        s1 === 'square' &&
        s2 === 'square' &&
        target.value === dragged.value &&
        (target.borderType || target.type) === (dragged.borderType || dragged.type) &&
        (target.coreType || target.type) === (dragged.coreType || dragged.type)
      ) {
        return {
          resultShape: 'rectangle',
          targetRotAngle: Math.PI / 2,
          label: 'QUADRADO + QUADRADO = RETÂNGULO'
        };
      }

      // 2. 1 Trapézio + 1 Triângulo -> Pentágono (gira 180° de cabeça para baixo para indicar encaixe com o trapézio)
      if ((s1 === 'trapezoid' && s2 === 'triangle') || (s1 === 'triangle' && s2 === 'trapezoid')) {
        return {
          resultShape: 'pentagon',
          targetRotAngle: Math.PI,
          label: 'TRIÂNGULO + TRAPÉZIO = PENTÁGONO'
        };
      }

      // 3. Tesselação radial de 6 Triângulos equiláteros -> Hexágono (gira k * 60° para a próxima fatia radial)
      if (s1 === 'triangle' && s2 === 'triangle' && ((target.subTriangles || 0) > 0 || (dragged.subTriangles || 0) > 0)) {
        const curSlices = target.subTriangles || 1;
        const addSlices = dragged.subTriangles || 1;
        const total = curSlices + addSlices;
        return {
          resultShape: total >= 6 ? 'hexagon' : 'triangle',
          targetRotAngle: (curSlices % 6) * (Math.PI / 3),
          label: total >= 6 ? '6 TRIÂNGULOS = HEXÁGONO!' : `${total} DE 6 FATIAS DO HEXÁGONO!`
        };
      }

      // 4. 2 Triângulos congruentes -> Losango (gira 180° de cabeça para baixo ▼ para unir base com base ▲+▼ = ◆)
      if (
        s1 === 'triangle' &&
        s2 === 'triangle' &&
        target.value === dragged.value &&
        (target.borderType || target.type) === (dragged.borderType || dragged.type) &&
        (target.coreType || target.type) === (dragged.coreType || dragged.type)
      ) {
        return {
          resultShape: 'rhombus',
          targetRotAngle: Math.PI,
          label: 'TRIÂNGULO + TRIÂNGULO = LOSANGO!'
        };
      }

      return null;
    },
    updateShapeTessellationPreview(dt) {
      let bestMatch = null;
      const dp = this.phase === 'gameplay' ? this.draggedPiece : null;

      if (dp && !dp.broken && !dp.shadow && dp.value > 0 && dp.shape) {
        let bestDist = 42;
        for (const other of this.pieces) {
          if (other === dp || other.broken || other.shadow || other.value <= 0 || !other.shape) continue;
          const d = Math.hypot(dp.x - other.x, dp.y - other.y);
          if (d <= bestDist) {
            const match = this.getTessellationMatch(other, dp);
            if (match) {
              bestDist = d;
              bestMatch = {
                target: other,
                dragged: dp,
                dist: d,
                resultShape: match.resultShape,
                targetRotAngle: match.targetRotAngle,
                label: match.label
              };
            }
          }
        }
      }

      const prevTargetId = this.tessellationPreview?.target?.id || null;
      const nextTargetId = bestMatch?.target?.id || null;
      if (bestMatch && nextTargetId !== prevTargetId) {
        GameHUD.playSfx('click');
      }
      this.tessellationPreview = bestMatch;

      for (const p of this.pieces) {
        if (!p || p.broken) continue;
        const desired = (bestMatch && p === bestMatch.dragged) ? bestMatch.targetRotAngle : 0;
        p.targetRotAngle = desired;
        const cur = Number(p.rotAngle) || 0;
        const diff = desired - cur;
        if (Math.abs(diff) < 0.005) {
          p.rotAngle = desired;
        } else {
          p.rotAngle = cur + diff * Math.min(1, dt * 10);
        }
      }
    },
    rejectAtElectricShape(node, piecesToReject = []) {
      if (node) {
        node.barrierUntil = this.t + 0.65;
        node.hover = false;
      }
      GameHUD.playSfx('electricReject');
      for (const p of piecesToReject) {
        if (!p) continue;
        p.rejectUntil = this.t + 0.55;
        if (!p.inEquation && node) {
          const dx = p.x - node.x;
          const dy = p.y - node.y;
          const d = Math.hypot(dx, dy) || 1;
          p.x = clamp(R(node.x + (dx / d) * 24), this.STAGE_MIN_X, this.STAGE_MAX_X);
          p.y = clamp(R(node.y + (dy / d) * 20), this.STAGE_MIN_Y, this.STAGE_MAX_Y);
        }
      }
      if (this.pureEquation && !this.pureEquation.broken && piecesToReject.some((p) => p && p.inEquation === 'pure')) {
        this.pureEquation.x = clamp(this.pureEquation.x - 16, 62, 180);
        this.layoutEquationPieces(this.pureEquation, 'pure');
      }
      this.resolveFreeCrystalCollisions();
      return false;
    },
    _finalizeMoldEquationState(eqSnap) {
      const remaining = this.pieces.filter((k) => !k.broken && !k.shadow && k.value > 0 && k.inEquation === 'pure');
      if (remaining.length === 0 && eqSnap) {
        this.pureEquation = null;
        return eqSnap;
      }
      if (this.pureEquation && !this.pureEquation.broken) {
        this.layoutEquationPieces(this.pureEquation, 'pure');
      }
      return null;
    },
    ejectCrystalFromMold(piece, keepPosition = false) {
      if (!piece || !piece.inMoldId) return false;
      this.commitActionSnapshot();
      const node = (this.electricShapes || []).find((es) => es.id === piece.inMoldId);
      piece.inMoldId = null;
      if (node && node.firstPieceId === piece.id) {
        node.firstPieceId = null;
        node.borderType = null;
        node.firstValue = 0;
        node.hover = false;
      }
      if (!keepPosition) {
        if (piece.restorableEquation && (!this.pureEquation || this.pureEquation.broken)) {
          const re = piece.restorableEquation;
          piece.restorableEquation = null;
          this.pureEquation = {
            x: re.x,
            y: re.y,
            expanded: Boolean(re.expanded),
            broken: false,
            dropHover: false,
            removeHover: false
          };
          piece.inEquation = 'pure';
          this.layoutEquationPieces(this.pureEquation, 'pure');
        } else if (node) {
          piece.restorableEquation = null;
          const candidates = [
            [-26, 26],
            [-26, -26],
            [26, -26],
            [26, 26],
            [-28, 0]
          ];
          let chosenX = clamp(node.x - 26, this.STAGE_MIN_X, this.STAGE_MAX_X);
          let chosenY = clamp(node.y + 26, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
          for (const [ox, oy] of candidates) {
            const cx = clamp(node.x + ox, this.STAGE_MIN_X, this.STAGE_MAX_X);
            const cy = clamp(node.y + oy, this.STAGE_MIN_Y, this.STAGE_MAX_Y);
            const nearMold = (this.electricShapes || []).some((es) => !es.used && Math.hypot(cx - es.x, cy - es.y) < 25);
            const nearPiece = this.pieces.some((k) => k !== piece && !k.broken && k.value > 0 && Math.hypot(cx - k.x, cy - k.y) < 18);
            if (!nearMold && !nearPiece) {
              chosenX = cx;
              chosenY = cy;
              break;
            }
          }
          piece.x = chosenX;
          piece.y = chosenY;
          this.resolveFreeCrystalCollisions();
        }
      } else {
        piece.restorableEquation = null;
      }
      GameHUD.playSfx('equationRemove');
      return true;
    },
    tryEnterElectricShapeNode(node, candidatePieces = []) {
      if (!node || node.used) return false;
      const validList = candidatePieces.filter((p) => p && !p.broken && !p.shadow && p.value > 0);
      if (validList.length === 0) return false;

      const eqSnap = (validList.some((p) => p.inEquation === 'pure') && this.pureEquation && !this.pureEquation.broken)
        ? { x: this.pureEquation.x, y: this.pureEquation.y, expanded: Boolean(this.pureEquation.expanded) }
        : null;

      if (node.shape === 'circle') {
        // O Círculo aceita apenas 1 elemento cristalino unitário
        if (validList.length !== 1 || validList[0].shape) {
          return this.rejectAtElectricShape(node, validList);
        }
        this.commitActionSnapshot();
        const p = validList[0];
        const snap = this.snapshotPiece(p);
        p.shape = 'circle';
        p.borderType = p.type;
        p.coreType = p.type;
        p.components = [snap];
        p.sourceNodeId = node.id;
        p.inEquation = null;
        p.inMoldId = null;
        p.x = node.x;
        p.y = node.y;
        p.lastValChangeAt = this.t;
        node.used = true;
        node.hover = false;
        node.firstPieceId = null;
        node.borderType = null;
        node.firstValue = 0;
        if (this.tutorialHighlightId === p.id) this.tutorialHighlightId = null;
        const hiddenEq = this._finalizeMoldEquationState(eqSnap);
        if (hiddenEq) p.restorableEquation = hiddenEq;
        this.spawnFloatingBanner('circle', node.x, node.y);
        this.spawnShatter(node.x, node.y, SHARD_SPR[p.type] ? p.type : 'pure', 10);
        const hit = this.findTouchingCompatibleShadow(p, p.x, p.y);
        if (hit) {
          const prevCommitting = this._committingAction;
          this._committingAction = true;
          try {
            this.triggerImmediateAnnulment(p, hit);
          } finally {
            this._committingAction = prevCommitting;
          }
        }
        return true;
      }

      const existingFirst = node.firstPieceId
        ? this.pieces.find((k) => k.id === node.firstPieceId && !k.broken && k.inMoldId === node.id)
        : null;

      // Novo fluxo intuitivo: preenchimento direto sequencial (1º cristal = BORDA, 2º cristal = INTERIOR)
      if (validList.length === 1) {
        const incoming = validList[0];
        if (incoming.shape) {
          return this.rejectAtElectricShape(node, [incoming]);
        }

        if (!existingFirst) {
          this.commitActionSnapshot();
          const prevEqSnap = (incoming.inEquation === 'pure' && this.pureEquation && !this.pureEquation.broken)
            ? { x: this.pureEquation.x, y: this.pureEquation.y, expanded: Boolean(this.pureEquation.expanded) }
            : null;
          incoming.inEquation = null;
          incoming.inMoldId = node.id;
          incoming.x = node.x;
          incoming.y = node.y;
          node.firstPieceId = incoming.id;
          node.borderType = incoming.type;
          node.firstValue = incoming.value;
          node.hover = false;
          if (this.selectedPiece === incoming) this.selectedPiece = null;
          const hiddenEq = this._finalizeMoldEquationState(prevEqSnap);
          if (hiddenEq) incoming.restorableEquation = hiddenEq;
          GameHUD.playSfx('equationInsert');
          this.spawnShatter(node.x, node.y, SHARD_SPR[incoming.type] ? incoming.type : 'pure', 6);
          return true;
        }

        if (incoming === existingFirst) {
          incoming.x = node.x;
          incoming.y = node.y;
          return true;
        }

        const combinedEqSnap = eqSnap || existingFirst.restorableEquation || null;
        return this._consolidateMoldPair(node, existingFirst, incoming, combinedEqSnap);
      }

      // Compatibilidade quando 2 elementos conectados (ex: via Equação Cristalina) entram juntos no molde
      if (validList.length !== 2 || validList[0].shape || validList[1].shape || existingFirst) {
        return this.rejectAtElectricShape(node, validList);
      }

      const ordered = validList.slice().sort((a, b) => a.x - b.x);
      return this._consolidateMoldPair(node, ordered[0], ordered[1], eqSnap, ordered);
    },
    _consolidateMoldPair(node, first, second, eqSnap = null, rejectPair = null) {
      if (node.shape === 'square' && first.value !== second.value) {
        return this.rejectAtElectricShape(node, rejectPair || [second]);
      }
      if (node.shape === 'rectangle' && first.value === second.value) {
        return this.rejectAtElectricShape(node, rejectPair || [second]);
      }

      this.commitActionSnapshot();
      const snap1 = this.snapshotPiece(first);
      const snap2 = this.snapshotPiece(second);
      first.shape = node.shape;
      first.borderType = first.type; // 1º cristal define a BORDA
      first.coreType = second.type;  // 2º cristal define o INTERIOR
      first.value = first.value + second.value;
      first.components = [snap1, snap2];
      first.sourceNodeId = node.id;
      first.inMoldId = null;
      first.inEquation = null;
      first.x = node.x;
      first.y = node.y;
      first.lastValChangeAt = this.t;

      second.broken = true;
      second.inEquation = null;
      second.inMoldId = null;
      node.used = true;
      node.hover = false;
      node.firstPieceId = null;
      node.borderType = null;
      node.firstValue = 0;

      const hiddenEq = this._finalizeMoldEquationState(eqSnap);
      if (hiddenEq) {
        first.restorableEquation = hiddenEq;
      } else if (eqSnap && (!this.pureEquation || this.pureEquation.broken)) {
        first.restorableEquation = eqSnap;
      }

      this.spawnFloatingBanner(node.shape, node.x, node.y);
      this.spawnShatter(node.x, node.y, SHARD_SPR[first.type] ? first.type : 'pure', 12);

      const hit = this.findTouchingCompatibleShadow(first, first.x, first.y);
      if (hit) {
        const prevCommitting = this._committingAction;
        this._committingAction = true;
        try {
          this.triggerImmediateAnnulment(first, hit);
        } finally {
          this._committingAction = prevCommitting;
        }
      }
      return true;
    },
    _releaseCircleMoldOnMerge(piece, snap) {
      if (!piece) return snap;
      const nodeId = piece.sourceNodeId || null;
      if (nodeId) {
        const node = (this.electricShapes || []).find((es) => es.id === nodeId && es.shape === 'circle');
        if (node) {
          node.used = false;
          node.hover = false;
          node.firstPieceId = null;
          node.borderType = null;
          node.firstValue = 0;
        }
        if (snap && Array.isArray(snap.components) && snap.components.length === 1) {
          return { ...snap.components[0], sourceNodeId: null };
        }
      }
      return snap;
    },
    tryTessellateShapes(target, dropped) {
      if (!target || !dropped || target === dropped) return false;
      if (target.broken || dropped.broken || target.shadow || dropped.shadow) return false;
      if (!target.shape || !dropped.shape) return false;

      const s1 = target.shape, s2 = dropped.shape;
      const snapT = this.snapshotPiece(target);
      const snapD = this.snapshotPiece(dropped);

      // 0. 2 Círculos da mesma cor -> Círculo único com a soma das unidades
      if (
        s1 === 'circle' &&
        s2 === 'circle' &&
        (target.borderType || target.type) === (dropped.borderType || dropped.type) &&
        (target.coreType || target.type) === (dropped.coreType || dropped.type) &&
        (target.value + dropped.value) <= getMaxPieceValue(target.borderType || target.type, target.value + dropped.value)
      ) {
        this.commitActionSnapshot();
        const snapDUnwrapped = this._releaseCircleMoldOnMerge(dropped, snapD);
        target.shape = 'circle';
        target.borderType = target.borderType || target.type;
        target.coreType = target.coreType || target.type;
        target.value += dropped.value;
        target.boosted = Boolean(target.boosted || dropped.boosted);
        target.restorableEquation = target.restorableEquation || dropped.restorableEquation || null;
        target.components = [snapT, snapDUnwrapped];
        target.sourceNodeId = null;
        target.rotAngle = 0;
        target.targetRotAngle = 0;
        target.lastValChangeAt = this.t;
        dropped.broken = true;
        dropped.inEquation = null;
        if (this.selectedPiece === dropped) this.selectedPiece = null;
        this.tessellationPreview = null;
        GameHUD.playSfx(target.type === 'rose' ? 'roseMerge' : 'quartzMerge');
        this.spawnFloatingBanner('circle', target.x, target.y);
        this.spawnShatter(target.x, target.y, SHARD_SPR[target.type] ? target.type : 'pure', 10);
        if (this.pureEquation && !this.pureEquation.broken && target.inEquation === 'pure') {
          this.layoutEquationPieces(this.pureEquation, 'pure');
        } else {
          this.resolveFreeCrystalCollisions();
        }
        const hit = this.findTouchingCompatibleShadow(target, target.x, target.y);
        if (hit) {
          const prevC = this._committingAction;
          this._committingAction = true;
          try { this.triggerImmediateAnnulment(target, hit); } finally { this._committingAction = prevC; }
        }
        return true;
      }

      // 1. 2 Quadrados idênticos -> Retângulo Cristalino
      if (
        s1 === 'square' &&
        s2 === 'square' &&
        target.value === dropped.value &&
        (target.borderType || target.type) === (dropped.borderType || dropped.type) &&
        (target.coreType || target.type) === (dropped.coreType || dropped.type)
      ) {
        this.commitActionSnapshot();
        target.shape = 'rectangle';
        target.joinedSquares = true;
        target.value += dropped.value;
        target.components = [snapT, snapD];
        target.sourceNodeId = null;
        target.rotAngle = 0;
        target.targetRotAngle = 0;
        target.lastValChangeAt = this.t;
        dropped.broken = true;
        dropped.inEquation = null;
        this.tessellationPreview = null;
        this.spawnFloatingBanner('rectangle', target.x, target.y);
        this.spawnShatter(target.x, target.y, 'pure', 12);
        const hit = this.findTouchingCompatibleShadow(target, target.x, target.y);
        if (hit) {
          const prevC = this._committingAction;
          this._committingAction = true;
          try { this.triggerImmediateAnnulment(target, hit); } finally { this._committingAction = prevC; }
        }
        return true;
      }

      // 2. 1 Trapézio + 1 Triângulo -> Pentágono (preserva 100% as cores do Triângulo no topo e do Trapézio na base)
      if ((s1 === 'trapezoid' && s2 === 'triangle') || (s1 === 'triangle' && s2 === 'trapezoid')) {
        this.commitActionSnapshot();
        const trap = s1 === 'trapezoid' ? target : dropped;
        const tri = s1 === 'triangle' ? target : dropped;
        const trapB = trap.borderType || trap.type;
        const trapC = trap.coreType || trap.type;
        const triB = tri.borderType || tri.type;
        const triC = tri.coreType || tri.type;
        const sumVal = trap.value + tri.value;
        target.shape = 'pentagon';
        target.type = trap.type;
        target.borderType = trapB;
        target.coreType = triB;
        target.upperType = triB;
        target.lowerType = trapC;
        target.triBorder = triB;
        target.triCore = triC;
        target.trapBorder = trapB;
        target.trapCore = trapC;
        target.value = sumVal;
        target.components = [snapT, snapD];
        target.sourceNodeId = null;
        target.rotAngle = 0;
        target.targetRotAngle = 0;
        target.lastValChangeAt = this.t;
        dropped.broken = true;
        dropped.inEquation = null;
        this.tessellationPreview = null;
        this.spawnFloatingBanner('pentagon', target.x, target.y);
        this.spawnShatter(target.x, target.y, 'citrine', 12);
        const hit = this.findTouchingCompatibleShadow(target, target.x, target.y);
        if (hit) {
          const prevC = this._committingAction;
          this._committingAction = true;
          try { this.triggerImmediateAnnulment(target, hit); } finally { this._committingAction = prevC; }
        }
        return true;
      }

      // 3. Tesselação radial de 6 Triângulos equiláteros -> Hexágono
      if (s1 === 'triangle' && s2 === 'triangle' && ((target.subTriangles || 0) > 0 || (dropped.subTriangles || 0) > 0)) {
        this.commitActionSnapshot();
        const totalTris = (target.subTriangles || 1) + (dropped.subTriangles || 1);
        target.value += dropped.value;
        target.subTriangles = totalTris;
        target.components = [snapT, snapD];
        target.rotAngle = 0;
        target.targetRotAngle = 0;
        target.lastValChangeAt = this.t;
        dropped.broken = true;
        dropped.inEquation = null;
        this.tessellationPreview = null;
        if (totalTris >= 6) {
          target.shape = 'hexagon';
          this.spawnFloatingBanner('hexagon', target.x, target.y);
        } else {
          this.spawnFloatingBanner('triangle', target.x, target.y);
        }
        this.spawnShatter(target.x, target.y, 'citrine', 10);
        const hit = this.findTouchingCompatibleShadow(target, target.x, target.y);
        if (hit) {
          const prevC = this._committingAction;
          this._committingAction = true;
          try { this.triggerImmediateAnnulment(target, hit); } finally { this._committingAction = prevC; }
        }
        return true;
      }

      // 4. 2 Triângulos congruentes -> Losango
      if (
        s1 === 'triangle' &&
        s2 === 'triangle' &&
        target.value === dropped.value &&
        (target.borderType || target.type) === (dropped.borderType || dropped.type) &&
        (target.coreType || target.type) === (dropped.coreType || dropped.type)
      ) {
        this.commitActionSnapshot();
        target.shape = 'rhombus';
        target.value += dropped.value;
        target.components = [snapT, snapD];
        target.sourceNodeId = null;
        target.rotAngle = 0;
        target.targetRotAngle = 0;
        target.lastValChangeAt = this.t;
        dropped.broken = true;
        dropped.inEquation = null;
        this.tessellationPreview = null;
        this.spawnFloatingBanner('rhombus', target.x, target.y);
        this.spawnShatter(target.x, target.y, 'pure', 12);
        const hit = this.findTouchingCompatibleShadow(target, target.x, target.y);
        if (hit) {
          const prevC = this._committingAction;
          this._committingAction = true;
          try { this.triggerImmediateAnnulment(target, hit); } finally { this._committingAction = prevC; }
        }
        return true;
      }

      return false;
    },
    tryDisassembleShapeOnTap(piece) {
      if (!piece || piece.shadow || piece.broken || !piece.shape) return false;
      if (!piece.components || piece.components.length === 0) return false;
      this.commitActionSnapshot();

      const ox = piece.x, oy = piece.y;
      const comps = piece.components;
      const restEq = piece.restorableEquation ? { ...piece.restorableEquation } : null;
      if (piece.sourceNodeId) {
        const srcNode = this.electricShapes.find((es) => es.id === piece.sourceNodeId);
        if (srcNode) {
          srcNode.used = false;
          srcNode.firstPieceId = null;
          srcNode.borderType = null;
          srcNode.firstValue = 0;
        }
      }

      const c0 = comps[0];
      piece.type = c0.type;
      piece.value = c0.value;
      piece.boosted = Boolean(c0.boosted);
      piece.shape = c0.shape || null;
      piece.borderType = c0.borderType || null;
      piece.coreType = c0.coreType || null;
      piece.upperType = c0.upperType || null;
      piece.lowerType = c0.lowerType || null;
      piece.triBorder = c0.triBorder || null;
      piece.triCore = c0.triCore || null;
      piece.trapBorder = c0.trapBorder || null;
      piece.trapCore = c0.trapCore || null;
      piece.joinedSquares = Boolean(c0.joinedSquares);
      piece.subTriangles = c0.subTriangles || 0;
      piece.rotAngle = 0;
      piece.targetRotAngle = 0;
      piece.sourceNodeId = c0.sourceNodeId || null;
      piece.restorableEquation = c0.restorableEquation ? { ...c0.restorableEquation } : null;
      piece.components = c0.components ? c0.components.map((c) => ({ ...c })) : null;
      piece.inEquation = null;
      piece.inMoldId = null;
      piece.x = clamp(ox - (comps.length > 1 ? 14 : 20), this.STAGE_MIN_X, this.STAGE_MAX_X);
      piece.y = oy;
      piece.lastValChangeAt = this.t;

      let secondPiece = null;
      if (comps.length > 1) {
        const c1 = comps[1];
        secondPiece = {
          id: `${piece.id}_dis_${Math.floor(this.t * 1000)}_${this.pieces.length}`,
          type: c1.type,
          value: c1.value,
          shadow: false,
          boosted: Boolean(c1.boosted),
          inEquation: null,
          inMoldId: null,
          restorableEquation: c1.restorableEquation ? { ...c1.restorableEquation } : null,
          shape: c1.shape || null,
          borderType: c1.borderType || null,
          coreType: c1.coreType || null,
          upperType: c1.upperType || null,
          lowerType: c1.lowerType || null,
          triBorder: c1.triBorder || null,
          triCore: c1.triCore || null,
          trapBorder: c1.trapBorder || null,
          trapCore: c1.trapCore || null,
          joinedSquares: Boolean(c1.joinedSquares),
          subTriangles: c1.subTriangles || 0,
          rotAngle: 0,
          targetRotAngle: 0,
          sourceNodeId: c1.sourceNodeId || null,
          components: c1.components ? c1.components.map((c) => ({ ...c })) : null,
          lastValChangeAt: this.t,
          x: clamp(ox + 14, this.STAGE_MIN_X, this.STAGE_MAX_X),
          y: oy
        };
        this.pieces.push(secondPiece);
      }

      if (restEq) {
        this.pureEquation = {
          x: restEq.x,
          y: restEq.y,
          expanded: Boolean(restEq.expanded),
          broken: false,
          dropHover: false,
          removeHover: false
        };
        piece.inEquation = 'pure';
        if (secondPiece) secondPiece.inEquation = 'pure';
        this.layoutEquationPieces(this.pureEquation, 'pure');
      } else {
        this.resolveFreeCrystalCollisions();
      }

      GameHUD.playSfx('equationRemove');
      return true;
    },
    layoutFractionPieces() {
      const fp = this.fractionPlatform;
      if (!fp) return;
      if (fp.topPieces && fp.topPieces.length > 0) {
        const topCount = fp.topPieces.length;
        const topSpacing = topCount > 1 ? Math.min(22, Math.floor((fp.w - 16) / (topCount - 1))) : 22;
        const startX = fp.x - ((topCount - 1) * topSpacing) * 0.5;
        for (let i = 0; i < topCount; i++) {
          const p = fp.topPieces[i];
          p.x = startX + i * topSpacing;
          p.y = fp.topY;
          p.inFraction = 'top';
          p.inEquation = null;
        }
      }
      if (fp.bottomPieces && fp.bottomPieces.length > 0) {
        const botCount = fp.bottomPieces.length;
        const botSpacing = botCount > 1 ? Math.min(22, Math.floor((fp.w - 16) / (botCount - 1))) : 22;
        const startX = fp.x - ((botCount - 1) * botSpacing) * 0.5;
        for (let i = 0; i < botCount; i++) {
          const p = fp.bottomPieces[i];
          p.x = startX + i * botSpacing;
          p.y = fp.bottomY;
          p.inFraction = 'bottom';
          p.inEquation = null;
        }
      }
    },
    /** Calcula o próximo passo válido na fase atual dos Mundos 2–5 sem alterar nenhum cristal real. */
    computeNextGhostStep() {
      const active = (this.pieces || []).filter((p) => !p.broken && p.value > 0);
      if (active.length === 0 && !(this.fractionPlatform && !this.fractionPlatform.broken)) return null;

      const visType = (p) => (p.type === 'opal' ? 'opal' : (p.shadow ? 'shadow' : (p.type === 'white' ? 'pure' : p.type)));
      const dragHint = (src, tx, ty, label) => ({
        kind: 'drag',
        fromX: src.x,
        fromY: src.y,
        toX: tx,
        toY: ty,
        pieceId: src.id,
        pieceType: visType(src),
        pieceValue: src.value,
        pieceShape: src.shape || null,
        label
      });
      const tapHint = (x, y, pieceId, pieceType, pieceValue, label) => ({
        kind: 'tap',
        fromX: x,
        fromY: y,
        toX: x,
        toY: y,
        pieceId: pieceId || null,
        pieceType: pieceType || 'pure',
        pieceValue: pieceValue || 1,
        label
      });

      // 1. Plataforma de Fração pronta para dividir ao meio
      const fp = this.fractionPlatform;
      if (fp && !fp.broken && fp.glowing) {
        return tapHint(fp.x, fp.y, null, fp.resultType || 'aqua', fp.resultValue || 1, 'Toque para dividir!');
      }

      const canManipulatePure = (p) => (
        !p.shadow &&
        !p.inFraction &&
        !p.inMoldId &&
        (!p.inEquation || !this.pureEquation || this.pureEquation.expanded)
      );
      const freePure = active.filter((p) => !p.shadow && !p.inEquation && !p.inFraction && !p.inMoldId);
      const freeShadow = active.filter((p) => p.shadow && !p.inEquation);
      const allShadows = active.filter((p) => p.shadow);
      const allPures = active.filter((p) => !p.shadow);

      // Mapeia equação sombria vs equação pura (1 para 1) para descobrir o que falta na equação
      const hasEq = Boolean(this.pureEquation && !this.pureEquation.broken && this.shadowEquation && !this.shadowEquation.broken);
      const pureEq = hasEq ? active.filter((p) => !p.shadow && p.inEquation === 'pure') : [];
      const shadowEq = hasEq ? active.filter((p) => p.shadow && p.inEquation === 'shadow') : [];
      const unmatchedShadowEq = [];
      const unmatchedPureEq = pureEq.slice();
      for (const sm of shadowEq) {
        const matchIdx = unmatchedPureEq.findIndex((pm) => this.arePiecesEquivalent(pm, sm));
        if (matchIdx >= 0) {
          unmatchedPureEq.splice(matchIdx, 1);
        } else {
          unmatchedShadowEq.push(sm);
        }
      }
      const allNeededShadows = [...freeShadow, ...unmatchedShadowEq];

      const totalPureOpal = allPures.filter((p) => p.type === 'opal').reduce((a, b) => a + b.value, 0);
      const reqShadowOpal = allShadows.filter((s) => s.type === 'opal').reduce((a, b) => a + b.value, 0);
      const opalSurplus = this.disableOpalDrain ? 0 : Math.max(0, totalPureOpal - reqShadowOpal);

      // Pontuação de obstáculos ao longo do segmento (evita colidir com outros cristais/altar no caminho reto)
      const distPointToSeg = (px, py, x1, y1, x2, y2) => {
        const dx = x2 - x1, dy = y2 - y1;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1e-4) return Math.hypot(px - x1, py - y1);
        const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
      };
      const pathObstacleScore = (src, tx, ty, excludeIds, avoidAltar = false) => {
        let blockers = 0;
        for (const other of active) {
          if (excludeIds && excludeIds.has(other.id)) continue;
          if (other.inMoldId || other.inFraction) continue;
          if (distPointToSeg(other.x, other.y, src.x, src.y, tx, ty) < 18) {
            blockers++;
          }
        }
        if (avoidAltar && this.emeraldAltar && !src.boosted && !src.shape && src.type !== 'opal') {
          if (distPointToSeg(this.emeraldAltar.x, this.emeraldAltar.y, src.x, src.y, tx, ty) < 22) {
            blockers += 2;
          }
        }
        return blockers * 10000 + Math.hypot(tx - src.x, ty - src.y);
      };

      let fallbackBlockedHint = null;
      const offerDrag = (src, tx, ty, label, excludeIds = null, avoidAltar = false) => {
        const ex = excludeIds || new Set([src.id]);
        const score = pathObstacleScore(src, tx, ty, ex, avoidAltar);
        const hint = dragHint(src, tx, ty, label);
        if (score < 10000) return hint;
        if (!fallbackBlockedHint) fallbackBlockedHint = hint;
        return null;
      };

      const isSafeWithBroken = (toBreak) => {
        const saved = toBreak.map((x) => [x, x.broken]);
        try {
          for (const x of toBreak) x.broken = true;
          return this.isStepStillSolvable();
        } finally {
          for (const [x, prev] of saved) x.broken = prev;
        }
      };

      const isSafeWithOpalDrain = (target, opal) => {
        const prevTVal = target.value;
        const prevTBroken = target.broken;
        const prevOVal = opal.value;
        const prevOBroken = opal.broken;
        try {
          target.value = prevTVal - 1;
          if (target.value <= 0) target.broken = true;
          opal.value = prevOVal - 1;
          if (opal.value <= 0) opal.broken = true;
          return this.isStepStillSolvable();
        } finally {
          target.value = prevTVal;
          target.broken = prevTBroken;
          opal.value = prevOVal;
          opal.broken = prevOBroken;
        }
      };

      const isSafeWithMerge = (a, b) => {
        const prevAVal = a.value;
        const prevABoost = a.boosted;
        const prevBBroken = b.broken;
        try {
          a.value = prevAVal + b.value;
          a.boosted = Boolean(a.boosted || b.boosted);
          b.broken = true;
          return this.isStepStillSolvable();
        } finally {
          a.value = prevAVal;
          a.boosted = prevABoost;
          b.broken = prevBBroken;
        }
      };

      const isSafeWithSplit = (piece) => {
        const prevVal = piece.value;
        const half = prevVal / 2;
        const fakeClone = {
          id: '__ghost_split__',
          type: piece.type,
          value: half,
          shadow: false,
          boosted: Boolean(piece.boosted),
          broken: false,
          inEquation: piece.inEquation || null,
          inFraction: piece.inFraction || null
        };
        this.pieces.push(fakeClone);
        try {
          piece.value = half;
          return this.isStepStillSolvable();
        } finally {
          piece.value = prevVal;
          const idx = this.pieces.indexOf(fakeClone);
          if (idx >= 0) this.pieces.splice(idx, 1);
        }
      };

      const isSafeWithBoost = (piece) => {
        const prevVal = piece.value;
        const prevBoost = piece.boosted;
        try {
          piece.value = prevVal * 2;
          piece.boosted = true;
          return this.isStepStillSolvable();
        } finally {
          piece.value = prevVal;
          piece.boosted = prevBoost;
        }
      };

      // 2. Anulação direta entre cristal puro manipulável e sombrio livre compatível (prefere caminho sem obstáculos)
      const directAnnulCands = [];
      for (const p of active) {
        if (!canManipulatePure(p)) continue;
        for (const s of freeShadow) {
          if (this.isCompatibleShadowTarget(p, s, s.x, s.y) && isSafeWithBroken([p, s])) {
            directAnnulCands.push({
              p,
              s,
              score: pathObstacleScore(p, s.x, s.y, new Set([p.id, s.id]), true)
            });
          }
        }
      }
      if (directAnnulCands.length > 0) {
        directAnnulCands.sort((a, b) => a.score - b.score);
        const best = directAnnulCands[0];
        const picked = offerDrag(best.p, best.s.x, best.s.y, 'Anular cristais!', new Set([best.p.id, best.s.id]), true);
        if (picked) return picked;
      }

      // 3. Preencher ou equilibrar Plataforma de Fração ainda não equilibrada
      if (fp && !fp.broken && !fp.glowing) {
        const tNum = fp.targetNum ?? 1;
        const tDen = fp.targetDen ?? 1;
        const topList = (fp.topPieces || []).filter((p) => !p.broken && p.value > 0);
        const botList = (fp.bottomPieces || []).filter((p) => !p.broken && p.value > 0);
        let topQ = { n: 0, d: 1 };
        for (const p of topList) topQ = addRationals(topQ, p.value);
        let botQ = { n: 0, d: 1 };
        for (const p of botList) botQ = addRationals(botQ, p.value);
        const topSum = topQ.n / topQ.d;
        const botSum = botQ.n / botQ.d;
        const scaledTop = topSum * tDen;
        const scaledBot = botSum * tNum;

        const checkPostDivideSolvable = (usedIds) => {
          const postPures = allPures
            .filter((p) => !usedIds.has(p.id) && !p.inFraction)
            .map((p) => ({ type: p.type, value: p.value, boosted: Boolean(p.boosted), shape: p.shape || null }));
          postPures.push({ type: fp.resultType || 'aqua', value: fp.resultValue || 1, boosted: false, shape: null });
          return this._canSolvePiecesWithoutFraction(postPures, allShadows, Boolean(this.emeraldAltar), Boolean(this.disableOpalDrain));
        };

        const fracFreePool = freePure
          .filter((p) => !p.shape && p.type !== 'opal')
          .sort((a, b) => {
            const aMatch = a.type === (fp.resultType || 'aqua') ? 0 : 1;
            const bMatch = b.type === (fp.resultType || 'aqua') ? 0 : 1;
            return aMatch - bMatch;
          });

        // 3a. Conclusão em 1 movimento: adicionar peça livre ao topo/base, mover entre topo<->base, ou remover excesso
        for (const cand of fracFreePool) {
          const usedTop = new Set([cand.id]);
          if (botList.length > 0 && areFractionsEquivalent(addRationals(topQ, cand.value), botQ, tNum, tDen) && checkPostDivideSolvable(usedTop)) {
            const h = offerDrag(cand, fp.x, fp.topY, 'Preencher fração!');
            if (h) return h;
          }
          if (topList.length > 0 && areFractionsEquivalent(topQ, addRationals(botQ, cand.value), tNum, tDen) && checkPostDivideSolvable(usedTop)) {
            const h = offerDrag(cand, fp.x, fp.bottomY, 'Preencher fração!');
            if (h) return h;
          }
        }
        for (const tp of topList) {
          const newTopQ = addRationals(topQ, -tp.value);
          const newBotQ = addRationals(botQ, tp.value);
          if (topList.length > 1 && areFractionsEquivalent(newTopQ, newBotQ, tNum, tDen) && checkPostDivideSolvable(new Set())) {
            return dragHint(tp, fp.x, fp.bottomY, 'Equilibrar fração!');
          }
        }
        for (const bp of botList) {
          const newTopQ = addRationals(topQ, bp.value);
          const newBotQ = addRationals(botQ, -bp.value);
          if (botList.length > 1 && areFractionsEquivalent(newTopQ, newBotQ, tNum, tDen) && checkPostDivideSolvable(new Set())) {
            return dragHint(bp, fp.x, fp.topY, 'Equilibrar fração!');
          }
        }
        if (topList.length >= 2) {
          for (const tp of topList) {
            const newTopQ = addRationals(topQ, -tp.value);
            if (areFractionsEquivalent(newTopQ, botQ, tNum, tDen)) {
              return dragHint(tp, Math.max(this.STAGE_MIN_X + 12, fp.x - fp.w * 0.5 - 24), fp.topY, 'Ajustar fração!');
            }
          }
        }
        if (botList.length >= 2) {
          for (const bp of botList) {
            const newBotQ = addRationals(botQ, -bp.value);
            if (areFractionsEquivalent(topQ, newBotQ, tNum, tDen)) {
              return dragHint(bp, Math.max(this.STAGE_MIN_X + 12, fp.x - fp.w * 0.5 - 24), fp.bottomY, 'Ajustar fração!');
            }
          }
        }

        // 3b. Dreno de Opala antes ou dentro da fração (ex: Rio Fase 4 Etapa 1: white(5) - 1 = white(4))
        const freeOpalsForFrac = freePure.filter((p) => !p.shape && p.type === 'opal');
        if (opalSurplus > 0 && freeOpalsForFrac.length > 0) {
          const opal = freeOpalsForFrac[0];
          const maxReduce = Math.min(opalSurplus, opal.value);
          for (const q of [...topList, ...botList, ...fracFreePool]) {
            if (q.value < 2) continue;
            for (let drain = 1; drain <= Math.min(maxReduce, q.value - 1); drain++) {
              const reduced = q.value - drain;
              let reachesBalance = false;
              if (q.inFraction === 'top' && botList.length > 0) {
                reachesBalance = areFractionsEquivalent(addRationals(topQ, -drain), botQ, tNum, tDen);
              } else if (q.inFraction === 'bottom' && topList.length > 0) {
                reachesBalance = areFractionsEquivalent(topQ, addRationals(botQ, -drain), tNum, tDen);
              } else if (!q.inFraction) {
                reachesBalance = (
                  (botList.length > 0 && areFractionsEquivalent(addRationals(topQ, reduced), botQ, tNum, tDen)) ||
                  (topList.length > 0 && areFractionsEquivalent(topQ, addRationals(botQ, reduced), tNum, tDen))
                );
              }
              if (reachesBalance && isSafeWithOpalDrain(q, opal)) {
                const h = offerDrag(opal, q.x, q.y, 'Subtrair com Opala!', new Set([opal.id, q.id]));
                if (h) return h;
              }
            }
          }
        }

        // 3c. Dividir cristal par dentro ou fora para equilibrar a fração
        for (const p of [...topList, ...botList, ...fracFreePool]) {
          if ((p.type !== 'citrine' && p.type !== 'aqua') || p.value < 2 || p.value % 2 !== 0) continue;
          const half = p.value / 2;
          let helps = false;
          if (p.inFraction === 'top') {
            helps = areFractionsEquivalent(addRationals(topQ, -half), addRationals(botQ, half), tNum, tDen) ||
              (topList.length === 1 && botList.length === 0 && tNum === tDen);
          } else if (p.inFraction === 'bottom') {
            helps = areFractionsEquivalent(addRationals(topQ, half), addRationals(botQ, -half), tNum, tDen) ||
              (botList.length === 1 && topList.length === 0 && tNum === tDen);
          } else {
            helps = (topList.length === 0 && botList.length === 0 && tNum === tDen) ||
              areFractionsEquivalent(addRationals(topQ, half), botQ, tNum, tDen) ||
              areFractionsEquivalent(topQ, addRationals(botQ, half), tNum, tDen);
          }
          if (helps && isSafeWithSplit(p)) {
            return tapHint(p.x, p.y, p.id, visType(p), p.value, 'Toque para dividir!');
          }
        }

        // 3d. Troca de slots quando 1 peça no topo e 1 na base estão invertidas (ex: alvo 1/2 com 4 em cima e 2 embaixo)
        if (topList.length === 1 && botList.length === 1 && areFractionsEquivalent(botQ, topQ, tNum, tDen)) {
          return dragHint(topList[0], fp.x, fp.bottomY, 'Equilibrar fração!');
        }

        // 3e. Preenchimento multi-peças com peça livre (sem usar peça que já casa com shadowEq quando há alternativa)
        if (fracFreePool.length > 0) {
          const nonEqFree = fracFreePool.filter((p) => !unmatchedShadowEq.some((s) => this.arePiecesEquivalent(p, s)));
          const pool = nonEqFree.length > 0 ? nonEqFree : fracFreePool;
          let chosen = pool[0];
          let destY = fp.topY;
          if (topList.length === 0 && botList.length === 0) {
            chosen = pool.slice().sort((a, b) => b.value - a.value)[0];
            destY = fp.topY;
          } else if (topList.length === 0) {
            destY = fp.topY;
          } else if (botList.length === 0) {
            destY = fp.bottomY;
          } else {
            destY = scaledTop < scaledBot ? fp.topY : fp.bottomY;
          }
          const h = offerDrag(chosen, fp.x, destY, 'Preencher fração!');
          if (h) return h;
        }

        // 3f. Reequilíbrio estritamente melhorado dentro da plataforma (nunca ping-pong com slot único!)
        const curDiff = Math.abs(scaledTop - scaledBot);
        if (topList.length >= 2 && scaledTop > scaledBot) {
          const bestMove = topList.find((tp) => Math.abs((topSum - tp.value) * tDen - (botSum + tp.value) * tNum) < curDiff);
          if (bestMove) return dragHint(bestMove, fp.x, fp.bottomY, 'Equilibrar fração!');
        }
        if (botList.length >= 2 && scaledBot > scaledTop) {
          const bestMove = botList.find((bp) => Math.abs((topSum + bp.value) * tDen - (botSum - bp.value) * tNum) < curDiff);
          if (bestMove) return dragHint(bestMove, fp.x, fp.topY, 'Equilibrar fração!');
        }

        // 3g. Resgate: peça necessária para a fração foi colocada na Equação Cristalina
        if (hasEq && pureEq.length > 0) {
          const rescue = pureEq.find((p) => !p.shape && p.type !== 'opal' && p.type === (fp.resultType || 'aqua')) ||
            pureEq.find((p) => !p.shape && p.type !== 'opal');
          if (rescue) {
            if (!this.pureEquation.expanded) {
              return tapHint(this.pureEquation.x, this.pureEquation.y, null, 'pure', 1, 'Toque para expandir!');
            }
            const destY = (topList.length === 0 || scaledTop < scaledBot) ? fp.topY : fp.bottomY;
            return dragHint(rescue, fp.x, destY, 'Preencher fração!');
          }
        }
      }

      // 4. Tesselação entre formas geométricas já esculpidas (apenas quando produz forma alvo ou intermediária necessária)
      const neededShapesSet = new Set(allNeededShadows.filter((s) => s.shape).map((s) => s.shape));
      const shapedPure = freePure.filter((p) => Boolean(p.shape));
      for (let i = 0; i < shapedPure.length; i++) {
        for (let j = i + 1; j < shapedPure.length; j++) {
          const match = typeof this.getTessellationMatch === 'function' ? this.getTessellationMatch(shapedPure[i], shapedPure[j]) : null;
          if (!match) continue;
          const resShape = match.resultShape;
          const isUseful = neededShapesSet.has(resShape) || (resShape === 'triangle' && neededShapesSet.has('hexagon'));
          if (isUseful) {
            const h = offerDrag(shapedPure[j], shapedPure[i].x, shapedPure[i].y, 'Unir formas!', new Set([shapedPure[j].id, shapedPure[i].id]));
            if (h) return h;
          }
        }
      }

      // 5. Moldes Elétricos da Caatinga (consciente dos alvos sombrios e ordem borda->miolo)
      const openMolds = (this.electricShapes || []).filter((es) => !es.used);
      if (openMolds.length > 0) {
        const unshapedFree = freePure.filter((p) => !p.shape);
        const desiredMoldSpecs = [];
        for (const s of allNeededShadows) {
          if (!s.shape) continue;
          const hasExact = allPures.some((p) => !p.inMoldId && this.arePiecesEquivalent(p, s));
          if (hasExact) continue;
          if (s.shape === 'pentagon') {
            desiredMoldSpecs.push({
              shape: 'triangle',
              borderType: s.triBorder || s.upperType || s.coreType,
              coreType: s.triCore || s.upperType || s.coreType,
              value: null
            });
            desiredMoldSpecs.push({
              shape: 'trapezoid',
              borderType: s.trapBorder || s.borderType,
              coreType: s.trapCore || s.lowerType || s.borderType,
              value: null
            });
          } else if (s.shape === 'rectangle' && s.joinedSquares) {
            desiredMoldSpecs.push({
              shape: 'square',
              borderType: s.borderType || s.type,
              coreType: s.coreType || s.type,
              value: s.value / 2
            });
          } else {
            desiredMoldSpecs.push({
              shape: s.shape,
              borderType: s.borderType || s.type,
              coreType: s.coreType || s.type,
              value: s.value
            });
          }
        }

        for (const es of openMolds) {
          const specsForMold = desiredMoldSpecs.filter((sp) => sp.shape === es.shape);
          if (es.shape === 'circle') {
            const candidate = unshapedFree.find((p) => (
              specsForMold.some((sp) => sp.borderType === p.type && sp.value === p.value)
            )) || (
              (openMolds.filter((m) => m.shape === 'circle').length >= 2 || shapedPure.some((sh) => sh.shape === 'circle'))
                ? unshapedFree.find((p) => specsForMold.some((sp) => sp.borderType === p.type && p.value < sp.value))
                : null
            );
            if (candidate) {
              const h = offerDrag(candidate, es.x, es.y, 'Encaixar no molde!');
              if (h) return h;
            }
            continue;
          }

          if (es.firstPieceId) {
            const partner = unshapedFree.find((p) => {
              if (es.shape === 'square' && p.value !== es.firstValue) return false;
              if (es.shape === 'rectangle' && p.value === es.firstValue) return false;
              if (specsForMold.length === 0) return true;
              return specsForMold.some((sp) => (
                sp.borderType === es.borderType &&
                sp.coreType === p.type &&
                (sp.value === null || sp.value === es.firstValue + p.value)
              ));
            });
            if (partner) {
              const h = offerDrag(partner, es.x, es.y, 'Encaixar no molde!');
              if (h) return h;
            }
          } else {
            const firstCand = unshapedFree.find((p) => {
              const matchingSpecs = specsForMold.filter((sp) => sp.borderType === p.type);
              if (matchingSpecs.length === 0) return false;
              return unshapedFree.some((q) => {
                if (q === p) return false;
                if (es.shape === 'square' && q.value !== p.value) return false;
                if (es.shape === 'rectangle' && q.value === p.value) return false;
                return matchingSpecs.some((sp) => (
                  sp.coreType === q.type &&
                  (sp.value === null || sp.value === p.value + q.value)
                ));
              });
            });
            if (firstCand) {
              const h = offerDrag(firstCand, es.x, es.y, 'Encaixar no molde!');
              if (h) return h;
            }
          }
        }

        // Desmonta forma mal construída que não casa com nenhum alvo nem tesselação útil
        const misplacedShape = shapedPure.find((sh) => (
          Array.isArray(sh.components) &&
          sh.components.length > 0 &&
          !allNeededShadows.some((s) => this.arePiecesEquivalent(sh, s)) &&
          !shapedPure.some((other) => other !== sh && this.getTessellationMatch(sh, other))
        ));
        if (misplacedShape) {
          return tapHint(misplacedShape.x, misplacedShape.y, misplacedShape.id, visType(misplacedShape), misplacedShape.value, 'Toque para desmontar!');
        }
      }

      // 6. Opala livre subtraindo cristal livre (somente quando há excedente de Opala e reduzindo para um alvo real)
      const freeOpals = freePure.filter((p) => !p.shape && p.type === 'opal');
      const freeNonOpals = freePure.filter((p) => !p.shape && p.type !== 'opal');
      if (opalSurplus > 0 && freeOpals.length > 0 && freeNonOpals.length > 0) {
        const opal = freeOpals[0];
        const neededByType = (t) => allNeededShadows.filter((s) => (s.borderType || s.type) === t);
        const target = freeNonOpals.find((q) => {
          const targetsT = neededByType(q.type);
          const directOver = targetsT.some((s) => q.value > s.value);
          const sumFreeT = freeNonOpals.filter((x) => x.type === q.type).reduce((a, b) => a + b.value, 0);
          const sumNeedT = targetsT.reduce((a, b) => a + b.value, 0);
          return q.value >= 2 && (directOver || sumFreeT > sumNeedT) && isSafeWithOpalDrain(q, opal);
        });
        if (target) {
          const h = offerDrag(opal, target.x, target.y, 'Subtrair com Opala!', new Set([opal.id, target.id]));
          if (h) return h;
        }
      }

      // 7. Fusão direcionada entre cristais livres da mesma cor (para atingir sombra, círculo ou ingrediente de molde)
      for (let i = 0; i < freeNonOpals.length; i++) {
        for (let j = i + 1; j < freeNonOpals.length; j++) {
          const a = freeNonOpals[i], b = freeNonOpals[j];
          if (a.type !== b.type) continue;
          const sumVal = a.value + b.value;
          if (sumVal > getMaxPieceValue(a, sumVal)) continue;
          const matchesTargetVal = allNeededShadows.some((s) => (s.borderType || s.type) === a.type && s.value === sumVal);
          const helpsSquareMold = openMolds.some((es) => es.shape === 'square') &&
            allNeededShadows.some((s) => (s.shape === 'square' || s.shape === 'rectangle') && (s.borderType === a.type || s.coreType === a.type));
          if ((matchesTargetVal || helpsSquareMold) && isSafeWithMerge(a, b)) {
            const h = offerDrag(a, b.x, b.y, 'Fundir cristais!', new Set([a.id, b.id]));
            if (h) return h;
          }
        }
      }

      // 8. Citrino / Água-Marinha par divisível por toque (sem quebrar peça já idêntica a sombra necessária)
      const splitCandidate = freePure.find((p) => {
        if (p.shape || (p.type !== 'citrine' && p.type !== 'aqua') || p.value < 2 || p.value % 2 !== 0) return false;
        const needCount = allNeededShadows.filter((s) => !s.shape && s.type === p.type && s.value === p.value).length;
        const haveCount = allPures.filter((q) => !q.shape && q.type === p.type && q.value === p.value).length;
        if (needCount > 0 && haveCount <= needCount) return false;
        const needFreeCount = freeShadow.filter((s) => !s.shape && s.type === p.type && s.value === p.value).length;
        const haveFreeCount = freePure.filter((q) => !q.shape && q.type === p.type && q.value === p.value).length;
        if (needFreeCount > 0 && haveFreeCount <= needFreeCount) return false;
        const half = p.value / 2;
        const helpsDirectly = allNeededShadows.some((s) => !s.shape && s.type === p.type && s.value === half);
        const helpsViaAltar = Boolean(this.emeraldAltar && !p.boosted) && allNeededShadows.some((s) => !s.shape && s.type === p.type && s.value === half * 2 && needCount === 0);
        return (helpsDirectly || helpsViaAltar || needCount === 0) && isSafeWithSplit(p);
      });
      if (splitCandidate) {
        return tapHint(splitCandidate.x, splitCandidate.y, splitCandidate.id, visType(splitCandidate), splitCandidate.value, 'Toque para dividir!');
      }

      // 9. Altar Esmeralda (multiplicação x2 verificando sombras livres E equação sombria)
      if (this.emeraldAltar) {
        const altarCands = freePure.filter((p) => !p.shape && p.type !== 'opal' && !p.boosted && (p.value * 2) <= getMaxPieceValue(p, p.value * 2));
        const exactBoost = altarCands.find((p) => (
          allNeededShadows.some((s) => !s.shape && s.type === p.type && s.value === p.value * 2) &&
          isSafeWithBoost(p)
        ));
        if (exactBoost) {
          const h = offerDrag(exactBoost, this.emeraldAltar.x, this.emeraldAltar.y, 'Multiplicar no altar!');
          if (h) return h;
        }
        const sumByNeedType = (t) => allNeededShadows.filter((s) => !s.shape && s.type === t).reduce((a, b) => a + b.value, 0);
        const sumByPureType = (t) => allPures.filter((p) => !p.shape && p.type === t).reduce((a, b) => a + b.value, 0);
        const deficitBoost = altarCands.find((p) => sumByPureType(p.type) < sumByNeedType(p.type) && isSafeWithBoost(p));
        if (deficitBoost) {
          const h = offerDrag(deficitBoost, this.emeraldAltar.x, this.emeraldAltar.y, 'Multiplicar no altar!');
          if (h) return h;
        }
      }

      // 10. Equação Cristalina (suporta peças com forma geométrica, evita auto-merge perigoso e remove excesso)
      if (hasEq) {
        const sumByType = (arr, t) => arr.filter((p) => p.type === t).reduce((s, p) => s + p.value, 0);
        const eqDropTargetX = (src) => {
          const dist = Math.hypot(src.x - this.pureEquation.x, src.y - this.pureEquation.y);
          return dist < 12
            ? clamp(this.pureEquation.x + 14, this.STAGE_MIN_X, this.STAGE_MAX_X)
            : this.pureEquation.x;
        };

        const exactFreeForEq = freePure.find((p) => {
          if (!unmatchedShadowEq.some((sm) => this.arePiecesEquivalent(p, sm))) return false;
          if (!p.shape && p.type !== 'opal') {
            const sameInEq = pureEq.find((q) => !q.shape && q.type === p.type);
            if (sameInEq) {
              return (sameInEq.value + p.value) <= getMaxPieceValue(sameInEq, sameInEq.value + p.value) && isSafeWithMerge(sameInEq, p);
            }
          }
          return isSafeWithBroken([]);
        });
        if (exactFreeForEq) {
          const h = offerDrag(exactFreeForEq, eqDropTargetX(exactFreeForEq), this.pureEquation.y, 'Colocar na equação!');
          if (h) return h;
        }

        const partialFreeForEq = freePure.find((p) => {
          if (p.shape) return false;
          if (p.type === 'opal') return opalSurplus === 0 && unmatchedShadowEq.some((s) => s.type === 'opal');
          const neededFreeCount = freeShadow.filter((s) => !s.shape && s.type === p.type && s.value === p.value).length;
          const freeExactCount = freePure.filter((q) => !q.shape && q.type === p.type && q.value === p.value).length;
          if (neededFreeCount > 0 && freeExactCount <= neededFreeCount) return false;
          const sameInEq = pureEq.find((q) => !q.shape && q.type === p.type);
          if (sameInEq && ((sameInEq.value + p.value) > getMaxPieceValue(sameInEq, sameInEq.value + p.value) || !isSafeWithMerge(sameInEq, p))) {
            return false;
          }
          return sumByType(pureEq, p.type) < sumByType(shadowEq, p.type);
        });
        if (partialFreeForEq) {
          const h = offerDrag(partialFreeForEq, eqDropTargetX(partialFreeForEq), this.pureEquation.y, 'Colocar na equação!');
          if (h) return h;
        }

        if (unmatchedPureEq.length > 0 || unmatchedShadowEq.length > 0) {
          const splittableInEq = unmatchedPureEq.find((p) => (
            !p.shape &&
            (p.type === 'citrine' || p.type === 'aqua') &&
            p.value >= 2 &&
            p.value % 2 === 0 &&
            isSafeWithSplit(p)
          ));
          if (splittableInEq) {
            return tapHint(splittableInEq.x, splittableInEq.y, splittableInEq.id, visType(splittableInEq), splittableInEq.value, 'Toque para dividir!');
          }

          if (!this.pureEquation.expanded) {
            return tapHint(this.pureEquation.x, this.pureEquation.y, null, 'pure', 1, 'Toque para expandir!');
          }

          const eqOpals = pureEq.filter((p) => p.type === 'opal');
          const eqQuartz = pureEq.filter((p) => p.type !== 'opal');
          if (opalSurplus > 0 && eqOpals.length > 0 && eqQuartz.length > 0) {
            const target = eqQuartz.find((q) => sumByType(pureEq, q.type) > sumByType(shadowEq, q.type) && isSafeWithOpalDrain(q, eqOpals[0]));
            if (target) {
              return dragHint(eqOpals[0], target.x, target.y, 'Subtrair na equação!');
            }
          }
          for (let i = 0; i < eqQuartz.length; i++) {
            for (let j = i + 1; j < eqQuartz.length; j++) {
              if (eqQuartz[i].shape || eqQuartz[j].shape) continue;
              const sumVal = eqQuartz[i].value + eqQuartz[j].value;
              if (eqQuartz[i].type === eqQuartz[j].type && sumVal <= getMaxPieceValue(eqQuartz[i], sumVal)) {
                const neededHere = unmatchedShadowEq.some((s) => !s.shape && s.type === eqQuartz[i].type && s.value === sumVal);
                if (neededHere && isSafeWithMerge(eqQuartz[i], eqQuartz[j])) {
                  return dragHint(eqQuartz[i], eqQuartz[j].x, eqQuartz[j].y, 'Somar na equação!');
                }
              }
            }
          }
          if (unmatchedPureEq.length > 0) {
            const out = unmatchedPureEq[0];
            return dragHint(out, clamp(this.pureEquation.x - 42, this.STAGE_MIN_X, this.STAGE_MAX_X), clamp(this.pureEquation.y + 34, this.STAGE_MIN_Y, this.STAGE_MAX_Y), 'Retirar da equação!');
          }
        }
      }

      if (fallbackBlockedHint) {
        return fallbackBlockedHint;
      }

      // 11. Fallback seguro: fusão livre compatível ou divisão segura
      for (let i = 0; i < freeNonOpals.length; i++) {
        for (let j = i + 1; j < freeNonOpals.length; j++) {
          const a = freeNonOpals[i], b = freeNonOpals[j];
          const sumVal = a.value + b.value;
          if (a.type === b.type && sumVal <= getMaxPieceValue(a, sumVal) && isSafeWithMerge(a, b)) {
            return dragHint(a, b.x, b.y, 'Fundir cristais!');
          }
        }
      }
      const anySplit = freePure.find((p) => !p.shape && (p.type === 'citrine' || p.type === 'aqua') && p.value >= 2 && p.value % 2 === 0 && isSafeWithSplit(p));
      if (anySplit) {
        return tapHint(anySplit.x, anySplit.y, anySplit.id, visType(anySplit), anySplit.value, 'Toque para dividir!');
      }
      return null;
    },
    /** Dispara a animação fantasma de dica do próximo passo nos Mundos 2–5 sem mutar peças reais. */
    /** Clona recursivamente subcomponentes de formas geométricas da Caatinga. */
    _cloneComponents(comps) {
      if (!Array.isArray(comps)) return null;
      return comps.map((c) => ({
        ...c,
        restorableEquation: c.restorableEquation ? { ...c.restorableEquation } : null,
        components: this._cloneComponents(c.components)
      }));
    },
    /** Clona profundamente uma peça dos Mundos 2–5 preservando fração, molde e geometria. */
    _clonePieceState(p) {
      return {
        id: p.id,
        type: p.type,
        value: p.value,
        shadow: Boolean(p.shadow),
        boosted: Boolean(p.boosted),
        broken: Boolean(p.broken),
        inEquation: p.inEquation || null,
        inFraction: p.inFraction || null,
        inMoldId: p.inMoldId || null,
        restorableEquation: p.restorableEquation ? { ...p.restorableEquation } : null,
        shape: p.shape || null,
        borderType: p.borderType || null,
        coreType: p.coreType || null,
        upperType: p.upperType || null,
        lowerType: p.lowerType || null,
        triBorder: p.triBorder || null,
        triCore: p.triCore || null,
        trapBorder: p.trapBorder || null,
        trapCore: p.trapCore || null,
        joinedSquares: Boolean(p.joinedSquares),
        subTriangles: p.subTriangles || 0,
        rotAngle: Number(p.rotAngle) || 0,
        targetRotAngle: Number(p.targetRotAngle) || 0,
        sourceNodeId: p.sourceNodeId || null,
        components: this._cloneComponents(p.components),
        x: p.x,
        y: p.y
      };
    },
    /** Captura um snapshot completo do estado atual da etapa dos Mundos 2–5. */
    /** Empilha o snapshot pré-ação no histórico (sem duplicar dentro do mesmo gesto). */
    /** Restaura exatamente um snapshot dos Mundos 2–5, reconectando frações/moldes e efeito temporal. */
    /** Executa a Habilidade 2 (Voltar no Tempo) nos Mundos 2–5. */
    toExactRational,
    areFractionsEquivalent,

    updateFractionPlatformState() {
      const fp = this.fractionPlatform;
      if (!fp || fp.broken) return;
      fp.topPieces = (fp.topPieces || []).filter((p) => !p.broken && p.value > 0);
      fp.bottomPieces = (fp.bottomPieces || []).filter((p) => !p.broken && p.value > 0);
      let topQ = { n: 0, d: 1 };
      for (const p of fp.topPieces) {
        topQ = addRationals(topQ, p.value || 0);
      }
      let botQ = { n: 0, d: 1 };
      for (const p of fp.bottomPieces) {
        botQ = addRationals(botQ, p.value || 0);
      }
      fp.topRational = topQ;
      fp.bottomRational = botQ;
      fp.topSum = topQ.n / topQ.d;
      fp.bottomSum = botQ.n / botQ.d;

      const tNum = fp.targetNum ?? 1;
      const tDen = fp.targetDen ?? 1;
      const wasGlowing = fp.glowing;
      fp.glowing = areFractionsEquivalent(topQ, botQ, tNum, tDen);
      fp.fillRatio = fp.bottomSum > 0 ? (fp.topSum / fp.bottomSum) : 0;

      if (!wasGlowing && fp.glowing) {
        if (global.CrystalAudio?.fractionPinkGlow) {
          global.CrystalAudio.fractionPinkGlow();
        } else {
          GameHUD.playSfx('shapeSnap');
        }
        this.spawnShatter(fp.x, fp.y, 'rose', 6);
        if (fp.autoDivide !== false) {
          fp.autoDividePending = true;
          fp.autoDivideTimer = 0;
        }
      } else if (!fp.glowing) {
        fp.autoDividePending = false;
        fp.autoDivideTimer = 0;
      }
    },
    isInsideFractionPlatform(x, y) {
      const fp = this.fractionPlatform;
      if (!fp || fp.broken) return false;
      return Math.abs(x - fp.x) <= (fp.w * 0.5 + 4) && Math.abs(y - fp.y) <= (fp.h * 0.5 + 4);
    },
    triggerFractionDivide() {
      const fp = this.fractionPlatform;
      if (!fp || fp.broken || !fp.glowing) return;
      fp.autoDividePending = false;
      fp.autoDivideTimer = 0;
      this.commitActionSnapshot();
      fp.broken = true;

      this.spawnShatter(fp.x, fp.y, 'rose', 16);
      this.spawnShatter(fp.x, fp.y, 'aqua', 16);
      if (global.CrystalAudio?.fractionDivide) {
        global.CrystalAudio.fractionDivide();
      } else {
        GameHUD.playSfx('equationShatter');
      }

      const allInternal = [...(fp.topPieces || []), ...(fp.bottomPieces || [])];
      for (const p of allInternal) {
        p.broken = true;
        p.value = 0;
      }
      this.pieces = this.pieces.filter((p) => !p.broken && p.value > 0);

      const resType = fp.resultType || 'aqua';
      const resVal = fp.resultValue || 1;
      const resultPiece = {
        id: 'ri_frac_res_' + Math.floor(Math.random() * 100000),
        type: resType,
        value: resVal,
        shadow: false,
        boosted: false,
        inEquation: null,
        inFraction: null,
        lastValChangeAt: this.t,
        x: fp.x,
        y: fp.y
      };
      this.pieces.push(resultPiece);

      this.spawnFloatingBanner('DIVISÃO!', fp.x, fp.y - 12);
      E.CanvasA11y?.announce?.(`Fração equilibrada e dividida! Cristal ${resType === 'white' ? 'Quartzo' : 'Água-Marinha'} formado.`, { speak: true });
      this.fractionPlatform = null;
      this.checkEquationSolved();
      this.triggerDefeatIfImpossible();
    },
    _mergeSameColorPieces(target, source) {
      if (!target || !source || target === source || target.broken || source.broken) return false;
      if (target.shadow || source.shadow) return false;
      if (target.shape || source.shape) {
        if (target.shape === 'circle' && source.shape === 'circle') {
          return this.tryTessellateShapes(target, source);
        }
        return false;
      }
      if (target.type === 'opal' || source.type === 'opal') return false;
      const sumVal = target.value + source.value;
      if (target.type !== source.type || sumVal > getMaxPieceValue(target, sumVal)) return false;

      this.commitActionSnapshot();
      const wasInFrac = Boolean(target.inFraction || source.inFraction);
      const sourceWasInPureEq = source.inEquation === 'pure';
      if (source.inFraction) {
        this._removePieceFromFraction(source);
      }
      target.value = sumVal;
      target.boosted = Boolean(target.boosted || source.boosted);
      target.lastValChangeAt = this.t;
      if (!target.inFraction) {
        const keepInEq = target.inEquation === 'pure' ||
          Boolean(this.pureEquation && !this.pureEquation.broken && this.isInsideEquationAura(this.pureEquation, target.x, target.y, true));
        if (keepInEq && this.pureEquation && !this.pureEquation.broken) {
          target.inEquation = 'pure';
        }
      } else {
        target.inEquation = null;
      }
      source.broken = true;
      source.inEquation = null;
      if (this.selectedPiece === source) this.selectedPiece = null;
      GameHUD.playSfx(target.type === 'rose' ? 'roseMerge' : 'quartzMerge');
      this.spawnShatter(target.x, target.y, SHARD_SPR[target.type] ? target.type : 'pure', 8);
      if (wasInFrac && this.fractionPlatform && !this.fractionPlatform.broken) {
        this.layoutFractionPieces();
        this.updateFractionPlatformState();
      }
      if (this.pureEquation && !this.pureEquation.broken) {
        if (sourceWasInPureEq && target.inFraction) {
          const members = this.pieces.filter((p) => !p.broken && !p.shadow && p.value > 0 && p.inEquation === 'pure');
          if (members.length <= 1) {
            this.breakPureEquation();
          } else {
            this.layoutEquationPieces(this.pureEquation, 'pure');
          }
        } else {
          this.layoutEquationPieces(this.pureEquation, 'pure');
        }
      } else {
        this.resolveFreeCrystalCollisions();
      }
      if (!target.inFraction) {
        const mergedHit = this.findTouchingCompatibleShadow(target, target.x, target.y);
        if (mergedHit) {
          const prevC = this._committingAction;
          this._committingAction = true;
          try {
            this.triggerImmediateAnnulment(target, mergedHit);
          } finally {
            this._committingAction = prevC;
          }
        }
      }
      return true;
    },
    checkPieceDrop(dropped) {
      if (!dropped || dropped.broken || dropped.value <= 0) return;

      const preDropSnap = this._gestureSnapshot || this.captureStepSnapshot();
      const commitDropOnce = () => {
        if (this._gestureSnapshot) {
          this.commitActionSnapshot();
        } else {
          this.actionHistory.push(preDropSnap);
        }
      };

      const clamped = this.clampCrystalPos(dropped.x, dropped.y);
      dropped.x = clamped.x;
      dropped.y = clamped.y;

      this.checkEmeraldAltarBlessing(dropped);
      if (dropped.broken || this.phase !== 'gameplay') return;

      // -1. Plataforma de Fração do Rio (entrada, reorganização interna, fusão interna e saída)
      if (this.fractionPlatform && !this.fractionPlatform.broken) {
        const fp = this.fractionPlatform;
        const inFracBody = Math.abs(dropped.x - fp.x) <= (fp.w * 0.5 + 8) && Math.abs(dropped.y - fp.y) <= (fp.h * 0.5 + 10);
        // Opala de Fogo não entra na fração: ela subtrai do cristal que está lá dentro.
        if (inFracBody && dropped.type !== 'opal' && !dropped.shape) {
          let targetSlot;
          if (dropped.y < fp.y - 4) {
            targetSlot = 'top';
          } else if (dropped.y > fp.y + 4) {
            targetSlot = 'bottom';
          } else {
            const topOthers = (fp.topPieces || []).filter((p) => p !== dropped && !p.broken && p.value > 0);
            const botOthers = (fp.bottomPieces || []).filter((p) => p !== dropped && !p.broken && p.value > 0);
            targetSlot = (topOthers.length > 0 && botOthers.length === 0) ? 'bottom' : (dropped.y < fp.y ? 'top' : 'bottom');
          }
          commitDropOnce();
          const wasInPureEq = dropped.inEquation === 'pure';
          this._removePieceFromFraction(dropped);
          dropped.inFraction = targetSlot;
          dropped.inEquation = null;
          if (wasInPureEq && this.pureEquation && !this.pureEquation.broken) {
            const members = this.pieces.filter((p) => !p.broken && !p.shadow && p.value > 0 && p.inEquation === 'pure');
            if (members.length <= 1) {
              this.breakPureEquation();
            } else {
              this.layoutEquationPieces(this.pureEquation, 'pure');
            }
          }
          const activeTargetList = targetSlot === 'top' ? fp.topPieces : fp.bottomPieces;
          if (!activeTargetList.includes(dropped)) activeTargetList.push(dropped);
          activeTargetList.sort((a, b) => a.x - b.x);
          this.layoutFractionPieces();
          this.updateFractionPlatformState();
          GameHUD.playSfx('equationInsert');
          return;
        } else if (dropped.inFraction) {
          commitDropOnce();
          this._removePieceFromFraction(dropped);
          this.layoutFractionPieces();
          this.updateFractionPlatformState();
          GameHUD.playSfx('equationRemove');
        }
      }

      // 0. Entrada em Forma Geométrica Elétrica da Caatinga
      if (this.electricShapes && this.electricShapes.length > 0) {
        for (const es of this.electricShapes) {
          if (!es.used && Math.hypot(dropped.x - es.x, dropped.y - es.y) <= 22) {
            if (dropped.inEquation === 'pure' && this.pureEquation && !this.pureEquation.broken) {
              const members = this.pieces.filter((p) => !p.broken && !p.shadow && p.value > 0 && p.inEquation === 'pure');
              if (members.length === 2 && es.shape !== 'circle') {
                this.tryEnterElectricShapeNode(es, members);
              } else {
                this.tryEnterElectricShapeNode(es, [dropped]);
              }
            } else {
              this.tryEnterElectricShapeNode(es, [dropped]);
            }
            return;
          }
        }
      }

      // 1. Encaixe / Tesselação entre duas Formas Geométricas prontas (raio generoso de 34px coincidente com o preview de giro)
      if (dropped.shape) {
        for (const other of this.pieces) {
          if (
            other !== dropped &&
            !other.broken &&
            !other.shadow &&
            other.value > 0 &&
            other.shape &&
            Math.hypot(dropped.x - other.x, dropped.y - other.y) <= 34
          ) {
            if (this.tryTessellateShapes(other, dropped)) {
              return;
            }
            if (
              other.shape === 'circle' &&
              dropped.shape === 'circle' &&
              (other.borderType || other.type) === (dropped.borderType || dropped.type) &&
              (other.coreType || other.type) === (dropped.coreType || dropped.type)
            ) {
              dropped.rejectUntil = this.t + 0.35;
              other.rejectUntil = this.t + 0.35;
              GameHUD.playSfx('error');
              this.resolveFreeCrystalCollisions();
              return;
            }
          }
        }
      }

      // 1.5 Fusão direta por proximidade com outro cristal puro da mesma cor (inclusive dentro da Equação Cristalina!)
      if (!dropped.shape && dropped.type !== 'opal') {
        for (const other of this.pieces) {
          if (
            other !== dropped &&
            !other.broken &&
            !other.shadow &&
            !other.shape &&
            !other.inFraction &&
            !other.inMoldId &&
            other.value > 0 &&
            other.type === dropped.type &&
            Math.hypot(dropped.x - other.x, dropped.y - other.y) <= 24
          ) {
            const sumVal = other.value + dropped.value;
            if (sumVal <= getMaxPieceValue(other, sumVal)) {
              this._mergeSameColorPieces(other, dropped);
              return;
            }
          }
        }
      }

      // 2. Adição ou reordenação na Equação Cristalina (priorizada quando solto dentro da aura receptiva)
      if (this.pureEquation && !this.pureEquation.broken) {
        if (this.isInsideEquationAura(this.pureEquation, dropped.x, dropped.y, true)) {
          if (!dropped.shape && dropped.type !== 'opal') {
            const sameCol = this.pieces.find((p) =>
              p !== dropped &&
              !p.broken &&
              !p.shadow &&
              !p.shape &&
              p.value > 0 &&
              p.inEquation === 'pure' &&
              p.type === dropped.type &&
              (p.value + dropped.value) <= getMaxPieceValue(p, p.value + dropped.value)
            );
            if (sameCol && this._mergeSameColorPieces(sameCol, dropped)) {
              return;
            }
          }
          if (dropped.inEquation !== 'pure') {
            commitDropOnce();
            dropped.inEquation = 'pure';
            GameHUD.playSfx('equationInsert');
          } else {
            GameHUD.playSfx('click');
          }
          // Ordena os membros pela posição X onde foram soltos (permitindo inverter a ordem borda/núcleo!)
          const members = this.pieces
            .filter((p) => !p.broken && p.value > 0 && p.inEquation === 'pure')
            .sort((a, b) => a.x - b.x);
          const nonMembers = this.pieces.filter((p) => p.broken || p.value <= 0 || p.inEquation !== 'pure');
          this.pieces = [...nonMembers, ...members];
          this.layoutEquationPieces(this.pureEquation, 'pure');
          return;
        } else if (dropped.inEquation === 'pure') {
          commitDropOnce();
          dropped.inEquation = null;
          GameHUD.playSfx('equationRemove');
          this.layoutEquationPieces(this.pureEquation, 'pure');
        }
      }

      // 3. Fusão entre cristais puros da mesma cor (fora de formas geométricas)
      //    ou formação automática do agrupador/parênteses (pureEquation) ao unir cristais puros de cores diferentes!
      if (!dropped.shape && dropped.type !== 'opal') {
        for (const other of this.pieces) {
          if (
            other !== dropped &&
            !other.broken &&
            !other.shadow &&
            !other.shape &&
            !other.inFraction &&
            !other.inMoldId &&
            other.value > 0 &&
            other.type !== 'opal' &&
            Math.hypot(dropped.x - other.x, dropped.y - other.y) <= 24
          ) {
            if (other.type !== dropped.type) {
              if (this.pureEquation || this.shadowEquation) {
                commitDropOnce();
                const eq = this.ensurePureEquation((dropped.x + other.x) * 0.5, (dropped.y + other.y) * 0.5);
                other.inEquation = 'pure';
                dropped.inEquation = 'pure';
                GameHUD.playSfx('equationInsert');
                const members = this.pieces.filter((p) => !p.broken && !p.shadow && p.value > 0 && p.inEquation === 'pure');
                members.sort((a, b) => a.x - b.x);
                const nonMembers = this.pieces.filter((p) => p.broken || p.shadow || p.value <= 0 || p.inEquation !== 'pure');
                this.pieces = [...nonMembers, ...members];
                this.layoutEquationPieces(eq, 'pure');
                return;
              }
              dropped.rejectUntil = this.t + 0.35;
              other.rejectUntil = this.t + 0.35;
              GameHUD.playSfx('error');
              this.resolveFreeCrystalCollisions();
              return;
            }
            const sumVal = other.value + dropped.value;
            if (sumVal > getMaxPieceValue(other, sumVal)) {
              dropped.rejectUntil = this.t + 0.35;
              other.rejectUntil = this.t + 0.35;
              GameHUD.playSfx('error');
              this.resolveFreeCrystalCollisions();
              return;
            }
            this._mergeSameColorPieces(other, dropped);
            return;
          }
        }
      }

      this.resolveFreeCrystalCollisions();

      if (!dropped.inEquation) {
        const shadowTarget = this.findTouchingCompatibleShadow(dropped, dropped.x, dropped.y);
        if (shadowTarget) this.triggerImmediateAnnulment(dropped, shadowTarget);
      }
    },
    _computeColorMinDrainBFS(color, initPieces, targets, hasAltar, maxOpalDrain) {
      const canSplit = color === 'citrine' || color === 'aqua';
      const sortedTargets = targets.slice().sort((a, b) => b - a);

      const matchesTargets = (pieces) => {
        if (pieces.length < sortedTargets.length) return false;
        const vals = pieces.map((p) => p.v);
        const used = new Array(vals.length).fill(false);
        const dfs = (tIdx) => {
          if (tIdx >= sortedTargets.length) return true;
          const need = sortedTargets[tIdx];
          for (let i = 0; i < vals.length; i++) {
            if (!used[i] && vals[i] === need) {
              used[i] = true;
              if (dfs(tIdx + 1)) return true;
              used[i] = false;
            }
          }
          return false;
        };
        return dfs(0);
      };

      const normalize = (arr) => arr.slice().sort((a, b) => (a.v - b.v) || (a.b - b.b));
      const stateKey = (arr) => arr.map((p) => `${p.v}${p.b}`).join(',');

      const start = normalize(initPieces);
      if (matchesTargets(start)) return 0;

      const bestDrain = new Map();
      const buckets = Array.from({ length: maxOpalDrain + 1 }, () => []);
      const startKey = stateKey(start);
      bestDrain.set(startKey, 0);
      buckets[0].push(start);

      let visitedCount = 0;
      const MAX_STATES = 3000;

      const pushState = (nextArr, drainCost) => {
        if (drainCost > maxOpalDrain) return false;
        const norm = normalize(nextArr);
        if (matchesTargets(norm)) return true;
        const key = stateKey(norm);
        const prev = bestDrain.get(key);
        if (prev !== undefined && prev <= drainCost) return false;
        bestDrain.set(key, drainCost);
        buckets[drainCost].push(norm);
        return false;
      };

      for (let d = 0; d <= maxOpalDrain; d++) {
        const q = buckets[d];
        for (let head = 0; head < q.length; head++) {
          const cur = q[head];
          const curKey = stateKey(cur);
          if (bestDrain.get(curKey) < d) continue;
          visitedCount++;
          if (visitedCount > MAX_STATES) {
            return d;
          }

          // 1. Altar de Esmeralda (dobra 1 única vez peças até o limite da cor)
          if (hasAltar) {
            let lastPair = '';
            const maxAltarVal = canSplit ? MAX_SPLITTABLE_EVEN_VALUE : MAX_REGULAR_VALUE;
            for (let i = 0; i < cur.length; i++) {
              const p = cur[i];
              const pk = `${p.v},${p.b}`;
              if (pk === lastPair) continue;
              lastPair = pk;
              if (!p.b && p.v * 2 <= maxAltarVal) {
                const next = cur.slice();
                next[i] = { v: p.v * 2, b: 1 };
                if (pushState(next, d)) return d;
              }
            }
          }

          // 2. Divisão (Citrina e Água-Marinha pares)
          if (canSplit && cur.length < 8) {
            let lastPair = '';
            for (let i = 0; i < cur.length; i++) {
              const p = cur[i];
              const pk = `${p.v},${p.b}`;
              if (pk === lastPair) continue;
              lastPair = pk;
              if (p.v >= 2 && p.v % 2 === 0) {
                const next = cur.slice();
                const half = p.v / 2;
                next.splice(i, 1, { v: half, b: p.b }, { v: half, b: p.b });
                if (pushState(next, d)) return d;
              }
            }
          }

          // 3. Soma / Fusão entre duas peças da mesma cor
          const seenMergePairs = new Set();
          for (let i = 0; i < cur.length; i++) {
            for (let j = i + 1; j < cur.length; j++) {
              const a = cur[i], b = cur[j];
              const sumVal = a.v + b.v;
              const maxMergeVal = (canSplit && sumVal % 2 === 0) ? MAX_SPLITTABLE_EVEN_VALUE : MAX_REGULAR_VALUE;
              if (sumVal > maxMergeVal) continue;
              const mKey = `${a.v}${a.b}+${b.v}${b.b}`;
              if (seenMergePairs.has(mKey)) continue;
              seenMergePairs.add(mKey);
              const next = [];
              for (let k = 0; k < cur.length; k++) {
                if (k !== i && k !== j) next.push(cur[k]);
              }
              next.push({ v: sumVal, b: (a.b || b.b) ? 1 : 0 });
              if (pushState(next, d)) return d;
            }
          }

          // 4. Dreno de Opala de Fogo (-1 unidade de valor >= 2)
          if (d < maxOpalDrain) {
            let lastPair = '';
            for (let i = 0; i < cur.length; i++) {
              const p = cur[i];
              const pk = `${p.v},${p.b}`;
              if (pk === lastPair) continue;
              lastPair = pk;
              if (p.v >= 2) {
                const next = cur.slice();
                next[i] = { v: p.v - 1, b: p.b };
                if (pushState(next, d + 1)) return d + 1;
              }
            }
          }
        }
      }

      return Infinity;
    },
    _canSolvePiecesWithoutFraction(pures, shadows, hasAltar, disableOpalDrain) {
      const pureOpals = pures.filter((p) => p.type === 'opal');
      const shadowOpals = shadows.filter((s) => s.type === 'opal');
      if (shadowOpals.length > pureOpals.length) return false;
      const totalPureOpal = pureOpals.reduce((a, b) => a + b.value, 0);
      const reqShadowOpal = shadowOpals.reduce((a, b) => a + b.value, 0);
      if (totalPureOpal < reqShadowOpal) return false;

      const maxOpalDrain = disableOpalDrain ? 0 : (totalPureOpal - reqShadowOpal);
      let totalMinDrainNeeded = 0;

      for (const color of ['white', 'rose', 'citrine', 'aqua']) {
        const targets = shadows.filter((s) => s.type === color).map((s) => s.value);
        if (targets.length === 0) continue;
        const initPieces = pures
          .filter((p) => p.type === color)
          .map((p) => ({ v: p.value, b: p.boosted ? 1 : 0 }));
        if (initPieces.length === 0) return false;

        const minDrain = this._computeColorMinDrainBFS(color, initPieces, targets, hasAltar, maxOpalDrain);
        if (!Number.isFinite(minDrain)) return false;
        totalMinDrainNeeded += minDrain;
        if (totalMinDrainNeeded > maxOpalDrain) return false;
      }

      return true;
    },
    _isStepSolvableWithFractionPlatform(pures, shadows, fp, hasAltar, disableOpalDrain) {
      if (this._canSolvePiecesWithoutFraction(pures, shadows, hasAltar, disableOpalDrain)) {
        return true;
      }
      const pureOpals = pures.filter((p) => p.type === 'opal');
      const shadowOpals = shadows.filter((s) => s.type === 'opal');
      if (shadowOpals.length > pureOpals.length) return false;
      const totalPureOpal = pureOpals.reduce((a, b) => a + b.value, 0);
      const reqShadowOpal = shadowOpals.reduce((a, b) => a + b.value, 0);
      if (totalPureOpal < reqShadowOpal) return false;

      const maxOpalDrain = disableOpalDrain ? 0 : (totalPureOpal - reqShadowOpal);
      const tNum = fp.targetNum ?? 1;
      const tDen = fp.targetDen ?? 1;
      const resType = fp.resultType || 'aqua';
      const resValue = fp.resultValue || 1;

      const shapedPures = pures.filter((p) => Boolean(p.shape)).map((p) => ({
        type: p.type,
        value: p.value,
        boosted: Boolean(p.boosted),
        shape: p.shape
      }));
      const initItems = pures
        .filter((p) => p.type !== 'opal' && !p.shape)
        .map((p) => ({ t: p.type, v: p.value, b: p.boosted ? 1 : 0 }));

      if (initItems.length < 2) return false;

      const normalize = (arr) => arr.slice().sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0) || (a.v - b.v) || (a.b - b.b));
      const stateKey = (arr) => arr.map((p) => p.t[0] + p.v + p.b).join(',');

      const canPartitionSolve = (items, drainUsed) => {
        const remOpal = totalPureOpal - drainUsed;
        const postOpals = shadowOpals.map((s) => ({ type: 'opal', value: s.value, boosted: false }));
        const extraOpal = remOpal - reqShadowOpal;
        if (extraOpal > 0) {
          postOpals.push({ type: 'opal', value: extraOpal, boosted: false });
        }

        const n = items.length;
        const topQInit = { n: 0, d: 1 };
        const botQInit = { n: 0, d: 1 };
        const restBuf = [];

        const dfs = (idx, topQ, botQ, topCount, botCount) => {
          if (idx >= n) {
            if (topCount === 0 || botCount === 0) return false;
            if (!areFractionsEquivalent(topQ, botQ, tNum, tDen)) return false;
            const postPures = [
              ...shapedPures,
              ...postOpals,
              ...restBuf.map((it) => ({ type: it.t, value: it.v, boosted: Boolean(it.b) })),
              { type: resType, value: resValue, boosted: false }
            ];
            return this._canSolvePiecesWithoutFraction(postPures, shadows, hasAltar, disableOpalDrain);
          }
          const it = items[idx];
          if (dfs(idx + 1, addRationals(topQ, it.v), botQ, topCount + 1, botCount)) return true;
          if (dfs(idx + 1, topQ, addRationals(botQ, it.v), topCount, botCount + 1)) return true;
          restBuf.push(it);
          const okRest = dfs(idx + 1, topQ, botQ, topCount, botCount);
          restBuf.pop();
          return okRest;
        };

        return dfs(0, topQInit, botQInit, 0, 0);
      };

      const start = normalize(initItems);
      if (canPartitionSolve(start, 0)) return true;

      const bestDrain = new Map();
      const buckets = Array.from({ length: maxOpalDrain + 1 }, () => []);
      bestDrain.set(stateKey(start), 0);
      buckets[0].push(start);

      let visitedCount = 0;
      const MAX_STATES = 2000;

      const pushState = (nextArr, drainCost) => {
        if (drainCost > maxOpalDrain) return false;
        const norm = normalize(nextArr);
        const key = stateKey(norm);
        const prev = bestDrain.get(key);
        if (prev !== undefined && prev <= drainCost) return false;
        if (canPartitionSolve(norm, drainCost)) return true;
        bestDrain.set(key, drainCost);
        buckets[drainCost].push(norm);
        return false;
      };

      for (let d = 0; d <= maxOpalDrain; d++) {
        const q = buckets[d];
        for (let head = 0; head < q.length; head++) {
          const cur = q[head];
          const curKey = stateKey(cur);
          if (bestDrain.get(curKey) < d) continue;
          visitedCount++;
          if (visitedCount > MAX_STATES) return true;

          // 1. Altar de Esmeralda
          if (hasAltar) {
            let lastSig = '';
            for (let i = 0; i < cur.length; i++) {
              const p = cur[i];
              const sig = p.t + ',' + p.v + ',' + p.b;
              if (sig === lastSig) continue;
              lastSig = sig;
              const maxA = getMaxPieceValue(p.t, p.v * 2);
              if (!p.b && p.v * 2 <= maxA) {
                const next = cur.slice();
                next[i] = { t: p.t, v: p.v * 2, b: 1 };
                if (pushState(next, d)) return true;
              }
            }
          }

          // 2. Divisão (Citrino e Água-Marinha pares)
          if (cur.length < 7) {
            let lastSig = '';
            for (let i = 0; i < cur.length; i++) {
              const p = cur[i];
              const sig = p.t + ',' + p.v + ',' + p.b;
              if (sig === lastSig) continue;
              lastSig = sig;
              if ((p.t === 'citrine' || p.t === 'aqua') && p.v >= 2 && p.v % 2 === 0) {
                const next = cur.slice();
                const half = p.v / 2;
                next.splice(i, 1, { t: p.t, v: half, b: p.b }, { t: p.t, v: half, b: p.b });
                if (pushState(next, d)) return true;
              }
            }
          }

          // 3. Soma / Fusão entre duas peças da mesma cor
          const seenMerge = new Set();
          for (let i = 0; i < cur.length; i++) {
            for (let j = i + 1; j < cur.length; j++) {
              const a = cur[i], b = cur[j];
              if (a.t !== b.t) continue;
              const sumVal = a.v + b.v;
              if (sumVal > getMaxPieceValue(a.t, sumVal)) continue;
              const mKey = a.t + ':' + a.v + a.b + '+' + b.v + b.b;
              if (seenMerge.has(mKey)) continue;
              seenMerge.add(mKey);
              const next = [];
              for (let k = 0; k < cur.length; k++) {
                if (k !== i && k !== j) next.push(cur[k]);
              }
              next.push({ t: a.t, v: sumVal, b: (a.b || b.b) ? 1 : 0 });
              if (pushState(next, d)) return true;
            }
          }

          // 4. Dreno de Opala de Fogo (-1 unidade de valor >= 2)
          if (d < maxOpalDrain) {
            let lastSig = '';
            for (let i = 0; i < cur.length; i++) {
              const p = cur[i];
              const sig = p.t + ',' + p.v + ',' + p.b;
              if (sig === lastSig) continue;
              lastSig = sig;
              if (p.v >= 2) {
                const next = cur.slice();
                next[i] = { t: p.t, v: p.v - 1, b: p.b };
                if (pushState(next, d + 1)) return true;
              }
            }
          }
        }
      }

      return false;
    },
    isStepStillSolvable() {
      const shadows = this.pieces.filter((p) => p.shadow && !p.broken && p.value > 0);
      if (shadows.length === 0) return true;
      const pures = this.pieces.filter((p) => !p.shadow && !p.broken && p.value > 0);
      if (pures.length === 0) return false;
      const hasAltar = Boolean(this.emeraldAltar);
      if (this.fractionPlatform && !this.fractionPlatform.broken) {
        return this._isStepSolvableWithFractionPlatform(pures, shadows, this.fractionPlatform, hasAltar, Boolean(this.disableOpalDrain));
      }
      if (this.worldKey === 'caatinga' || (this.electricShapes && this.electricShapes.length > 0)) {
        const hasNonCircleShape =
          this.pieces.some((p) => !p.broken && p.shape && p.shape !== 'circle') ||
          (this.electricShapes || []).some((es) => es.shape && es.shape !== 'circle');
        const hasEq = Boolean((this.pureEquation && !this.pureEquation.broken) || (this.shadowEquation && !this.shadowEquation.broken));
        if (hasNonCircleShape || hasEq) {
          return true;
        }
        const shadowCirclesNeeded = shadows.filter((s) => s.shape === 'circle').length;
        const openCircleMolds = (this.electricShapes || []).filter((es) => !es.used && es.shape === 'circle').length;
        const existingPureCircles = pures
          .filter((p) => p.shape === 'circle')
          .reduce((acc, p) => acc + (p.components?.length === 2 && p.components[0]?.shape === 'circle' && p.components[1]?.shape === 'circle' ? 2 : 1), 0);
        if (existingPureCircles + openCircleMolds < shadowCirclesNeeded) {
          return false;
        }
      }

      return this._canSolvePiecesWithoutFraction(pures, shadows, hasAltar, Boolean(this.disableOpalDrain));
    },
    // ==========================================================================
    // MINIGAME DA FASE 5 DA CAATINGA: 'SHELL GAME' (O DESAFIO DAS AREIAS — 6 RODADAS)
    // ==========================================================================
    startShellGame() {
      const assistEl = typeof document !== 'undefined' ? document.getElementById('assistToggle') : null;
      const calmDefault = Boolean(assistEl?.checked || global.CrystalApp?.state?.settings?.assist);
      this.shellGame = {
        roundIndex: 0,
        calmMode: calmDefault,
        winningCup: 0,
        pickedCup: -1,
        lastSuccess: true,
        swapTimer: 0,
        swapDuration: 0.45,
        swapsRemaining: 0,
        swapPair: null,
        swapStyle: 'linear',
        feintMidpoint: false,
        cups: [],
        rounds: [
          { round: 1, cups: 2, duration: 3.0, swaps: 4,  speedLabel: 'Lenta',  style: 'linear' },
          { round: 2, cups: 2, duration: 4.0, swaps: 6,  speedLabel: 'Média',  style: 'cross' },
          { round: 3, cups: 3, duration: 5.0, swaps: 8,  speedLabel: 'Média',  style: 'triangle_feint' },
          { round: 4, cups: 4, duration: 6.0, swaps: 10, speedLabel: 'Média',  style: 'parallel_cross' },
          { round: 5, cups: 4, duration: 7.0, swaps: 13, speedLabel: 'Rápida', style: 'zigzag_spin' },
          { round: 6, cups: 5, duration: 8.0, swaps: 16, speedLabel: 'Rápida', style: 'quantum_feint' }
        ]
      };
      this.pieces = [
        { id: 'ca5_shell_opal_left',  type: 'opal', value: 1, shadow: false, x: 68,  y: 104 },
        { id: 'ca5_shell_opal_right', type: 'opal', value: 1, shadow: false, x: 278, y: 104 }
      ];
      this.electricShapes = [];
      this.pureEquation = null;
      this.shadowEquation = null;
      this.setupShellRound(0);
      this.playSpecialBgm();

      const cards = StandardTutorialCards.CAATINGA_SHELL_GAME;
      if (cards && cards.length) {
        this.phase = 'tutorial';
        TutorialModal.open(cards, () => {
          this.phase = 'shell_game_show';
          this.phaseTime = 0;
        }, false);
      } else {
        this.phase = 'shell_game_show';
        this.phaseTime = 0;
      }
    },
    setupShellRound(roundIdx) {
      const sg = this.shellGame;
      if (!sg) return;
      sg.roundIndex = clamp(roundIdx, 0, sg.rounds.length - 1);
      sg.round = sg.roundIndex + 1;
      sg.totalRounds = sg.rounds.length;
      const rDef = sg.rounds[sg.roundIndex];
      const count = rDef.cups;
      const isSanctuary = this.worldKey === 'sanctuary';
      const spacing = isSanctuary
        ? (count <= 2 ? 48 : (count === 3 ? 40 : (count === 4 ? 32 : 28)))
        : (count <= 2 ? 56 : (count === 3 ? 46 : (count === 4 ? 38 : 32)));
      const centerX = isSanctuary ? 166 : 182;
      const startX = R(centerX - ((count - 1) * spacing) * 0.5);
      const baseY = isSanctuary ? 90 : 104;

      sg.winningCup = sg.roundIndex % count;
      sg.opalCupIdx = sg.winningCup;
      sg.pickedCup = -1;
      sg.roundResult = null;
      sg.showTimer = 0;
      sg.swapPair = null;
      sg.swapsRemaining = rDef.swaps;
      sg.swapStyle = rDef.style;
      sg.swapDuration = rDef.duration / Math.max(1, rDef.swaps);
      sg.lastSwapPairIds = null;
      sg.lastWasFeint = false;
      sg.winningCupSwaps = 0;
      sg.swapHistory = [];
      sg.cups = Array.from({ length: count }, (_, i) => ({
        id: i,
        slot: i,
        x: startX + i * spacing,
        y: baseY,
        startX: startX + i * spacing,
        startY: baseY,
        targetX: startX + i * spacing,
        targetY: baseY,
        liftY: 18
      }));
      this.runStageHook('onMinigameEvent', 'shell_round_setup', { roundIdx });
    },
    beginNextShellSwap() {
      const sg = this.shellGame;
      if (!sg) return false;
      if (sg.swapsRemaining <= 0) {
        sg.swapPair = null;
        GameHUD.playSfx('cupStop');
        this.phase = 'shell_game_pick';
        this.phaseTime = 0;
        return false;
      }
      sg.swapsRemaining--;
      sg.swapTimer = 0;
      const n = sg.cups.length;

      // Gera pares não-ordenados com embaralhamento aleatório real e entropia controlada
      const allPairs = [];
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          allPairs.push([i, j]);
        }
      }
      let candidates = allPairs;
      if (n >= 3 && sg.lastSwapPairIds) {
        const [prevA, prevB] = sg.lastSwapPairIds;
        const filtered = candidates.filter(([i, j]) => !(i === prevA && j === prevB));
        if (filtered.length > 0) candidates = filtered;
      }
      // Garante que o copo vencedor participe do embaralhamento pelo menos uma vez na rodada
      if (sg.swapsRemaining <= 1 && (sg.winningCupSwaps || 0) === 0) {
        const withWinner = candidates.filter(([i, j]) => i === sg.winningCup || j === sg.winningCup);
        if (withWinner.length > 0) candidates = withWinner;
      }

      const chosen = candidates[Math.floor(Math.random() * candidates.length)] || [0, Math.min(1, n - 1)];
      const flipDir = Math.random() < 0.5;
      const a = flipDir ? chosen[1] : chosen[0];
      const b = flipDir ? chosen[0] : chosen[1];

      const cupA = sg.cups[a];
      const cupB = sg.cups[b];
      cupA.startX = cupA.x;
      cupA.startY = cupA.y;
      cupB.startX = cupB.x;
      cupB.startY = cupB.y;

      // Fintas nos modos triangle_feint / quantum_feint com variação controlada (nunca 2 fintas seguidas nem na última troca)
      const supportsFeint = sg.swapStyle === 'triangle_feint' || sg.swapStyle === 'quantum_feint';
      const isFeint = Boolean(supportsFeint && !sg.lastWasFeint && sg.swapsRemaining > 0 && Math.random() < 0.28);
      sg.feintMidpoint = isFeint;
      sg.lastWasFeint = isFeint;
      sg.lastSwapPairIds = [Math.min(a, b), Math.max(a, b)];
      if (!Array.isArray(sg.swapHistory)) sg.swapHistory = [];
      sg.swapHistory.push({ a, b, isFeint });

      if (!isFeint) {
        if (a === sg.winningCup || b === sg.winningCup) {
          sg.winningCupSwaps = (sg.winningCupSwaps || 0) + 1;
        }
        cupA.targetX = cupB.startX;
        cupA.targetY = cupB.startY;
        cupB.targetX = cupA.startX;
        cupB.targetY = cupA.startY;
        const tmpSlot = cupA.slot;
        cupA.slot = cupB.slot;
        cupB.slot = tmpSlot;
      } else {
        cupA.targetX = cupA.startX;
        cupA.targetY = cupA.startY;
        cupB.targetX = cupB.startX;
        cupB.targetY = cupB.startY;
      }
      sg.swapPair = [cupA, cupB];
      GameHUD.playSfx('sandSlide');
      return true;
    },
    findNearestShellCup(x, y, maxRadius = 18) {
      const sg = this.shellGame;
      if (!sg || !sg.cups || !sg.cups.length) return -1;
      let bestIdx = -1;
      let bestDist = Infinity;
      let bestDx = Infinity;
      for (let i = 0; i < sg.cups.length; i++) {
        const cup = sg.cups[i];
        const d = Math.hypot(x - cup.x, y - cup.y);
        if (d <= maxRadius) {
          const dx = Math.abs(x - cup.x);
          if (d < bestDist - 1e-6 || (Math.abs(d - bestDist) <= 1e-6 && dx < bestDx)) {
            bestDist = d;
            bestDx = dx;
            bestIdx = i;
          }
        }
      }
      return bestIdx;
    },
    pickShellCup(cupIndex) {
      const sg = this.shellGame;
      if (!sg || this.phase !== 'shell_game_pick') return false;
      if (cupIndex < 0 || cupIndex >= sg.cups.length) return false;
      sg.pickedCup = cupIndex;
      sg.lastSuccess = (cupIndex === sg.winningCup);
      sg.roundResult = sg.lastSuccess ? 'hit' : 'miss';
      sg.revealTimer = 0;
      this.phase = 'shell_game_reveal';
      this.phaseTime = 0;
      if (sg.lastSuccess) {
        GameHUD.playSfx('shellHit');
        this.spawnShatter(sg.cups[cupIndex].x, sg.cups[cupIndex].y - 8, 'opal', 12);
      } else {
        GameHUD.playSfx('shellMiss');
      }
      return true;
    },
    updateShellGame(dt) {
      const sg = this.shellGame;
      if (!sg) return;

      if (this.phase === 'shell_game_show') {
        sg.showTimer = (sg.showTimer || 0) + dt;
        const showT = Math.max(this.phaseTime, sg.showTimer);
        // Pausa de 1 segundo revelando a Opala sob a cúpula antes de descer e iniciar o embaralhamento
        if (showT < 1.0) {
          for (const c of sg.cups) {
            c.liftY = 18;
          }
        } else {
          const p = clamp((showT - 1.0) / 0.45, 0, 1);
          for (const c of sg.cups) {
            c.liftY = R(18 * (1 - easeInOut(p)));
          }
        }
        if (showT >= 1.5) {
          for (const c of sg.cups) c.liftY = 0;
          GameHUD.playSfx('cupStop');
          this.phase = 'shell_game_shuffle';
          this.phaseTime = 0;
          this.beginNextShellSwap();
        }
      } else if (this.phase === 'shell_game_shuffle') {
        // Modo Calmo reduz a velocidade de embaralhamento em 40% (fator 0.6) sem penalidade
        const speedMult = sg.calmMode ? 0.6 : 1.0;
        sg.swapTimer += dt * speedMult;
        const u = clamp(sg.swapTimer / sg.swapDuration, 0, 1);
        if (sg.swapPair) {
          const [cA, cB] = sg.swapPair;
          const e = easeInOut(u);
          const arcH = sg.swapStyle === 'linear' ? 6 : (sg.swapStyle === 'zigzag_spin' || sg.swapStyle === 'quantum_feint' ? 14 : 10);
          const arc = Math.sin(u * Math.PI) * arcH;
          if (sg.feintMidpoint) {
            const midX = (cA.startX + cB.startX) * 0.5;
            const f = Math.sin(u * Math.PI);
            cA.x = R(cA.startX + (midX - cA.startX) * f * 0.75);
            cB.x = R(cB.startX + (midX - cB.startX) * f * 0.75);
          } else {
            cA.x = R(cA.startX + (cA.targetX - cA.startX) * e);
            cB.x = R(cB.startX + (cB.targetX - cB.startX) * e);
          }
          cA.y = R(cA.startY - arc);
          cB.y = R(cB.startY + arc * 0.75);
        }
        if (u >= 1) {
          if (sg.swapPair) {
            const [cA, cB] = sg.swapPair;
            cA.x = cA.targetX;
            cA.y = cA.targetY;
            cB.x = cB.targetX;
            cB.y = cB.targetY;
          }
          this.beginNextShellSwap();
        }
      } else if (this.phase === 'shell_game_reveal') {
        sg.revealTimer = (sg.revealTimer || 0) + dt;
        const revT = Math.max(this.phaseTime, sg.revealTimer);
        const p = easeInOut(clamp(revT / 0.35, 0, 1));
        for (let i = 0; i < sg.cups.length; i++) {
          if (i === sg.pickedCup || (!sg.lastSuccess && i === sg.winningCup && revT > 0.35)) {
            sg.cups[i].liftY = R(18 * p);
          }
        }
        if (revT >= 1.15) {
          if (sg.lastSuccess) {
            if (sg.roundIndex + 1 < sg.rounds.length) {
              this.setupShellRound(sg.roundIndex + 1);
              this.phase = 'shell_game_show';
              this.phaseTime = 0;
            } else {
              // Vitória na 6ª rodada! A Opala de Fogo Primordial levita ao centro e irradia a onda solar!
              DialogueBox.sockets.caatinga = true;
              this.giantCrystalBroken = true;
              this.obstacleDecay = 1;
              this.waveOrigin = { x: 160, y: 86 };
              this.waveActive = true;
              this.waveRadius = 2;
              this.phase = 'shell_game_victory';
              this.phaseTime = 0;
              GameHUD.playSfx('reward');
              this.spawnShatter(160, 84, 'opal', 20);
            }
          } else {
            // Erro sem penalidade: reinicia suavemente a rodada atual!
            this.setupShellRound(sg.roundIndex);
            this.phase = 'shell_game_show';
            this.phaseTime = 0;
          }
        }
      } else if (this.phase === 'shell_game_victory') {
        sg.victoryTimer = (sg.victoryTimer || 0) + dt;
        const vicT = Math.max(this.phaseTime, sg.victoryTimer);
        if (vicT >= 2.2) {
          this.finishShellGameVictory();
        }
      }
    },
    finishShellGameVictory() {
      this.shellGame = null;
      this.stopMusicAudio();
      this.stopRegularBgm();
      const spec = this.getSpec();
      const syncInfo = spec.nodeSyncByLevel[this.currentLevel];
      if (syncInfo) {
        global.CrystalApp?.syncProgress?.(syncInfo.ids, syncInfo.next);
      }
      this.obstacleDecay = 1;
      this.giantCrystalBroken = true;
      this.waveActive = true;
      this.waveRadius = 300;
      this.phase = 'post_musical_dlg';
      this.phaseTime = 0;
      this.protag.x = 68;
      this.protag.state = 'idle';
      this.ordemCompanion.x = 96;
      this.ordemCompanion.state = 'idle';
      this.guardianActor.visible = true;
      this.guardianActor.x = 152;
      this.guardianActor.y = 142;
      this.guardianActor.state = 'idle';
      this.guardianActor.flipX = true;

      DialogueBox.sockets.caatinga = true;
      const lines = (spec.postDialogues && spec.postDialogues[5]) || [];
      DialogueBox.open(lines, () => {
        this.phase = 'world_celebrate_complete';
        this.phaseTime = 0;
        this.protag.state = 'celebrate';
        this.ordemCompanion.state = 'celebrate';
        this.guardianActor.state = 'celebrate';
        VictoryChoreography?.resetAudioState?.(this);
      });
    },
    getShellCalmBtnRect() {
      return this.worldKey === 'sanctuary'
        ? { x: 6, y: 24, w: 86, h: 14 }
        : this.shellCalmBtnRect;
    },
    drawShellGame(ctx, tq) {
      const sg = this.shellGame;
      if (!sg) return;
      const f12 = Math.floor(tq * SPRITE_FPS);
      const rDef = sg.rounds[sg.roundIndex] || sg.rounds[0];
      const isSanctuary = this.worldKey === 'sanctuary';

      if (this.phase === 'shell_game_victory') {
        // A Opala de Fogo Primordial levita ao centro irradiando onda solar, mandacarus em flor de rubi e água cristalina brotando!
        const opalX = isSanctuary ? 174 : 160;
        const gy = R((isSanctuary ? 78 : 82) + Math.sin(tq * 4) * 3);
        drawRing(ctx, opalX, gy, 16 + (f12 & 1) * 3, '#FBBF24');
        drawRing(ctx, opalX, gy, 24 + (f12 & 1) * 4, '#FEF3C7');
        const spr = GEM_SPRITES.opal_pure;
        ctx.drawImage(spr, RH(opalX - spr.width * 0.25), RH(gy - spr.height * 0.25), spr.width * 0.5, spr.height * 0.5);
        drawStar(ctx, opalX, gy - 14, 4, '#ffffff', '#FBBF24');

        // Mandacarus florescendo com flores de rubi e filetes de água cristalina brotando do solo rochoso
        const cactiXs = isSanctuary ? [136, 174, 212] : [84, 122, 198, 236];
        for (const mx of cactiXs) {
          ctx.fillStyle = '#3e7338';
          ctx.fillRect(mx - 2, 118, 5, 22);
          ctx.fillRect(mx - 6, 124, 4, 8);
          ctx.fillRect(mx + 3, 122, 4, 8);
          drawStar(ctx, mx, 116, 3, '#fff2f5', '#e11d48');
          ctx.fillStyle = '#6cd9e6';
          ctx.fillRect(mx - 8, 138, 16, 2);
        }
        if (isSanctuary) {
          drawParchmentBox(ctx, 8, 24, 230, 18);
          drawPixelTextCentered(ctx, 'A Opala de Fogo Primordial brilhou no Portão!', 123, 29, '#ffea31', '#000000', 218, 8);
        } else {
          drawParchmentBox(ctx, 48, 26, 224, 20);
          drawPixelTextCentered(ctx, 'A Opala de Fogo Primordial despertou a Caatinga!', 160, 32, '#ffea31', '#000000', 212, 9);
        }
        return;
      }

      // Cabeçalho da Rodada + Botão Modo Calmo (Acessibilidade sem penalização, sem cruzar o Cristal Gigante x=142..210)
      const totalRounds = sg.rounds.length || 6;
      if (isSanctuary) {
        drawParchmentBox(ctx, 96, 24, 142, 14);
        drawPixelTextCentered(
          ctx,
          `Desafio das Areias - Rodada ${rDef.round}/${totalRounds}`,
          167,
          28,
          '#ffffff',
          '#000000',
          134,
          8
        );
      } else {
        drawParchmentBox(ctx, 6, 24, 130, 14);
        drawPixelTextCentered(
          ctx,
          `Desafio das Areias - Rodada ${rDef.round}/${totalRounds}`,
          71,
          27,
          '#ffffff',
          '#000000',
          122,
          7
        );
      }

      const cb = this.getShellCalmBtnRect();
      ctx.fillStyle = '#2c221e';
      ctx.fillRect(cb.x - 1, cb.y - 1, cb.w + 2, cb.h + 2);
      ctx.fillStyle = sg.calmMode ? '#3e7338' : '#4a3830';
      ctx.fillRect(cb.x, cb.y, cb.w, cb.h);
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(cb.x, cb.y, cb.w, 1);
      drawPixelTextCentered(
        ctx,
        sg.calmMode ? 'Modo Calmo: ON' : 'Modo Calmo: OFF',
        cb.x + cb.w / 2,
        cb.y + (isSanctuary ? 3 : 2),
        '#FEF3C7',
        '#1f1410',
        cb.w - 4,
        isSanctuary ? 8 : 7
      );

      // Tapete de areia dourada do altar (afastado da fada Ordem em x=42)
      if (isSanctuary) {
        ctx.fillStyle = '#D97706';
        ctx.fillRect(100, 98, 132, 6);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(104, 98, 124, 1);
      } else {
        ctx.fillStyle = '#D97706';
        ctx.fillRect(70, 112, 224, 6);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(74, 112, 216, 1);
      }

      // Desenha a Opala de Fogo Primordial sob a cúpula vencedora quando o copo está erguido
      const winCup = sg.cups[sg.winningCup];
      if (winCup && winCup.liftY > 2) {
        const spr = GEM_SPRITES.opal_pure;
        const gw = spr.width * 0.5, gh = spr.height * 0.5;
        ctx.drawImage(spr, RH(winCup.x - gw / 2), RH(winCup.y - gh / 2), gw, gh);
        drawStar(ctx, R(winCup.x), R(winCup.y - 12), 3, '#ffffff', '#FBBF24');
      }

      // Desenha as cúpulas de arenito e quartzo dourado
      for (let i = 0; i < sg.cups.length; i++) {
        const c = sg.cups[i];
        const cx = R(c.x), cy = R(c.y - (c.liftY || 0));

        // Rastro luminoso sutil na base do copo correto quando o Modo Calmo está ativo (Seção 6.4)
        if (sg.calmMode && i === sg.winningCup) {
          ctx.fillStyle = '#FBBF24';
          ctx.fillRect(cx - 8, R(c.y + 9), 16, 2);
          P1(ctx, cx, R(c.y + 8), '#ffffff');
        }

        // Sombra na areia
        ctx.fillStyle = '#4a2c18';
        ctx.fillRect(cx - 11, R(c.y + 7), 22, 3);

        // Corpo da cúpula de arenito esculpido
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(cx - 11, cy - 8, 22, 16);
        ctx.fillStyle = '#C2410C';
        ctx.fillRect(cx - 10, cy - 7, 20, 14);
        ctx.fillStyle = '#D97706';
        ctx.fillRect(cx - 8, cy - 10, 16, 16);
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(cx - 10, cy - 2, 20, 2);
        ctx.fillRect(cx - 4, cy - 12, 8, 2);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(cx - 6, cy - 9, 3, 6);

        // Nuvem inofensiva de poeira caso o jogador tenha aberto um copo vazio
        if (this.phase === 'shell_game_reveal' && !sg.lastSuccess && i === sg.pickedCup) {
          ctx.fillStyle = '#FEF3C7';
          ctx.fillRect(cx - 6, R(c.y - 2), 12, 5);
          ctx.fillStyle = '#D97706';
          ctx.fillRect(cx - 4, R(c.y - 4), 8, 3);
        }
      }

      const bannerBox = isSanctuary ? { x: 20, y: 150, w: 208, h: 15, cx: 124, ty: 154, sz: 8 } : { x: 74, y: 126, w: 216, h: 16, cx: 182, ty: 130, sz: 9 };
      if (this.phase === 'shell_game_show') {
        drawParchmentBox(ctx, bannerBox.x, bannerBox.y, bannerBox.w, bannerBox.h);
        drawPixelTextCentered(ctx, 'Olhe bem onde está a Opala de Fogo!', bannerBox.cx, bannerBox.ty, '#ffea31', '#000000', 198, bannerBox.sz);
      } else if (this.phase === 'shell_game_pick') {
        drawParchmentBox(ctx, bannerBox.x, bannerBox.y, bannerBox.w, bannerBox.h);
        drawPixelTextCentered(ctx, 'Toque no potinho onde está a Opala!', bannerBox.cx, bannerBox.ty, '#ffea31', '#000000', 198, bannerBox.sz);
      }
    },
    // ==========================================================================
    // MINIGAME DA FASE 5 DO RIO: SINFONIA DAS ÁGUAS (SIMON-SAYS EM 5 RODADAS)
    // ==========================================================================
    startRiverMelodyGame() {
      this.clearSceneTimers();
      const assistEl = typeof document !== 'undefined' ? document.getElementById('assistToggle') : null;
      const calmDefault = Boolean(assistEl?.checked || global.CrystalApp?.state?.settings?.assist);
      this.riverMelody = {
        roundIndex: 0,
        calmMode: calmDefault,
        crystals: [
          { id: 'ri_bell_0', index: 0, type: 'aqua',    x: 76,  y: 110, baseY: 110, liftY: 0, glowing: false, shakeTimer: 0 },
          { id: 'ri_bell_1', index: 1, type: 'emerald', x: 118, y: 110, baseY: 110, liftY: 0, glowing: false, shakeTimer: 0 },
          { id: 'ri_bell_2', index: 2, type: 'citrine', x: 160, y: 110, baseY: 110, liftY: 0, glowing: false, shakeTimer: 0 },
          { id: 'ri_bell_3', index: 3, type: 'opal',    x: 202, y: 110, baseY: 110, liftY: 0, glowing: false, shakeTimer: 0 },
          { id: 'ri_bell_4', index: 4, type: 'rose',    x: 244, y: 110, baseY: 110, liftY: 0, glowing: false, shakeTimer: 0 }
        ],
        masterSequence: [0, 2, 1, 3, 4],
        demoIndex: 0,
        demoTimer: 1.0,
        playerIndex: 0,
        inputIdleTimer: 0,
        phase: 'demo',
        phaseTimer: 0
      };
      this.pieces = this.riverMelody.crystals.map((c) => ({
        id: c.id,
        type: c.type,
        value: 1,
        shadow: false,
        x: c.x,
        y: c.baseY
      }));
      this.pureEquation = null;
      this.shadowEquation = null;
      this.fractionPlatform = null;
      this.setupRiverMelodyRound(0);
      global.CrystalAudio?.setBgmDucking?.(true, 0.35);
      this.playSpecialBgm();

      const cards = StandardTutorialCards.RIVER_MELODY_SIMON;
      if (cards && cards.length) {
        this.phase = 'tutorial';
        TutorialModal.open(cards, () => {
          this.phase = 'river_melody_game';
          if (this.riverMelody) {
            this.riverMelody.phase = 'demo';
            this.riverMelody.demoIndex = 0;
            this.riverMelody.demoTimer = 1.0;
            this.riverMelody.inputIdleTimer = 0;
          }
        }, false);
      } else {
        this.phase = 'river_melody_game';
        this.riverMelody.phase = 'demo';
        this.riverMelody.demoIndex = 0;
        this.riverMelody.demoTimer = 1.0;
        this.riverMelody.inputIdleTimer = 0;
      }
    },
    setupRiverMelodyRound(roundIdx) {
      this.clearSceneTimers();
      const rm = this.riverMelody;
      if (!rm) return;
      rm.roundIndex = clamp(roundIdx, 0, 4);
      rm.demoIndex = 0;
      rm.demoTimer = 1.0;
      rm.playerIndex = 0;
      rm.inputIdleTimer = 0;
      rm.phase = 'demo';
      for (let i = 0; i < rm.crystals.length; i++) {
        const c = rm.crystals[i];
        c.liftY = 0;
        c.floating = false;
        c.orderStep = null;
        c.isReference = (i === rm.masterSequence[0]);
        c.glowing = c.isReference;
        c.shakeTimer = 0;
      }
    },
    isInsideRiverMelodyCrystal(c, x, y) {
      if (!c || c.x == null || c.baseY == null) return false;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
      const hw = 13;
      if (Math.abs(x - c.x) > hw) return false;
      const lift = Math.max(0, Number(c.liftY) || 0);
      const cy = c.baseY - lift;
      const minY = Math.min(cy - 22, c.baseY - 22);
      const maxY = Math.max(cy + 16, c.baseY + 16);
      return y >= minY && y <= maxY;
    },
    clickRiverMelodyCrystal(gemIdx) {
      const rm = this.riverMelody;
      const prevRound = rm ? rm.roundIndex : 0;
      if (!rm || this.phase !== 'river_melody_game' || rm.phase !== 'player_input') return false;
      const targetSeq = rm.masterSequence.slice(0, rm.roundIndex + 1);
      const expectedNote = targetSeq[rm.playerIndex];
      const crystal = rm.crystals[gemIdx];
      if (!crystal) return false;
      rm.inputIdleTimer = 0;

      if (gemIdx === expectedNote) {
        crystal.liftY = 14;
        crystal.glowing = true;
        this.spawnShatter(crystal.x, crystal.baseY - 14, crystal.type, 4);
        if (global.CrystalAudio?.playRiverNote) {
          global.CrystalAudio.playRiverNote(gemIdx);
        } else {
          GameHUD.playSfx('click');
        }

        rm.playerIndex++;
        if (rm.playerIndex >= targetSeq.length) {
          rm.phase = 'success_pause';
          rm.phaseTimer = 0;
          this.spawnFloatingBanner('Acorde Perfeito!', 160, 50);
          const lastRound = rm.finalMaxRound !== undefined ? rm.finalMaxRound : 4;
          if (rm.roundIndex >= lastRound) {
            this.scheduleSceneTimer(() => {
              if (this.riverMelody === rm && this.phase === 'river_melody_game') {
                this.finishRiverMelodyVictory();
              }
            }, 900);
          } else {
            this.scheduleSceneTimer(() => {
              if (this.riverMelody === rm && this.phase === 'river_melody_game') {
                this.setupRiverMelodyRound(rm.roundIndex + 1);
              }
            }, 1000);
          }
        }
        this.runStageHook('onMinigameEvent', 'river_crystal_clicked', { gemIdx, prevRound, rm });
        return true;
      } else {
        crystal.shakeTimer = 0.6;
        if (global.CrystalAudio?.errorFairy) {
          global.CrystalAudio.errorFairy();
        } else {
          GameHUD.playSfx('error');
        }

        rm.phase = 'error_pause';
        rm.phaseTimer = 0;

        DialogueBox.open([
          {
            speaker: 'Irecê',
            portrait: 'portrait_irece',
            text: 'Que pena... você errou dessa vez... mas não se preocupe, pode tentar de novo!'
          }
        ], () => {
          if (this.riverMelody && this.phase === 'river_melody_game') {
            this.setupRiverMelodyRound(rm.roundIndex);
          }
        });
        return false;
      }
    },
    updateRiverMelodyGame(dt) {
      const rm = this.riverMelody;
      if (!rm || this.phase !== 'river_melody_game') return;

      const targetSeq = rm.masterSequence.slice(0, rm.roundIndex + 1);
      const noteDuration = rm.calmMode ? 0.9 : 0.6;

      for (const c of rm.crystals) {
        if (c.shakeTimer > 0) c.shakeTimer = Math.max(0, c.shakeTimer - dt);
        if (rm.phase === 'demo') {
          // Enquanto os cristais estiverem tocando na demonstração, eles ficam flutuando
          // criando a ordem que deve ser tocada
          if (c.floating) {
            c.liftY = 14;
          } else {
            c.liftY = 0;
          }
        } else {
          // Após a demonstração e durante a entrada do jogador, eles descem suavemente
          if (c.liftY > 0) {
            c.liftY = Math.max(0, c.liftY - dt * 24);
            if (c.liftY <= 0) {
              c.glowing = false;
              c.orderStep = null;
            }
          }
        }
      }

      if (rm.phase === 'demo') {
        rm.demoTimer -= dt;
        if (rm.demoTimer <= 0) {
          if (rm.demoIndex < targetSeq.length) {
            const noteIdx = targetSeq[rm.demoIndex];
            const crystal = rm.crystals[noteIdx];
            crystal.floating = true;
            crystal.liftY = 14;
            crystal.orderStep = rm.demoIndex + 1;
            crystal.glowing = true;
            this.spawnShatter(crystal.x, crystal.baseY - 14, crystal.type, 3);
            if (global.CrystalAudio?.playRiverNote) {
              global.CrystalAudio.playRiverNote(noteIdx);
            } else {
              GameHUD.playSfx('click');
            }
            rm.demoIndex++;
            rm.demoTimer = noteDuration;
          } else {
            // Demonstração concluída: "e após isso eles descem"
            for (const c of rm.crystals) {
              c.floating = false;
            }
            rm.phase = 'player_input';
            rm.playerIndex = 0;
            rm.inputIdleTimer = 0;
          }
        }
      } else if (rm.phase === 'player_input') {
        rm.inputIdleTimer = (rm.inputIdleTimer || 0) + dt;
      } else {
        rm.inputIdleTimer = 0;
      }
    },
    drawRiverMelodyGame(ctx, tq) {
      const rm = this.riverMelody;
      if (!rm) return;
      const isSanctuary = this.worldKey === 'sanctuary';

      // Cabeçalho compacto à esquerda, sem sobrepor o botão Modo Calmo nem o cristal gigante central (x=142..210)
      const titleRect = { x: 6, y: 24, w: 132, h: 14 };
      drawParchmentBox(ctx, titleRect.x, titleRect.y, titleRect.w, titleRect.h);
      let melLabel = `Sinfonia das Águas - Melodia ${rm.roundIndex + 1}/5`;
      if (rm.finalMaxRound !== undefined) {
        const startR = rm.finalStartRound ?? 1;
        const dispRound = Math.max(1, rm.roundIndex - startR + 1);
        const dispTotal = Math.max(1, rm.finalMaxRound - startR + 1);
        melLabel = `Sinfonia das Águas - Melodia ${dispRound}/${dispTotal}`;
      }
      drawPixelTextCentered(
        ctx,
        melLabel,
        titleRect.x + titleRect.w / 2,
        titleRect.y + 3,
        '#ffffff',
        '#000000',
        titleRect.w - 8,
        7
      );

      // Botão Modo Calmo compacto logo abaixo do título à esquerda (x=6..94, y=40..52)
      const cb = this.riverCalmBtnRect || { x: 6, y: 40, w: 88, h: 12 };
      ctx.fillStyle = '#2c221e';
      ctx.fillRect(cb.x - 1, cb.y - 1, cb.w + 2, cb.h + 2);
      ctx.fillStyle = rm.calmMode ? '#1e40af' : '#234e52';
      ctx.fillRect(cb.x, cb.y, cb.w, cb.h);
      ctx.fillStyle = '#57d1de';
      ctx.fillRect(cb.x, cb.y, cb.w, 1);
      drawPixelTextCentered(
        ctx,
        rm.calmMode ? 'Modo Calmo: ON' : 'Modo Calmo: OFF',
        cb.x + cb.w / 2,
        cb.y + 2,
        '#d9fffb',
        '#082f49',
        cb.w - 4,
        7
      );

      // Selo GOD MODE compacto (no Santuário fica à esquerda da Porta Ancestral para não cobrir os encaixes)
      if (GameHUD.godMode) {
        const gm = isSanctuary
          ? { x: 150, y: 24, w: 58, h: 12 }
          : { x: 256, y: 24, w: 58, h: 12 };
        ctx.fillStyle = 'rgba(24, 14, 42, 0.88)';
        ctx.fillRect(gm.x, gm.y, gm.w, gm.h);
        ctx.fillStyle = '#ffea31';
        ctx.fillRect(gm.x, gm.y, gm.w, 1);
        ctx.fillRect(gm.x, gm.y + gm.h - 1, gm.w, 1);
        ctx.fillRect(gm.x, gm.y, 1, gm.h);
        ctx.fillRect(gm.x + gm.w - 1, gm.y, 1, gm.h);
        drawPixelTextCentered(ctx, 'GOD MODE', gm.x + gm.w / 2, gm.y + 2, '#ffea31', '#000000', gm.w - 4, 7);
      }

      const targetSeq = rm.masterSequence.slice(0, rm.roundIndex + 1);
      const expectedNote = rm.phase === 'player_input' ? targetSeq[rm.playerIndex] : -1;

      for (let i = 0; i < rm.crystals.length; i++) {
        const c = rm.crystals[i];
        const shakeX = c.shakeTimer > 0 ? (Math.sin(tq * 40) * 4) : 0;
        const cx = R(c.x + shakeX), cy = R(c.baseY - (c.liftY || 0));

        const wave = Math.sin(tq * 3 + i) * 1.5;
        ctx.fillStyle = 'rgba(87, 209, 222, 0.35)';
        ctx.fillRect(cx - 10, c.baseY + 12 + wave, 20, 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(cx - 5, c.baseY + 12 + wave, 10, 1);

        if (rm.calmMode && i === expectedNote) {
          ctx.fillStyle = '#57d1de';
          ctx.fillRect(cx - 8, c.baseY + 15, 16, 2);
          P1(ctx, cx, c.baseY + 14, '#ffffff');
        }

        if (c.glowing) {
          drawRing(ctx, cx, cy, 18, '#ffffff');
          drawRing(ctx, cx, cy, 22, '#57d1de');
          drawStar(ctx, cx, cy - 14, 3, '#ffffff', '#57d1de');
        }

        const sprKey = `${c.type}_pure`;
        const spr = GEM_SPRITES[sprKey] || GEM_SPRITES.aqua_pure;
        const gw = spr.width * 0.5, gh = spr.height * 0.5;
        ctx.drawImage(spr, RH(cx - gw / 2), RH(cy - gh / 2), gw, gh);

        drawStar(ctx, cx, cy - 8, 2, '#ffffff', '#d9fffb');

        // Distintivo da ordem enquanto flutuam na melodia: "criando a ordem que deve ser tocado"
        if (c.orderStep && (c.floating || c.liftY > 4)) {
          const bx = cx, by = cy - 16;
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(bx - 5, by - 5, 10, 10);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(bx - 4, by - 4, 8, 8);
          drawPixelChar(ctx, String(c.orderStep), bx - 2, by - 3, '#1e1b4b');
        }
      }

      if (rm.phase === 'demo') {
        const db = isSanctuary ? { x: 44, y: 150, w: 186, cx: 137, ty: 154 } : { x: 64, y: 134, w: 192, cx: 160, ty: 138 };
        drawParchmentBox(ctx, db.x, db.y, db.w, 15);
        const demoLabel = (rm.demoIndex === 0 && rm.demoTimer > 0)
          ? 'Observe o cristal de referência...'
          : 'Ouça com atenção a melodia...';
        drawPixelTextCentered(ctx, demoLabel, db.cx, db.ty, '#ffea31', '#000000', db.w - 8, 8);
      } else if (rm.phase === 'player_input' && (rm.inputIdleTimer || 0) >= 4.5) {
        const idleElapsed = (rm.inputIdleTimer || 0) - 4.5;
        const hintAlpha = clamp(idleElapsed / 0.6, 0, 1);

        // Aviso suave apenas após inatividade prolongada (>= 4.5s)
        ctx.save();
        ctx.globalAlpha = hintAlpha;
        const hb = isSanctuary ? { x: 50, y: 150, w: 174, cx: 137, ty: 154 } : { x: 74, y: 134, w: 172, cx: 160, ty: 138 };
        drawParchmentBox(ctx, hb.x, hb.y, hb.w, 15);
        drawPixelTextCentered(ctx, 'Toque os cristais na ordem!', hb.cx, hb.ty, '#ffea31', '#000000', hb.w - 8, 8);
        ctx.restore();

        // Se o atraso acontecer no primeiro cristal da sequência, anima a mãozinha clicando sobre o cristal correto
        if (rm.playerIndex === 0 && expectedNote >= 0 && rm.crystals[expectedNote] && typeof E.drawGhostHandHint === 'function') {
          const targetCrystal = rm.crystals[expectedNote];
          E.drawGhostHandHint(ctx, {
            kind: 'tap',
            fromX: targetCrystal.x,
            fromY: targetCrystal.baseY - (targetCrystal.liftY || 0),
            toX: targetCrystal.x,
            toY: targetCrystal.baseY - (targetCrystal.liftY || 0),
            t: idleElapsed,
            duration: 1.4,
            loop: true,
            alpha: hintAlpha * 0.88
          }, tq);
        }
      }
    },
    finishRiverMelodyVictory() {
      if (this.runStageHookUntilHandled('onStageWin', 'river_melody').handled) return;
      global.CrystalAudio?.setBgmDucking?.(false);
      const spec = this.getSpec();
      const syncInfo = spec.nodeSyncByLevel[this.currentLevel];
      if (syncInfo) {
        global.CrystalApp?.syncProgress?.(syncInfo.ids, syncInfo.next);
      }
      this.obstacleDecay = 1;
      this.giantCrystalBroken = true;
      this.waveActive = true;
      this.waveRadius = 300;
      this.phase = 'post_musical_dlg';
      this.phaseTime = 0;
      this.protag.x = 68;
      this.protag.state = 'idle';
      this.ordemCompanion.x = 96;
      this.ordemCompanion.state = 'idle';
      this.guardianActor.visible = true;
      this.guardianActor.x = 152;
      this.guardianActor.y = 142;
      this.guardianActor.state = 'idle';
      this.guardianActor.flipX = true;

      DialogueBox.sockets.river = true;
      const lines = (spec.postDialogues && spec.postDialogues[5]) || [];
      DialogueBox.open(lines, () => {
        this.phase = 'world_celebrate_complete';
        this.phaseTime = 0;
        this.protag.state = 'celebrate';
        this.ordemCompanion.state = 'celebrate';
        this.guardianActor.state = 'celebrate';
        VictoryChoreography?.resetAudioState?.(this);
      });
    },
    // ==========================================================================
    // MINIGAME DA FASE 5 DA FLORESTA: CORTE CRISTALINO ('FRUIT NINJA' EM 4 ETAPAS)
    // ==========================================================================
    startForestNinjaGame() {
      const assistEl = typeof document !== 'undefined' ? document.getElementById('assistToggle') : null;
      const calmDefault = Boolean(assistEl?.checked || global.CrystalApp?.state?.settings?.assist);

      this.forestNinja = {
        phase: 'vignette',
        vignetteCard: 1, // 1: Vídeo explicativo, 2: Treino livre
        vignettePracticeTime: 0,
        calmMode: calmDefault,

        currentStage: 1, // 1 a 4
        totalStages: 4,
        stageDuration: 20.0, // 20 segundos por etapa
        stageTimeRemaining: 20.0,

        strikes: 0,
        maxStrikes: 3,

        score: 0,
        pureCuts: 0,
        stagePureCuts: 0,
        stageTargetPureCuts: 3,
        stageRetries: 0,
        streak: 0,
        maxStreak: 0,
        streakGlowTimer: 0,
        maxCombo: 0,
        comboMultiplier: 1,
        lastCombo: 0,
        comboTimer: 0,
        comboVisualRings: [],
        comboSparkles: [],

        spawnTimer: 0.8,

        flyingCrystals: [],
        halvedCrystals: [],
        bladeTrail: [],

        isSlicing: false,
        lastStrokeX: 0,
        lastStrokeY: 0,
        strokePureCuts: 0,
        strokeCrystals: [],

        activeComboBanner: null, // { text, x, y, scale, alpha, timer, duration, color }
        floatingBanner: null,    // { text, x, y, color, timer }
        shakeTimer: 0,

        // Treino do Card 2
        practiceCrystals: [],
        practiceHalves: [],
        practiceTrail: [],
        practiceSpawnTimer: 0.6,
        practiceBanner: null,
        practiceStrokeCuts: 0,
        practiceStrokeCrystals: [],
        practicePureCuts: 0,
        practiceCompleted: false
      };

      GameHUD.recordTutorialViewed?.('FOREST_SLICING_NINJA');

      if (typeof window !== 'undefined') {
        window.ForestCrystalNinja = this.forestNinja;
      }

      this.pieces = [
        { id: 'fo5_ninja_target_emerald', type: 'emerald', value: 2, shadow: false, x: 120, y: 104 },
        { id: 'fo5_ninja_target_quartz', type: 'white', value: 2, shadow: false, x: 196, y: 104 }
      ];

      this.phase = 'forest_ninja_vignette';
      this.phaseTime = 0;
      this.playSpecialBgm();
    },
    getForestNinjaStageTarget(stageNum) {
      const fn = this.forestNinja;
      if (fn && Number.isFinite(fn.targetPureCuts) && fn.targetPureCuts > 0) {
        return fn.targetPureCuts;
      }
      const st = clamp(stageNum ?? (fn?.currentStage || 1), 1, 4);
      const targets = { 1: 3, 2: 4, 3: 5, 4: 6 };
      return targets[st] || 4;
    },
    startForestNinjaStage(stageNum) {
      this.playSpecialBgm();
      const fn = this.forestNinja;
      if (!fn) return;
      fn.currentStage = clamp(stageNum, 1, 4);
      this.currentStep = fn.currentStage;
      this.totalSteps = fn.totalStages;
      fn.stageTimeRemaining = fn.stageDuration;
      fn.stagePureCuts = 0;
      fn.stageTargetPureCuts = this.getForestNinjaStageTarget(fn.currentStage);
      fn.strikes = 0;
      fn.flyingCrystals = [];
      fn.halvedCrystals = [];
      fn.bladeTrail = [];
      fn.isSlicing = false;
      fn.strokePureCuts = 0;
      fn.strokeCrystals = [];
      fn.activeComboBanner = null;
      fn.spawnTimer = 0.6;
      this.phase = 'forest_ninja_game';

      const stageTitles = {
        1: 'ETAPA 1: CORTE CRISTALINO',
        2: 'ETAPA 2: CRISTAIS SOMBRIOS!',
        3: 'ETAPA 3: SOMBRAS EM ENXAME',
        4: 'ETAPA 4: O CLÍMAX DA MATA!'
      };
      const stageColors = {
        1: '#2ecc71',
        2: '#e74c3c',
        3: '#9b59b6',
        4: '#f39c12'
      };
      fn.floatingBanner = {
        text: stageTitles[fn.currentStage] || 'NOVA ETAPA!',
        color: stageColors[fn.currentStage] || '#ffffff',
        x: 160,
        y: 150,
        timer: 2.2
      };
      GameHUD.playSfx('start');
    },
    retryForestNinjaStage() {
      const fn = this.forestNinja;
      if (!fn) return;
      const targetCuts = this.getForestNinjaStageTarget(fn.currentStage);
      fn.stageRetries = (fn.stageRetries || 0) + 1;
      fn.strikes = 0;
      fn.streak = 0;
      fn.streakGlowTimer = 0;
      fn.stagePureCuts = 0;
      if (this.worldKey === 'sanctuary') {
        fn.pureCuts = 0;
      }
      fn.stageTargetPureCuts = targetCuts;
      fn.stageTimeRemaining = fn.stageDuration;
      fn.flyingCrystals = [];
      fn.halvedCrystals = [];
      fn.bladeTrail = [];
      fn.isSlicing = false;
      fn.strokePureCuts = 0;
      fn.strokeCrystals = [];
      fn.activeComboBanner = null;
      fn.spawnTimer = 0.6;
      fn.floatingBanner = {
        text: `Quase lá! Corte ${targetCuts} puros e tente de novo!`,
        color: '#fbbf24',
        x: this.worldKey === 'sanctuary' ? 123 : 160,
        y: 150,
        timer: 2.6
      };
      this.clearTrembleStates?.();
      GameHUD.playSfx('click');
    },
    restartForestNinjaStage() {
      const fn = this.forestNinja;
      if (!fn) return;
      fn.strikes = 0;
      fn.streak = 0;
      fn.streakGlowTimer = 0;
      fn.stageTimeRemaining = fn.stageDuration;
      fn.flyingCrystals = [];
      fn.halvedCrystals = [];
      fn.bladeTrail = [];
      fn.strokePureCuts = 0;
      fn.strokeCrystals = [];
      fn.activeComboBanner = null;
      fn.bladeTrail = [];
      fn.isSlicing = false;
      fn.strokePureCuts = 0;
      fn.activeComboBanner = null;
      fn.floatingBanner = {
        text: `3 Sombras cortadas! Reiniciando Etapa ${fn.currentStage}...`,
        color: '#e74c3c',
        x: 160,
        y: 150,
        timer: 2.6
      };
      this.clearTrembleStates?.();
      GameHUD.playSfx('error');
    },
    spawnForestNinjaWave(isPractice = false) {
      const fn = this.forestNinja;
      if (!fn) return;
      const g = 135; // px/s² gravidade
      const speedMult = fn.calmMode ? 0.88 : 1.0;

      const isSanctuary = this.worldKey === 'sanctuary' && !isPractice;
      const makeCrystal = (isShadow, preferredType = null) => {
        const types = ['emerald', 'white', 'citrine', 'aqua', 'rose'];
        const type = isShadow ? 'shadow_bomb' : (preferredType || types[Math.floor(Math.random() * types.length)]);
        const startX = isSanctuary
          ? R(54 + Math.random() * 164)
          : R(55 + Math.random() * 210);
        const startY = 186; // Começa imediatamente abaixo da tela (180px)

        // Vértice do salto rigorosamente abaixo da barra do desafio para nunca cruzar o topo
        const targetApexY = isSanctuary
          ? R(46 + Math.random() * 24)
          : R(32 + Math.random() * 32);
        const deltaH = startY - targetApexY; // 116 a 154 px
        const vy = -Math.sqrt(2 * g * deltaH) * speedMult;

        // Velocidade horizontal direcionada suavemente ao centro da arena
        let vx = 0;
        if (isSanctuary) {
          if (startX < 105) {
            vx = (12 + Math.random() * 22) * speedMult;
          } else if (startX > 170) {
            vx = (-12 - Math.random() * 22) * speedMult;
          } else {
            vx = (-16 + Math.random() * 32) * speedMult;
          }
        } else if (startX < 120) {
          vx = (15 + Math.random() * 25) * speedMult;
        } else if (startX > 200) {
          vx = (-15 - Math.random() * 25) * speedMult;
        } else {
          vx = (-20 + Math.random() * 40) * speedMult;
        }

        return {
          id: 'c_' + Math.random().toString(36).slice(2, 8),
          type,
          shadow: Boolean(isShadow),
          x: startX,
          y: startY,
          vx,
          vy,
          rot: Math.random() * Math.PI * 2,
          vrot: (-2.5 + Math.random() * 5.0),
          radius: 13,
          value: isShadow ? 1 : (1 + Math.floor(Math.random() * 4)),
          sliced: false
        };
      };

      if (isPractice) {
        // Modo treino: lança 1 ou 2 cristais puros e ocasionalmente 1 sombra de teste inofensiva
        const count = 1 + (Math.random() < 0.65 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          fn.practiceCrystals.push(makeCrystal(false));
        }
        if (Math.random() < 0.28 && fn.practiceCrystals.length < 3) {
          fn.practiceCrystals.push(makeCrystal(true));
        }
        return;
      }

      // 4 Etapas do jogo oficial:
      const stage = fn.currentStage;
      if (stage === 1) {
        // Etapa 1: APENAS cristais puros (focada na mecânica normal de cortar e combos)
        const count = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) {
          fn.flyingCrystals.push(makeCrystal(false));
        }
      } else if (stage === 2) {
        // Etapa 2: Introduz cristais sombrios que não podem ser cortados até 3 vezes
        const pureCount = 2 + (Math.random() < 0.5 ? 1 : 0);
        for (let i = 0; i < pureCount; i++) {
          fn.flyingCrystals.push(makeCrystal(false));
        }
        fn.flyingCrystals.push(makeCrystal(true));
      } else if (stage === 3) {
        // Etapa 3: Adição de mais cristais sombrios a serem evitados durante os cortes
        const pureCount = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < pureCount; i++) {
          fn.flyingCrystals.push(makeCrystal(false));
        }
        const shadowCount = 1 + (Math.random() < 0.7 ? 1 : 0);
        for (let s = 0; s < shadowCount; s++) {
          fn.flyingCrystals.push(makeCrystal(true));
        }
      } else if (stage === 4) {
        // Etapa 4: Adição de mais cristais sombrios em trajetórias cruzadas densas
        const pureCount = 3 + (Math.random() < 0.5 ? 1 : 0);
        for (let i = 0; i < pureCount; i++) {
          fn.flyingCrystals.push(makeCrystal(false));
        }
        const shadowCount = 2 + (Math.random() < 0.4 ? 1 : 0);
        for (let s = 0; s < shadowCount; s++) {
          fn.flyingCrystals.push(makeCrystal(true));
        }
      }
    },
    sliceForestCrystal(crystal, isPractice = false) {
      const fn = this.forestNinja;
      if (!fn || crystal.sliced) return false;
      crystal.sliced = true;

      if (crystal.shadow) {
        // Cristais sombrios: NÃO podem ser cortados!
        if (isPractice) {
          this.spawnShatter(crystal.x, crystal.y, 'rock', 12);
          GameHUD.playSfx('error');
          fn.practiceBanner = {
            text: 'CUIDADO: Sombra evitada no treino!',
            color: '#e74c3c',
            timer: 1.5,
            x: 160,
            y: 70
          };
          return false;
        }

        fn.strikes++;
        fn.streak = 0;
        fn.streakGlowTimer = 0;
        fn.shakeTimer = 0.35;
        fn.stageTimeRemaining = Math.max(0, fn.stageTimeRemaining - 2.0);
        this.spawnShatter(crystal.x, crystal.y, 'rock', 14);
        if (global.CrystalAudio?.shadowStrike) {
          global.CrystalAudio.shadowStrike();
        } else {
          GameHUD.playSfx('error');
        }

        // Sem reset total da partida: apenas penaliza subtraindo 2 segundos do tempo restante!
        fn.floatingBanner = {
          text: 'CRISTAL SOMBRIO! -2s!',
          color: '#ff4d4d',
          x: 160,
          y: 150,
          timer: 1.6
        };
        return false;
      }

      // Cristais puros: cortáveis! Divide em duas metades com física de separação
      const halfList = isPractice ? fn.practiceHalves : fn.halvedCrystals;
      const sprType = crystal.type || 'emerald';

      halfList.push({
        x: crystal.x - 4,
        y: crystal.y,
        vx: crystal.vx - 32,
        vy: crystal.vy - 18,
        rot: crystal.rot,
        vrot: -5.5,
        type: sprType,
        side: 'left',
        alpha: 1.0
      });
      halfList.push({
        x: crystal.x + 4,
        y: crystal.y,
        vx: crystal.vx + 32,
        vy: crystal.vy - 18,
        rot: crystal.rot,
        vrot: 5.5,
        type: sprType,
        side: 'right',
        alpha: 1.0
      });

      this.spawnShatter(crystal.x, crystal.y, sprType === 'shadow_bomb' ? 'pure' : sprType, 8);
      if (global.CrystalAudio?.crystalSlice) {
        global.CrystalAudio.crystalSlice();
      } else {
        GameHUD.playSfx('reward');
      }

      if (isPractice) {
        fn.practicePureCuts = (fn.practicePureCuts || 0) + 1;
        const firstUnlock = !fn.practiceCompleted;
        fn.practiceCompleted = true;
        fn.practiceStrokeCuts = (fn.practiceStrokeCuts || 0) + 1;
        fn.practiceStrokeCrystals.push(crystal);
        if (fn.practiceStrokeCuts >= 2) {
          const comboTxt = `COMBO X${fn.practiceStrokeCuts}!`;
          fn.activeComboBanner = {
            text: comboTxt,
            x: crystal.x,
            y: crystal.y - 12,
            scale: 1.4,
            alpha: 1.0,
            timer: 1.3,
            count: fn.practiceStrokeCuts
          };
          if (global.CrystalAudio?.comboChime) global.CrystalAudio.comboChime(fn.practiceStrokeCuts);
        } else if (firstUnlock) {
          fn.practiceBanner = {
            text: '✓ Prática concluída! Desafio liberado!',
            color: '#4ade80',
            timer: 1.8
          };
        }
        return true;
      }

      fn.pureCuts++;
      fn.stagePureCuts = (fn.stagePureCuts || 0) + 1;
      fn.streak = (fn.streak || 0) + 1;
      fn.maxStreak = Math.max(fn.maxStreak || 0, fn.streak);
      fn.streakGlowTimer = 0.55;
      fn.score += 10;
      fn.strokePureCuts++;
      fn.strokeCrystals.push(crystal);

      // Mecânica de combo de Multi-Corte (em 1 único golpe: 2x, 3x, 4x, 5x+ sem limite artificial)
      if (fn.strokePureCuts >= 2) {
        const comboCount = fn.strokePureCuts;
        fn.score += comboCount * 10;
        fn.maxCombo = Math.max(fn.maxCombo, comboCount);
        fn.comboMultiplier = comboCount;
        fn.lastCombo = comboCount;
        fn.comboTimer = 2.4;

        const comboTxt = `COMBO X${comboCount}!`;
        const avgX = fn.strokeCrystals.reduce((acc, c) => acc + c.x, 0) / fn.strokeCrystals.length;
        const avgY = fn.strokeCrystals.reduce((acc, c) => acc + c.y, 0) / fn.strokeCrystals.length;

        const bannerColors = {
          2: { border: '#10b981', text: '#ffea31', star: '#fbbf24' },
          3: { border: '#34d399', text: '#67e8f9', star: '#38bdf8' },
          4: { border: '#a855f7', text: '#fde047', star: '#f43f5e' },
          5: { border: '#f472b6', text: '#ffffff', star: '#fde047' }
        };
        const colScheme = bannerColors[Math.min(comboCount, 5)] || bannerColors[2];

        fn.activeComboBanner = {
          text: comboTxt,
          x: clamp(avgX, 44, W - 44),
          y: clamp(avgY - 12, 46, H - 24),
          scale: 1.0,
          alpha: 1.0,
          timer: 1.3,
          count: comboCount,
          colors: colScheme
        };

        // Efeito visual chamativo: anéis de choque expansivos e partículas luminosas em tela
        fn.comboVisualRings = fn.comboVisualRings || [];
        fn.comboVisualRings.push({
          x: avgX,
          y: avgY,
          r: 6,
          maxR: 28 + Math.min(comboCount, 6) * 10,
          color: colScheme.border,
          alpha: 1.0
        });

        fn.comboSparkles = fn.comboSparkles || [];
        const numParticles = 6 + Math.min(comboCount, 6) * 4;
        for (let p = 0; p < numParticles; p++) {
          const ang = (p / numParticles) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
          const spd = 32 + Math.random() * 48;
          fn.comboSparkles.push({
            x: avgX,
            y: avgY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.6 + Math.random() * 0.35,
            maxLife: 0.95,
            color: p % 2 === 0 ? colScheme.text : colScheme.star
          });
        }

        // Tremor sutil e impactante de tela proporcional ao combo
        fn.shakeTimer = Math.min(0.42, 0.12 + comboCount * 0.05);

        if (global.CrystalAudio?.comboChime) {
          global.CrystalAudio.comboChime(comboCount);
        } else {
          GameHUD.playSfx('reward');
        }
      }
      return true;
    },
    updateForestNinjaGame(dt) {
      const fn = this.forestNinja;
      if (!fn) return;
      const g = 135;

      // 1. Vinheta (Demonstração no Card 1 ou Treino no Card 2)
      if (this.phase === 'forest_ninja_vignette') {
        if (fn.vignetteCard === 1) {
          fn.vignettePracticeTime += dt;
        } else if (fn.vignetteCard === 2) {
          fn.vignettePracticeTime += dt;
          fn.practiceSpawnTimer -= dt;
          if (fn.practiceSpawnTimer <= 0) {
            this.spawnForestNinjaWave(true);
            fn.practiceSpawnTimer = 1.6 + Math.random() * 0.8;
          }

          // Atualiza cristais do modo treino
          for (let i = fn.practiceCrystals.length - 1; i >= 0; i--) {
            const c = fn.practiceCrystals[i];
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.vy += g * dt;
            c.rot += c.vrot * dt;
            if (c.y > 195 && c.vy > 0) {
              fn.practiceCrystals.splice(i, 1);
            }
          }
          // Atualiza metades cortadas do treino
          for (let i = fn.practiceHalves.length - 1; i >= 0; i--) {
            const h = fn.practiceHalves[i];
            h.x += h.vx * dt;
            h.y += h.vy * dt;
            h.vy += g * 1.2 * dt;
            h.rot += h.vrot * dt;
            h.alpha -= dt * 0.5;
            if (h.y > 200 || h.alpha <= 0) {
              fn.practiceHalves.splice(i, 1);
            }
          }
          // Atualiza rastro de corte do treino
          const now = fn.vignettePracticeTime;
          fn.practiceTrail = fn.practiceTrail.filter((p) => now - p.time < 0.16);
          if (fn.activeComboBanner) {
            fn.activeComboBanner.timer -= dt;
            fn.activeComboBanner.y -= 12 * dt;
            if (fn.activeComboBanner.timer <= 0) fn.activeComboBanner = null;
          }
          if (fn.practiceBanner) {
            fn.practiceBanner.timer -= dt;
            if (fn.practiceBanner.timer <= 0) fn.practiceBanner = null;
          }
        }
        return;
      }

      // 2. Jogo ao vivo (Etapas 1..4)
      if (this.phase !== 'forest_ninja_game') return;

      if (fn.shakeTimer > 0) fn.shakeTimer = Math.max(0, fn.shakeTimer - dt);
      if (fn.streakGlowTimer > 0) fn.streakGlowTimer = Math.max(0, fn.streakGlowTimer - dt);

      // Temporizador do badge de combo no canto superior direito
      if (fn.comboTimer > 0) {
        fn.comboTimer -= dt;
        if (fn.comboTimer <= 0) {
          fn.comboMultiplier = 1;
        }
      }

      // Atualiza anéis e partículas de choque do combo
      if (fn.comboVisualRings && fn.comboVisualRings.length) {
        for (let i = fn.comboVisualRings.length - 1; i >= 0; i--) {
          const ring = fn.comboVisualRings[i];
          ring.r += 65 * dt;
          ring.alpha = Math.max(0, 1 - ring.r / ring.maxR);
          if (ring.r >= ring.maxR) fn.comboVisualRings.splice(i, 1);
        }
      }
      if (fn.comboSparkles && fn.comboSparkles.length) {
        for (let i = fn.comboSparkles.length - 1; i >= 0; i--) {
          const spk = fn.comboSparkles[i];
          spk.x += spk.vx * dt;
          spk.y += spk.vy * dt;
          spk.vy += 45 * dt;
          spk.life -= dt;
          if (spk.life <= 0) fn.comboSparkles.splice(i, 1);
        }
      }

      // Atualiza banner de combo
      if (fn.activeComboBanner) {
        fn.activeComboBanner.timer -= dt;
        fn.activeComboBanner.y -= 10 * dt;
        if (fn.activeComboBanner.timer <= 0) fn.activeComboBanner = null;
      }
      if (fn.floatingBanner) {
        fn.floatingBanner.timer -= dt;
        if (fn.floatingBanner.timer <= 0) fn.floatingBanner = null;
      }

      // Rastro de corte
      const curTime = typeof performance !== 'undefined' ? performance.now() / 1000 : 0;
      fn.bladeTrail = fn.bladeTrail.filter((pt) => curTime - pt.time < 0.18);

      // Contagem regressiva da etapa (20 segundos)
      fn.stageTimeRemaining -= dt;
      if (fn.stageTimeRemaining <= 0) {
        fn.stageTimeRemaining = 0;
        const targetCuts = this.getForestNinjaStageTarget(fn.currentStage);
        const achievedCuts = (this.worldKey === 'sanctuary' && fn.targetPureCuts > 0)
          ? (fn.pureCuts || 0)
          : (fn.stagePureCuts || 0);
        if (achievedCuts < targetCuts) {
          this.retryForestNinjaStage();
          return;
        }
        if (fn.currentStage < fn.totalStages) {
          GameHUD.playSfx('reward');
          this.startForestNinjaStage(fn.currentStage + 1);
        } else {
          this.finishForestNinjaVictory();
        }
        return;
      }

      // Spawner de ondas
      fn.spawnTimer -= dt;
      if (fn.spawnTimer <= 0) {
        this.spawnForestNinjaWave(false);
        const intervalBase = fn.currentStage === 1 ? 1.8 : (fn.currentStage === 2 ? 1.7 : 1.5);
        fn.spawnTimer = intervalBase + Math.random() * 0.7;
      }

      // Movimento dos cristais no ar com gravidade
      for (let i = fn.flyingCrystals.length - 1; i >= 0; i--) {
        const c = fn.flyingCrystals[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += g * dt;
        c.rot += c.vrot * dt;

        if (c.y > 195 && c.vy > 0) {
          // Deixar qualquer cristal puro cair sem cortar zera imediatamente o Combo de Sequência (Streak)
          if (!c.shadow && !c.sliced) {
            fn.streak = 0;
            fn.streakGlowTimer = 0;
          }
          fn.flyingCrystals.splice(i, 1);
        }
      }

      // Movimento das metades cortadas
      for (let i = fn.halvedCrystals.length - 1; i >= 0; i--) {
        const h = fn.halvedCrystals[i];
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.vy += g * 1.2 * dt;
        h.rot += h.vrot * dt;
        h.alpha -= dt * 0.55;
        if (h.y > 200 || h.alpha <= 0) {
          fn.halvedCrystals.splice(i, 1);
        }
      }
    },
    isForestNinjaPracticeUnlocked() {
      const fn = this.forestNinja;
      return Boolean(GameHUD.godMode || fn?.practiceCompleted || (fn?.practicePureCuts || 0) >= 1);
    },
    handleForestNinjaVignetteClick(x, y) {
      const fn = this.forestNinja;
      if (!fn || this.phase !== 'forest_ninja_vignette') return false;
      const cx = 24, cy = Math.max(24, E.SAFE_ZONES?.CONTENT_MIN_Y || 24), cw = 272, ch = 148;

      if (fn.vignetteCard === 1) {
        // Botão "Praticar Corte >" no Card 1
        const b = { x: cx + cw - 96, y: cy + ch - 18, w: 86, h: 14 };
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          GameHUD.playSfx('click');
          fn.vignetteCard = 2;
          fn.practiceCrystals = [];
          fn.practiceHalves = [];
          fn.practiceTrail = [];
          fn.practiceSpawnTimer = 0.4;
          return true;
        }
      } else if (fn.vignetteCard === 2) {
        // Botões do Card 2:
        // 1. "< Vídeo"
        const bBack = { x: cx + 10, y: cy + ch - 18, w: 72, h: 14 };
        if (x >= bBack.x && x <= bBack.x + bBack.w && y >= bBack.y && y <= bBack.y + bBack.h) {
          GameHUD.playSfx('click');
          fn.vignetteCard = 1;
          return true;
        }
        // 2. "↺ Recomeçar"
        const bReset = { x: cx + 86, y: cy + ch - 18, w: 76, h: 14 };
        if (x >= bReset.x && x <= bReset.x + bReset.w && y >= bReset.y && y <= bReset.y + bReset.h) {
          GameHUD.playSfx('click');
          fn.practiceCrystals = [];
          fn.practiceHalves = [];
          fn.practiceTrail = [];
          fn.practiceSpawnTimer = 0.4;
          return true;
        }
        // 3. "Iniciar Desafio! >" (bloqueado até fatiar pelo menos 1 cristal puro, exceto God Mode)
        const bStart = { x: cx + cw - 96, y: cy + ch - 18, w: 86, h: 14 };
        if (x >= bStart.x && x <= bStart.x + bStart.w && y >= bStart.y && y <= bStart.y + bStart.h) {
          if (!this.isForestNinjaPracticeUnlocked()) {
            GameHUD.playSfx('error');
            fn.practiceBanner = {
              text: 'Corte pelo menos 1 cristal puro para liberar!',
              color: '#fbbf24',
              timer: 1.6
            };
            return true;
          }
          this.startForestNinjaStage(1);
          return true;
        }

        // Toque na arena de treino (para cortar cristais)
        const arena = { x: cx + 12, y: cy + 31, w: cw - 24, h: 74 };
        if (x >= arena.x && x <= arena.x + arena.w && y >= arena.y && y <= arena.y + arena.h) {
          fn.isSlicing = true;
          fn.lastStrokeX = x;
          fn.lastStrokeY = y;
          fn.practiceStrokeCuts = 0;
          fn.practiceStrokeCrystals = [];
          const now = fn.vignettePracticeTime;
          fn.practiceTrail.push({ x, y, time: now });

          for (let i = fn.practiceCrystals.length - 1; i >= 0; i--) {
            const c = fn.practiceCrystals[i];
            if (Math.hypot(x - c.x, y - c.y) <= (c.radius + 6)) {
              this.sliceForestCrystal(c, true);
              fn.practiceCrystals.splice(i, 1);
            }
          }
          return true;
        }
      }
      return false;
    },
    handleForestNinjaPointerDown(x, y) {
      const fn = this.forestNinja;
      if (!fn || this.phase !== 'forest_ninja_game') return false;
      if (GameHUD.paused || GameHUD.settingsOpen || GameHUD.guideOpen) return false;
      if (y <= 20) return false;

      fn.isSlicing = true;
      fn.lastStrokeX = x;
      fn.lastStrokeY = y;
      fn.strokePureCuts = 0;
      fn.strokeCrystals = [];

      const curTime = typeof performance !== 'undefined' ? performance.now() / 1000 : 0;
      fn.bladeTrail.push({ x, y, time: curTime });

      // Verificação de clique direto (suporte acessível / Modo Toque Único)
      for (let i = fn.flyingCrystals.length - 1; i >= 0; i--) {
        const c = fn.flyingCrystals[i];
        if (Math.hypot(x - c.x, y - c.y) <= (c.radius + 6)) {
          this.sliceForestCrystal(c, false);
          fn.flyingCrystals.splice(i, 1);
        }
      }
      return true;
    },
    handleForestNinjaPointerMove(x, y, ev = null) {
      const fn = this.forestNinja;
      if (!fn) return;
      if (GameHUD.paused || GameHUD.settingsOpen || GameHUD.guideOpen) return;

      const isPractice = this.phase === 'forest_ninja_vignette' && fn.vignetteCard === 2;
      if (!isPractice && this.phase !== 'forest_ninja_game') return;

      // No mouse desktop, exige botão principal pressionado durante o deslize (nunca cortar em hover)
      if (ev) {
        const isMouseLike = ev.pointerType === 'mouse' || (!ev.pointerType && !ev.touches && typeof ev.buttons === 'number');
        if (isMouseLike && typeof ev.buttons === 'number' && (ev.buttons & 1) === 0) {
          if (fn.isSlicing) this.handleForestNinjaPointerUp();
          return;
        }
      }
      if (!fn.isSlicing) return;

      const curTime = isPractice ? fn.vignettePracticeTime : (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
      const trail = isPractice ? fn.practiceTrail : fn.bladeTrail;
      trail.push({ x, y, time: curTime });

      const x1 = fn.lastStrokeX;
      const y1 = fn.lastStrokeY;
      const x2 = x;
      const y2 = y;
      const crystals = isPractice ? fn.practiceCrystals : fn.flyingCrystals;

      const distToSeg = (px, py) => {
        const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
        if (l2 < 1) return Math.hypot(px - x1, py - y1);
        const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2));
        const qx = x1 + t * (x2 - x1);
        const qy = y1 + t * (y2 - y1);
        return Math.hypot(px - qx, py - qy);
      };

      for (let i = crystals.length - 1; i >= 0; i--) {
        const c = crystals[i];
        if (distToSeg(c.x, c.y) <= (c.radius + 6)) {
          this.sliceForestCrystal(c, isPractice);
          crystals.splice(i, 1);
        }
      }

      fn.lastStrokeX = x;
      fn.lastStrokeY = y;
    },
    handleForestNinjaPointerUp() {
      const fn = this.forestNinja;
      if (!fn) return;
      fn.isSlicing = false;
      fn.strokePureCuts = 0;
      fn.strokeCrystals = [];
      fn.practiceStrokeCuts = 0;
      fn.practiceStrokeCrystals = [];
    },
    handleForestNinjaKeyboardSlash() {
      const fn = this.forestNinja;
      if (!fn) return;
      const isPractice = this.phase === 'forest_ninja_vignette' && fn.vignetteCard === 2;
      const crystals = isPractice ? fn.practiceCrystals : fn.flyingCrystals;
      if (!crystals.length) return;

      // Corta até 2 cristais puros no ar com golpe de espada cristalina
      const pures = crystals.filter((c) => !c.shadow && c.y < 160);
      const targets = pures.slice(0, 2);
      if (targets.length) {
        fn.isSlicing = true;
        fn.strokePureCuts = 0;
        fn.strokeCrystals = [];
        targets.forEach((c) => {
          const idx = crystals.indexOf(c);
          if (idx !== -1) {
            this.sliceForestCrystal(c, isPractice);
            crystals.splice(idx, 1);
          }
        });
        fn.isSlicing = false;
      }
    },
    finishForestNinjaVictory() {
      if (this.runStageHookUntilHandled('onStageWin', 'forest_ninja').handled) return;
      const spec = this.getSpec();
      const syncInfo = spec.nodeSyncByLevel[this.currentLevel];
      if (syncInfo) {
        global.CrystalApp?.syncProgress?.(syncInfo.ids, syncInfo.next);
      }
      this.obstacleDecay = 1;
      this.giantCrystalBroken = true;
      this.waveActive = true;
      this.waveRadius = 300;
      this.phase = 'post_musical_dlg';
      this.phaseTime = 0;
      this.protag.x = 68;
      this.protag.state = 'idle';
      this.ordemCompanion.x = 96;
      this.ordemCompanion.state = 'idle';
      this.guardianActor.visible = true;
      this.guardianActor.x = 152;
      this.guardianActor.y = 142;
      this.guardianActor.state = 'idle';
      this.guardianActor.flipX = true;

      DialogueBox.sockets.forest = true;
      const lines = (spec.postDialogues && spec.postDialogues[5]) || [];
      DialogueBox.open(lines, () => {
        this.phase = 'world_celebrate_complete';
        this.phaseTime = 0;
        this.protag.state = 'celebrate';
        this.ordemCompanion.state = 'celebrate';
        this.guardianActor.state = 'celebrate';
        VictoryChoreography?.resetAudioState?.(this);
      });
    },
    drawForestNinjaGame(ctx, tq) {
      const fn = this.forestNinja;
      if (!fn) return;

      if (this.phase === 'forest_ninja_vignette') {
        this.drawForestNinjaVignette(ctx, tq);
        return;
      }

      ctx.save();
      if (fn.shakeTimer > 0) {
        const sMag = fn.shakeTimer * 7;
        ctx.translate(RH((Math.sin(tq * 50) * sMag)), RH((Math.cos(tq * 50) * sMag)));
      }

      // 1. Cristais inteiros arremessados no ar
      for (const c of fn.flyingCrystals) {
        ctx.save();
        ctx.translate(RH(c.x), RH(c.y));
        ctx.rotate(c.rot);

        if (c.shadow) {
          // Cristal Sombrio (obsidiana com aura violeta sinistra e centelhas)
          drawRing(ctx, 0, 0, 15, '#7c3aed');
          const spr = GEM_SPRITES.shadow_bomb || GEM_SPRITES.white_shadow;
          const gw = spr.width * 0.5, gh = spr.height * 0.5;
          ctx.drawImage(spr, RH(-gw / 2), RH(-gh / 2), gw, gh);
          drawStar(ctx, 0, -8, 2, '#c084fc', '#4c1d95');
        } else {
          // Cristal Puro (brilhante com facetas e pips de energia)
          const sprKey = (c.type === 'emerald' ? 'emerald_core' : `${c.type}_pure`);
          const spr = GEM_SPRITES[sprKey] || GEM_SPRITES.emerald_core;
          const gw = spr.width * 0.5, gh = spr.height * 0.5;
          ctx.drawImage(spr, RH(-gw / 2), RH(-gh / 2), gw, gh);

          // Pips luminosos orbitando
          const pCol = c.type === 'emerald' ? '#8ed46a' : (c.type === 'citrine' ? '#fde047' : '#a5f3fc');
          for (let p = 0; p < c.value; p++) {
            const ang = (p / c.value) * Math.PI * 2;
            P1(ctx, RH(Math.cos(ang) * 9), RH(Math.sin(ang) * 9), pCol);
          }
          drawStar(ctx, 0, -6, 2, '#ffffff', pCol);
        }
        ctx.restore();
      }

      // 2. Metades de cristais cortados (efeito de divisão limpa do corte)
      for (const h of fn.halvedCrystals) {
        ctx.save();
        ctx.globalAlpha = clamp(h.alpha, 0, 1);
        ctx.translate(RH(h.x), RH(h.y));
        ctx.rotate(h.rot);

        const sprKey = (h.type === 'emerald' ? 'emerald_core' : `${h.type}_pure`);
        const spr = GEM_SPRITES[sprKey] || GEM_SPRITES.emerald_core;
        const gw = spr.width * 0.5, gh = spr.height * 0.5;
        const halfSprW = spr.width * 0.5;

        if (h.side === 'left') {
          ctx.drawImage(spr, 0, 0, halfSprW, spr.height, RH(-gw / 2), RH(-gh / 2), gw * 0.5, gh);
        } else {
          ctx.drawImage(spr, halfSprW, 0, halfSprW, spr.height, 0, RH(-gh / 2), gw * 0.5, gh);
        }
        ctx.restore();
      }

      // 3. Rastro do corte ninja em True Pixel Art
      if (fn.bladeTrail.length >= 2) {
        ctx.save();
        for (let i = 0; i < fn.bladeTrail.length - 1; i++) {
          const p1 = fn.bladeTrail[i];
          const p2 = fn.bladeTrail[i + 1];
          // Núcleo brilhante
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(RH(p1.x), RH(p1.y));
          ctx.lineTo(RH(p2.x), RH(p2.y));
          ctx.stroke();

          // Centelhas ao longo da lâmina
          P1(ctx, RH(p2.x), RH(p2.y), '#6ef58c');
        }
        ctx.restore();
      }

      // Efeitos de impacto visual do combo (anéis de choque luminosos e partículas)
      if (fn.comboVisualRings && fn.comboVisualRings.length) {
        for (const ring of fn.comboVisualRings) {
          ctx.save();
          ctx.globalAlpha = clamp(ring.alpha, 0, 1);
          drawRing(ctx, ring.x, ring.y, R(ring.r), ring.color || '#fbbf24');
          ctx.restore();
        }
      }
      if (fn.comboSparkles && fn.comboSparkles.length) {
        for (const spk of fn.comboSparkles) {
          ctx.save();
          ctx.globalAlpha = clamp(spk.life / spk.maxLife, 0, 1);
          drawStar(ctx, spk.x, spk.y, 2, '#ffffff', spk.color || '#fde047');
          ctx.restore();
        }
      }

      ctx.restore();

      const isSanctuary = this.worldKey === 'sanctuary';

      // 4. Barra Superior do Desafio: Etapa / Tempo / Pontuação / Indicador de Combo (sem cruzar o Cristal Gigante x=142..210)
      const secLeft = Math.max(0, Math.ceil(fn.stageTimeRemaining));
      const timeCol = secLeft <= 4 ? '#ff4d4d' : '#ffea31';
      const timeFrac = clamp(fn.stageTimeRemaining / fn.stageDuration, 0, 1);

      if (isSanctuary) {
        const barBox = { x: 6, y: 24, w: 232, h: 16 };
        drawParchmentBox(ctx, barBox.x, barBox.y, barBox.w, barBox.h);
        const targetCuts = fn.targetPureCuts || 8;
        drawPixelText(ctx, `Cortes: ${fn.pureCuts}/${targetCuts}`, 11, barBox.y + 4, '#ffffff', '#000000', 58, 8);
        drawPixelTextCentered(ctx, `Tempo: ${secLeft}s`, 96, barBox.y + 4, timeCol, '#000000', 52, 8);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(74, barBox.y + 13, R(44 * timeFrac), 2);
        drawPixelText(ctx, `Pts: ${fn.score}`, 126, barBox.y + 4, '#92e8ff', '#000000', 46, 8);
        this.forestNinjaComboBadgeRect = { x: 178, y: barBox.y + 1, w: 56, h: 14 };
      } else {
        // Dois painéis laterais compactos ladeando o Cristal Gigante central (x=142..210 livre!)
        const leftBox = { x: 4, y: 24, w: 132, h: 16 };
        const rightBox = { x: 216, y: 24, w: 100, h: 16 };
        drawParchmentBox(ctx, leftBox.x, leftBox.y, leftBox.w, leftBox.h);
        drawParchmentBox(ctx, rightBox.x, rightBox.y, rightBox.w, rightBox.h);

        const targetCuts = this.getForestNinjaStageTarget(fn.currentStage);
        drawPixelText(ctx, `Etapa ${fn.currentStage}/4`, leftBox.x + 4, leftBox.y + 4, '#ffffff', '#000000', 42, 7);
        drawPixelText(ctx, `${fn.stagePureCuts || 0}/${targetCuts}`, leftBox.x + 44, leftBox.y + 4, (fn.stagePureCuts || 0) >= targetCuts ? '#4ade80' : '#fde047', '#000000', 26, 7);
        drawPixelTextCentered(ctx, `Tempo: ${secLeft}s`, leftBox.x + 99, leftBox.y + 4, timeCol, '#000000', 52, 7);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(leftBox.x + 74, leftBox.y + 13, R(50 * timeFrac), 2);

        drawPixelText(ctx, `Pts: ${fn.score}`, rightBox.x + 4, rightBox.y + 4, '#92e8ff', '#000000', 42, 7);
        this.forestNinjaComboBadgeRect = { x: rightBox.x + 46, y: rightBox.y + 1, w: 52, h: 14 };
      }
      const cbRect = this.forestNinjaComboBadgeRect;
      const streakVal = Math.max(0, Math.floor(fn.streak || 0));
      const pulseGlow = fn.streakGlowTimer > 0 && ((Math.floor(tq * 16) & 1) === 0);
      ctx.save();
      if (streakVal >= 1) {
        let bgCol = '#064e3b', borderCol = '#34d399', textCol = '#a7f3d0', starCount = 0;
        if (streakVal >= 20) {
          bgCol = '#581c87';
          borderCol = pulseGlow ? '#ffffff' : '#f0abfc';
          textCol = '#fef08a';
          starCount = 2;
        } else if (streakVal >= 10) {
          bgCol = '#164e63';
          borderCol = pulseGlow ? '#ffffff' : '#67e8f9';
          textCol = '#e0f2fe';
          starCount = 2;
        } else if (streakVal >= 5) {
          bgCol = '#854d0e';
          borderCol = pulseGlow ? '#ffffff' : '#fde047';
          textCol = '#fef9c3';
          starCount = 1;
        } else if (pulseGlow) {
          borderCol = '#a7f3d0';
        }
        ctx.fillStyle = bgCol;
        ctx.fillRect(cbRect.x - 1, cbRect.y - 1, cbRect.w + 2, cbRect.h + 2);
        ctx.fillStyle = borderCol;
        ctx.fillRect(cbRect.x, cbRect.y, cbRect.w, 1);
        ctx.fillRect(cbRect.x, cbRect.y + cbRect.h - 1, cbRect.w, 1);
        ctx.fillRect(cbRect.x, cbRect.y, 1, cbRect.h);
        ctx.fillRect(cbRect.x + cbRect.w - 1, cbRect.y, 1, cbRect.h);

        const streakLabel = `SEQ: ${streakVal}`;
        drawPixelTextCentered(ctx, streakLabel, cbRect.x + cbRect.w / 2, cbRect.y + 3, textCol, '#000000', cbRect.w - 6, 8);
        if (starCount >= 1) {
          drawStar(ctx, cbRect.x + 5, cbRect.y + 7, 2, '#ffffff', borderCol);
        }
        if (starCount >= 2) {
          drawStar(ctx, cbRect.x + cbRect.w - 5, cbRect.y + 7, 2, '#ffffff', borderCol);
        }
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(cbRect.x, cbRect.y, cbRect.w, cbRect.h);
        ctx.fillStyle = '#475569';
        ctx.fillRect(cbRect.x, cbRect.y, cbRect.w, 1);
        ctx.fillRect(cbRect.x, cbRect.y + cbRect.h - 1, cbRect.w, 1);
        ctx.fillRect(cbRect.x, cbRect.y, 1, cbRect.h);
        ctx.fillRect(cbRect.x + cbRect.w - 1, cbRect.y, 1, cbRect.h);
        drawPixelTextCentered(ctx, 'SEQ: 0', cbRect.x + cbRect.w / 2, cbRect.y + 3, '#94a3b8', '#000000', cbRect.w - 4, 8);
      }
      ctx.restore();

      // 5. Combo de Multi-Corte (em 1 golpe): texto flutuante limpo, compacto e SEM caixa opaca
      if (fn.activeComboBanner) {
        const cb = fn.activeComboBanner;
        const cxB = clamp(R(cb.x), 36, isSanctuary ? 204 : W - 36);
        const cyB = clamp(R(cb.y), 44, H - 18);
        ctx.save();
        ctx.globalAlpha = clamp(cb.timer / 0.35, 0, 1);

        const col = cb.colors || { border: '#10b981', text: '#ffea31', star: '#fbbf24' };
        // Apenas texto flutuante nítido com contorno preto e pequenas faíscas coloridas (sem fundo opaco)
        drawPixelTextCentered(ctx, cb.text, cxB, cyB - 3, col.text, '#000000', 80, 7);
        drawStar(ctx, cxB - 28, cyB, 2, '#ffffff', col.star);
        drawStar(ctx, cxB + 28, cyB, 2, '#ffffff', col.star);
        P1(ctx, cxB - 20, cyB - 4, col.border);
        P1(ctx, cxB + 20, cyB - 4, col.border);
        ctx.restore();
      }

      // 6. Banner flutuante de avisos de etapa / penalidade (-2s) posicionado fora do Cristal Gigante (y >= 82)
      if (fn.floatingBanner) {
        const fb = fn.floatingBanner;
        const fby = Math.max(82, fb.y);
        if (isSanctuary) {
          drawParchmentBox(ctx, 8, fby, 230, 18);
          drawPixelTextCentered(ctx, fb.text, 123, fby + 5, fb.color || '#ffea31', '#000000', 218, 8);
        } else {
          drawParchmentBox(ctx, 40, fby, 240, 18);
          drawPixelTextCentered(ctx, fb.text, 160, fby + 5, fb.color || '#ffea31', '#000000', 230, 9);
        }
      }
    },
    drawForestNinjaVignette(ctx, tq) {
      const fn = this.forestNinja;
      if (!fn) return;
      ctx.fillStyle = 'rgba(10, 14, 8, 0.72)';
      ctx.fillRect(0, 22, W, H - 22);
      TextOverlay?.dimLogicalRect?.(ctx, 0, 22, W, H - 22, 'rgba(10, 14, 8, 0.72)');

      const cx = 24, cy = Math.max(24, E.SAFE_ZONES?.CONTENT_MIN_Y || 24), cw = 272, ch = 148;
      drawParchmentBox(ctx, cx, cy, cw, ch, { headerH: 18, headerBg: '#213d28' });

      if (fn.vignetteCard === 1) {
        // CARD 1: VÍDEO EXPLICATIVO DA MECÂNICA
        drawPixelText(ctx, 'Corte Cristalino', cx + 10, cy + 6, '#ffea31', '#000000', 120, 9);
        drawPixelText(ctx, '1/2', cx + 10, cy + 6, '#ffffff', '#000000', cw - 20, 9, 'right');

        // Moldura do vídeo demonstrativo
        const prevBox = { x: cx + 12, y: cy + 22, w: cw - 24, h: 48 };
        ctx.fillStyle = '#112217';
        ctx.fillRect(prevBox.x, prevBox.y, prevBox.w, prevBox.h);
        ctx.fillStyle = '#3e7338';
        ctx.fillRect(prevBox.x, prevBox.y, prevBox.w, 1);
        ctx.fillRect(prevBox.x, prevBox.y + prevBox.h - 1, prevBox.w, 1);
        ctx.fillRect(prevBox.x, prevBox.y, 1, prevBox.h);
        ctx.fillRect(prevBox.x + prevBox.w - 1, prevBox.y, 1, prevBox.h);

        // Tag "▶ VÍDEO DEMO"
        ctx.fillStyle = '#166534';
        ctx.fillRect(prevBox.x + 4, prevBox.y + 4, 62, 9);
        drawPixelText(ctx, '▶ VÍDEO DEMO', prevBox.x + 6, prevBox.y + 5, '#ffffff', '#000000', 60, 7);

        // Animação contínua em loop demonstrando a mecânica de corte e combo
        const tLoop = (fn.vignettePracticeTime % 5.2) / 5.2;
        const midY = prevBox.y + prevBox.h / 2;

        if (tLoop < 0.45) {
          // Cristais subindo em parábola sob a gravidade
          const u = tLoop / 0.45;
          const arcY = R(midY + 12 - Math.sin(u * Math.PI) * 22);
          const sprE = GEM_SPRITES.emerald_core;
          const sprQ = GEM_SPRITES.white_pure;
          ctx.drawImage(sprE, prevBox.x + 85, arcY - 10, 17, 21);
          ctx.drawImage(sprQ, prevBox.x + 135, arcY - 8, 17, 21);
        } else if (tLoop < 0.58) {
          // Lâmina cortando ambos em um só golpe!
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(prevBox.x + 60, midY + 12);
          ctx.lineTo(prevBox.x + 175, midY - 14);
          ctx.stroke();
          drawStar(ctx, prevBox.x + 95, midY, 4, '#ffffff', '#6ef58c');
          drawStar(ctx, prevBox.x + 145, midY - 6, 4, '#ffffff', '#6ef58c');
        } else if (tLoop < 0.78) {
          // Metades se separando + COMBO X2!
          const sep = R((tLoop - 0.58) * 45);
          const sprE = GEM_SPRITES.emerald_core;
          const sprQ = GEM_SPRITES.white_pure;
          ctx.drawImage(sprE, 0, 0, 17, 42, prevBox.x + 80 - sep, midY - 5 + sep * 0.4, 8.5, 21);
          ctx.drawImage(sprE, 17, 0, 17, 42, prevBox.x + 92 + sep, midY - 5 + sep * 0.4, 8.5, 21);
          ctx.drawImage(sprQ, 0, 0, 17, 42, prevBox.x + 130 - sep, midY - 8 + sep * 0.4, 8.5, 21);
          ctx.drawImage(sprQ, 17, 0, 17, 42, prevBox.x + 142 + sep, midY - 8 + sep * 0.4, 8.5, 21);

          drawParchmentBox(ctx, prevBox.x + 80, prevBox.y + 6, 80, 14);
          drawPixelTextCentered(ctx, 'COMBO X2!', prevBox.x + 120, prevBox.y + 9, '#ffea31', '#000000', 70, 8);
        } else {
          // Cristal Sombrio sobe com aviso "NÃO CORTE A SOMBRA!"
          const u = (tLoop - 0.78) / 0.22;
          const arcY = R(midY + 12 - Math.sin(u * Math.PI) * 20);
          drawRing(ctx, prevBox.x + 120, arcY, 14, '#7c3aed');
          const sprS = GEM_SPRITES.shadow_bomb || GEM_SPRITES.white_shadow;
          ctx.drawImage(sprS, prevBox.x + 112, arcY - 10, 17, 21);
          drawPixelTextCentered(ctx, 'NÃO CORTE A SOMBRA! (-2s)', prevBox.x + 120, prevBox.y + 8, '#ff4d4d', '#000000', 148, 8);
        }

        // Pontos explicativos
        let ty = cy + 74;
        ty += drawPixelText(ctx, '• Arraste o dedo ou mouse para fatiar cristais no ar.', cx + 14, ty, '#ffea31', '#000000', cw - 28, 8) + 4;
        ty += drawPixelText(ctx, '• Corte 2, 3 ou 4 de vez: COMBO X2, X3, X4!', cx + 14, ty, '#ffea31', '#000000', cw - 28, 8) + 4;
        ty += drawPixelText(ctx, '• Cortar uma Sombra desconta apenas 2 segundos!', cx + 14, ty, '#ffea31', '#000000', cw - 28, 8) + 4;
        drawPixelText(ctx, '• Acumule pontos e supere as 4 etapas!', cx + 14, ty, '#ffea31', '#000000', cw - 28, 8);

        // Botão "Praticar Corte >"
        const b = { x: cx + cw - 96, y: cy + ch - 18, w: 86, h: 14 };
        ctx.fillStyle = '#142918';
        ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
        ctx.fillStyle = '#166534';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#86efac';
        ctx.fillRect(b.x, b.y, b.w, 1);
        ctx.fillRect(b.x, b.y + b.h - 1, b.w, 1);
        drawPixelTextCentered(ctx, 'Praticar Corte >', b.x + b.w / 2, b.y + 3, '#ffffff', '#000000', b.w - 4, 8);
      } else {
        // CARD 2: OPORTUNIDADE DE TESTAR / TREINO INTERATIVO DE CORTE
        const practiceDone = Boolean(fn.practiceCompleted || (fn.practicePureCuts || 0) >= 1);
        const isUnlocked = this.isForestNinjaPracticeUnlocked();
        const pulse = GameHUD.reducedMotion ? 0 : (Math.floor(tq * 4) & 1);

        drawPixelText(ctx, 'Treino de Corte', cx + 10, cy + 6, '#ffea31', '#000000', 120, 9);

        // Selo destacado "✋ PRÁTICA INTERATIVA" no cabeçalho direito
        const badge = { x: cx + cw - 118, y: cy + 3, w: 110, h: 12 };
        GameHUD.drawInteractivePracticeBadge(ctx, badge, practiceDone, tq);

        drawPixelText(ctx, 'Arraste na arena destacada para fatiar os cristais:', cx + 14, cy + 21, '#ffea31', '#000000', cw - 28, 8);

        // Arena interativa de teste com borda ativa pulsante
        const arena = { x: cx + 12, y: cy + 31, w: cw - 24, h: 74 };
        ctx.fillStyle = '#0f2015';
        ctx.fillRect(arena.x, arena.y, arena.w, arena.h);
        const arenaBorder = practiceDone
          ? (pulse ? '#86efac' : '#4ade80')
          : (pulse ? '#fbbf24' : '#38bdf8');
        ctx.fillStyle = arenaBorder;
        ctx.fillRect(arena.x, arena.y, arena.w, 1);
        ctx.fillRect(arena.x, arena.y + arena.h - 1, arena.w, 1);
        ctx.fillRect(arena.x, arena.y, 1, arena.h);
        ctx.fillRect(arena.x + arena.w - 1, arena.y, 1, arena.h);
        // Cantos reforçados
        ctx.fillStyle = practiceDone ? '#4ade80' : '#ffea31';
        ctx.fillRect(arena.x + 1, arena.y + 1, 5, 1);
        ctx.fillRect(arena.x + 1, arena.y + 1, 1, 5);
        ctx.fillRect(arena.x + arena.w - 6, arena.y + 1, 5, 1);
        ctx.fillRect(arena.x + arena.w - 2, arena.y + 1, 1, 5);
        ctx.fillRect(arena.x + 1, arena.y + arena.h - 2, 5, 1);
        ctx.fillRect(arena.x + 1, arena.y + arena.h - 6, 1, 5);
        ctx.fillRect(arena.x + arena.w - 6, arena.y + arena.h - 2, 5, 1);
        ctx.fillRect(arena.x + arena.w - 2, arena.y + arena.h - 6, 1, 5);

        if (!practiceDone && !fn.activeComboBanner && !fn.practiceBanner) {
          drawPixelTextCentered(ctx, 'DESLIZE AQUI PARA CORTAR!', 160, arena.y + 5, '#7dd3fc', '#000000', 180, 7);
        }

        // Recorta cristais, metades e rastro estritamente dentro da arena interativa
        ctx.save();
        if (typeof ctx.beginPath === 'function' && typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
          ctx.beginPath();
          ctx.rect(arena.x + 1, arena.y + 1, arena.w - 2, arena.h - 2);
          ctx.clip();
        }

        // Cristais de treino no ar
        for (const c of fn.practiceCrystals) {
          ctx.save();
          ctx.translate(RH(c.x), RH(c.y));
          ctx.rotate(c.rot);
          if (c.shadow) {
            drawRing(ctx, 0, 0, 14, '#7c3aed');
            const spr = GEM_SPRITES.shadow_bomb || GEM_SPRITES.white_shadow;
            ctx.drawImage(spr, RH(-spr.width * 0.25), RH(-spr.height * 0.25), spr.width * 0.5, spr.height * 0.5);
            drawPixelTextCentered(ctx, 'SOMBRA', 0, 10, '#f87171', null, 40, 6);
          } else {
            const sprKey = (c.type === 'emerald' ? 'emerald_core' : `${c.type}_pure`);
            const spr = GEM_SPRITES[sprKey] || GEM_SPRITES.emerald_core;
            ctx.drawImage(spr, RH(-spr.width * 0.25), RH(-spr.height * 0.25), spr.width * 0.5, spr.height * 0.5);
          }
          ctx.restore();
        }

        // Metades de treino cortadas
        for (const h of fn.practiceHalves) {
          ctx.save();
          ctx.globalAlpha = clamp(h.alpha, 0, 1);
          ctx.translate(RH(h.x), RH(h.y));
          ctx.rotate(h.rot);
          const sprKey = (h.type === 'emerald' ? 'emerald_core' : `${h.type}_pure`);
          const spr = GEM_SPRITES[sprKey] || GEM_SPRITES.emerald_core;
          const gw = spr.width * 0.5, gh = spr.height * 0.5;
          const halfSprW = spr.width * 0.5;
          if (h.side === 'left') {
            ctx.drawImage(spr, 0, 0, halfSprW, spr.height, RH(-gw / 2), RH(-gh / 2), gw * 0.5, gh);
          } else {
            ctx.drawImage(spr, halfSprW, 0, halfSprW, spr.height, 0, RH(-gh / 2), gw * 0.5, gh);
          }
          ctx.restore();
        }

        // Rastro de treino
        if (fn.practiceTrail.length >= 2) {
          ctx.save();
          for (let i = 0; i < fn.practiceTrail.length - 1; i++) {
            const p1 = fn.practiceTrail[i];
            const p2 = fn.practiceTrail[i + 1];
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(RH(p1.x), RH(p1.y));
            ctx.lineTo(RH(p2.x), RH(p2.y));
            ctx.stroke();
            P1(ctx, RH(p2.x), RH(p2.y), '#4ade80');
          }
          ctx.restore();
        }
        ctx.restore();

        // Aviso / Combo no treino (flutuante e sem caixa opaca)
        if (fn.activeComboBanner) {
          drawPixelTextCentered(ctx, fn.activeComboBanner.text, 160, arena.y + 8, '#ffea31', '#000000', 90, 7);
          drawStar(ctx, 132, arena.y + 11, 2, '#ffffff', '#fbbf24');
          drawStar(ctx, 188, arena.y + 11, 2, '#ffffff', '#fbbf24');
        } else if (fn.practiceBanner) {
          drawPixelTextCentered(ctx, fn.practiceBanner.text, 160, arena.y + 8, fn.practiceBanner.color, '#000000', 220, 8);
        }

        // Indicador de objetivo prático (SEM barra de timer!) logo abaixo da arena
        const ob = { x: cx + 12, y: cy + 109, w: cw - 24, h: 14 };
        ctx.fillStyle = '#0f1422';
        ctx.fillRect(ob.x - 1, ob.y - 1, ob.w + 2, ob.h + 2);
        ctx.fillStyle = practiceDone ? '#0e3422' : (GameHUD.godMode ? '#281845' : '#1f1c36');
        ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
        ctx.fillStyle = practiceDone ? '#4ade80' : (GameHUD.godMode ? '#ffea31' : (pulse ? '#fbbf24' : '#38bdf8'));
        ctx.fillRect(ob.x, ob.y, ob.w, 1);
        ctx.fillRect(ob.x, ob.y + ob.h - 1, ob.w, 1);
        ctx.fillRect(ob.x, ob.y, 1, ob.h);
        ctx.fillRect(ob.x + ob.w - 1, ob.y, 1, ob.h);
        const obText = practiceDone
          ? '✓ Prática concluída! Pode iniciar o desafio!'
          : (GameHUD.godMode ? '⚡ God Mode: liberado para iniciar' : 'Pratique 1×: corte 1 cristal puro para liberar');
        drawPixelTextCentered(
          ctx,
          obText,
          ob.x + ob.w / 2,
          ob.y + 3,
          practiceDone ? '#86efac' : (GameHUD.godMode ? '#ffea31' : '#ffe887'),
          '#000000',
          ob.w - 8,
          8
        );

        // Botões do Card 2:
        // 1. "< Vídeo"
        const bBack = { x: cx + 10, y: cy + ch - 18, w: 72, h: 14 };
        ctx.fillStyle = '#142918';
        ctx.fillRect(bBack.x - 1, bBack.y - 1, bBack.w + 2, bBack.h + 2);
        ctx.fillStyle = '#374151';
        ctx.fillRect(bBack.x, bBack.y, bBack.w, bBack.h);
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(bBack.x, bBack.y, bBack.w, 1);
        ctx.fillRect(bBack.x, bBack.y + bBack.h - 1, bBack.w, 1);
        drawPixelTextCentered(ctx, '< Vídeo', bBack.x + bBack.w / 2, bBack.y + 3, '#ffffff', '#1f2937', bBack.w - 4, 8);

        // 2. "↺ Recomeçar"
        const bReset = { x: cx + 86, y: cy + ch - 18, w: 76, h: 14 };
        ctx.fillStyle = '#142918';
        ctx.fillRect(bReset.x - 1, bReset.y - 1, bReset.w + 2, bReset.h + 2);
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(bReset.x, bReset.y, bReset.w, bReset.h);
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(bReset.x, bReset.y, bReset.w, 1);
        ctx.fillRect(bReset.x, bReset.y + bReset.h - 1, bReset.w, 1);
        drawPixelTextCentered(ctx, '↺ Recomeçar', bReset.x + bReset.w / 2, bReset.y + 3, '#ffffff', '#1e3a8a', bReset.w - 4, 8);

        // 3. "Iniciar Desafio! >" (bloqueado até fatiar 1 cristal puro, exceto God Mode)
        const bStart = { x: cx + cw - 96, y: cy + ch - 18, w: 86, h: 14 };
        if (!isUnlocked) {
          ctx.fillStyle = '#0f1422';
          ctx.fillRect(bStart.x - 1, bStart.y - 1, bStart.w + 2, bStart.h + 2);
          ctx.fillStyle = '#1b2334';
          ctx.fillRect(bStart.x, bStart.y, bStart.w, bStart.h);
          ctx.fillStyle = '#2d3b54';
          ctx.fillRect(bStart.x, bStart.y, bStart.w, 1);
          ctx.fillRect(bStart.x, bStart.y + bStart.h - 1, bStart.w, 1);
          drawPixelTextCentered(ctx, 'Iniciar Desafio! >', bStart.x + bStart.w / 2, bStart.y + 3, '#6b7d9b', '#000000', bStart.w - 4, 8);
        } else {
          ctx.fillStyle = '#142918';
          ctx.fillRect(bStart.x - 1, bStart.y - 1, bStart.w + 2, bStart.h + 2);
          ctx.fillStyle = '#15803d';
          ctx.fillRect(bStart.x, bStart.y, bStart.w, bStart.h);
          ctx.fillStyle = pulse ? '#fde047' : '#86efac';
          ctx.fillRect(bStart.x, bStart.y, bStart.w, 1);
          ctx.fillRect(bStart.x, bStart.y + bStart.h - 1, bStart.w, 1);
          drawPixelTextCentered(ctx, 'Iniciar Desafio! >', bStart.x + bStart.w / 2, bStart.y + 3, '#ffffff', '#142918', bStart.w - 4, 8);
        }
      }
    },
    // ==========================================================================
    // SHOW MUSICAL EM 2 PARTES + PÓS-DIÁLOGO + TRANSIÇÃO AO MAPA
    // ==========================================================================
    getRegularBgmSrc() {
      if (this.worldKey === 'forest') return 'assets/audio/musica-floresta-fases.mp3';
      if (this.worldKey === 'river') return 'assets/audio/musica-rio-fases.mp3';
      if (this.worldKey === 'caatinga') return 'assets/audio/musica-caatinga-fases.mp3';
      return null;
    },
    getSpecialBgmSrc() {
      if (this.worldKey === 'forest') return 'assets/audio/musica-floresta-especial.mp3';
      if (this.worldKey === 'river') return 'assets/audio/musica-rio-especial.mp3';
      if (this.worldKey === 'caatinga') return 'assets/audio/musica-caatinga-especial.mp3';
      return null;
    },
    playSpecialBgm() {
      const specSrc = this.getSpecialBgmSrc();
      if (!specSrc) return;
      try {
        this.stopRegularBgm();
        global.CrystalAudio?.stopAllMusic?.(this.musicAudio);
        global.CrystalMenuAudio?.pause?.();
        global.CaveChapter1?.stopMusicAudio?.();
        if (!this.musicAudio || this.musicAudio._src !== specSrc) {
          if (this.musicAudio) {
            try { this.musicAudio.pause(); } catch (_) {}
          }
          this.musicAudio = global.CrystalAudio?.acquireCachedAudio?.(specSrc) || new Audio(specSrc);
          this.musicAudio._src = specSrc;
          this.musicAudio.loop = true;
          this.musicAudio.preload = 'auto';
          global.CrystalAudio?.setupSeamlessLoop?.(this.musicAudio, { loopStart: 0.25, loopEndOffset: 0.48, fadeMs: 280 });
        }
        if (!this.musicAudio._seamlessLoopConfig) {
          global.CrystalAudio?.setupSeamlessLoop?.(this.musicAudio, { loopStart: 0.25, loopEndOffset: 0.48, fadeMs: 280 });
        }
        GameHUD.syncAudio();
        const rawMus = GameHUD.muted ? 0 : clamp(GameHUD.musicVol / 100, 0, 1);
        const duck = global.CrystalAudio?.getBgmDuckFactor?.() ?? 1;
        const effMus = rawMus * duck;
        this.musicAudio.muted = GameHUD.muted || rawMus <= 0;
        this.musicAudio._fadeTargetVol = effMus;
        if (this.musicAudio.paused) {
          if (global.CrystalAudio?.fadeInTrack) {
            global.CrystalAudio.fadeInTrack(this.musicAudio, effMus, 450, 0.25);
          } else {
            this.musicAudio.volume = effMus;
          }
          if (!GameHUD.muted && rawMus > 0) {
            this.musicAudio.play().catch(() => {});
          }
        } else if (!this.musicAudio._fadingIn && !this.musicAudio._loopFadingOut) {
          this.musicAudio.volume = effMus;
        }
      } catch (_) {}
    },
    stopRegularBgm() {
      if (this.regularAudio) {
        try { this.regularAudio.pause(); } catch (_) {}
      }
    },
    startMusicalShow() {
      this.stopRegularBgm();
      const spec = this.getSpec();
      this.phase = this.worldKey === 'sanctuary' ? 'musical_part2_bright' : 'musical_part1_shadows';
      this.phaseTime = 0;
      this.musicalTime = this.worldKey === 'sanctuary' ? 24.0 : 0;
      this.cloudPopTime = -1;

      this.protag.x = 34;
      this.protag.y = 142;
      this.protag.state = 'idle';
      this.ordemCompanion.visible = true;
      this.ordemCompanion.x = 62;
      this.ordemCompanion.y = 142;
      this.ordemCompanion.state = 'idle';

      this.guardianActor.visible = this.worldKey !== 'sanctuary';
      this.guardianActor.x = 168;
      this.guardianActor.y = 40;
      this.guardianActor.state = 'back_silhouette';
      this.guardianActor.flipX = false;

      if (this.worldKey === 'sanctuary') {
        this.waveOrigin = { x: 248, y: 84 };
        this.waveActive = true;
        this.waveRadius = 400;
      }

      this.playSpecialBgm();
      if (this.musicAudio) this.musicAudio.currentTime = 0;
    },
    finishMusicalShow() {
      this.stopMusicAudio();
      const spec = this.getSpec();
      if (spec.socketKey) {
        DialogueBox.sockets[spec.socketKey] = true;
      }
      const syncInfo = spec.nodeSyncByLevel[this.currentLevel];
      if (syncInfo) {
        global.CrystalApp?.syncProgress?.(syncInfo.ids, syncInfo.next);
      }

      this.waveOrigin = { x: 160, y: 90 };
      this.waveActive = true;
      this.waveRadius = 400;
      this.obstacleDecay = 1;
      this.gateOpenRatio = 1;

      this.phase = 'post_musical_dlg';
      this.phaseTime = 0;
      this.protag.x = 68;
      this.protag.state = 'idle';
      this.ordemCompanion.x = 96;
      this.ordemCompanion.state = 'idle';
      if (this.worldKey !== 'sanctuary') {
        this.guardianActor.visible = true;
        this.guardianActor.x = 152;
        this.guardianActor.y = 142;
        this.guardianActor.state = 'idle';
        this.guardianActor.flipX = true;
      }

      const lines = (spec.postDialogues && spec.postDialogues[this.currentLevel]) || [];
      DialogueBox.open(lines, () => {
        this.phase = 'world_celebrate_complete';
        this.phaseTime = 0;
        this.protag.state = 'celebrate';
        this.ordemCompanion.state = 'celebrate';
        if (this.guardianActor.visible) this.guardianActor.state = 'celebrate';
        VictoryChoreography?.resetAudioState?.(this);
      });
    },
    openPostLevelDialogue() {
      const spec = this.getSpec();
      const syncInfo = spec.nodeSyncByLevel[this.currentLevel];
      if (syncInfo) {
        global.CrystalApp?.syncProgress?.(syncInfo.ids, syncInfo.next);
      }
      this.phase = 'post_dialogue';
      this.phaseTime = 0;
      this.protag.state = 'celebrate';
      this.ordemCompanion.state = 'celebrate';

      const lines = (spec.postDialogues && spec.postDialogues[this.currentLevel]) || [];
      DialogueBox.open(lines, () => {
        this.phase = 'celebrate_complete';
        this.phaseTime = 0;
        this.protag.state = 'celebrate';
        if (this.ordemCompanion?.visible) this.ordemCompanion.state = 'celebrate';
        VictoryChoreography?.resetAudioState?.(this);
      });
    },
    startWorldExitTransition() {
      this.clearSceneTimers();
      IrisTransition.active = false;
      IrisTransition.onDone = null;
      this._exitIrisStarted = false;
      this.shellGame = null;
      this.riverMelody = null;
      global.CrystalAudio?.setBgmDucking?.(false);
      this.forestNinja = null;
      this.phase = 'walk_to_world_exit';
      this.phaseTime = 0;
      this.protag.state = 'walk';
      this.ordemCompanion.state = 'walk';
      if (this.guardianActor.visible) {
        this.guardianActor.state = 'walk';
        this.guardianActor.flipX = false;
      }
    },
    // ==========================================================================
    // INPUT UNIFICADO (TOQUE/ARRASTO + ATALHO `R`)
    // ==========================================================================
    bindInput() {
      const winAdd = typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window.addEventListener : null;
      const bindCanvas = Boolean(this.canvas && this._boundCanvas !== this.canvas);
      const bindWindow = Boolean(winAdd && this._boundWinAdd !== winAdd);
      if (this._bound && !bindCanvas && !bindWindow) return;
      this._bound = true;

      const onDown = (e) => {
        if (!this.running || this.phase === 'map_iris_in' || this.phase === 'map_active') return;
        const pt = e.touches ? e.touches[0] : e;
        const { x, y } = this.toLogicalCoords(pt.clientX, pt.clientY);

        if (GameHUD.handleClick(x, y)) return;
        if (y > 20 && this.runStageHookUntilHandled('onStageInput', 'pointerdown', e, { x, y }).handled) return;

        if (DialogueBox.isOpen) {
          GameHUD.playSfx('click');
          DialogueBox.advance();
          return;
        }

        if (TutorialModal.isOpen) {
          TutorialModal.handleClick(x, y);
          return;
        }

        if (this.phase === 'game_over') {
          const gb = this.gameOverBtnRect;
          if (x >= gb.x && x <= gb.x + gb.w && y >= gb.y && y <= gb.y + gb.h) {
            GameHUD.triggerRestart();
          }
          return;
        }

        if (this.phase && this.phase.startsWith('shell_game_') && this.shellGame) {
          const cb = this.getShellCalmBtnRect();
          if (cb && x >= cb.x && x <= cb.x + cb.w && y >= cb.y && y <= cb.y + cb.h) {
            GameHUD.playSfx('click');
            this.shellGame.calmMode = !this.shellGame.calmMode;
            return;
          }
          if (this.phase === 'shell_game_pick') {
            const cupIdx = this.findNearestShellCup(x, y, 18);
            if (cupIdx !== -1) {
              this.pickShellCup(cupIdx);
              return;
            }
          }
          return;
        }

        if (this.phase === 'river_melody_game' && this.riverMelody) {
          const cb = this.riverCalmBtnRect || this.shellCalmBtnRect;
          if (cb && x >= cb.x && x <= cb.x + cb.w && y >= cb.y && y <= cb.y + cb.h) {
            GameHUD.playSfx('click');
            this.riverMelody.calmMode = !this.riverMelody.calmMode;
            return;
          }
          if (this.riverMelody.phase === 'player_input') {
            for (let i = 0; i < this.riverMelody.crystals.length; i++) {
              const c = this.riverMelody.crystals[i];
              if (this.isInsideRiverMelodyCrystal(c, x, y)) {
                this.clickRiverMelodyCrystal(i);
                return;
              }
            }
          }
          return;
        }

        if (this.phase === 'forest_ninja_vignette') {
          this.handleForestNinjaVignetteClick(x, y);
          return;
        }

        if (this.phase === 'forest_ninja_game') {
          this.handleForestNinjaPointerDown(x, y);
          return;
        }

        if (this.phase === 'musical_part1_shadows' || this.phase === 'musical_part2_bright') {
          const sb = this.skipMusicalBtnRect;
          if (GameHUD.godMode && x >= sb.x && x <= sb.x + sb.w && y >= sb.y && y <= sb.y + sb.h) {
            GameHUD.playSfx('click');
            this.finishMusicalShow();
            return;
          }
        }

        if (this.phase === 'celebrate_complete' || this.phase === 'world_celebrate_complete') {
          const b = this.completeBtnRect;
          if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
            GameHUD.playSfx('click');
            if (this.phase === 'world_celebrate_complete') {
              this.startWorldExitTransition();
            } else {
              this.startWorldLevel(this.worldKey, this.currentLevel + 1);
            }
          }
          return;
        }

        if (this.phase !== 'gameplay') return;

        this._gestureSnapshot = this.captureStepSnapshot();
        this._gestureCommitted = false;

        if (this.fractionPlatform?.glowing && !this.fractionPlatform.broken && this.isInsideFractionPlatform(x, y)) {
          // Se o clique não foi diretamente sobre um cristal dentro da fração (ou foi na barra central), divide na hora;
          // se foi sobre um cristal, permite arrastá-lo para fora/reorganizar ou dividir com clique rápido (onUp).
          const hitFracPiece = this.pieces.some((p) => !p.shadow && !p.broken && p.value > 0 && p.inFraction && Math.hypot(x - p.x, y - p.y) <= 14);
          if (!hitFracPiece) {
            this.triggerFractionDivide();
            this._gestureSnapshot = null;
            this._gestureCommitted = false;
            return;
          }
        }

        if (
          this.selectedPiece &&
          !this.selectedPiece.broken &&
          !this.selectedPiece.shadow &&
          !this.selectedPiece.shape &&
          !this.selectedPiece.inMoldId &&
          this.electricShapes &&
          this.electricShapes.length > 0
        ) {
          for (const es of this.electricShapes) {
            if (!es.used && Math.hypot(x - es.x, y - es.y) <= 20) {
              const sel = this.selectedPiece;
              this.selectedPiece = null;
              this.tryEnterElectricShapeNode(es, [sel]);
              if (this.phase === 'gameplay') {
                this.checkEquationSolved();
                this.triggerDefeatIfImpossible();
              }
              return;
            }
          }
        }

        const eq = this.pureEquation;
        const clickedInEq = this.isInsideEquationAura(eq, x, y);

        // Prioridade 1: cristais livres fora da equação (evita que a aura compacta da equação roube o clique)
        for (let i = this.pieces.length - 1; i >= 0; i--) {
          const p = this.pieces[i];
          if (!p.shadow && !p.broken && p.value > 0 && !p.inFraction && !p.inEquation && Math.hypot(x - p.x, y - p.y) <= 16) {
            GameHUD.playSfx(p.type === 'opal' ? 'opalGrab' : (p.type === 'rose' ? 'roseGrab' : 'quartzGrab'));
            this.draggedPiece = p;
            this.dragStartPos = { x, y };
            this.dragMovedDist = 0;
            p.dragging = true;
            const immediateHit = this.findTouchingCompatibleShadow(p, p.x, p.y);
            if (immediateHit) {
              this.triggerImmediateAnnulment(p, immediateHit);
            }
            return;
          }
        }

        if (eq && !eq.broken && !eq.expanded && clickedInEq) {
          this.equationPointer = { startX: x, startY: y, origX: eq.x, origY: eq.y, moved: false };
          return;
        }

        for (let i = this.pieces.length - 1; i >= 0; i--) {
          const p = this.pieces[i];
          if (!p.shadow && !p.broken && p.value > 0 && Math.hypot(x - p.x, y - p.y) <= 16) {
            if (p.inEquation && eq && !eq.expanded) continue;
            GameHUD.playSfx(p.type === 'opal' ? 'opalGrab' : (p.type === 'rose' ? 'roseGrab' : 'quartzGrab'));
            this.draggedPiece = p;
            this.dragStartPos = { x, y };
            this.dragMovedDist = 0;
            p.dragging = true;
            const immediateHit = this.findTouchingCompatibleShadow(p, p.x, p.y);
            if (immediateHit) {
              this.triggerImmediateAnnulment(p, immediateHit);
            }
            return;
          }
        }

        if (eq && !eq.broken && eq.expanded && clickedInEq) {
          this.equationPointer = { startX: x, startY: y, origX: eq.x, origY: eq.y, moved: false };
          return;
        }

        // Feedback sensorial se tentar arrastar/tocar um cristal sombrio (enraizado pelas sombras)
        for (let i = this.pieces.length - 1; i >= 0; i--) {
          const sp = this.pieces[i];
          if (sp.shadow && !sp.broken && sp.value > 0 && Math.hypot(x - sp.x, y - sp.y) <= 16) {
            this.triggerShadowCrystalBlocked(sp);
            this._gestureSnapshot = null;
            this._gestureCommitted = false;
            return;
          }
        }
        if (this.shadowEquation && !this.shadowEquation.broken && this.isInsideEquationAura(this.shadowEquation, x, y)) {
          for (const sp of this.pieces) {
            if (sp.shadow && !sp.broken && sp.value > 0 && sp.inEquation === 'shadow') {
              sp.rejectUntil = this.t + 0.36;
            }
          }
          this.spawnShadowSmokePuff(this.shadowEquation.x, this.shadowEquation.y);
          GameHUD.playSfx('shadowBlocked');
          this._gestureSnapshot = null;
          this._gestureCommitted = false;
        }
      };

      const onMove = (e) => {
        if (!this.running || this.phase === 'map_iris_in' || this.phase === 'map_active') return;
        if (GameHUD.paused || GameHUD.settingsOpen || GameHUD.guideOpen) return;
        const pt = e.touches ? e.touches[0] : e;
        if (!pt) return;
        const { x, y } = this.toLogicalCoords(pt.clientX, pt.clientY);

        if (TutorialModal.isOpen && typeof TutorialModal.handlePointerMove === 'function') {
          TutorialModal.handlePointerMove(x, y);
          return;
        }

        if (this.phase === 'forest_ninja_vignette' && this.forestNinja?.vignetteCard === 2) {
          this.handleForestNinjaPointerMove(x, y, e);
          return;
        }
        if (this.phase === 'forest_ninja_game') {
          this.handleForestNinjaPointerMove(x, y, e);
          return;
        }

        if (this.draggedPiece) {
          if (this.phase !== 'gameplay' || this.draggedPiece.broken || this.draggedPiece.value <= 0) {
            this.draggedPiece.dragging = false;
            this.draggedPiece = null;
            this.dragStartPos = null;
            return;
          }
          if (this.dragStartPos) {
            this.dragMovedDist = Math.max(this.dragMovedDist, Math.hypot(x - this.dragStartPos.x, y - this.dragStartPos.y));
          }
          if (this.draggedPiece.inMoldId && this.electricShapes) {
            const srcMold = this.electricShapes.find((es) => es.id === this.draggedPiece.inMoldId);
            if (!srcMold || Math.hypot(x - srcMold.x, y - srcMold.y) > 18) {
              this.ejectCrystalFromMold(this.draggedPiece, true);
            }
          }
          const res = this.moveDraggedPieceWithCollision(this.draggedPiece, x, y);
          if (res && res.annulled) return;

          if (this.draggedPiece && this.fractionPlatform && !this.fractionPlatform.broken && !this.draggedPiece.shape && this.draggedPiece.type !== 'opal') {
            const fp = this.fractionPlatform;
            const dp = this.draggedPiece;
            const inFrac = Math.abs(dp.x - fp.x) <= (fp.w * 0.5 + 8) && Math.abs(dp.y - fp.y) <= (fp.h * 0.5 + 10);
            if (inFrac) {
              const topOthers = (fp.topPieces || []).filter((k) => k !== dp && !k.broken && k.value > 0);
              const botOthers = (fp.bottomPieces || []).filter((k) => k !== dp && !k.broken && k.value > 0);
              const forceBottom = Math.abs(dp.y - fp.y) <= 4 && topOthers.length > 0 && botOthers.length === 0;
              fp.topHover = !forceBottom && dp.y < fp.y;
              fp.bottomHover = forceBottom || dp.y >= fp.y;
            } else {
              fp.topHover = false;
              fp.bottomHover = false;
            }
          }
          if (this.draggedPiece && this.pureEquation && !this.pureEquation.broken) {
            const overEq = this.isInsideEquationAura(this.pureEquation, this.draggedPiece.x, this.draggedPiece.y, true);
            this.pureEquation.dropHover = overEq && this.draggedPiece.inEquation !== 'pure';
            this.pureEquation.removeHover = !overEq && this.draggedPiece.inEquation === 'pure';
          }
          if (this.draggedPiece && this.electricShapes) {
            for (const es of this.electricShapes) {
              es.hover = !es.used && Math.hypot(this.draggedPiece.x - es.x, this.draggedPiece.y - es.y) <= 22;
            }
          }
          return;
        }

        if (this.equationPointer && this.pureEquation && !this.pureEquation.broken) {
          const dist = Math.hypot(x - this.equationPointer.startX, y - this.equationPointer.startY);
          if (dist >= 4) this.equationPointer.moved = true;
          if (this.equationPointer.moved) {
            const rawEqX = this.equationPointer.origX + (x - this.equationPointer.startX);
            const rawEqY = this.equationPointer.origY + (y - this.equationPointer.startY);
            this.moveEquationWithCollision(rawEqX, rawEqY);
            if (this.electricShapes) {
              for (const es of this.electricShapes) {
                es.hover = !es.used && Math.hypot(this.pureEquation.x - es.x, this.pureEquation.y - es.y) <= 24;
              }
            }
          }
        }
      };

      const onUp = () => {
        if (!this.running || this.phase === 'map_iris_in' || this.phase === 'map_active') return;

        if (TutorialModal.isOpen && typeof TutorialModal.handlePointerUp === 'function') {
          TutorialModal.handlePointerUp(0, 0);
          return;
        }

        if (this.phase === 'forest_ninja_vignette' && this.forestNinja?.vignetteCard === 2) {
          this.handleForestNinjaPointerUp();
          return;
        }
        if (this.phase === 'forest_ninja_game') {
          this.handleForestNinjaPointerUp();
          return;
        }

        if (this.fractionPlatform) {
          this.fractionPlatform.topHover = false;
          this.fractionPlatform.bottomHover = false;
        }
        if (this.electricShapes) {
          for (const es of this.electricShapes) es.hover = false;
        }

        if (this.equationPointer && this.pureEquation && !this.pureEquation.broken) {
          const tapX = this.equationPointer.startX;
          const tapY = this.equationPointer.startY;
          const wasTap = !this.equationPointer.moved;
          this.equationPointer = null;
          if (wasTap) {
            let splittableInEq = null;
            let bestSplitDist = 16;
            if (this.phase === 'gameplay') {
              for (const cand of this.pieces) {
                if (
                  !cand.shadow && !cand.broken && !cand.shape &&
                  cand.value >= 2 && cand.value % 2 === 0 &&
                  (cand.type === 'citrine' || cand.type === 'aqua') &&
                  cand.inEquation === 'pure'
                ) {
                  const d = Math.hypot(tapX - cand.x, tapY - cand.y);
                  if (d <= bestSplitDist) {
                    bestSplitDist = d;
                    splittableInEq = cand;
                  }
                }
              }
            }
            if (splittableInEq) {
              this.pureEquation.expanded = true;
              this.trySplitCrystalOnTap(splittableInEq);
              this._gestureSnapshot = null;
              this._gestureCommitted = false;
              return;
            }
            this.commitActionSnapshot();
            this.pureEquation.expanded = !this.pureEquation.expanded;
            GameHUD.playSfx(this.pureEquation.expanded ? 'equationExpand' : 'equationCollapse');
            this.layoutEquationPieces(this.pureEquation, 'pure');
          } else {
            let enteredShape = false;
            if (this.electricShapes) {
              for (const es of this.electricShapes) {
                if (!es.used && Math.hypot(this.pureEquation.x - es.x, this.pureEquation.y - es.y) <= 24) {
                  const members = this.pieces.filter((p) => !p.broken && !p.shadow && p.value > 0 && p.inEquation === 'pure');
                  this.tryEnterElectricShapeNode(es, members);
                  enteredShape = true;
                  break;
                }
              }
            }
            if (!enteredShape) {
              this.commitActionSnapshot();
              GameHUD.playSfx('quartzDrop');
            }
          }
          this._gestureSnapshot = null;
          this._gestureCommitted = false;
          if (this.phase === 'gameplay') {
            this.checkEquationSolved();
            this.triggerDefeatIfImpossible();
          }
          return;
        }

        if (this.draggedPiece) {
          const p = this.draggedPiece;
          const wasQuickTap = this.dragMovedDist < 8;
          p.dragging = false;
          this.draggedPiece = null;
          this.dragStartPos = null;
          if (this.pureEquation) {
            this.pureEquation.dropHover = false;
            this.pureEquation.removeHover = false;
          }
          this.clearTrembleStates();
          if (p.broken || p.value <= 0 || this.phase !== 'gameplay') {
            this._gestureSnapshot = null;
            this._gestureCommitted = false;
            return;
          }

          if (wasQuickTap) {
            if (p.inFraction && this.fractionPlatform?.glowing && !this.fractionPlatform.broken) {
              this.triggerFractionDivide();
              this.selectedPiece = null;
              this._gestureSnapshot = null;
              this._gestureCommitted = false;
              return;
            }
            if (p.inMoldId) {
              this.ejectCrystalFromMold(p);
              this.selectedPiece = null;
              this._gestureSnapshot = null;
              this._gestureCommitted = false;
              return;
            }
            if (
              this.selectedPiece &&
              this.selectedPiece !== p &&
              !this.selectedPiece.broken &&
              !this.selectedPiece.shadow &&
              this.selectedPiece.value > 0 &&
              this.selectedPiece.shape &&
              p.shape &&
              this.getTessellationMatch(this.selectedPiece, p)
            ) {
              const prev = this.selectedPiece;
              this.selectedPiece = null;
              if (this.tryTessellateShapes(prev, p)) {
                this._gestureSnapshot = null;
                this._gestureCommitted = false;
                if (this.phase === 'gameplay') {
                  this.checkEquationSolved();
                  this.triggerDefeatIfImpossible();
                }
                return;
              }
            }
            const hasMergeableCircleMate = p.shape === 'circle' && !this.selectedPiece && this.pieces.some((other) => (
              other !== p &&
              !other.broken &&
              !other.shadow &&
              other.shape === 'circle' &&
              other.value > 0 &&
              Boolean(this.getTessellationMatch(p, other))
            ));
            if (hasMergeableCircleMate) {
              this.selectedPiece = p;
              this._gestureSnapshot = null;
              this._gestureCommitted = false;
              GameHUD.playSfx('click');
              return;
            }
            if (this.tryDisassembleShapeOnTap(p)) {
              this.selectedPiece = null;
              this._gestureSnapshot = null;
              this._gestureCommitted = false;
              return;
            }
            if (this.trySplitCrystalOnTap(p)) {
              this.selectedPiece = null;
              this._gestureSnapshot = null;
              this._gestureCommitted = false;
              return;
            }
            if (this.selectedPiece === p) {
              this.selectedPiece = null;
              this._gestureSnapshot = null;
              this._gestureCommitted = false;
              GameHUD.playSfx('click');
              return;
            }
            if (this.selectedPiece && !this.selectedPiece.broken && !this.selectedPiece.shadow && this.selectedPiece.value > 0) {
              const prev = this.selectedPiece;
              this.selectedPiece = null;
              if (prev.shape && p.shape && this.tryTessellateShapes(prev, p)) {
                this._gestureSnapshot = null;
                this._gestureCommitted = false;
                if (this.phase === 'gameplay') {
                  this.checkEquationSolved();
                  this.triggerDefeatIfImpossible();
                }
                return;
              }
              if (!prev.shape && !p.shape && prev.type === p.type && p.type !== 'opal' && (prev.value + p.value) <= getMaxPieceValue(p, prev.value + p.value)) {
                if (this._mergeSameColorPieces(p, prev)) {
                  this._gestureSnapshot = null;
                  this._gestureCommitted = false;
                  if (this.phase === 'gameplay') {
                    this.checkEquationSolved();
                    this.triggerDefeatIfImpossible();
                  }
                  return;
                }
              }
              if (this.pureEquation || this.shadowEquation) {
                this.commitActionSnapshot();
                const eq = this.ensurePureEquation((prev.x + p.x) * 0.5, (prev.y + p.y) * 0.5);
                prev.inEquation = 'pure';
                p.inEquation = 'pure';
                GameHUD.playSfx('equationInsert');
                this.layoutEquationPieces(eq, 'pure');
                this._gestureSnapshot = null;
                this._gestureCommitted = false;
                if (this.phase === 'gameplay') {
                  this.checkEquationSolved();
                  this.triggerDefeatIfImpossible();
                }
                return;
              }
            } else {
              this.selectedPiece = p;
              this._gestureSnapshot = null;
              this._gestureCommitted = false;
              GameHUD.playSfx('click');
              return;
            }
          }

          this.selectedPiece = null;
          GameHUD.playSfx(p.type === 'opal' ? 'opalDrop' : (p.type === 'rose' ? 'roseDrop' : 'quartzDrop'));
          this.checkPieceDrop(p);
          this._gestureSnapshot = null;
          this._gestureCommitted = false;
          if (this.phase === 'gameplay') {
            this.checkEquationSolved();
            this.triggerDefeatIfImpossible();
          }
        }
      };

      const onKeyDown = (e) => {
        if (!this.running || this.phase === 'map_iris_in' || this.phase === 'map_active') return;
        this.handleKeyAction(e);
      };

      if (bindCanvas && typeof this.canvas.addEventListener === 'function') {
        this._boundCanvas = this.canvas;
        this.canvas.addEventListener('pointerdown', (e) => {
          if (e.cancelable) e.preventDefault();
          if (this.canvas.setPointerCapture && e.pointerId != null) {
            try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
          }
          onDown(e);
        });
        this.canvas.addEventListener('touchstart', (e) => {
          if (e.cancelable) e.preventDefault();
        }, { passive: false });
      }
      if (bindWindow) {
        this._boundWinAdd = winAdd;
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', (e) => {
          if (this.canvas?.releasePointerCapture && e.pointerId != null) {
            try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
          }
          onUp(e);
        });
        window.addEventListener('pointercancel', (e) => {
          if (this.canvas?.releasePointerCapture && e.pointerId != null) {
            try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
          }
          onUp(e);
        });
        window.addEventListener('touchmove', (e) => {
          if ((this.phase === 'forest_ninja_game' || (this.phase === 'forest_ninja_vignette' && this.forestNinja?.vignetteCard === 2)) && e.cancelable) {
            e.preventDefault();
          }
        }, { passive: false });
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', (e) => {
          if (!this.running || this.phase === 'map_iris_in' || this.phase === 'map_active') return;
          this.runStageHookUntilHandled('onStageInput', 'keyup', e);
        });
      }
    },
    // ==========================================================================
    // UPDATE & RENDER LOOP
    // ==========================================================================
    update(dt) {
      if (this.runStageHookUntilHandled('onStageUpdate', dt).handled) return;
      if (GameHUD.paused || GameHUD.settingsOpen || GameHUD.guideOpen) {
        if (this.musicAudio && !this.musicAudio.paused) {
          try { this.musicAudio.pause(); } catch (_) {}
        }
        if (this.regularAudio && !this.regularAudio.paused) {
          try { this.regularAudio.pause(); } catch (_) {}
        }
        return;
      }

      if (
        (this.phase === 'musical_part1_shadows' || this.phase === 'musical_part2_bright') &&
        this.musicAudio &&
        this.musicAudio.paused &&
        this.musicalTime < 55.5
      ) {
        try { this.musicAudio.play().catch(() => {}); } catch (_) {}
      }

      this.t += dt;
      this.phaseTime += dt;
      IrisTransition.update(dt);
      DialogueBox.update(dt);
      if (this.phase === 'tutorial' && !TutorialModal.isOpen) {
        if (this.shellGame) {
          this.phase = 'shell_game_show';
        } else if (this.riverMelody) {
          this.phase = 'river_melody_game';
        } else if (this.forestNinja) {
          this.phase = 'forest_ninja_vignette';
        } else {
          if (!this.pieces || this.pieces.length === 0) {
            this.setupStep(this.currentStep || 1);
          }
          this.phase = 'gameplay';
        }
        this.phaseTime = 0;
      }
      if (this.equationShockEffect) {
        this.equationShockEffect.elapsed += dt;
        if (this.equationShockEffect.elapsed >= this.equationShockEffect.duration) {
          this.equationShockEffect = null;
        }
      }
      if (this.ghostHandAnim) {
        this.ghostHandAnim.t += dt;
        if (this.ghostHandAnim.t >= (this.ghostHandAnim.duration || 2.2)) {
          this.ghostHandAnim = null;
        }
      }
      if (this.rewindAnim) {
        this.rewindAnim.t += dt;
        if (this.rewindAnim.t >= (this.rewindAnim.duration || 0.75)) {
          this.rewindAnim = null;
        }
      }
      if (this.regularAudio && !this.regularAudio.paused) {
        global.CrystalAudio?.checkSeamlessLoop?.(this.regularAudio);
      }

      if (this.obstacleDecay < this.targetObstacleDecay) {
        this.obstacleDecay = Math.min(this.targetObstacleDecay, this.obstacleDecay + dt * 1.4);
      }
      if (this.waveActive) {
        this.waveRadius += dt * 210;
        this.obstacleDecay = Math.max(this.obstacleDecay, clamp(this.waveRadius / 180, 0, 1));
      }

      this.updateOpalProximity(dt);
      this.updateShapeTessellationPreview(dt);

      if (
        this.phase === 'gameplay' &&
        this.fractionPlatform &&
        !this.fractionPlatform.broken &&
        this.fractionPlatform.glowing &&
        this.fractionPlatform.autoDividePending &&
        !this.draggedPiece &&
        !TutorialModal.isOpen &&
        !DialogueBox.isOpen
      ) {
        const fp = this.fractionPlatform;
        fp.autoDivideTimer = (fp.autoDivideTimer || 0) + dt;
        const delay = GameHUD.reducedMotion ? 0.16 : (fp.autoDivideDelay ?? 0.42);
        if (fp.autoDivideTimer >= delay) {
          this.triggerFractionDivide();
        }
      }

      if (this.phase === 'cutscene_enter') {
        const p = clamp(this.phaseTime / 1.1, 0, 1);
        if (this.worldKey === 'caatinga' && this.currentLevel === 1) {
          this.camPanY = R((1 - easeInOut(p)) * -14);
        } else {
          this.camPanY = 0;
        }
        this.protag.x = R(-12 + p * 28);
        this.ordemCompanion.x = R(-28 + p * 70);
        this.protag.state = p < 1 ? 'walk' : 'idle';
        this.ordemCompanion.state = p < 1 ? 'walk' : 'idle';
        if (this.phaseTime >= 1.2) {
          this.camPanY = 0;
          this.protag.x = 16;
          this.ordemCompanion.x = 42;
          this.protag.state = 'idle';
          this.ordemCompanion.state = 'idle';
          this.openIntroIfAny();
        }
      } else if (this.phase === 'intro_dialogue' || this.phase === 'post_dialogue' || this.phase === 'post_musical_dlg') {
        const dlgIdx = DialogueBox.currentIndex ?? DialogueBox.idx ?? 0;
        const curLine = DialogueBox.isOpen && DialogueBox.queue ? DialogueBox.queue[dlgIdx] : null;
        if (curLine && curLine.protagState) {
          this.protag.state = (curLine.protagState === 'shock' || curLine.protagState === 'celebrate') ? curLine.protagState : 'idle';
        } else if (this.phase === 'intro_dialogue') {
          this.protag.state = 'idle';
        }
      } else if (this.phase === 'equation_magnetic' && this.magneticAnim) {
        const m = this.magneticAnim;
        const st = ActorAnimator.computeEquationMagneticState(m, this.phaseTime);
        this.pureEquation.x = st.pureX;
        this.pureEquation.y = st.pureY;
        this.shadowEquation.x = st.shadowX;
        this.shadowEquation.y = st.shadowY;
        this.layoutEquationPieces(this.pureEquation, 'pure');
        this.layoutEquationPieces(this.shadowEquation, 'shadow');

        if (st.isImpactShock && !m.shockTriggered) {
          m.shockTriggered = true;
          this.equationShockEffect = { x: m.midX, y: m.midY, elapsed: 0, duration: 0.48 };
          this.spawnShatter(m.midX, m.midY, 'pure', 8);
          this.spawnShatter(m.midX, m.midY, 'shadow', 8);
        }

        if (this.phaseTime >= 0.78) {
          this.pureEquation.broken = true;
          this.shadowEquation.broken = true;
          for (const pc of this.pieces) {
            if (pc.inEquation === 'pure' || pc.inEquation === 'shadow') pc.broken = true;
          }
          GameHUD.playSfx('equationShatter');
          GameHUD.playSfx('reward');
          this.spawnShatter(m.midX, m.midY, 'pure', 14);
          this.spawnShatter(m.midX, m.midY, 'shadow', 14);

          if (this.pieces.some((k) => k.shadow && !k.broken)) {
            this.phase = 'gameplay';
            this.phaseTime = 0;
            this.triggerDefeatIfImpossible();
          } else {
            this.onStepCleared(m.midX, m.midY);
          }
        }
      } else if (this.phase === 'finale_crystal_shatter') {
        if (this.phaseTime >= 0.22 && !this.giantCrystalBroken) {
          this.giantCrystalFlash = false;
          this.giantCrystalBroken = true;
          GameHUD.playSfx('ceilingShatter');
          this.spawnShatter(176, 36, 'emerald', 20);
          this.spawnShatter(176, 36, 'pure', 16);
        }
        if (this.phaseTime >= 1.05) {
          if (this.worldKey === 'caatinga' && this.currentLevel === 5) {
            this.startShellGame();
          } else if (this.worldKey === 'river' && this.currentLevel === 5) {
            this.startRiverMelodyGame();
          } else if (this.worldKey === 'forest' && this.currentLevel === 5) {
            this.startForestNinjaGame();
          } else {
            this.startMusicalShow();
          }
        }
      } else if (this.phase && this.phase.startsWith('shell_game_')) {
        this.updateShellGame(dt);
      } else if (this.phase === 'river_melody_game') {
        this.updateRiverMelodyGame(dt);
      } else if (this.phase === 'forest_ninja_vignette' || this.phase === 'forest_ninja_game' || (this.phase && this.phase.startsWith('forest_ninja_'))) {
        this.updateForestNinjaGame(dt);
      } else if (this.phase === 'musical_part1_shadows' || this.phase === 'musical_part2_bright') {
        if (this.musicAudio && !this.musicAudio.paused && this.musicAudio.currentTime > 0 && this.worldKey !== 'sanctuary') {
          this.musicalTime = this.musicAudio.currentTime;
        } else {
          this.musicalTime += dt;
        }
        const mt = this.musicalTime;

        if (this.worldKey === 'sanctuary') {
          this.phase = 'musical_part2_bright';
          const st = mt - 24.0;
          this.gateOpenRatio = clamp(st / 8.0, 0, 1);
          this.ordemCompanion.x = R(132 + Math.sin(st * 1.6) * 20);
          this.ordemCompanion.y = R(136 - Math.abs(Math.sin(st * 2.4)) * 8);
          this.ordemCompanion.state = 'sing';
          this.ordemCompanion.flipX = Math.cos(st * 1.6) < 0;
          this.protag.x = R(62 + Math.sin(st * 1.8) * 8);
          this.protag.state = (Math.floor(st * 2) & 1) ? 'celebrate' : 'idle';
          if (mt >= 56.0) this.finishMusicalShow();
        } else if (mt < 24.0) {
          // PARTE 1: Ambiente escuro cinemático + Guardiã em silhueta + Show de Sombras na parede
          this.phase = 'musical_part1_shadows';
          this.guardianActor.visible = true;
          this.guardianActor.state = 'back_silhouette';
          if (mt < 5.0) {
            const p = easeInOut(clamp(mt / 5.0, 0, 1));
            this.guardianActor.x = R(176 - p * 16 + Math.sin(mt * 2.0) * 10);
            this.guardianActor.y = R(36 + p * 104);
          } else {
            const sw = (mt - 5.0) * 1.2;
            this.guardianActor.x = R(160 + Math.sin(sw) * 38);
            this.guardianActor.y = R(140 - Math.abs(Math.cos(sw * 1.8)) * 6);
            this.guardianActor.flipX = Math.cos(sw) < 0;
          }
        } else if (mt < 56.0) {
          // PARTE 2: Tudo claro + Guardiã vai até o Protagonista + Nuvem + Animais Neon + Tambor + Panorama!
          this.phase = 'musical_part2_bright';
          this.guardianActor.visible = true;
          if (mt < 38.0) {
            const p = easeInOut(clamp((mt - 24.0) / 3.5, 0, 1));
            const sway = Math.sin((mt - 24.0) * 1.4) * 12;
            this.guardianActor.x = R(160 - p * 44 + sway);
            this.guardianActor.y = R(140 - Math.abs(Math.cos(mt * 2.0)) * 4);
            this.guardianActor.state = 'sing';
            this.guardianActor.flipX = true;
          } else {
            if (this.cloudPopTime < 0) this.cloudPopTime = mt;
            const dT = mt - 38.0;
            this.guardianActor.x = R(142 + Math.sin(dT * 1.8) * 34);
            this.guardianActor.y = R(136 - Math.abs(Math.sin(dT * 3.2)) * 8);
            this.guardianActor.state = 'sing';
            this.guardianActor.flipX = Math.cos(dT * 1.8) < 0;
            this.protag.state = (Math.floor(mt * 2) & 1) ? 'celebrate' : 'walk';
            this.ordemCompanion.state = 'sing';
          }
        } else {
          this.finishMusicalShow();
        }
      } else if (this.phase === 'walk_to_world_exit') {
        const p = clamp(this.phaseTime / 1.4, 0, 1);
        this.protag.x = R(68 + p * 176);
        this.ordemCompanion.x = R(96 + p * 156);
        if (this.guardianActor.visible) {
          this.guardianActor.x = R(152 + p * 118);
        }
        if (this.phaseTime >= 0.45 && !IrisTransition.active && !this._exitIrisStarted) {
          this._exitIrisStarted = true;
          IrisTransition.start('out', 250, 118, 0.85, () => {
            this.enterJourneyMapWithIrisIn(true);
          });
        }
      } else if (this.phase === 'next_step_pause') {
        if (this.phaseTime >= 0.65) {
          this.phase = 'gameplay';
          this.phaseTime = 0;
          this.setupStep(this.currentStep + 1);
        }
      } else if (this.phase === 'step_resolving') {
        this.protag.state = 'celebrate';
        if (this.ordemCompanion?.visible) this.ordemCompanion.state = 'celebrate';
        if (this.guardianActor?.visible) this.guardianActor.state = 'celebrate';
        const resolveDur = GameHUD.reducedMotion ? 0.95 : 1.50;
        if (this.phaseTime >= resolveDur) {
          this.obstacleDecay = 1;
          this.openPostLevelDialogue();
        }
      } else if (this.phase === 'celebrate_complete' || this.phase === 'world_celebrate_complete') {
        this.protag.state = 'celebrate';
        if (this.ordemCompanion?.visible) this.ordemCompanion.state = 'celebrate';
        if (this.guardianActor?.visible) this.guardianActor.state = 'celebrate';
        VictoryChoreography?.updateCompletionAudio?.(
          this,
          this.phaseTime,
          this.phase === 'world_celebrate_complete',
          Boolean(GameHUD.reducedMotion)
        );
      } else if (this.phase === 'defeat_pause') {
        this.protag.state = 'shock';
        if (
          this.deadEndAutoRewindPending &&
          this.actionHistory &&
          this.actionHistory.length > 0 &&
          typeof GameHUD.canUseAbility === 'function' &&
          GameHUD.canUseAbility(2)
        ) {
          if (this.phaseTime >= (this.DEAD_END_REWIND_DELAY || 1.75)) {
            this.deadEndAutoRewindPending = false;
            if (!GameHUD.useAbility(2)) {
              this.triggerTimeRewind(true);
            }
          }
        } else if (this.phaseTime >= 0.65) {
          this.phase = 'game_over';
          this.phaseTime = 0;
          GameHUD.playSfx('gameOver');
        }
      }
    },
    render() {
      const ctx = this.ctx;
      const tq = Math.floor(this.t * SIM_HZ) / SIM_HZ;
      ctx.imageSmoothingEnabled = false;

      if (this.phase === 'map_iris_in' || this.phase === 'map_active') {
        TextOverlay?.hide?.(this.canvas);
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, W, H);
        IrisTransition.render(ctx);
        return;
      }

      if (this.runStageHookUntilHandled('onSceneRender', 'override', ctx, tq).handled) return;
      TextOverlay?.beginFrame?.(this.canvas);

      const bgSet = getBiomeBgSet(this.worldKey);
      const hc = Boolean(E.CanvasA11y?.isHighContrast?.());
      const bgMode = this.resolveBgMode();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      if (bgMode !== 'wave') {
        ctx.drawImage(getBiomeBgCanvas(bgSet, bgMode, hc), 0, 0);
      } else {
        const darkCv = getBiomeBgCanvas(bgSet, 'dark', hc);
        const litCv = getBiomeBgCanvas(bgSet, 'lit', hc);
        ctx.drawImage(darkCv, 0, 0);
        if (
          typeof ctx.save === 'function' &&
          typeof ctx.beginPath === 'function' &&
          typeof ctx.arc === 'function' &&
          typeof ctx.clip === 'function'
        ) {
          const ox = this.waveOrigin.x * 2;
          const oy = this.waveOrigin.y * 2;
          const rad = Math.floor(this.waveRadius * 48) / 24;
          ctx.save();
          ctx.beginPath();
          ctx.arc(ox, oy, rad, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(litCv, 0, 0);
          ctx.restore();
        }
      }
      const panOffset = R(this.camPanY || 0);
      let shakeX = 0, shakeY = 0;
      if (this.phase === 'equation_magnetic' && this.magneticAnim) {
        const magSt = ActorAnimator.computeEquationMagneticState(this.magneticAnim, this.phaseTime);
        shakeX = magSt.shakeX;
        shakeY = magSt.shakeY;
      }
      ctx.setTransform(2, 0, 0, 2, shakeX * 2, panOffset * 2 + shakeY * 2);
      if (bgMode === 'wave') {
        const wRad = R(this.waveRadius);
        drawRing(ctx, R(this.waveOrigin.x), R(this.waveOrigin.y), wRad, '#c8fbff');
        drawRing(ctx, R(this.waveOrigin.x), R(this.waveOrigin.y), wRad + 1, '#ffffff');
      }

      const isBiomeLit = (
        this.phase === 'musical_part2_bright' ||
        this.phase === 'post_musical_dlg' ||
        this.phase === 'world_celebrate_complete' ||
        this.phase === 'walk_to_world_exit' ||
        this.phase === 'shell_game_victory' ||
        (this.waveActive && this.waveRadius >= 180)
      );
      drawBiomeAmbientFX(ctx, this.worldKey, tq, isBiomeLit, Boolean(GameHUD.reducedMotion));

      const spec = this.getSpec();

      if (this.worldKey === 'sanctuary') {
        drawAncientSanctuaryGate(
          ctx,
          this.obstacleDecay,
          this.gateOpenRatio,
          tq,
          this.finalDoorSockets || null,
          Boolean(this.hasStageHook('sanctuary-final-phase') || this._finalPhaseInstalled)
        );
      } else if (this.phase === 'post_musical_dlg' || this.phase === 'world_celebrate_complete' || this.phase === 'walk_to_world_exit') {
        drawNextBiomePanorama(ctx, spec.nextBiome, 1.0, tq);
      } else if (this.isWorldFinale()) {
        drawGiantBiomeCrystal(ctx, this.worldKey, this.obstacleDecay, this.giantCrystalFlash, this.giantCrystalBroken, tq);
        if (!this.giantCrystalBroken) {
          ActorAnimator.drawMusicNotesLoop(ctx, 176, 46, tq, { count: 2, dirX: -20, dirY: 16, period: 2.2, subtle: true });
        }
      } else {
        drawBiomeObstacle(ctx, this.worldKey, this.obstacleDecay, tq);
        if (this.phase === 'gameplay' || this.phase === 'intro_dialogue' || this.phase === 'next_step_pause') {
          ActorAnimator.drawMusicNotesLoop(ctx, 308, 92, tq, { count: 2, dirX: -22, dirY: -14, period: 2.4, subtle: true });
        }
      }

      // Efeitos cinemáticos de chegada à Caatinga (Fase 1): faíscas de eletricidade estática amarela (#FBBF24) + suor / apontar
      if (this.worldKey === 'caatinga' && (this.phase === 'cutscene_enter' || this.phase === 'intro_dialogue')) {
        const f18 = Math.floor(tq * 18);
        for (let k = 0; k < 6; k++) {
          const rx = 92 + k * 34 + ((f18 + k * 5) % 9) - 4;
          const ry = 128 - (k % 3) * 14 - ((f18 + k * 3) % 7);
          P1(ctx, rx, ry, '#fbbf24');
          if (((f18 + k) & 1) === 0) {
            P1(ctx, rx + 1, ry - 1, '#fef08a');
            P1(ctx, rx - 1, ry + 1, '#f59e0b');
          }
        }
      }

      if (this.phase === 'musical_part1_shadows' || this.phase === 'musical_part2_bright') {
        this.renderMusicalElements(ctx, tq);
      }

      const isCelebrating =
        this.phase === 'step_resolving' ||
        this.phase === 'celebrate_complete' ||
        this.phase === 'world_celebrate_complete';
      const protagJumpY = isCelebrating
        ? VictoryChoreography.getCelebrationJumpOffset(this.phaseTime, Boolean(GameHUD.reducedMotion), 0)
        : 0;
      const ordemJumpY = isCelebrating
        ? VictoryChoreography.getCelebrationJumpOffset(this.phaseTime, Boolean(GameHUD.reducedMotion), 0.1)
        : 0;
      const guardJumpY = isCelebrating
        ? VictoryChoreography.getCelebrationJumpOffset(this.phaseTime, Boolean(GameHUD.reducedMotion), 0.2)
        : 0;

      if (!(this.worldKey === 'sanctuary' && this.phase === 'final_wall_thanks')) {
        ActorAnimator.drawActor(ctx, 'protagonist', this.protag.state, this.protag.x, this.protag.y + protagJumpY, tq);
      }
      if (this.ordemCompanion.visible) {
        ActorAnimator.drawActor(ctx, 'ordem', this.ordemCompanion.state, this.ordemCompanion.x, this.ordemCompanion.y + ordemJumpY, tq, {
          flipX: Boolean(this.ordemCompanion.flipX)
        });
      }
      if (this.phase === 'intro_dialogue' && DialogueBox.isOpen && DialogueBox.queue) {
        const dlgIdx = DialogueBox.currentIndex ?? DialogueBox.idx ?? 0;
        const curLine = DialogueBox.queue[dlgIdx];
        if (curLine && (curLine.protagState === 'panting' || (this.worldKey === 'caatinga' && curLine.protagState === 'shock'))) {
          const f12 = Math.floor(tq * 12);
          const dropY = this.protag.y - 22 + (f12 % 5);
          P1(ctx, this.protag.x - 7, dropY, '#7be1f6');
          P1(ctx, this.protag.x + 8, dropY + 1, '#7be1f6');
        }
        if (curLine && curLine.pointRight) {
          const f16 = Math.floor(tq * 16);
          for (let px = this.ordemCompanion.x + 8; px <= 136; px += 6) {
            const py = R(this.ordemCompanion.y - 14 + Math.sin((px + f16 * 3) * 0.1) * 2);
            P1(ctx, px, py, '#fbbf24');
            P1(ctx, px + 1, py, '#fef08a');
          }
        }
      }
      if (this.guardianActor.visible) {
        ActorAnimator.drawActor(ctx, spec.guardianKey, this.guardianActor.state, this.guardianActor.x, this.guardianActor.y + guardJumpY, tq, {
          flipX: Boolean(this.guardianActor.flipX)
        });
      }
      if (this.worldKey === 'sanctuary' && (this.phase === 'intro_dialogue' || this.phase === 'post_musical_dlg' || this.phase === 'world_celebrate_complete')) {
        const st = this.phase === 'world_celebrate_complete' ? 'celebrate' : 'idle';
        const qJump1 = this.phase === 'world_celebrate_complete' ? VictoryChoreography.getCelebrationJumpOffset(this.phaseTime, Boolean(GameHUD.reducedMotion), 0.08) : 0;
        const qJump2 = this.phase === 'world_celebrate_complete' ? VictoryChoreography.getCelebrationJumpOffset(this.phaseTime, Boolean(GameHUD.reducedMotion), 0.16) : 0;
        const qJump3 = this.phase === 'world_celebrate_complete' ? VictoryChoreography.getCelebrationJumpOffset(this.phaseTime, Boolean(GameHUD.reducedMotion), 0.24) : 0;
        ActorAnimator.drawActor(ctx, 'araci', st, 126, 142 + qJump1, tq, { flipX: false });
        ActorAnimator.drawActor(ctx, 'irece', st, 156, 142 + qJump2, tq, { flipX: true });
        ActorAnimator.drawActor(ctx, 'jurema', st, 184, 142 + qJump3, tq, { flipX: true });
      }
      this.runStageHook('onSceneRender', 'world_layer', ctx, tq);

      if (this.phase === 'step_resolving') {
        const celebActors = [{ x: this.protag.x, y: this.protag.y + protagJumpY }];
        if (this.ordemCompanion.visible) celebActors.push({ x: this.ordemCompanion.x, y: this.ordemCompanion.y + ordemJumpY });
        if (this.guardianActor.visible) celebActors.push({ x: this.guardianActor.x, y: this.guardianActor.y + guardJumpY });
        VictoryChoreography.renderStepResolvingFX(ctx, {
          worldKey: this.worldKey || 'forest',
          phaseTime: this.phaseTime,
          tq,
          waveOrigin: this.waveOrigin,
          waveRadius: this.waveRadius,
          barrierX: this.isWorldFinale() ? 176 : 258,
          barrierY: this.isWorldFinale() ? 34 : 108,
          actors: celebActors,
          reducedMotion: Boolean(GameHUD.reducedMotion)
        });
      } else if (this.phase === 'celebrate_complete' || this.phase === 'world_celebrate_complete') {
        ActorAnimator.drawMusicNotesLoop(ctx, this.protag.x, this.protag.y + protagJumpY - 26, tq, {
          count: GameHUD.reducedMotion ? 1 : 3,
          dirX: 10,
          dirY: -18,
          period: 1.5
        });
        if (this.ordemCompanion.visible) {
          ActorAnimator.drawMusicNotesLoop(ctx, this.ordemCompanion.x, this.ordemCompanion.y + ordemJumpY - 26, tq, {
            count: GameHUD.reducedMotion ? 1 : 3,
            dirX: -10,
            dirY: -18,
            period: 1.4
          });
        }
        if (this.guardianActor.visible) {
          ActorAnimator.drawMusicNotesLoop(ctx, this.guardianActor.x, this.guardianActor.y + guardJumpY - 26, tq, {
            count: GameHUD.reducedMotion ? 1 : 3,
            dirX: 8,
            dirY: -18,
            period: 1.35
          });
        }
      }

      if ((this.phase && this.phase.startsWith('shell_game_')) || (this.phase === 'tutorial' && this.shellGame)) {
        this.drawShellGame(ctx, tq);
        if (this.phase === 'shell_game_pick' && this.kbFocusActive) {
          const focused = this.getFocusedTarget();
          if (focused) E.CanvasA11y?.drawFocusRing?.(ctx, focused, tq, { reducedMotion: Boolean(GameHUD.reducedMotion) });
        }
      }
      if (this.phase === 'river_melody_game' || (this.phase === 'tutorial' && this.riverMelody)) {
        this.drawRiverMelodyGame(ctx, tq);
        if (this.phase === 'river_melody_game' && this.riverMelody?.phase === 'player_input' && this.kbFocusActive) {
          const focused = this.getFocusedTarget();
          if (focused) E.CanvasA11y?.drawFocusRing?.(ctx, focused, tq, { reducedMotion: Boolean(GameHUD.reducedMotion) });
        }
      }
      if (this.phase === 'forest_ninja_game' || (this.phase && this.phase.startsWith('forest_ninja_') && this.phase !== 'forest_ninja_vignette')) {
        this.drawForestNinjaGame(ctx, tq);
      }
      this.runStageHook('onSceneRender', 'puzzle_layer', ctx, tq);

      if (
        !this.shellGame &&
        !this.riverMelody &&
        !this.forestNinja &&
        (
          this.phase === 'tutorial' ||
          this.phase === 'gameplay' ||
          this.phase === 'equation_magnetic' ||
          this.phase === 'next_step_pause' ||
          this.phase === 'step_resolving' ||
          this.phase === 'defeat_pause' ||
          this.phase === 'game_over'
        )
      ) {
        drawEmeraldAltar(ctx, this.emeraldAltar, tq);
        if (this.fractionPlatform) {
          drawFractionPlatform(ctx, this.fractionPlatform, tq);
        }

        if (this.electricShapes && this.electricShapes.length > 0) {
          for (const es of this.electricShapes) {
            drawElectricShapeNode(ctx, es, tq);
          }
        }

        const pureEqMembers = this.pieces.filter((p) => !p.broken && p.value > 0 && p.inEquation === 'pure');
        const shadowEqMembers = this.pieces.filter((p) => !p.broken && p.value > 0 && p.inEquation === 'shadow');
        drawEquationAura(ctx, this.pureEquation, tq, pureEqMembers);
        drawEquationAura(ctx, this.shadowEquation, tq, shadowEqMembers);

        if (this.tessellationPreview && this.tessellationPreview.target && this.tessellationPreview.dragged) {
          const tp = this.tessellationPreview;
          const tx = R(tp.target.x), ty = R(tp.target.y);
          const dx = R(tp.dragged.x), dy = R(tp.dragged.y);
          const f16 = Math.floor(tq * 16);
          drawRing(ctx, tx, ty, 14 + (f16 & 1), '#FBBF24');
          drawRing(ctx, tx, ty, 16 + (f16 & 1), '#FEF3C7');
          for (let s = 1; s <= 7; s++) {
            const u = s / 8;
            const lx = R(tx + (dx - tx) * u);
            const ly = R(ty + (dy - ty) * u);
            P1(ctx, lx, ly, ((s + f16) & 1) ? '#FBBF24' : '#ffffff');
          }
          if (tp.label) {
            const mx = clamp(R((tx + dx) * 0.5), 72, W - 72);
            const my = clamp(Math.min(ty, dy) - 22, 26, H - 24);
            const tw = typeof measurePixelText === 'function' ? measurePixelText(tp.label, 8) : tp.label.length * 5;
            const bw = Math.max(76, tw + 10);
            ctx.fillStyle = '#1e1b4b';
            ctx.fillRect(mx - R(bw / 2) - 1, my - 6, bw + 2, 11);
            ctx.fillStyle = '#FBBF24';
            ctx.fillRect(mx - R(bw / 2), my - 6, bw, 1);
            ctx.fillRect(mx - R(bw / 2), my + 4, bw, 1);
            drawPixelTextCentered(ctx, tp.label, mx, my - 4, '#FEF3C7', '#1e1b4b', bw - 4, 8);
          }
        }

        for (const p of this.pieces) {
          drawCrystalPiece(ctx, p, tq, p === this.selectedPiece, p.id === this.tutorialHighlightId);
        }

        if (this.phase === 'gameplay' && this.kbFocusActive && !GameHUD.isSpecialOrModalActive(false)) {
          const sel = this.kbSelectedPieceId
            ? this.pieces.find(p => p.id === this.kbSelectedPieceId && !p.broken && p.value > 0)
            : null;
          const focused = this.getFocusedTarget();
          if (sel) {
            drawRing(ctx, R(sel.x), R(sel.y), 14, '#c084fc');
            if (focused && focused.ref !== sel) {
              for (let s = 1; s < 6; s++) {
                const u = s / 6;
                P1(ctx, R(sel.x + (focused.x - sel.x) * u), R(sel.y + (focused.y - sel.y) * u), '#ffea31');
              }
            }
          }
          if (focused) {
            E.CanvasA11y?.drawFocusRing?.(ctx, focused, tq, { reducedMotion: Boolean(GameHUD.reducedMotion) });
          }
        }

        if (this.phase === 'equation_magnetic' && this.magneticAnim) {
          ActorAnimator.drawEquationMagneticShock(ctx, this.pureEquation, this.shadowEquation, this.magneticAnim, this.phaseTime, tq);
        }

        drawFloatingBanners(ctx, this.floatingBanners, tq);
      }

      this.drawShards(ctx);
      if (typeof ActorAnimator.drawShadowSmokePuffs === 'function') {
        ActorAnimator.drawShadowSmokePuffs(ctx, this.shadowSmokePuffs, tq);
      }
      if (this.equationShockEffect) {
        ActorAnimator.drawEquationShockwave(ctx, this.equationShockEffect, tq);
      }

      ctx.setTransform(2, 0, 0, 2, 0, 0);
      const inMusical = this.phase === 'musical_part1_shadows' || this.phase === 'musical_part2_bright';
      const inSpecialMinigame = this.worldKey === 'sanctuary'
        ? false
        : (
            inMusical ||
            Boolean(this.forestNinja) ||
            Boolean(this.riverMelody) ||
            Boolean(this.shellGame) ||
            Boolean(this.phase && (
              this.phase.startsWith('forest_ninja_') ||
              this.phase === 'river_melody_game' ||
              this.phase.startsWith('shell_game_')
            ))
          );
      const hudCustomTitle = spec.customHudTitle || (
        this.phase && this.phase.startsWith('shell_game_')
          ? 'Caatinga - O Desafio das Areias'
          : (this.phase === 'river_melody_game'
              ? 'Rio - Melodia das Águas'
              : (this.phase && this.phase.startsWith('forest_ninja_') ? 'Floresta - Corte Cristalino' : null))
      );
      GameHUD.renderTopBar(ctx, this.currentLevel, this.currentStep, this.totalSteps, inSpecialMinigame, hudCustomTitle);

      if (this.phase === 'forest_ninja_vignette') {
        this.drawForestNinjaVignette(ctx, tq);
      }

      if (inMusical && GameHUD.godMode) {
        const sb = this.skipMusicalBtnRect;
        TextOverlay?.clearLogicalRect?.(ctx, sb.x, sb.y, sb.w, sb.h);
        ctx.fillStyle = '#3d2b24';
        ctx.fillRect(sb.x, sb.y, sb.w, sb.h);
        ctx.fillStyle = '#d9a85b';
        ctx.fillRect(sb.x, sb.y, sb.w, 1);
        ctx.fillRect(sb.x, sb.y + sb.h - 1, sb.w, 1);
        ctx.fillRect(sb.x, sb.y, 1, sb.h);
        ctx.fillRect(sb.x + sb.w - 1, sb.y, 1, sb.h);
        drawPixelTextCentered(ctx, 'Pular >>', sb.x + sb.w / 2, sb.y + 4, '#f7e2b8', '#120d0b', sb.w - 4, 8);
      }

      DialogueBox.render(ctx, tq);
      if (this.phase === 'gameplay' && this.ghostHandAnim && typeof E.drawGhostHandHint === 'function') {
        E.drawGhostHandHint(ctx, this.ghostHandAnim, tq);
      }
      if (this.rewindAnim && typeof E.drawTimeRewindEffect === 'function') {
        E.drawTimeRewindEffect(ctx, this.rewindAnim, tq);
      }
      if (this.phase === 'defeat_pause' && typeof E.drawDeadEndAlert === 'function') {
        E.drawDeadEndAlert(ctx, this.phaseTime, this.deadEndAutoRewindPending, tq, this.pieces);
      }

      TutorialModal.render(ctx, tq);

      if (this.phase === 'celebrate_complete') {
        this.drawCompletionOverlay(ctx, false);
      } else if (this.phase === 'world_celebrate_complete') {
        this.drawCompletionOverlay(ctx, true);
      } else if (this.phase === 'game_over') {
        this.drawGameOverOverlay(ctx);
      }

      GameHUD.renderModals(ctx, tq);
      IrisTransition.render(ctx);
    },

    _buildMuteHandler() {
      return (muted, effMus) => {
        const rawVol = effMus !== undefined ? effMus : (muted ? 0 : GameHUD.musicVol / 100);
        const duck = global.CrystalAudio?.getBgmDuckFactor?.() ?? 1;
        const vol = rawVol * duck;
        const maxLvl = this.worldKey === 'sanctuary' ? 1 : 5;
        const inSpecial = this.phase === 'musical_part1_shadows' || this.phase === 'musical_part2_bright' ||
          Boolean(this.forestNinja) || Boolean(this.riverMelody) || Boolean(this.shellGame) ||
          this.currentLevel === maxLvl;

        if (this.musicAudio) {
          this.musicAudio.muted = !!muted || rawVol <= 0;
          this.musicAudio._fadeTargetVol = vol;
          if (!this.musicAudio._fadingIn && !this.musicAudio._loopFadingOut) {
            this.musicAudio.volume = vol;
          }
          if (inSpecial) {
            if (muted || rawVol <= 0 || GameHUD.paused || GameHUD.settingsOpen) {
              try { this.musicAudio.pause(); } catch (_) {}
            } else if (this.musicAudio.paused && this.running && this.phase !== 'map_active') {
              try { this.musicAudio.play().catch(() => {}); } catch (_) {}
            }
          } else {
            try { this.musicAudio.pause(); } catch (_) {}
          }
        }
        if (this.regularAudio) {
          this.regularAudio.muted = !!muted || rawVol <= 0;
          this.regularAudio._fadeTargetVol = vol;
          if (!this.regularAudio._fadingIn && !this.regularAudio._loopFadingOut) {
            this.regularAudio.volume = vol;
          }
          if (!inSpecial) {
            if (muted || rawVol <= 0 || GameHUD.paused || GameHUD.settingsOpen) {
              try { this.regularAudio.pause(); } catch (_) {}
            } else if (this.regularAudio.paused && this.running && this.phase !== 'map_active') {
              try { this.regularAudio.play().catch(() => {}); } catch (_) {}
            }
          } else {
            try { this.regularAudio.pause(); } catch (_) {}
          }
        }
        try { global.FinalPhaseMusic?.syncVolume?.(); } catch (_) {}
      };
    },

    getRegularBgmConfig() {
      const src = this.getRegularBgmSrc();
      if (!src) return null;
      return {
        src,
        loopStart: 0.25,
        loopEndOffset: 0.48,
        fadeMs: 280,
        fadeInMs: 500,
        startOffset: 0.25,
        minResumeTime: 0,
        stopCave: true,
        matchSrc: true
      };
    },

    onDeactivateCanvas() {
      global.CrystalAudio?.setBgmDucking?.(false);
      try { global.FinalPhaseMusic?.stop?.(); } catch (_) {}
      this.shellGame = null;
      this.riverMelody = null;
      this.forestNinja = null;
    },

    onStopMusicAudio(opts = {}) {
      this.stopRegularBgm();
      global.CrystalAudio?.setBgmDucking?.(false);
      if (!opts?.keepFinalPhase) {
        try { global.FinalPhaseMusic?.stop?.(); } catch (_) {}
      }
    },

    prepareCanvasForGame() {
      global.CaveChapter1?.stopMusicAudio?.();
      global.CrystalMenuAudio?.pause?.();
      global.CrystalAudio?.stopAllMusic?.(this.regularAudio || this.musicAudio);
      const spec = this.getSpec();
      this.prepareCanvasBase({
        deactivateOther: () => global.CaveChapter1?.deactivateCanvas?.(),
        worldLabel: spec.hudLabel,
        afterSocketsSync: () => {
          DialogueBox.sockets.fairy = true;
          if (this.worldKey === 'river' || this.worldKey === 'caatinga' || this.worldKey === 'sanctuary') {
            DialogueBox.sockets.forest = true;
          }
          if (this.worldKey === 'caatinga' || this.worldKey === 'sanctuary') {
            DialogueBox.sockets.river = true;
          }
          if (this.worldKey === 'sanctuary') {
            DialogueBox.sockets.caatinga = true;
          }
        },
        onMuteChange: this._buildMuteHandler()
      });
    },

    canRunOpalProximity() {
      const dp = this.draggedPiece;
      if (!dp || dp.broken || dp.value <= 0 || dp.shadow || dp.shape || dp.inEquation === 'pure') return false;
      if (this.pureEquation && !this.pureEquation.broken && this.isInsideEquationAura(this.pureEquation, dp.x, dp.y, true)) return false;
      if (this.electricShapes && this.electricShapes.some((es) => !es.used && Math.hypot(dp.x - es.x, dp.y - es.y) <= 22)) return false;
      return true;
    },

    onBeforePieceAnnul(piece) {
      if (piece?.inFraction) {
        this._removePieceFromFraction(piece);
        this.layoutFractionPieces();
        this.updateFractionPlatformState();
      }
    },

    onAfterOpalStep(hadFrac) {
      if (this.fractionPlatform && hadFrac) {
        this.layoutFractionPieces();
        this.updateFractionPlatformState();
      }
    },

    getEffectiveSolidDist(piece, other, minD) {
      const canFormEq = !piece.shape && !other.shape && piece.type !== 'opal' && other.type !== 'opal' &&
        !other.shadow && Boolean(this.pureEquation || this.shadowEquation);
      return ((piece.shape && other.shape && this.getTessellationMatch(other, piece)) || canFormEq) ? 10 : minD;
    },

    onPieceDragStep(piece, curX, curY) {
      if (piece.inFraction && this.fractionPlatform && !this.fractionPlatform.broken) {
        const fp = this.fractionPlatform;
        const stillInFrac = Math.abs(curX - fp.x) <= (fp.w * 0.5 + 8) && Math.abs(curY - fp.y) <= (fp.h * 0.5 + 10);
        if (!stillInFrac) {
          this.commitActionSnapshot();
          this._removePieceFromFraction(piece);
          this.layoutFractionPieces();
          this.updateFractionPlatformState();
          GameHUD.playSfx('equationRemove');
        }
      }

      if (this.checkEmeraldAltarBlessing(piece)) {
        if (piece.broken || this.phase !== 'gameplay') return { abortDrag: true };
        this.triggerDefeatIfImpossible();
        if (this.phase !== 'gameplay') return { abortDrag: true };
      }

      if (!piece.shape && !piece.inEquation && !piece.inFraction && this.electricShapes && this.electricShapes.length > 0) {
        for (const es of this.electricShapes) {
          if (!es.used && es.shape === 'circle' && Math.hypot(curX - es.x, curY - es.y) <= 14) {
            this.tryEnterElectricShapeNode(es, [piece]);
            if (piece.broken || this.phase !== 'gameplay') return { abortDrag: true };
            break;
          }
        }
      }
      return null;
    },

    resolveShardSet(purePiece) {
      return SHARD_SPR[purePiece.type] ? purePiece.type : 'pure';
    },

    getShardSprites() {
      return SHARD_SPR;
    },

    getStepClearEffectConfig() {
      return {
        x: this.isWorldFinale() ? 176 : 258,
        y: this.isWorldFinale() ? 34 : 108
      };
    },

    onFinalStepCleared(originX, originY) {
      if (this.isWorldFinale()) {
        this.phase = 'finale_crystal_shatter';
        this.phaseTime = 0;
        this.giantCrystalFlash = true;
      } else {
        this.waveOrigin = { x: originX, y: originY };
        this.waveActive = true;
        this.waveRadius = 1;
        this.phase = 'step_resolving';
        this.phaseTime = 0;
        this.protag.state = 'celebrate';
        if (this.ordemCompanion?.visible) this.ordemCompanion.state = 'celebrate';
        if (this.guardianActor?.visible) this.guardianActor.state = 'celebrate';
        GameHUD.playSfx('victoryFanfare');
      }
    },

    clonePieceState(p) {
      return this._clonePieceState(p);
    },

    captureExtraSnapshot() {
      return {
        emeraldAltar: this.emeraldAltar ? { ...this.emeraldAltar } : null,
        tutorialHighlightId: this.tutorialHighlightId || null,
        fractionPlatform: this.fractionPlatform ? {
          ...this.fractionPlatform,
          topPieces: [],
          bottomPieces: [],
          topPieceIds: (this.fractionPlatform.topPieces || []).map((p) => p.id),
          bottomPieceIds: (this.fractionPlatform.bottomPieces || []).map((p) => p.id)
        } : null,
        electricShapes: (this.electricShapes || []).map((es) => ({ ...es }))
      };
    },

    restoreExtraSnapshot(snap) {
      this.emeraldAltar = snap.emeraldAltar ? { ...snap.emeraldAltar } : null;
      this.tutorialHighlightId = snap.tutorialHighlightId || null;
      this.electricShapes = (snap.electricShapes || []).map((es) => ({ ...es, hover: false }));
      this.tessellationPreview = null;

      if (snap.fractionPlatform) {
        const pieceMap = new Map(this.pieces.map((p) => [p.id, p]));
        const restoredFp = {
          ...snap.fractionPlatform,
          topHover: false,
          bottomHover: false,
          autoDividePending: false,
          autoDivideTimer: 0
        };
        restoredFp.topPieces = (snap.fractionPlatform.topPieceIds || []).map((id) => pieceMap.get(id)).filter(Boolean);
        restoredFp.bottomPieces = (snap.fractionPlatform.bottomPieceIds || []).map((id) => pieceMap.get(id)).filter(Boolean);
        delete restoredFp.topPieceIds;
        delete restoredFp.bottomPieceIds;
        this.fractionPlatform = restoredFp;
        if (typeof this.layoutFractionPieces === 'function') this.layoutFractionPieces();
        if (typeof this.updateFractionPlatformState === 'function') {
          this.updateFractionPlatformState();
          if (this.fractionPlatform) {
            this.fractionPlatform.autoDividePending = false;
            this.fractionPlatform.autoDivideTimer = 0;
          }
        }
      } else {
        this.fractionPlatform = null;
      }
    },

    isMinigameOverlayActive() {
      return Boolean(this.forestNinja || this.riverMelody || this.shellGame);
    },

    onBeforeKeyboardConnectPiece(piece) {
      if (piece.inFraction) {
        this._removePieceFromFraction(piece);
        this.layoutFractionPieces();
        this.updateFractionPlatformState();
      }
    },

    canAllowKeyboardNav() {
      return !GameHUD.settingsOpen && !GameHUD.guideOpen && !GameHUD.guideIntroActive && !DialogueBox.isOpen && !TutorialModal.isOpen &&
        (this.phase === 'gameplay' || (this.phase === 'river_melody_game' && this.riverMelody?.phase === 'player_input') || this.phase === 'shell_game_pick');
    },

    onWorldKeyActionBefore(e) {
      const key = e.key || '';
      const code = e.code || '';

      if ((this.phase === 'forest_ninja_game' || (this.phase === 'forest_ninja_vignette' && this.forestNinja?.vignetteCard === 2)) && (code === 'Space' || code === 'KeyC' || code === 'Enter')) {
        e.preventDefault?.();
        this.handleForestNinjaKeyboardSlash();
        return { handled: true, result: true };
      }

      if ((this.phase === 'river_melody_game' && this.riverMelody?.phase === 'player_input') || (this.phase === 'shell_game_pick' && this.shellGame?.cups)) {
        if (key >= '1' && key <= '5') {
          const idx = Number(key) - 1;
          if (this.phase === 'river_melody_game' && idx < (this.riverMelody.crystals?.length || 0)) {
            e.preventDefault?.();
            this.kbFocusActive = true;
            this.kbFocusId = `rm:${idx}`;
            return { handled: true, result: this.clickRiverMelodyCrystal(idx) };
          }
          if (this.phase === 'shell_game_pick' && idx < (this.shellGame.cups?.length || 0)) {
            e.preventDefault?.();
            this.kbFocusActive = true;
            this.kbFocusId = `cup:${idx}`;
            return { handled: true, result: this.pickShellCup(idx) };
          }
        }
      }
      return null;
    },

    onAdvanceCompletionOverlay() {
      if (this.phase === 'world_celebrate_complete') {
        this.startWorldExitTransition();
      } else {
        this.startWorldLevel(this.worldKey, this.currentLevel + 1);
      }
    },

    isWorldBrightPhase() {
      return (
        this.phase === 'musical_part2_bright' ||
        this.phase === 'post_musical_dlg' ||
        this.phase === 'world_celebrate_complete' ||
        this.phase === 'walk_to_world_exit' ||
        this.phase === 'shell_game_victory'
      );
    },

    getCachedBgCanvas(mode, hc, bgSet) {
      const targetSet = bgSet || getBiomeBgSet(this.worldKey);
      return getBiomeBgCanvas(targetSet, mode, hc);
    },

    getCompletionOverlayData(isWorldFinale) {
      const spec = this.getSpec();
      return {
        worldKey: this.worldKey || 'forest',
        title: isWorldFinale ? spec.worldClearedTitle : `${spec.hudLabel} - Fase ${this.currentLevel} Concluída!`,
        line1: isWorldFinale ? spec.worldClearedLine1 : spec.phaseClearedLine,
        line2: isWorldFinale ? spec.worldClearedLine2 : '',
        buttonLabel: isWorldFinale ? spec.nextWorldButton : 'Continuar >'
      };
    },

    getGameOverButtonStyle() {
      return {
        titleColor: '#ffea31',
        bodyColor: '#ffffff',
        borderBg: '#2c221e',
        fillActive: '#9e3328',
        fillIdle: '#7a251c',
        rimActive: '#f2cc6b',
        rimIdle: '#d9a85b'
      };
    },

    getMusicalCaptionData() {
      const spec = this.getSpec();
      const mt = this.musicalTime;
      return {
        captions: spec.musicalCaptions || [],
        capTime: this.worldKey === 'sanctuary' ? (mt - 24.0) * 1.7 : mt
      };
    },

    onPrepareMapReturn(worldCompleted) {
      this._lastGuardianThoughtKey = '';
      const spec = this.getSpec();
      if (worldCompleted) {
        const syncInfo = spec.nodeSyncByLevel[this.currentLevel];
        if (syncInfo) {
          global.CrystalApp?.syncProgress?.(syncInfo.ids, syncInfo.next);
        }
      }
    }
  });

  TruePixelWorlds.GEM_PALETTES = GEM_PALETTES;
  TruePixelWorlds.EXTERNAL_ORB_ARCS = EXTERNAL_ORB_ARCS;
  TruePixelWorlds.SANCTUARY_GATE = SANCTUARY_GATE;
  TruePixelWorlds.SANCTUARY_DOOR_SOCKETS = SANCTUARY_DOOR_SOCKETS;
  TruePixelWorlds.drawAncientSanctuaryGate = drawAncientSanctuaryGate;
  TruePixelWorlds.buildBiomeBackgroundMode = buildBiomeBackgroundMode;
  TruePixelWorlds.drawBiomeObstacle = drawBiomeObstacle;
  TruePixelWorlds.drawBiomeAmbientFX = drawBiomeAmbientFX;
  global.TruePixelWorlds = TruePixelWorlds;
})(typeof window !== 'undefined' ? window : globalThis);
