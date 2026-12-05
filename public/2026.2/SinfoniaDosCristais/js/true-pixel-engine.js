'use strict';
/**
 * TRUE PIXEL ART ENGINE — Sinfonia dos Cristais
 * Baseado estritamente na arquitetura de `demo-pixel-art.html`:
 * - Canvas lógico 320x180 (imageSmoothingEnabled = false, image-rendering: pixelated)
 * - Matrizes procedurais fromMap / silhouette / Uint32Array
 * - Dithering Bayer 4x4
 * - Sprites a 12 FPS e Lógica a 60 Hz
 * - Banco Central de Animações Reutilizáveis em Loop (SpriteBank / ActorAnimator)
 * - Caixa de Diálogo Global com encaixes das gemas faltantes no topo e Retrato (Somente Rosto) em loop
 * - Sistema de Tutorial Paginado (Vignette / Animated Tutorial Card) com botão Avançar
 */
(function (global) {
  const W = 320, H = 180, SPRITE_FPS = 12, SIM_HZ = 60;

  function ensureSpriteModules(requiredKeys = [], moduleFiles = []) {
    const bag = global.TruePixelSprites || (global.TruePixelSprites = {});
    const allReady = requiredKeys.length > 0 && requiredKeys.every((k) => bag[k] !== undefined);
    if (allReady) return bag;
    if (
      typeof process !== 'undefined' &&
      process.versions &&
      process.versions.node &&
      typeof process.getBuiltinModule === 'function'
    ) {
      try {
        const fsMod = process.getBuiltinModule('node:fs');
        const pathMod = process.getBuiltinModule('node:path');
        for (const file of moduleFiles) {
          const full = pathMod.resolve(process.cwd(), 'js', 'sprites', file);
          if (fsMod.existsSync(full)) {
            const code = fsMod.readFileSync(full, 'utf8');
            new Function('window', 'globalThis', code)(global, global);
          }
        }
      } catch (_) {}
    }
    return global.TruePixelSprites || bag;
  }

  const SPR = ensureSpriteModules(
    ['PROTAG_IDLE_ROWS', 'ORDEM_FAIRY_ROWS', 'ARACI_IDLE_ROW', 'SIDE_STAR_MAP', 'Q_TUT_ROWS'],
    ['protagonist-sprites.js', 'guardians-sprites.js', 'ui-and-fx-sprites.js']
  );
  const SAFE_ZONES = Object.freeze({
    HUD_TOP_MIN_Y: 0,
    HUD_TOP_MAX_Y: 22,          // y = 0..22 reservado exclusivamente para a barra superior do HUD
    CONTENT_MIN_Y: 24,          // folga mínima de 2px abaixo da barra superior para modais/balões/banners
    RIGHT_PANEL_MIN_X: 248,     // x = 248..320 reservado para painel lateral direito de etapas (quando aberto)
    RIGHT_PANEL_MAX_X: 320,
    PLAYFIELD_MIN_X: 0,
    PLAYFIELD_MAX_X: 320,
    PLAYFIELD_MAX_X_WITH_PANEL: 248,
    PLAYFIELD_MAX_Y: 180
  });

  // Fonte única de verdade para a nomenclatura oficial dos 4 biomas + Porta Ancestral
  const WORLD_CATALOG = Object.freeze({
    cave: Object.freeze({
      id: 0,
      worldIndex: 1,
      key: 'cave',
      name: 'Caverna',
      title: 'Mundo 1 — Caverna',
      subtitle: 'O despertar',
      hudLabel: 'Caverna',
      gem: 'fairy',
      gemLabel: 'Gema da Fada',
      healed: 'A Fada das Gemas está livre. A jornada pelas gemas primordiais começa.',
      x: 5,
      y: 0
    }),
    forest: Object.freeze({
      id: 1,
      worldIndex: 2,
      key: 'forest',
      name: 'Floresta',
      title: 'Mundo 2 — Floresta',
      subtitle: 'O coração da terra',
      hudLabel: 'Floresta',
      gem: 'emerald',
      gemLabel: 'Esmeralda Primordial',
      healed: 'As folhas e os sons voltam à floresta.',
      x: 60,
      y: 0
    }),
    river: Object.freeze({
      id: 2,
      worldIndex: 3,
      key: 'river',
      name: 'Rio',
      title: 'Mundo 3 — Rio',
      subtitle: 'O canto das nascentes',
      hudLabel: 'Rio',
      gem: 'paraiba',
      gemLabel: 'Turmalina Paraíba Primordial',
      healed: 'A correnteza recupera sua transparência e sua vida.',
      x: 60,
      y: 88
    }),
    caatinga: Object.freeze({
      id: 3,
      worldIndex: 4,
      key: 'caatinga',
      name: 'Caatinga',
      title: 'Mundo 4 — Caatinga',
      subtitle: 'O florescer do sertão',
      hudLabel: 'Caatinga',
      gem: 'fire-opal',
      gemLabel: 'Opala de Fogo Primordial',
      healed: 'A água retorna às cacimbas e a Caatinga floresce.',
      x: 0,
      y: 88
    }),
    sanctuary: Object.freeze({
      id: 4,
      worldIndex: 5,
      key: 'sanctuary',
      name: 'Porta Ancestral',
      title: 'Porta Ancestral',
      subtitle: 'A sinfonia final',
      hudLabel: 'Porta Ancestral',
      gem: 'all',
      gemLabel: 'As Quatro Gemas Primordiais',
      healed: 'Os quatro biomas cantam juntos em harmonia.',
      x: 32,
      y: 60
    })
  });

  const WORLD_CATALOG_ORDER = Object.freeze([
    WORLD_CATALOG.cave,
    WORLD_CATALOG.forest,
    WORLD_CATALOG.river,
    WORLD_CATALOG.caatinga,
    WORLD_CATALOG.sanctuary
  ]);

  function getWorldMeta(input) {
    if (input && typeof input === 'object') {
      if (input.id === 21 || input.final) return WORLD_CATALOG.sanctuary;
      if (typeof input.key === 'string') return getWorldMeta(input.key);
      if (typeof input.world === 'number') return WORLD_CATALOG_ORDER[input.world] || WORLD_CATALOG.cave;
    }
    if (typeof input === 'number') {
      return WORLD_CATALOG_ORDER[input] || WORLD_CATALOG.cave;
    }
    if (typeof input === 'string') {
      const k = input.trim().toLowerCase();
      if (k === 'cave' || k === 'caverna') return WORLD_CATALOG.cave;
      if (k === 'forest' || k === 'floresta') return WORLD_CATALOG.forest;
      if (k === 'river' || k === 'rio') return WORLD_CATALOG.river;
      if (k === 'caatinga') return WORLD_CATALOG.caatinga;
      if (k === 'sanctuary' || k === 'porta' || k === 'porta ancestral' || k === 'final') return WORLD_CATALOG.sanctuary;
    }
    return WORLD_CATALOG.cave;
  }
  const R = Math.round;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeInOut = p => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

  // Matriz Bayer 4x4 idêntica à demo-pixel-art.html
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];

  function mulberry(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hex(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  const C32 = new Map();
  function c32(h) {
    let v = C32.get(h);
    if (v === undefined) {
      const [r, g, b] = hex(h);
      v = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
      C32.set(h, v);
    }
    return v;
  }

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  }

  function fromMap(rows, map) {
    if (!Array.isArray(rows) || !rows.length || !rows[0]) return mk(1, 1)[0];
    const h = rows.length, w = rows[0].length;
    const [c, x] = mk(w, h);
    const pal = map || {};
    for (let j = 0; j < h; j++) {
      const row = rows[j];
      for (let i = 0; i < w; i++) {
        const col = pal[row[i]];
        if (col) {
          x.fillStyle = col;
          x.fillRect(i, j, 1, 1);
        }
      }
    }
    return c;
  }

  function silhouette(rows, col) {
    if (!Array.isArray(rows) || !rows.length) return mk(1, 1)[0];
    const m = {};
    for (const r of rows) {
      for (const ch of r) {
        if (ch !== '.') m[ch] = col;
      }
    }
    return fromMap(rows, m);
  }

  const MIRROR_CANVAS_CACHE = typeof WeakMap === 'function' ? new WeakMap() : null;
  function mirrorCanvas(c) {
    if (!c) return c;
    if (MIRROR_CANVAS_CACHE) {
      const cached = MIRROR_CANVAS_CACHE.get(c);
      if (cached && cached.width === c.width && cached.height === c.height) {
        return cached;
      }
    }
    const [m, x] = mk(c.width, c.height);
    if (x && typeof x.translate === 'function' && typeof x.scale === 'function') {
      x.translate(c.width, 0);
      x.scale(-1, 1);
      if (typeof x.drawImage === 'function') x.drawImage(c, 0, 0);
    } else if (x && typeof x.drawImage === 'function') {
      x.drawImage(c, 0, 0);
    }
    if (c.hib) m.hib = true;
    if (MIRROR_CANVAS_CACHE) {
      MIRROR_CANVAS_CACHE.set(c, m);
    }
    return m;
  }

  let _bgScratchImage = null;
  function bakeBufferToCanvas(u32Buf, width, height, highContrast = false, scrimAlpha = 0.52) {
    const [c, octx] = mk(width, height);
    octx.imageSmoothingEnabled = false;
    if (typeof ImageData === 'function' && typeof octx.putImageData === 'function') {
      if (!_bgScratchImage || _bgScratchImage.width !== width || _bgScratchImage.height !== height) {
        _bgScratchImage = new ImageData(width, height);
      }
      new Uint32Array(_bgScratchImage.data.buffer).set(u32Buf);
      octx.putImageData(_bgScratchImage, 0, 0);
    }
    if (highContrast) {
      const hudCutY = Math.round((20 / H) * height);
      octx.fillStyle = `rgba(4, 6, 18, ${clamp(scrimAlpha, 0.25, 0.88)})`;
      octx.fillRect(0, hudCutY, width, height - hudCutY);
    }
    return c;
  }

  // Utilitários de desenho 1-bit / True Pixel no contexto alvo
  function P1(ctx, x, y, col) {
    ctx.fillStyle = col;
    ctx.fillRect(R(x), R(y), 1, 1);
  }

  function drawRing(ctx, cx, cy, r, col) {
    cx = R(cx); cy = R(cy); r = R(r);
    if (r <= 0) return;
    ctx.fillStyle = col;
    let x = r, y = 0, e = 1 - r;
    while (x >= y) {
      ctx.fillRect(cx + x, cy + y, 1, 1);
      ctx.fillRect(cx + y, cy + x, 1, 1);
      ctx.fillRect(cx - y, cy + x, 1, 1);
      ctx.fillRect(cx - x, cy + y, 1, 1);
      ctx.fillRect(cx - x, cy - y, 1, 1);
      ctx.fillRect(cx - y, cy - x, 1, 1);
      ctx.fillRect(cx + y, cy - x, 1, 1);
      ctx.fillRect(cx + x, cy - y, 1, 1);
      y++;
      if (e < 0) e += 2 * y + 1;
      else { x--; e += 2 * (y - x) + 1; }
    }
  }

  function drawStar(ctx, cx, cy, s, core, tip) {
    cx = R(cx); cy = R(cy); s = R(s);
    if (s <= 0) return;
    ctx.fillStyle = tip;
    ctx.fillRect(cx - s, cy, 2 * s + 1, 1);
    ctx.fillRect(cx, cy - s, 1, 2 * s + 1);
    const inner = Math.floor(s * 0.55);
    ctx.fillStyle = core;
    ctx.fillRect(cx - inner, cy, 2 * inner + 1, 1);
    ctx.fillRect(cx, cy - inner, 1, 2 * inner + 1);
  }

  // ============================================================================
  // FONTE BITMAP PROPORCIONAL ESTILO OWLBOY (Maiúsculas, Minúsculas e Acentos PT-BR)
  // Renderizada com precisão sub-lógica (1:1 com os 640x360 pixels físicos) e
  // cálculo exato de largura para que NENHUM texto saia de esquadro!
  // ============================================================================
  const BASE_GLYPHS = {
    // Maiúsculas (7 linhas)
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
    D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
    J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    V: ['#...#', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    // Minúsculas (8 linhas: 0..6 corpo + 7 descendente)
    a: ['....', '....', '.###', '#..#', '#..#', '#..#', '.###', '....'],
    b: ['#...', '#...', '###.', '#..#', '#..#', '#..#', '###.', '....'],
    c: ['....', '....', '.###', '#...', '#...', '#...', '.###', '....'],
    d: ['...#', '...#', '.###', '#..#', '#..#', '#..#', '.###', '....'],
    e: ['....', '....', '.##.', '#..#', '####', '#...', '.###', '....'],
    f: ['..##', '.#..', '####', '.#..', '.#..', '.#..', '.#..', '....'],
    g: ['....', '....', '.###', '#..#', '#..#', '.###', '...#', '###.'],
    h: ['#...', '#...', '###.', '#..#', '#..#', '#..#', '#..#', '....'],
    i: ['.#.', '...', '##.', '.#.', '.#.', '.#.', '###', '...'],
    j: ['..#', '...', '.##', '..#', '..#', '..#', '#.#', '.#.'],
    k: ['#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#', '....'],
    l: ['##.', '.#.', '.#.', '.#.', '.#.', '.#.', '###', '...'],
    m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#...#', '#...#', '.....'],
    n: ['....', '....', '###.', '#..#', '#..#', '#..#', '#..#', '....'],
    o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.', '....'],
    p: ['....', '....', '###.', '#..#', '#..#', '###.', '#...', '#...'],
    q: ['....', '....', '.###', '#..#', '#..#', '.###', '...#', '...#'],
    r: ['....', '....', '#.##', '##..', '#...', '#...', '#...', '....'],
    s: ['....', '....', '.###', '#...', '.##.', '...#', '###.', '....'],
    t: ['.#..', '.#..', '####', '.#..', '.#..', '.#..', '..##', '....'],
    u: ['....', '....', '#..#', '#..#', '#..#', '#..#', '.###', '....'],
    v: ['....', '....', '#..#', '#..#', '#..#', '.##.', '.##.', '....'],
    w: ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.', '.....'],
    x: ['....', '....', '#..#', '.##.', '.##.', '.##.', '#..#', '....'],
    y: ['....', '....', '#..#', '#..#', '#..#', '.###', '...#', '###.'],
    z: ['....', '....', '####', '..#.', '.#..', '#...', '####', '....'],
    // Dígitos e pontuação
    '0': ['.###.', '#..##', '#.#.#', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'],
    '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
    '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    '4': ['#...#', '#...#', '#...#', '#####', '....#', '....#', '....#'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['.###.', '#....', '####.', '#...#', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
    '!': ['#', '#', '#', '#', '#', '.', '#'],
    '?': ['###.', '...#', '..#.', '.#..', '.#..', '....', '.#..'],
    '.': ['..', '..', '..', '..', '..', '..', '##'],
    ',': ['..', '..', '..', '..', '..', '.#', '#.'],
    ':': ['..', '.#', '..', '..', '.#', '..', '..'],
    ';': ['..', '.#', '..', '..', '.#', '#.', '..'],
    '-': ['...', '...', '...', '###', '...', '...', '...'],
    '+': ['...', '.#.', '.#.', '###', '.#.', '.#.', '...'],
    '=': ['...', '...', '###', '...', '###', '...', '...'],
    '/': ['...#', '..#.', '..#.', '.#..', '.#..', '#...', '#...'],
    '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'],
    ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.'],
    '"': ['#.#', '#.#', '...', '...', '...', '...', '...'],
    '\'': ['#', '#', '.', '.', '.', '.', '.'],
    '>': ['#..', '.#.', '..#', '.#.', '#..', '...', '...'],
    '<': ['..#', '.#.', '#..', '.#.', '..#', '...', '...'],
    '%': ['#..#', '...#', '..#.', '.#..', '#...', '#..#', '....'],
    '•': ['.#.', '###', '.#.', '...', '...', '...', '...'],
    '♪': ['..##', '..##', '..#.', '..#.', '.##.', '####', '.##.'],
    '↺': ['.###.', '#...#', '#.###', '#.#..', '#....', '#...#', '.###.'],
    '↻': ['.###.', '#...#', '###.#', '..#.#', '....#', '#...#', '.###.'],
    '♥': ['.#.#.', '#####', '#####', '.###.', '..#..', '.....', '.....'],
    '❚': ['##', '##', '##', '##', '##', '##', '##'],
    '—': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
    '–': ['....', '....', '....', '####', '....', '....', '....'],
    '…': ['.....', '.....', '.....', '.....', '.....', '.....', '#.#.#'],
    '&': ['.##..', '#..#.', '.##..', '#..#.', '#.#..', '#..#.', '.##.#'],
    '*': ['.#.', '###', '.#.', '...', '...', '...', '...'],
    '[': ['##', '#.', '#.', '#.', '#.', '#.', '##'],
    ']': ['##', '.#', '.#', '.#', '.#', '.#', '##'],
    '_': ['....', '....', '....', '....', '....', '....', '####'],
    '°': ['###', '#.#', '###', '...', '...', '...', '...'],
    'º': ['###', '#.#', '###', '...', '###', '...', '...'],
    'ª': ['###', '#.#', '###', '...', '###', '...', '...'],
    '▶': ['#...', '##..', '###.', '####', '###.', '##..', '#...'],
    '◀': ['...#', '..##', '.###', '####', '.###', '..##', '...#'],
    '✓': ['....#', '...#.', '..#..', '#.#..', '.#...', '.....', '.....'],
    '×': ['.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'],
    '⚡': ['..##.', '.##..', '####.', '..##.', '.##..', '#....', '.....'],
    '✋': ['.#.#.', '#####', '#####', '#####', '.###.', '.###.', '.....']
  };

  const ACCENT_MAP = {
    'Á': ['A', 'acute', false], 'À': ['A', 'grave', false], 'Â': ['A', 'circ', false], 'Ã': ['A', 'tilde', false],
    'É': ['E', 'acute', false], 'Ê': ['E', 'circ', false],
    'Í': ['I', 'acute', false],
    'Ó': ['O', 'acute', false], 'Ô': ['O', 'circ', false], 'Õ': ['O', 'tilde', false],
    'Ú': ['U', 'acute', false],
    'Ç': ['C', 'cedilla', false],
    'á': ['a', 'acute', true], 'à': ['a', 'grave', true], 'â': ['a', 'circ', true], 'ã': ['a', 'tilde', true],
    'é': ['e', 'acute', true], 'ê': ['e', 'circ', true],
    'í': ['i', 'acute', true],
    'ó': ['o', 'acute', true], 'ô': ['o', 'circ', true], 'õ': ['o', 'tilde', true],
    'ú': ['u', 'acute', true],
    'ç': ['c', 'cedilla', true],
    'ü': ['u', 'umlaut', true],
    'Ü': ['U', 'umlaut', false]
  };

  const FALLBACK_GLYPH = [
    '###',
    '#.#',
    '#.#',
    '#.#',
    '#.#',
    '#.#',
    '###'
  ];

  function getGlyphInfo(ch) {
    if (ch === '’' || ch === '‘') ch = '\'';
    else if (ch === '“' || ch === '”') ch = '"';

    let acc = ACCENT_MAP[ch];
    let key = acc ? acc[0] : ch;
    let g = BASE_GLYPHS[key];
    if (!g) {
      const up = ch.toUpperCase();
      acc = ACCENT_MAP[up];
      key = acc ? acc[0] : up;
      g = BASE_GLYPHS[key];
    }
    if (!g) return { g: FALLBACK_GLYPH, acc: null, w: 3 };
    return { g, acc, w: g[0].length };
  }

  function measurePixelText(text) {
    const s = String(text || '');
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === ' ') {
        total += 3;
      } else {
        const info = getGlyphInfo(ch);
        total += info.w + 1;
      }
    }
    return Math.max(0, total - 1);
  }

  function drawPixelChar(ctx, ch, x, y, col, shadowCol) {
    const { g, acc, w } = getGlyphInfo(ch);
    if (!g) return 3;
    const rows = g.length;

    const drawAccent = (ox, oy) => {
      if (!acc) return;
      const type = acc[1];
      const isLow = acc[2];
      const ay = oy + (isLow ? 0 : -2);
      const ax = ox + Math.max(0, Math.floor((w - 3) / 2));
      if (type === 'acute') {
        ctx.fillRect(ax + 2, ay, 1, 1);
        ctx.fillRect(ax + 1, ay + 1, 1, 1);
      } else if (type === 'grave') {
        ctx.fillRect(ax, ay, 1, 1);
        ctx.fillRect(ax + 1, ay + 1, 1, 1);
      } else if (type === 'circ') {
        ctx.fillRect(ax + 1, ay, 1, 1);
        ctx.fillRect(ax, ay + 1, 1, 1);
        ctx.fillRect(ax + 2, ay + 1, 1, 1);
      } else if (type === 'tilde') {
        ctx.fillRect(ax, ay + 1, 1, 1);
        ctx.fillRect(ax + 1, ay + 1, 1, 1);
        ctx.fillRect(ax + 2, ay + 1, 1, 1);
      } else if (type === 'cedilla') {
        ctx.fillRect(ox + 1, oy + 7, 1, 1);
        ctx.fillRect(ox, oy + 8, 2, 1);
      } else if (type === 'umlaut') {
        ctx.fillRect(ax, ay + 1, 1, 1);
        ctx.fillRect(ax + 2, ay + 1, 1, 1);
      }
    };

    if (shadowCol) {
      ctx.fillStyle = shadowCol;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < w; i++) {
          if (g[j][i] === '#') ctx.fillRect(x + i + 1, y + j + 1, 1, 1);
        }
      }
      drawAccent(x + 1, y + 1);
    }
    ctx.fillStyle = col || '#2c221e';
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < w; i++) {
        if (g[j][i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
      }
    }
    drawAccent(x, y);
    return w + 1;
  }

  function wrapPixelLines(text, maxWidth = 999, measureFn = measurePixelText, spaceWidth = 3) {
    const paragraphs = String(text || '').split('\n');
    const lines = [];
    for (const para of paragraphs) {
      const words = para.split(' ').filter(Boolean);
      if (!words.length) {
        lines.push('');
        continue;
      }
      let curLine = words[0];
      let curW = measureFn(curLine);
      for (let w = 1; w < words.length; w++) {
        const word = words[w];
        const wordW = measureFn(word);
        if (curW + spaceWidth + wordW <= maxWidth) {
          curLine += ' ' + word;
          curW += spaceWidth + wordW;
        } else {
          lines.push(curLine);
          curLine = word;
          curW = wordW;
        }
      }
      lines.push(curLine);
    }
    return lines;
  }

  function normalizeReadableTextColor(col) {
    if (!col) return '#ffea31';
    const c = String(col).toLowerCase();
    if (c === '#2c221e' || c === '#1f1410' || c === '#120d0b' || c === '#633b34' || c === '#8c2d1f') {
      return '#ffea31';
    }
    return col;
  }

  // ============================================================================
  // CANVAS OVERLAY HiDPI DEDICADO PARA TEXTOS (Resolução Nativa Real do Dispositivo)
  // Mantém 100% dos sprites/cenários em True Pixel Art (640x360, pixelated) enquanto
  // todos os textos são rasterizados em resolução nativa (rect * devicePixelRatio)
  // com imageSmoothingEnabled = true, suporte a clip, globalAlpha, rotação/shake e
  // mascaramento de camadas (caixas, modais e transição íris).
  // ============================================================================
  const TextOverlay = {
    canvas: null,
    ctx: null,
    targetCanvas: null,
    active: false,
    scaleX: 1,
    scaleY: 1,
    dpr: 1,
    _lastRectKey: '',
    _cachedRect: null,
    _layoutDirty: true,
    _lastDpr: 0,
    _lastFrameScale: null,
    _resizeObserver: null,
    _observedCanvas: null,
    _clipStack: [],
    _eventsBound: false,

    canUseDOM() {
      return Boolean(
        typeof document !== 'undefined' &&
        typeof document.createElement === 'function' &&
        document.body &&
        typeof global.HTMLCanvasElement === 'function'
      );
    },

    isRealCanvas(cv) {
      return Boolean(this.canUseDOM() && cv && cv instanceof global.HTMLCanvasElement);
    },

    invalidateLayout() {
      this._layoutDirty = true;
      this._cachedRect = null;
    },

    observeCanvas(gameCanvas) {
      if (this._observedCanvas === gameCanvas) return;
      if (this._resizeObserver && typeof this._resizeObserver.disconnect === 'function') {
        try { this._resizeObserver.disconnect(); } catch (_) {}
      }
      this._resizeObserver = null;
      this._observedCanvas = gameCanvas || null;
      if (typeof global.ResizeObserver === 'function' && gameCanvas) {
        try {
          this._resizeObserver = new global.ResizeObserver(() => {
            this.invalidateLayout();
            if (this.targetCanvas === gameCanvas) {
              this.syncLayout(gameCanvas, true);
            }
          });
          this._resizeObserver.observe(gameCanvas);
        } catch (_) {
          this._resizeObserver = null;
        }
      }
    },

    ensureOverlay() {
      if (!this.canUseDOM()) return null;
      let ov = typeof document.getElementById === 'function'
        ? document.getElementById('truePixelTextOverlay')
        : null;
      if (!ov) {
        ov = document.createElement('canvas');
        ov.id = 'truePixelTextOverlay';
        ov.setAttribute('aria-hidden', 'true');
        ov.style.cssText = [
          'position:fixed',
          'left:0',
          'top:0',
          'width:0',
          'height:0',
          'display:none',
          'pointer-events:none',
          'z-index:41',
          'background:transparent',
          'image-rendering:auto',
          '-webkit-user-select:none',
          'user-select:none'
        ].join(';');
        document.body.appendChild(ov);
      }
      this.canvas = ov;
      if (!this.ctx || this.ctx.canvas !== ov) {
        this.ctx = ov.getContext('2d');
      }
      if (this.ctx) {
        this.ctx.imageSmoothingEnabled = true;
      }
      this.bindEvents();
      return ov;
    },

    bindEvents() {
      if (this._eventsBound) return;
      this._eventsBound = true;
      const onLayoutChange = () => {
        this.invalidateLayout();
        if (this.targetCanvas) this.syncLayout(this.targetCanvas, true);
      };
      if (typeof global.addEventListener === 'function') {
        global.addEventListener('resize', onLayoutChange);
        global.addEventListener('orientationchange', onLayoutChange);
        global.addEventListener('scroll', onLayoutChange, { passive: true });
      }
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('fullscreenchange', onLayoutChange);
        document.addEventListener('webkitfullscreenchange', onLayoutChange);
        document.addEventListener('mozfullscreenchange', onLayoutChange);
        document.addEventListener('MSFullscreenChange', onLayoutChange);
      }
    },

    syncLayout(gameCanvas, force = false) {
      if (!this.isRealCanvas(gameCanvas)) {
        this.active = false;
        this.targetCanvas = null;
        this.invalidateLayout();
        return false;
      }
      const ov = this.ensureOverlay();
      if (!ov || !this.ctx) {
        this.active = false;
        this.invalidateLayout();
        return false;
      }

      const hidden = Boolean(gameCanvas.hidden || (gameCanvas.style && gameCanvas.style.display === 'none'));
      const dpr = clamp(Number(global.devicePixelRatio) || 1, 1, 3);
      const frameScale = Number(global.CrystalFrameScale) || 1;

      if (
        !force &&
        !this._layoutDirty &&
        this._cachedRect &&
        this.targetCanvas === gameCanvas &&
        this.active &&
        !hidden &&
        dpr === this._lastDpr &&
        frameScale === this._lastFrameScale
      ) {
        this.ctx.imageSmoothingEnabled = true;
        return true;
      }

      this.observeCanvas(gameCanvas);
      const rect = typeof gameCanvas.getBoundingClientRect === 'function'
        ? gameCanvas.getBoundingClientRect()
        : { left: 0, top: 0, width: 0, height: 0 };

      if (hidden || !rect || rect.width < 2 || rect.height < 2) {
        ov.hidden = true;
        ov.style.display = 'none';
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, ov.width, ov.height);
        this.active = false;
        this._lastRectKey = '';
        this.invalidateLayout();
        return false;
      }

      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      const key = `${rect.left.toFixed(2)}|${rect.top.toFixed(2)}|${rect.width.toFixed(2)}|${rect.height.toFixed(2)}|${targetW}|${targetH}`;

      if (key !== this._lastRectKey || ov.hidden || ov.style.display === 'none') {
        ov.hidden = false;
        ov.style.display = 'block';
        ov.style.left = `${rect.left}px`;
        ov.style.top = `${rect.top}px`;
        ov.style.width = `${rect.width}px`;
        ov.style.height = `${rect.height}px`;
        if (ov.width !== targetW || ov.height !== targetH) {
          ov.width = targetW;
          ov.height = targetH;
        }
        this._lastRectKey = key;
      }

      this._cachedRect = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
      this._layoutDirty = false;
      this._lastDpr = dpr;
      this._lastFrameScale = frameScale;
      this.targetCanvas = gameCanvas;
      this.dpr = dpr;
      this.scaleX = ov.width / W;
      this.scaleY = ov.height / H;
      this.ctx.imageSmoothingEnabled = true;
      this.active = true;
      return true;
    },

    beginFrame(gameCanvas) {
      this._clipStack = [];
      if (!this.syncLayout(gameCanvas)) return false;
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.globalAlpha = 1;
      this.ctx.globalCompositeOperation = 'source-over';
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      return true;
    },

    hide(gameCanvas = null) {
      if (gameCanvas && this.targetCanvas && gameCanvas !== this.targetCanvas) return;
      this._clipStack = [];
      this.active = false;
      this._lastRectKey = '';
      this.invalidateLayout();
      if (this.canvas) {
        if (this.ctx) {
          this.ctx.setTransform(1, 0, 0, 1, 0, 0);
          this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
        this.canvas.hidden = true;
        if (this.canvas.style) {
          this.canvas.style.display = 'none';
        }
      }
    },

    isActiveFor(ctx) {
      return Boolean(
        this.active &&
        this.ctx &&
        this.canvas &&
        ctx &&
        ctx.canvas &&
        ctx.canvas === this.targetCanvas
      );
    },

    getTransformInfo(ctx) {
      const cw = (ctx.canvas && ctx.canvas.width) || (W * 2);
      const ch = (ctx.canvas && ctx.canvas.height) || (H * 2);
      const rx = this.canvas.width / cw;
      const ry = this.canvas.height / ch;
      let a = 2, b = 0, c = 0, d = 2, e = 0, f = 0;
      if (typeof ctx.getTransform === 'function') {
        try {
          const m = ctx.getTransform();
          if (m && Number.isFinite(m.a) && Number.isFinite(m.d)) {
            a = m.a; b = m.b; c = m.c; d = m.d; e = m.e; f = m.f;
          }
        } catch (_) {}
      }
      const ma = a * rx, mb = b * ry, mc = c * rx, md = d * ry, me = e * rx, mf = f * ry;
      const sx = Math.hypot(ma, mb);
      const sy = Math.hypot(mc, md);
      const rot = (Math.abs(mb) > 1e-4 || Math.abs(mc) > 1e-4) ? Math.atan2(mb, ma) : 0;
      return { ma, mb, mc, md, me, mf, sx, sy, rot };
    },

    pushClipRect(ctx, x, y, w, h) {
      if (!this.isActiveFor(ctx)) return;
      const m = this.getTransformInfo(ctx);
      this._clipStack.push({
        x: m.ma * x + m.mc * y + m.me,
        y: m.mb * x + m.md * y + m.mf,
        w: Math.max(0, w * m.sx),
        h: Math.max(0, h * m.sy)
      });
    },

    popClipRect(ctx) {
      if (!this.isActiveFor(ctx)) return;
      if (this._clipStack.length > 0) this._clipStack.pop();
    },

    clearLogicalRect(ctx, x, y, w, h) {
      if (!this.isActiveFor(ctx)) return;
      const m = this.getTransformInfo(ctx);
      const octx = this.ctx;
      const px = Math.floor(m.ma * x + m.mc * y + m.me);
      const py = Math.floor(m.mb * x + m.md * y + m.mf);
      const pw = Math.ceil(Math.max(0, w * m.sx));
      const ph = Math.ceil(Math.max(0, h * m.sy));
      octx.save();
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.clearRect(px, py, pw, ph);
      octx.restore();
    },

    dimLogicalRect(ctx, x, y, w, h, rgba = 'rgba(10, 8, 6, 0.65)') {
      if (!this.isActiveFor(ctx)) return;
      const m = this.getTransformInfo(ctx);
      const octx = this.ctx;
      const px = Math.floor(m.ma * x + m.mc * y + m.me);
      const py = Math.floor(m.mb * x + m.md * y + m.mf);
      const pw = Math.ceil(Math.max(0, w * m.sx));
      const ph = Math.ceil(Math.max(0, h * m.sy));
      octx.save();
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.globalCompositeOperation = 'source-atop';
      octx.fillStyle = rgba;
      octx.fillRect(px, py, pw, ph);
      octx.restore();
    },

    maskIris(ctx, cx, cy, radius) {
      if (!this.isActiveFor(ctx)) return;
      const octx = this.ctx;
      if (radius <= 1) {
        octx.setTransform(1, 0, 0, 1, 0, 0);
        octx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        return;
      }
      const m = this.getTransformInfo(ctx);
      const px = m.ma * cx + m.mc * cy + m.me;
      const py = m.mb * cx + m.md * cy + m.mf;
      octx.save();
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.globalCompositeOperation = 'destination-in';
      octx.beginPath();
      octx.ellipse(px, py, Math.max(0, radius * m.sx), Math.max(0, radius * m.sy), 0, 0, Math.PI * 2);
      octx.fillStyle = '#ffffff';
      octx.fill();
      octx.restore();
    },

    measureLogicalText(ctx, text, fontPx, fontFamily = '"Fredoka", "Segoe UI", system-ui, sans-serif', weight = '700') {
      const effCtx = ctx || (this.active && this.targetCanvas && typeof this.targetCanvas.getContext === 'function'
        ? this.targetCanvas.getContext('2d')
        : null);
      if (!this.isActiveFor(effCtx)) return null;
      const m = this.getTransformInfo(effCtx);
      if (m.sx <= 0 || m.sy <= 0) return null;
      const pxFont = Math.max(10, fontPx * m.sy);
      const octx = this.ctx;
      octx.save();
      octx.font = `${weight} ${pxFont.toFixed(2)}px ${fontFamily}`;
      const measured = octx.measureText(String(text || '')).width / m.sx;
      octx.restore();
      return measured;
    },

    drawLine(ctx, line, drawX, topY, col, shadowCol, maxW, lineHeight, align = 'left', opts = null) {
      if (!this.isActiveFor(ctx)) return false;
      if (!line) return true;
      const m = this.getTransformInfo(ctx);
      if (m.sx <= 0 || m.sy <= 0) return false;

      const fontPx = (opts && Number.isFinite(opts.fontPx))
        ? opts.fontPx
        : clamp((lineHeight || 9) - 1.4, 5.8, 8.6);
      const pxFont = Math.max(10, fontPx * m.sy);
      const fillCol = (opts && opts.preserveColor) ? (col || '#ffffff') : normalizeReadableTextColor(col);
      const hasShadow = shadowCol !== null && shadowCol !== undefined && shadowCol !== false;
      const strokeCol = (opts && opts.strokeCol !== undefined)
        ? opts.strokeCol
        : (hasShadow ? ((shadowCol && shadowCol !== fillCol) ? shadowCol : '#000000') : 'rgba(0, 0, 0, 0.72)');
      const weight = (opts && opts.weight) || '700';
      const fontFamily = (opts && opts.fontFamily) || '"Fredoka", "Segoe UI", system-ui, sans-serif';
      const baseline = (opts && opts.textBaseline) || 'alphabetic';

      const octx = this.ctx;
      octx.save();
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.imageSmoothingEnabled = true;
      octx.globalCompositeOperation = 'source-over';
      octx.globalAlpha = typeof ctx.globalAlpha === 'number' ? clamp(ctx.globalAlpha, 0, 1) : 1;

      for (const cl of this._clipStack) {
        octx.beginPath();
        octx.rect(cl.x, cl.y, cl.w, cl.h);
        octx.clip();
      }

      const baseLogicalY = baseline === 'middle' ? topY : (topY + fontPx * 0.92);
      const pxX = m.ma * drawX + m.mc * baseLogicalY + m.me;
      const pxY = m.mb * drawX + m.md * baseLogicalY + m.mf;

      octx.font = `${weight} ${pxFont.toFixed(2)}px ${fontFamily}`;
      octx.textAlign = align === 'center' ? 'center' : (align === 'right' ? 'right' : 'left');
      octx.textBaseline = baseline;
      octx.lineJoin = 'round';
      octx.miterLimit = 2;

      const limitW = (Number.isFinite(maxW) && maxW > 0 && maxW < 900) ? (maxW * m.sx) : undefined;
      const strokeW = (opts && opts.strokeWidth !== undefined)
        ? opts.strokeWidth * m.sy
        : Math.max(1.8, pxFont * (hasShadow ? 0.16 : 0.08));

      if (m.rot !== 0) {
        octx.translate(pxX, pxY);
        octx.rotate(m.rot);
        if (strokeW > 0 && strokeCol) {
          octx.lineWidth = strokeW;
          octx.strokeStyle = strokeCol;
          if (limitW !== undefined) octx.strokeText(line, 0, 0, limitW);
          else octx.strokeText(line, 0, 0);
        }
        octx.fillStyle = fillCol;
        if (limitW !== undefined) octx.fillText(line, 0, 0, limitW);
        else octx.fillText(line, 0, 0);
      } else {
        if (strokeW > 0 && strokeCol) {
          octx.lineWidth = strokeW;
          octx.strokeStyle = strokeCol;
          if (limitW !== undefined) octx.strokeText(line, pxX, pxY, limitW);
          else octx.strokeText(line, pxX, pxY);
        }
        octx.fillStyle = fillCol;
        if (limitW !== undefined) octx.fillText(line, pxX, pxY, limitW);
        else octx.fillText(line, pxX, pxY);
      }

      octx.restore();
      return true;
    }
  };

  function renderHDCanvasLine(ctx, line, drawX, topY, col, shadowCol, maxW, lineHeight, align = 'left', opts = null) {
    if (!line) return true;
    // Caminho principal no navegador real: desenha diretamente no Overlay HiDPI nativo
    if (TextOverlay.isActiveFor(ctx)) {
      return TextOverlay.drawLine(ctx, line, drawX, topY, col, shadowCol, maxW, lineHeight, align, opts);
    }
    // Fallback seguro para ambientes Node / mock canvas / offscreen canvas
    if (!ctx || typeof ctx.fillText !== 'function') return false;
    const fontPx = (opts && Number.isFinite(opts.fontPx))
      ? Math.round(Math.max(5, opts.fontPx))
      : Math.round(Math.max(6, Math.min(8.5, (lineHeight || 9) - 2)));
    const fillCol = (opts && opts.preserveColor) ? (col || '#ffffff') : normalizeReadableTextColor(col);
    const strokeCol = (shadowCol && shadowCol !== fillCol) ? shadowCol : '#000000';
    if (typeof ctx.save === 'function') ctx.save();
    ctx.font = `700 ${fontPx}px "Fredoka", "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = align === 'center' ? 'center' : (align === 'right' ? 'right' : 'left');
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = 1;
    ctx.strokeStyle = strokeCol;
    const baseY = Math.round(topY + fontPx * 0.9);
    const dx = Math.round(drawX);
    const limitW = (Number.isFinite(maxW) && maxW > 0 && maxW < 900) ? Math.round(maxW) : undefined;
    if (typeof ctx.strokeText === 'function') {
      if (limitW !== undefined) ctx.strokeText(line, dx, baseY, limitW);
      else ctx.strokeText(line, dx, baseY);
    }
    ctx.fillStyle = fillCol;
    if (limitW !== undefined) ctx.fillText(line, dx, baseY, limitW);
    else ctx.fillText(line, dx, baseY);
    if (typeof ctx.restore === 'function') ctx.restore();
    return true;
  }

  function drawPixelText(ctx, text, x, y, col = '#ffea31', shadowCol = '#000000', maxWidth = 999, lineHeight = 10, align = 'left') {
    x = R(x); y = R(y);
    const useOverlayMeasure = TextOverlay.isActiveFor(ctx);
    const fontPx = clamp((lineHeight || 9) - 1.4, 5.8, 8.6);
    const measureFn = useOverlayMeasure
      ? (s) => {
          const w = TextOverlay.measureLogicalText(ctx, s, fontPx);
          return w !== null ? w : measurePixelText(s);
        }
      : measurePixelText;
    const spaceW = useOverlayMeasure ? Math.max(2.2, fontPx * 0.34) : 3;
    const lines = wrapPixelLines(text, maxWidth, measureFn, spaceW);
    let cy = y;
    for (const line of lines) {
      let drawX = x;
      if (align === 'center') {
        drawX = x + maxWidth / 2;
      } else if (align === 'right') {
        drawX = x + maxWidth;
      }
      if (!renderHDCanvasLine(ctx, line, drawX, cy, col, shadowCol, maxWidth, lineHeight, align)) {
        const lw = measurePixelText(line);
        let cx = x;
        if (align === 'center') {
          cx = R(x + (maxWidth - lw) / 2);
        } else if (align === 'right') {
          cx = R(x + maxWidth - lw);
        }
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === ' ') cx += 3;
          else cx += drawPixelChar(ctx, ch, cx, cy, col, shadowCol);
        }
      }
      cy += lineHeight;
    }
    return lines.length * lineHeight;
  }

  function drawPixelTextCentered(ctx, text, centerX, y, col = '#ffea31', shadowCol = '#000000', maxWidth = 280, lineHeight = 10) {
    const useOverlayMeasure = TextOverlay.isActiveFor(ctx);
    const fontPx = clamp((lineHeight || 9) - 1.4, 5.8, 8.6);
    const measureFn = useOverlayMeasure
      ? (s) => {
          const w = TextOverlay.measureLogicalText(ctx, s, fontPx);
          return w !== null ? w : measurePixelText(s);
        }
      : measurePixelText;
    const spaceW = useOverlayMeasure ? Math.max(2.2, fontPx * 0.34) : 3;
    const lines = wrapPixelLines(text, maxWidth, measureFn, spaceW);
    let cy = R(y);
    for (const line of lines) {
      if (!renderHDCanvasLine(ctx, line, centerX, cy, col, shadowCol, maxWidth, lineHeight, 'center')) {
        const lw = measurePixelText(line);
        let cx = R(centerX - lw / 2);
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === ' ') cx += 3;
          else cx += drawPixelChar(ctx, ch, cx, cy, col, shadowCol);
        }
      }
      cy += lineHeight;
    }
    return lines.length * lineHeight;
  }

  // ============================================================================
  // MOTOR DE TEXTO JUSTIFICADO E DESTAQUE DINÂMICO (Rich Tokens & Justified Wrapping)
  // Permite marcação de cores vivas ({cyan:...}, {gold:...}, {green:...}, {pink:...}, **...**)
  // e distribuição justificada de texto para ocupar harmoniosamente os cards de tutorial.
  // ============================================================================
  const RICH_COLOR_MAP = {
    cyan: '#38bdf8',
    blue: '#38bdf8',
    light_blue: '#7aeaff',
    gold: '#fbbf24',
    yellow: '#ffe887',
    green: '#4ade80',
    emerald: '#8ed46a',
    pink: '#f472b6',
    rose: '#ff80bf',
    orange: '#fb923c',
    fire: '#f97316',
    red: '#f87171',
    white: '#ffffff',
    purple: '#c084fc'
  };

  function parseRichTokens(rawText) {
    if (!rawText) return [];
    const str = String(rawText);
    const regex = /\{([a-zA-Z0-9_#]+):([^}]+)\}|\*\*([^*]+)\*\*/g;
    const tokens = [];
    let lastIndex = 0;
    let pendingPrefix = '';
    let match;

    const CLOSING_PUNCT_ONLY = /^[!?,.:;)\]}»…]+$/;
    const LEADING_CLOSING_PUNCT = /^([!?,.:;)\]}»…"']+)(.*)$/;
    const OPENING_PREFIX_ONLY = /^[(\[{«"']+$/;

    const pushWords = (subText, color, glueLeft = false, allowTrailingPrefix = false) => {
      if (!subText) return;
      const hasLeadingSpace = /^\s/.test(subText);
      const hasTrailingSpace = /\s$/.test(subText);
      const parts = subText.split(/\s+/).filter(Boolean);
      for (let i = 0; i < parts.length; i++) {
        let w = parts[i];
        const isFirst = (i === 0);
        const isLast = (i === parts.length - 1);

        if (pendingPrefix) {
          w = pendingPrefix + w;
          pendingPrefix = '';
        }

        if (tokens.length > 0) {
          if (CLOSING_PUNCT_ONLY.test(w)) {
            tokens[tokens.length - 1].text += w;
            continue;
          }
          if (isFirst && glueLeft && !hasLeadingSpace) {
            const pm = LEADING_CLOSING_PUNCT.exec(w);
            if (pm) {
              tokens[tokens.length - 1].text += pm[1];
              w = pm[2];
              if (!w) continue;
            }
          }
        }

        if (isLast && allowTrailingPrefix && !hasTrailingSpace && OPENING_PREFIX_ONLY.test(w)) {
          pendingPrefix += w;
          continue;
        }

        tokens.push({ text: w, color: color || null });
      }
    };

    while ((match = regex.exec(str)) !== null) {
      if (match.index > lastIndex) {
        pushWords(str.slice(lastIndex, match.index), null, lastIndex > 0, true);
      }
      if (match[1] && match[2] !== undefined) {
        const colKey = match[1].toLowerCase();
        const resolvedColor = RICH_COLOR_MAP[colKey] || (match[1].startsWith('#') ? match[1] : '#38bdf8');
        pushWords(match[2], resolvedColor, match.index === lastIndex && lastIndex > 0, false);
      } else if (match[3] !== undefined) {
        pushWords(match[3], '#fbbf24', match.index === lastIndex && lastIndex > 0, false);
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < str.length) {
      pushWords(str.slice(lastIndex), null, lastIndex > 0, false);
    }

    if (pendingPrefix) {
      tokens.push({ text: pendingPrefix, color: null });
    }

    return tokens;
  }

  function wrapJustifiedLines(text, maxWidth = 999, measureFn = measurePixelText, baseSpace = 3) {
    const rawParagraphs = String(text || '').split('\n');
    const lines = [];

    for (const para of rawParagraphs) {
      const tokens = parseRichTokens(para);
      if (!tokens.length) {
        lines.push({ words: [], justify: false, gapWidth: baseSpace, totalWidth: 0 });
        continue;
      }

      // Pre-calcula larguras de cada palavra
      const measuredTokens = tokens.map(t => ({
        ...t,
        width: measureFn(t.text)
      }));

      let curWords = [];
      let curWordsWidth = 0;

      for (let i = 0; i < measuredTokens.length; i++) {
        const token = measuredTokens[i];
        const nextWordsWidth = curWordsWidth + token.width;
        const defaultSpace = (curWords.length > 0) ? curWords.length * baseSpace : 0;

        if (curWords.length > 0 && (nextWordsWidth + defaultSpace > maxWidth)) {
          const gaps = curWords.length - 1;
          const extra = maxWidth - curWordsWidth;
          const gapW = gaps > 0 ? (extra / gaps) : baseSpace;
          const finalGap = gaps > 0 ? Math.max(baseSpace, Math.min(gapW, baseSpace * 3.2)) : baseSpace;
          lines.push({
            words: curWords,
            justify: gaps > 0,
            gapWidth: finalGap,
            totalWidth: curWordsWidth + gaps * finalGap
          });
          curWords = [token];
          curWordsWidth = token.width;
        } else {
          curWords.push(token);
          curWordsWidth += token.width;
        }
      }

      if (curWords.length > 0) {
        // Última linha do parágrafo nunca é justificada em largura total
        lines.push({
          words: curWords,
          justify: false,
          gapWidth: baseSpace,
          totalWidth: curWordsWidth + (curWords.length - 1) * baseSpace
        });
      }
    }

    return lines;
  }

  function drawJustifiedPixelText(ctx, text, x, y, maxWidth = 999, lineHeight = 11, defaultCol = '#ffea31', shadowCol = '#000000') {
    x = R(x);
    y = R(y);
    const useOverlay = TextOverlay.isActiveFor(ctx);
    const fontPx = clamp((lineHeight || 10) - 1.4, 5.8, 8.6);
    const measureFn = useOverlay
      ? (s) => {
          const w = TextOverlay.measureLogicalText(ctx, s, fontPx);
          return w !== null ? w : measurePixelText(s);
        }
      : measurePixelText;
    const baseSpace = useOverlay ? Math.max(2.2, fontPx * 0.34) : 3;
    const lines = wrapJustifiedLines(text, maxWidth, measureFn, baseSpace);
    let cy = y;

    for (const line of lines) {
      if (!line.words.length) {
        cy += lineHeight;
        continue;
      }

      let curX = x;
      const gap = line.justify ? line.gapWidth : (useOverlay ? baseSpace : 3.5);

      for (let i = 0; i < line.words.length; i++) {
        const word = line.words[i];
        const col = word.color || defaultCol;
        const rx = useOverlay ? curX : R(curX);

        if (!renderHDCanvasLine(ctx, word.text, rx, cy, col, shadowCol, word.width + 8, lineHeight, 'left', useOverlay ? { fontPx } : null)) {
          let px = R(curX);
          for (let c = 0; c < word.text.length; c++) {
            const ch = word.text[c];
            if (ch === ' ') px += 3;
            else px += drawPixelChar(ctx, ch, px, cy, col, shadowCol);
          }
        }

        curX += word.width + gap;
      }

      cy += lineHeight;
    }

    return lines.length * lineHeight;
  }

  // ============================================================================
  // MOLDURA DE PERGAMINHO / CAIXA DE ALTO CONTRASTE ESTILO OWLBOY (drawParchmentBox)
  // Fundo escuro profundo (#1e2236 / #282c44) para máximo contraste do texto
  // amarelo com borda preta (diálogos/tutoriais) e branco/azul (menus/HUD).
  // ============================================================================
  function drawParchmentBox(ctx, bx, by, bw, bh, opts = {}) {
    bx = R(bx); by = R(by); bw = R(bw); bh = R(bh);
    const hc = typeof CanvasA11y !== 'undefined' && CanvasA11y.isHighContrast();
    TextOverlay.clearLogicalRect(ctx, bx, by, bw, bh);
    // Sombra projetada suave sob a caixa
    ctx.fillStyle = hc ? 'rgba(0, 0, 0, 0.85)' : 'rgba(8, 6, 14, 0.6)';
    ctx.fillRect(bx + 2, by + 3, bw, bh);

    // Borda externa escura (#14111c) com cantos chanfrados
    ctx.fillStyle = hc ? '#000000' : '#14111c';
    ctx.fillRect(bx + 1, by, bw - 2, bh);
    ctx.fillRect(bx, by + 1, bw, bh - 2);

    // Fundo de alto contraste (#262338) + miolo escuro (#1c1a2b)
    ctx.fillStyle = hc ? '#070a18' : '#262338';
    ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
    ctx.fillStyle = hc ? '#040610' : '#1c1a2b';
    ctx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);

    // Borda interna dourada/bronze (#bfa36f) + cantoneiras (#d9bf86)
    ctx.fillStyle = hc ? '#ffffff' : '#8c7d70';
    ctx.fillRect(bx + 2, by + 2, bw - 4, 1);
    ctx.fillRect(bx + 2, by + bh - 3, bw - 4, 1);
    ctx.fillRect(bx + 2, by + 2, 1, bh - 4);
    ctx.fillRect(bx + bw - 3, by + 2, 1, bh - 4);

    ctx.fillStyle = hc ? '#ffea31' : '#bfa36f';
    ctx.fillRect(bx + 2, by + 2, 3, 2);
    ctx.fillRect(bx + bw - 5, by + 2, 3, 2);
    ctx.fillRect(bx + 2, by + bh - 4, 3, 2);
    ctx.fillRect(bx + bw - 5, by + bh - 4, 3, 2);

    // Faixa opcional de cabeçalho
    if (opts.headerH) {
      const hh = opts.headerH;
      ctx.fillStyle = hc ? '#0d1a38' : (opts.headerBg || '#3d2b24');
      ctx.fillRect(bx + 3, by + 3, bw - 6, hh);
      ctx.fillStyle = hc ? '#ffea31' : '#8c7d70';
      ctx.fillRect(bx + 3, by + 3 + hh, bw - 6, 1);
    }

    // Rabicho do balão de fala apontando para o personagem que está falando
    if (opts.tailX !== undefined) {
      const tx = clamp(R(opts.tailX), bx + 18, bx + bw - 18);
      const dir = opts.tailDir || 'up';
      if (dir === 'up') {
        for (let i = 0; i < 6; i++) {
          const hw = 5 - i;
          ctx.fillStyle = '#2c221e';
          ctx.fillRect(tx - hw - 1, by - i, hw * 2 + 3, 1);
          ctx.fillStyle = i < 2 ? '#f4eedf' : '#e8dfc9';
          ctx.fillRect(tx - hw, by - i + 1, hw * 2 + 1, 1);
        }
      } else if (dir === 'down') {
        for (let i = 0; i < 6; i++) {
          const hw = 5 - i;
          ctx.fillStyle = '#2c221e';
          ctx.fillRect(tx - hw - 1, by + bh - 1 + i, hw * 2 + 3, 1);
          ctx.fillStyle = i < 2 ? '#f4eedf' : '#e8dfc9';
          ctx.fillRect(tx - hw, by + bh - 2 + i, hw * 2 + 1, 1);
        }
      }
    }
  }


  // ============================================================================
  // 1B. CAMADA UNIFICADA DE ACESSIBILIDADE (CrystalSettings, CrystalNarrator, CanvasA11y)
  // ============================================================================
  const CrystalSettings = (() => {
    const STORAGE_KEY = 'crystal-campaign-v4';
    const DEFAULTS = Object.freeze({
      music: 0.5,
      fx: 0.5,
      muted: false,
      voice: false,
      contrast: false,
      colorblind: false,
      motion: false,
      assist: false,
      frameScale: 1
    });
    let state = { ...DEFAULTS };
    const listeners = new Set();

    function sanitize(raw) {
      const out = {};
      if (!raw || typeof raw !== 'object') return out;
      for (const k of ['music', 'fx']) {
        if (Number.isFinite(Number(raw[k])) && raw[k] !== '' && raw[k] !== null && raw[k] !== undefined) {
          let v = Number(raw[k]);
          if (v > 1) v = v / 100;
          if (v > 0 && v <= 0.02) v = 0.5;
          out[k] = clamp(v, 0, 1);
        }
      }
      for (const k of ['muted', 'voice', 'contrast', 'colorblind', 'motion', 'assist']) {
        if (typeof raw[k] === 'boolean') out[k] = raw[k];
      }
      if (Number.isFinite(Number(raw.frameScale)) && raw.frameScale !== '' && raw.frameScale !== null && raw.frameScale !== undefined) {
        let fs = Number(raw.frameScale);
        if (fs > 2) fs = fs / 100;
        out.frameScale = Math.round(clamp(fs, 0.8, 1.2) * 100) / 100;
      }
      return out;
    }

    function getSafeStorage() {
      try {
        if (typeof global === 'undefined') return null;
        if (typeof process !== 'undefined' && process?.versions?.node) {
          const desc = Object.getOwnPropertyDescriptor(global, 'localStorage');
          if (!desc || typeof desc.get === 'function') return null;
        }
        const ls = global.localStorage;
        if (ls && typeof ls.getItem === 'function' && typeof ls.setItem === 'function') {
          return ls;
        }
      } catch (_) {}
      return null;
    }

    function load() {
      let parsed = null;
      try {
        const ls = getSafeStorage();
        if (ls) {
          parsed = JSON.parse(ls.getItem(STORAGE_KEY) || 'null');
        }
      } catch (_) {
        parsed = null;
      }
      const clean = parsed && parsed.settings ? sanitize(parsed.settings) : {};
      state = { ...DEFAULTS, ...clean };
      applyToRuntime({ notifyListeners: false });
      return { ...state };
    }

    function save() {
      try {
        const ls = getSafeStorage();
        if (!ls) return false;
        let existing = {};
        try {
          const raw = ls.getItem(STORAGE_KEY);
          const parsed = raw ? JSON.parse(raw) : null;
          if (parsed && typeof parsed === 'object') existing = parsed;
        } catch (_) {}
        existing.version = existing.version || 4;
        existing.settings = { ...state };
        ls.setItem(STORAGE_KEY, JSON.stringify(existing));
        return true;
      } catch (_) {
        return false;
      }
    }

    function applyToRuntime(opts = {}) {
      if (typeof document !== 'undefined' && document.body && document.body.classList && typeof document.body.classList.toggle === 'function') {
        document.body.classList.toggle('high-contrast', Boolean(state.contrast));
        document.body.classList.toggle('reduce-motion', Boolean(state.motion));
        document.body.classList.toggle('colorblind-mode', Boolean(state.colorblind));
      }
      if (typeof document !== 'undefined' && document.documentElement?.style?.setProperty) {
        document.documentElement.style.setProperty('--game-frame-scale', String(state.frameScale));
      }
      global.CrystalFrameScale = state.frameScale;
      if (typeof GameHUD !== 'undefined' && GameHUD) {
        GameHUD.musicVol = Math.round(state.music * 100);
        GameHUD.sfxVol = Math.round(state.fx * 100);
        GameHUD.muted = Boolean(state.muted);
        GameHUD.reducedMotion = Boolean(state.motion);
        GameHUD.highContrast = Boolean(state.contrast);
        GameHUD.colorblind = Boolean(state.colorblind);
        GameHUD.voice = Boolean(state.voice);
        GameHUD.assist = Boolean(state.assist);
        if (typeof GameHUD.syncAudio === 'function') {
          GameHUD.syncAudio();
        }
      }
      if (!state.voice && typeof CrystalNarrator !== 'undefined') {
        CrystalNarrator.stop();
      }
      if (opts.notifyListeners !== false) {
        for (const fn of listeners) {
          try { fn({ ...state }); } catch (_) {}
        }
      }
    }

    function get() {
      return { ...state };
    }

    function update(patch = {}, opts = {}) {
      const clean = sanitize(patch);
      state = { ...state, ...clean };
      applyToRuntime({ notifyListeners: opts.notifyListeners !== false });
      if (opts.persist !== false) {
        save();
      }
      return { ...state };
    }

    function set(key, val, opts = {}) {
      return update({ [key]: val }, opts);
    }

    function reset(opts = {}) {
      state = { ...DEFAULTS };
      applyToRuntime({ notifyListeners: opts.notifyListeners !== false });
      if (opts.persist !== false) save();
      return { ...state };
    }

    function subscribe(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    return {
      STORAGE_KEY,
      DEFAULTS,
      sanitize,
      load,
      save,
      get,
      update,
      set,
      reset,
      applyToRuntime,
      subscribe
    };
  })();

  const CrystalNarrator = {
    lastSpokenText: '',
    lastSpokenAt: 0,

    stripMarkup(text) {
      return String(text || '')
        .replace(/\{[a-zA-Z0-9_#]+:([^}]*)\}/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    },

    isAvailable() {
      return Boolean(
        typeof global !== 'undefined' &&
        global.speechSynthesis &&
        typeof global.speechSynthesis.speak === 'function'
      );
    },

    stop() {
      try {
        if (typeof global !== 'undefined' && global.speechSynthesis && typeof global.speechSynthesis.cancel === 'function') {
          global.speechSynthesis.cancel();
        }
      } catch (_) {}
    },

    speak(text, opts = {}) {
      const enabled = Boolean(opts.force || CrystalSettings.get().voice);
      if (!enabled) return false;
      const clean = this.stripMarkup(text);
      if (!clean) return false;
      this.lastSpokenText = clean;
      this.lastSpokenAt = Date.now();
      if (!this.isAvailable()) return false;
      try {
        if (opts.interrupt !== false) {
          this.stop();
        }
        const UtteranceCtor = typeof global.SpeechSynthesisUtterance === 'function'
          ? global.SpeechSynthesisUtterance
          : null;
        const utter = UtteranceCtor ? new UtteranceCtor(clean) : { text: clean };
        utter.lang = 'pt-BR';
        utter.rate = Number.isFinite(opts.rate) ? opts.rate : 0.95;
        utter.pitch = Number.isFinite(opts.pitch) ? opts.pitch : 1.0;
        global.speechSynthesis.speak(utter);
        return true;
      } catch (_) {
        return false;
      }
    },

    announce(text, opts = {}) {
      return CanvasA11y.announce(text, { ...opts, speak: opts.speak !== false });
    }
  };

  const CanvasA11y = {
    lastAnnouncement: '',

    isHighContrast() {
      const s = CrystalSettings.get();
      if (s.contrast) return true;
      if (typeof GameHUD !== 'undefined' && GameHUD.highContrast) return true;
      if (typeof document !== 'undefined' && document.body?.classList?.contains?.('high-contrast')) return true;
      return false;
    },

    isColorblind() {
      const s = CrystalSettings.get();
      if (s.colorblind) return true;
      if (typeof GameHUD !== 'undefined' && GameHUD.colorblind) return true;
      if (typeof document !== 'undefined' && document.body?.classList?.contains?.('colorblind-mode')) return true;
      return false;
    },

    ensureLiveRegion() {
      if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return null;
      let el = document.getElementById('crystalAriaLive');
      if (!el && typeof document.createElement === 'function' && document.body && typeof document.body.appendChild === 'function') {
        el = document.createElement('div');
        el.id = 'crystalAriaLive';
        el.className = 'sr-only';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        el.setAttribute('aria-atomic', 'true');
        document.body.appendChild(el);
      }
      return el;
    },

    announce(text, opts = {}) {
      const clean = CrystalNarrator.stripMarkup(text);
      if (!clean) return '';
      this.lastAnnouncement = clean;
      const el = this.ensureLiveRegion();
      if (el) {
        if (el.textContent === clean) el.textContent = '';
        el.textContent = clean;
      }
      if (opts.speak !== false && CrystalSettings.get().voice) {
        CrystalNarrator.speak(clean, opts);
      }
      return clean;
    },

    drawHighContrastScrim(ctx, alpha = 0.56) {
      if (!ctx || !this.isHighContrast()) return false;
      if (typeof ctx.save === 'function') ctx.save();
      ctx.fillStyle = `rgba(4, 6, 18, ${clamp(alpha, 0.25, 0.88)})`;
      ctx.fillRect(0, 20, W, H - 20);
      if (typeof ctx.restore === 'function') ctx.restore();
      return true;
    },

    getGemAccessibilityProfile(type = 'white', isShadow = false) {
      const shapeByType = {
        white: 'circle',
        rose: 'diamond',
        opal: 'triangle',
        citrine: 'square',
        aqua: 'drop',
        emerald: 'hex'
      };
      const shape = shapeByType[type] || 'circle';
      const cb = this.isColorblind();
      const hc = this.isHighContrast();

      if (cb) {
        // Paleta Okabe-Ito amigável a daltonismo (protanopia, deuteranopia e tritanopia)
        const cbPure = {
          white:   { core: '#ffffff', mid: '#56b4e9', rim: '#002b49', spec: '#ffffff', link: '#56b4e9', badgeCol: '#bae6fd' },
          rose:    { core: '#fff7fb', mid: '#cc79a7', rim: '#4a1034', spec: '#ffffff', link: '#cc79a7', badgeCol: '#fbcfe8' },
          opal:    { core: '#fff8ec', mid: '#d55e00', rim: '#431400', spec: '#fff0b8', link: '#e69f00', badgeCol: '#fed7aa' },
          citrine: { core: '#fffff0', mid: '#f0e442', rim: '#3f3500', spec: '#ffffff', link: '#e69f00', badgeCol: '#fef08a' },
          aqua:    { core: '#f0fffc', mid: '#009e73', rim: '#002e20', spec: '#ffffff', link: '#009e73', badgeCol: '#99f6e4' },
          emerald: { core: '#f0fff4', mid: '#0072b2', rim: '#001d36', spec: '#ffffff', link: '#56b4e9', badgeCol: '#bfdbfe' }
        };
        const cbShadow = {
          white:   { core: '#070914', mid: '#1b3554', rim: '#7dd3fc', spec: '#e0f2fe', link: '#38bdf8', badgeCol: '#7dd3fc' },
          rose:    { core: '#120714', mid: '#521a3e', rim: '#f472b6', spec: '#fce7f3', link: '#cc79a7', badgeCol: '#f472b6' },
          opal:    { core: '#170904', mid: '#592306', rim: '#fb923c', spec: '#ffedd5', link: '#d55e00', badgeCol: '#fb923c' },
          citrine: { core: '#141104', mid: '#4d4206', rim: '#fde047', spec: '#fef9c3', link: '#f0e442', badgeCol: '#fde047' },
          aqua:    { core: '#041410', mid: '#094030', rim: '#34d399', spec: '#d1fae5', link: '#009e73', badgeCol: '#34d399' },
          emerald: { core: '#04101c', mid: '#0b2f52', rim: '#60a5fa', spec: '#dbeafe', link: '#0072b2', badgeCol: '#60a5fa' }
        };
        const pal = (isShadow ? cbShadow[type] : cbPure[type]) || (isShadow ? cbShadow.white : cbPure.white);
        return {
          shape,
          isShadow: Boolean(isShadow),
          colorblind: true,
          highContrast: hc,
          ...pal,
          rim: hc ? (isShadow ? '#ffea31' : '#ffffff') : pal.rim
        };
      }

      return {
        shape,
        isShadow: Boolean(isShadow),
        colorblind: false,
        highContrast: hc,
        core: null,
        mid: null,
        rim: hc ? (isShadow ? '#ffea31' : '#ffffff') : null,
        spec: null,
        link: null,
        badgeCol: isShadow ? '#e9d5ff' : '#ffffff'
      };
    },

    drawCodedOrb(ctx, ox, oy, opts = {}) {
      if (!ctx) return;
      const x = RH(ox);
      const y = RH(oy);
      const type = opts.type || 'white';
      const isShadow = Boolean(opts.shadow);
      const pulse = Boolean(opts.pulse);
      const prof = this.getGemAccessibilityProfile(type, isShadow);
      const rimCol = prof.rim || opts.rimCol || (isShadow ? '#9333ea' : '#1e3a4d');
      const midCol = prof.mid || opts.midCol || (isShadow ? '#241442' : '#7fd4e6');
      const coreCol = prof.core || opts.coreCol || (isShadow ? '#0d0317' : '#fffdf2');
      const specCol = prof.spec || opts.specCol || '#ffffff';
      const shape = prof.shape;

      if (pulse) {
        ctx.fillStyle = '#fff6cc';
        ctx.fillRect(x - 3.5, y - 1.5, 7, 3);
        ctx.fillRect(x - 1.5, y - 3.5, 3, 7);
      }

      if (shape === 'diamond') {
        // Quartzo Rosa: orbe em losango nítido
        ctx.fillStyle = rimCol;
        ctx.fillRect(x - 3, y - 1, 6, 2);
        ctx.fillRect(x - 2, y - 2, 4, 4);
        ctx.fillRect(x - 1, y - 3, 2, 6);
        ctx.fillStyle = midCol;
        ctx.fillRect(x - 2, y - 1, 4, 2);
        ctx.fillRect(x - 1, y - 2, 2, 4);
        ctx.fillStyle = coreCol;
        ctx.fillRect(x - 1, y - 1, 2, 2);
        ctx.fillStyle = specCol;
        ctx.fillRect(x, y - 2, 1, 1);
      } else if (shape === 'triangle') {
        // Opala de Fogo: orbe triangular pontiagudo
        ctx.fillStyle = rimCol;
        ctx.fillRect(x - 3, y + 1, 6, 2);
        ctx.fillRect(x - 2, y - 1, 4, 3);
        ctx.fillRect(x - 1, y - 3, 2, 2);
        ctx.fillStyle = midCol;
        ctx.fillRect(x - 2, y + 1, 4, 1);
        ctx.fillRect(x - 1, y - 2, 2, 3);
        ctx.fillStyle = coreCol;
        ctx.fillRect(x - 1, y, 2, 1);
        ctx.fillStyle = specCol;
        ctx.fillRect(x - 1, y - 2, 1, 1);
      } else if (shape === 'square') {
        // Citrino: orbe quadrado chanfrado
        const r = pulse ? 3.0 : 2.5;
        ctx.fillStyle = rimCol;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        ctx.fillStyle = midCol;
        ctx.fillRect(x - r + 0.5, y - r + 0.5, r * 2 - 1, r * 2 - 1);
        ctx.fillStyle = coreCol;
        ctx.fillRect(x - 1, y - 1, 2, 2);
        ctx.fillStyle = specCol;
        ctx.fillRect(x - r + 0.5, y - r + 0.5, 1, 1);
      } else if (shape === 'drop') {
        // Água-Marinha: gota alongada
        ctx.fillStyle = rimCol;
        ctx.fillRect(x - 1, y - 3.5, 2, 2);
        ctx.fillRect(x - 2, y - 1.5, 4, 2);
        ctx.fillRect(x - 2.5, y + 0.5, 5, 2.5);
        ctx.fillStyle = midCol;
        ctx.fillRect(x - 1, y - 2, 2, 3);
        ctx.fillRect(x - 1.5, y, 3, 2);
        ctx.fillStyle = coreCol;
        ctx.fillRect(x - 0.5, y, 1, 1.5);
        ctx.fillStyle = specCol;
        ctx.fillRect(x - 1, y - 2, 1, 1);
      } else {
        // Quartzo Branco / padrão: círculo
        const r = pulse ? 3.0 : 2.5;
        ctx.fillStyle = rimCol;
        ctx.fillRect(x - r, y - r + 0.5, r * 2, r * 2 - 1);
        ctx.fillRect(x - r + 0.5, y - r, r * 2 - 1, r * 2);
        ctx.fillStyle = midCol;
        ctx.fillRect(x - r + 0.5, y - r + 0.5, r * 2 - 1, r * 2 - 1);
        ctx.fillStyle = coreCol;
        ctx.fillRect(x - 1, y - 1, 2, 2);
        ctx.fillStyle = specCol;
        ctx.fillRect(x - 1, y - 1.5, 1, 1);
      }

      if (isShadow) {
        // Marca interna sombria de alto contraste (fenda central) para distinguir puro vs sombra sem depender só de cor
        ctx.fillStyle = specCol;
        ctx.fillRect(x - 0.5, y - 0.5, 1, 1);
      }
    },

    drawGemTypeBadge(ctx, cx, cy, type = 'white', isShadow = false) {
      if (!ctx || (!this.isColorblind() && !this.isHighContrast())) return;
      const prof = this.getGemAccessibilityProfile(type, isShadow);
      const bx = R(cx), by = R(cy);
      ctx.fillStyle = '#050712';
      ctx.fillRect(bx - 3, by - 3, 6, 6);
      ctx.fillStyle = prof.badgeCol || '#ffffff';
      if (prof.shape === 'diamond') {
        ctx.fillRect(bx - 2, by, 4, 1);
        ctx.fillRect(bx - 1, by - 1, 2, 3);
        ctx.fillRect(bx, by - 2, 1, 5);
      } else if (prof.shape === 'triangle') {
        ctx.fillRect(bx - 2, by + 1, 4, 1);
        ctx.fillRect(bx - 1, by, 2, 1);
        ctx.fillRect(bx, by - 2, 1, 2);
      } else if (prof.shape === 'square') {
        ctx.fillRect(bx - 2, by - 2, 4, 4);
      } else if (prof.shape === 'drop') {
        ctx.fillRect(bx, by - 2, 1, 2);
        ctx.fillRect(bx - 1, by, 3, 2);
      } else {
        ctx.fillRect(bx - 1, by - 2, 2, 4);
        ctx.fillRect(bx - 2, by - 1, 4, 2);
      }
      if (isShadow) {
        ctx.fillStyle = '#050712';
        ctx.fillRect(bx, by, 1, 1);
      }
    },

    drawFocusRing(ctx, target, t = 0, opts = {}) {
      if (!ctx || !target) return;
      const reduced = Boolean(opts.reducedMotion ?? (typeof GameHUD !== 'undefined' && GameHUD.reducedMotion));
      const pulse = reduced ? 0 : (Math.floor(t * 6) & 1);
      const outerCol = opts.outerCol || '#050712';
      const innerCol = opts.innerCol || (pulse ? '#ffffff' : '#ffea31');
      let x0, y0, x1, y1;
      if (Number.isFinite(target.w) && Number.isFinite(target.h)) {
        const pad = (opts.pad ?? 2) + (pulse ? 1 : 0);
        x0 = R(target.x - pad);
        y0 = R(target.y - pad);
        x1 = R(target.x + target.w + pad);
        y1 = R(target.y + target.h + pad);
      } else {
        const rx = Math.max(12, R((target.rx || target.r || 14) + (pulse ? 1 : 0)));
        const ry = Math.max(12, R((target.ry || target.r || 14) + (pulse ? 1 : 0)));
        x0 = R(target.x - rx);
        y0 = R(target.y - ry);
        x1 = R(target.x + rx);
        y1 = R(target.y + ry);
      }
      const w = Math.max(6, x1 - x0);
      const h = Math.max(6, y1 - y0);

      // Contorno externo escuro de 1px para garantir contraste em qualquer bioma
      ctx.fillStyle = outerCol;
      ctx.fillRect(x0 - 1, y0 - 1, w + 2, 1);
      ctx.fillRect(x0 - 1, y1, w + 2, 1);
      ctx.fillRect(x0 - 1, y0, 1, h);
      ctx.fillRect(x1, y0, 1, h);

      // Moldura principal do cursor de foco em pixel art
      ctx.fillStyle = innerCol;
      ctx.fillRect(x0, y0, w, 1);
      ctx.fillRect(x0, y1 - 1, w, 1);
      ctx.fillRect(x0, y0, 1, h);
      ctx.fillRect(x1 - 1, y0, 1, h);

      // Cantos chanfrados reforçados (estilo pixel art)
      ctx.fillStyle = '#ffea31';
      ctx.fillRect(x0, y0, 4, 2);
      ctx.fillRect(x0, y0, 2, 4);
      ctx.fillRect(x1 - 4, y0, 4, 2);
      ctx.fillRect(x1 - 2, y0, 2, 4);
      ctx.fillRect(x0, y1 - 2, 4, 2);
      ctx.fillRect(x0, y1 - 4, 2, 4);
      ctx.fillRect(x1 - 4, y1 - 2, 4, 2);
      ctx.fillRect(x1 - 2, y1 - 4, 2, 4);
    }
  };

  // ============================================================================
  // 1. BANCO CENTRAL DE ANIMAÇÕES REUTILIZÁVEIS EM LOOP (SpriteBank)
  // Criado UMA ÚNICA VEZ e instanciado em todas as cutscenes e fases do jogo.
  // ============================================================================
  function decodeHiBitFrame(rows = [], pal = {}, editFn = null) {
    const W = 64, H = 64;
    const [c, x] = mk(W, H);
    c.hib = true;
    if (!Array.isArray(rows) || !rows.length) {
      if (editFn) editFn(x, () => {});
      return c;
    }
    const put = (px, py, col) => {
      const ix = Math.round(px), iy = Math.round(py);
      if (ix >= 0 && iy >= 0 && ix < W && iy < H && col) {
        x.fillStyle = col;
        x.fillRect(ix, iy, 1, 1);
      }
    };
    for (let sy = 0; sy < rows.length && sy < H; sy++) {
      const row = rows[sy];
      for (let sx = 0; sx < row.length && sx < W; sx++) {
        const ch = row[sx];
        if (!ch || ch === '.') continue;
        const col = pal[ch];
        if (col) {
          x.fillStyle = col;
          x.fillRect(sx, sy, 1, 1);
        }
      }
    }
    if (editFn) editFn(x, put);
    return c;
  }

  function buildBreathingFrame(rows = [], pal = {}, cutY, editFn = null) {
    const W = 64, H = 64;
    const [c, x] = mk(W, H);
    c.hib = true;
    if (!Array.isArray(rows) || !rows.length) return c;
    const put = (px, py, col) => {
      const ix = Math.round(px), iy = Math.round(py);
      if (ix >= 0 && iy >= 0 && ix < W && iy < H && col) {
        x.fillStyle = col;
        x.fillRect(ix, iy, 1, 1);
      }
    };
    for (let sy = cutY; sy < rows.length && sy < H; sy++) {
      const row = rows[sy];
      for (let sx = 0; sx < row.length && sx < W; sx++) {
        const ch = row[sx];
        if (ch && ch !== '.' && pal[ch]) put(sx, sy, pal[ch]);
      }
    }
    for (let sy = 0; sy <= cutY && sy < rows.length; sy++) {
      const row = rows[sy];
      for (let sx = 0; sx < row.length && sx < W; sx++) {
        const ch = row[sx];
        if (ch && ch !== '.' && pal[ch]) put(sx, sy - 1, pal[ch]);
      }
    }
    if (editFn) editFn(x, put);
    return c;
  }

  function buildOffsetFrame(rows = [], pal = {}, dyOffset, editFn = null) {
    const W = 64, H = 64;
    const [c, x] = mk(W, H);
    c.hib = true;
    if (!Array.isArray(rows) || !rows.length) return c;
    const put = (px, py, col) => {
      const ix = Math.round(px), iy = Math.round(py);
      if (ix >= 0 && iy >= 0 && ix < W && iy < H && col) {
        x.fillStyle = col;
        x.fillRect(ix, iy, 1, 1);
      }
    };
    for (let sy = 0; sy < rows.length; sy++) {
      const dy = sy + dyOffset;
      if (dy < 0 || dy >= H) continue;
      const row = rows[sy];
      for (let sx = 0; sx < row.length && sx < W; sx++) {
        const ch = row[sx];
        if (ch && ch !== '.' && pal[ch]) put(sx, dy, pal[ch]);
      }
    }
    if (editFn) editFn(x, put);
    return c;
  }

  function buildSilhouetteFrame(rows = [], pal = {}, core, rim, accentFn) {
    const W = 64, H = 64;
    const [c, x] = mk(W, H);
    c.hib = true;
    if (!Array.isArray(rows) || !rows.length) return c;
    for (let sy = 0; sy < H; sy++) {
      const row = rows[sy] || '';
      for (let sx = 0; sx < W; sx++) {
        const ch = row[sx];
        if (!ch || ch === '.') continue;
        const nL = sx > 0 ? row[sx - 1] : '.';
        const nR = sx < W - 1 ? row[sx + 1] : '.';
        const nU = sy > 0 ? (rows[sy - 1] || '')[sx] : '.';
        const nD = sy < H - 1 ? (rows[sy + 1] || '')[sx] : '.';
        const isEdge = nL === '.' || nR === '.' || nU === '.' || nD === '.';
        const col = isEdge ? rim : (accentFn ? (accentFn(sx, sy, pal[ch]) || core) : core);
        x.fillStyle = col;
        x.fillRect(sx, sy, 1, 1);
      }
    }
    return c;
  }

  function pickBustIndices(start, totalSrc, dstSize, mustKeep = []) {
    const idxs = [];
    for (let i = 0; i < dstSize; i++) {
      idxs.push(start + Math.floor(((i + 0.5) * totalSrc) / dstSize));
    }
    for (const mkIdx of mustKeep) {
      if (mkIdx < start || mkIdx >= start + totalSrc) continue;
      if (!idxs.includes(mkIdx)) {
        let best = 0;
        let bestD = 999;
        for (let i = 0; i < idxs.length; i++) {
          if (mustKeep.includes(idxs[i])) continue;
          const d = Math.abs(idxs[i] - mkIdx);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        idxs[best] = mkIdx;
        idxs.sort((a, b) => a - b);
      }
    }
    return idxs;
  }

  function buildPortraitFromRows(rows = [], pal = {}, sxOff, syOff, opts = {}) {
    const [c, x] = mk(28, 28);
    c._isDiamondBust = true;
    if (!Array.isArray(rows) || !rows.length) return c;
    const isInsideDiamondMask = (px, py) => (Math.abs(px - 13.5) + Math.abs(py - 13.5)) <= 13.5;
    const put = (px, py, col) => {
      if (px >= 0 && py >= 0 && px < 28 && py < 28 && col && isInsideDiamondMask(px, py)) {
        x.fillStyle = col;
        x.fillRect(px, py, 1, 1);
      }
    };

    if (opts.spanX && opts.spanY) {
      const grid = new Array(64 * 64).fill(null);
      for (let sy = 0; sy < Math.min(64, rows.length); sy++) {
        const row = rows[sy] || '';
        for (let sx = 0; sx < Math.min(64, row.length); sx++) {
          const ch = row[sx];
          if (!ch || ch === '.') continue;
          const col = pal[ch];
          if (col) grid[sy * 64 + sx] = col;
        }
      }
      const putAbs = (sx, sy, col) => {
        const ix = Math.round(sx);
        const iy = Math.round(sy);
        if (ix >= 0 && iy >= 0 && ix < 64 && iy < 64 && col) {
          grid[iy * 64 + ix] = col;
        }
      };
      if (opts.blink && opts.drawBlink) opts.drawBlink(putAbs);
      if (opts.mouthOpen > 0 && opts.drawMouth) opts.drawMouth(putAbs, opts.mouthOpen);

      const xs = pickBustIndices(sxOff, opts.spanX, 28, opts.keepX || []);
      const ys = pickBustIndices(syOff, opts.spanY, 28, opts.keepY || []);
      for (let py = 0; py < 28; py++) {
        const sy = ys[py];
        for (let px = 0; px < 28; px++) {
          if (opts.trimBottomCorners && py >= 19 && (px <= 3 || px >= 24)) continue;
          if (!isInsideDiamondMask(px, py)) continue;
          const sx = xs[px];
          const col = (sy >= 0 && sy < 64 && sx >= 0 && sx < 64) ? grid[sy * 64 + sx] : null;
          if (col) put(px, py, col);
        }
      }
      return c;
    }

    for (let py = 0; py < 28; py++) {
      const sy = py + syOff;
      const row = rows[sy] || '';
      for (let px = 0; px < 28; px++) {
        if (opts.trimBottomCorners && py >= 19 && (px <= 3 || px >= 24)) continue;
        if (!isInsideDiamondMask(px, py)) continue;
        const sx = px + sxOff;
        const ch = row[sx];
        if (!ch || ch === '.') continue;
        const col = pal[ch];
        if (col) put(px, py, col);
      }
    }
    if (opts.blink && opts.drawBlink) opts.drawBlink(put);
    if (opts.mouthOpen > 0 && opts.drawMouth) opts.drawMouth(put, opts.mouthOpen);
    return c;
  }

  function makePortraitSet(builderFn) {
    return {
      idle: [
        builderFn(0, false),
        builderFn(0, false),
        builderFn(0, false),
        builderFn(0, true)
      ],
      talk: [
        builderFn(0, false),
        builderFn(1, false),
        builderFn(2, false),
        builderFn(1, false)
      ]
    };
  }

  // ============================================================================
  // PROTAGONISTA — SPRITES REAIS 64x64 (`main  masculino`) + RETRATO 28x28
  // ============================================================================
  const PROTAG_PIXEL_PALETTE = SPR.PROTAG_PIXEL_PALETTE || {};
  const PROTAG_IDLE_ROWS = SPR.PROTAG_IDLE_ROWS || [];
  const PROTAG_WALK_ROWS = SPR.PROTAG_WALK_ROWS || [];
  const PROTAG_FALL_ROWS = SPR.PROTAG_FALL_ROWS || [];
  const PROTAG_LAND_ROW = SPR.PROTAG_LAND_ROW || [];

  function drawProtagBlink(put, y0) {
    for (const ox of [25, 34]) {
      for (let dx = 0; dx < 4; dx++) {
        put(ox + dx, y0, '#ca7352');
        put(ox + dx, y0 + 1, '#e79b73');
        put(ox + dx, y0 + 2, '#2f1b17');
      }
    }
    put(26, y0 + 3, '#e79b73');
    put(27, y0 + 3, '#e79b73');
  }

  function drawProtagMouth(put, mouthOpen, y0 = 24, xOff = 0, yOff = 0) {
    if (mouthOpen === 1) {
      for (let bx = 30; bx <= 32; bx++) {
        put(bx + xOff, y0 + 1 + yOff, '#3e1b11');
      }
    } else if (mouthOpen >= 2) {
      for (let bx = 30; bx <= 32; bx++) {
        put(bx + xOff, y0 + yOff, '#3e1b11');
        put(bx + xOff, y0 + 1 + yOff, bx === 31 ? '#ee9070' : '#ca7352');
      }
    }
  }

  function buildProtagFallenPose() {
    const [c, x] = mk(64, 64);
    c.hib = true;
    const base = PROTAG_IDLE_ROWS[0] || [];
    for (let sy = 2; sy < 63; sy++) {
      const row = base[sy];
      if (!row) continue;
      for (let sx = 12; sx < 52; sx++) {
        const ch = row[sx];
        if (!ch || ch === '.') continue;
        const col = PROTAG_PIXEL_PALETTE[ch];
        if (!col) continue;
        const dx = 9 + Math.round((sy - 2) * 0.76);
        const dy = 52 + Math.round((sx - 31) * 0.42);
        if (dx >= 0 && dy >= 0 && dx < 64 && dy < 64) {
          x.fillStyle = col;
          x.fillRect(dx, dy, 1, 1);
        }
      }
    }
    return c;
  }

  function buildProtagonistPortrait(mouthOpen, blink) {
    return buildPortraitFromRows(PROTAG_IDLE_ROWS[0], PROTAG_PIXEL_PALETTE, 14, 2, {
      spanX: 35,
      spanY: 35,
      keepX: [25, 26, 30, 31, 32, 34, 37],
      keepY: [19, 20, 21, 24, 25],
      mouthOpen,
      blink,
      drawBlink: (put) => drawProtagBlink(put, 19),
      drawMouth: (put, m) => drawProtagMouth(put, m, 24, 0, 0)
    });
  }

  // ============================================================================
  // PROTAGONISTA FEMININA — SPRITES REAIS 64x64 (`Main Feminino`) + RETRATO 28x28
  // ============================================================================
  const FEMALE_PROTAG_PIXEL_PALETTE = SPR.FEMALE_PROTAG_PIXEL_PALETTE || {};
  const FEMALE_PROTAG_IDLE_ROWS = SPR.FEMALE_PROTAG_IDLE_ROWS || [];
  const FEMALE_PROTAG_WALK_ROWS = SPR.FEMALE_PROTAG_WALK_ROWS || [];

  function drawFemaleProtagBlink(put, y0 = 20) {
    for (const ox of [25, 34]) {
      for (let dx = 0; dx < 4; dx++) {
        put(ox + dx, y0, '#a25e4e');
        put(ox + dx, y0 + 1, '#ca876f');
        put(ox + dx, y0 + 2, '#27191a');
      }
    }
    put(26, y0 + 3, '#ca876f');
    put(27, y0 + 3, '#ca876f');
  }

  function drawFemaleProtagMouth(put, mouthOpen, y0 = 24, xOff = 0, yOff = 0) {
    if (mouthOpen === 1) {
      for (let bx = 30; bx <= 32; bx++) {
        put(bx + xOff, y0 + 1 + yOff, '#34211f');
      }
    } else if (mouthOpen >= 2) {
      for (let bx = 30; bx <= 32; bx++) {
        put(bx + xOff, y0 + yOff, '#34211f');
        put(bx + xOff, y0 + 1 + yOff, bx === 31 ? '#d4bba9' : '#a25e4e');
      }
    }
  }

  function buildFemaleProtagFallenPose() {
    const [c, x] = mk(64, 64);
    c.hib = true;
    const base = FEMALE_PROTAG_IDLE_ROWS[0] || [];
    for (let sy = 2; sy < 63; sy++) {
      const row = base[sy];
      if (!row) continue;
      for (let sx = 12; sx < 52; sx++) {
        const ch = row[sx];
        if (!ch || ch === '.') continue;
        const col = FEMALE_PROTAG_PIXEL_PALETTE[ch];
        if (!col) continue;
        const dx = 9 + Math.round((sy - 2) * 0.76);
        const dy = 52 + Math.round((sx - 31) * 0.42);
        if (dx >= 0 && dy >= 0 && dx < 64 && dy < 64) {
          x.fillStyle = col;
          x.fillRect(dx, dy, 1, 1);
        }
      }
    }
    return c;
  }

  function buildFemaleProtagonistPortrait(mouthOpen, blink) {
    return buildPortraitFromRows(FEMALE_PROTAG_IDLE_ROWS[0], FEMALE_PROTAG_PIXEL_PALETTE, 14, 2, {
      spanX: 35,
      spanY: 35,
      keepX: [25, 26, 30, 31, 32, 34, 37],
      keepY: [20, 21, 24, 25],
      mouthOpen,
      blink,
      drawBlink: (put) => drawFemaleProtagBlink(put, 20),
      drawMouth: (put, m) => drawFemaleProtagMouth(put, m, 24, 0, 0)
    });
  }

  // ============================================================================
  // RAINHA DA "ORDEM" / FADA LIBERTA — SPRITES 64x64 + CORRIDA (`Fada ordem`)
  // ============================================================================
  const ORDEM_FAIRY_PALETTE = SPR.ORDEM_FAIRY_PALETTE || {};
  const ORDEM_FAIRY_ROWS = SPR.ORDEM_FAIRY_ROWS || [];

  function buildMysterySilhouettePortrait(pulseStep) {
    const [c, x] = mk(28, 28);
    c._isDiamondBust = true;
    const isInsideDiamondMask = (px, py) => (Math.abs(px - 13.5) + Math.abs(py - 13.5)) <= 13.5;
    const put = (px, py, col) => {
      if (px >= 0 && py >= 0 && px < 28 && py < 28 && col && isInsideDiamondMask(px, py)) {
        x.fillStyle = col;
        x.fillRect(px, py, 1, 1);
      }
    };
    if (pulseStep > 0) {
      let ringCol = pulseStep === 1 ? '#77eef8' : '#f7d75b';
      drawRing({
        set fillStyle(v) { ringCol = v; },
        fillRect(rx, ry) { put(rx, ry, ringCol); }
      }, 14, 14, 8 + pulseStep, ringCol);
    }
    for (let py = 0; py < 28; py++) {
      const sy = py + 10;
      const row = ORDEM_FAIRY_ROWS[sy] || '';
      for (let px = 0; px < 28; px++) {
        if (py >= 19 && (px <= 3 || px >= 24)) continue;
        if (!isInsideDiamondMask(px, py)) continue;
        const sx = px + 18;
        const ch = row[sx];
        if (!ch || ch === '.') continue;
        const nL = sx > 18 ? row[sx - 1] : '.';
        const nR = sx < 45 ? row[sx + 1] : '.';
        const nU = sy > 10 ? (ORDEM_FAIRY_ROWS[sy - 1] || '')[sx] : '.';
        const nD = sy < 37 ? (ORDEM_FAIRY_ROWS[sy + 1] || '')[sx] : '.';
        const isEdge = nL === '.' || nR === '.' || nU === '.' || nD === '.';
        const isFlower = sx >= 35 && sx <= 42 && sy >= 10 && sy <= 18 && 'CGJKMPQRceijrstvx2'.includes(ch);
        const isWing = sx <= 21 || sx >= 42;
        if (isFlower) {
          put(px, py, 'vx2'.includes(ch) ? (pulseStep ? '#f7d75b' : '#cca252') : (pulseStep ? '#77eef8' : '#527394'));
        } else if (isEdge) {
          put(px, py, pulseStep ? '#95ecf6' : '#527394');
        } else if (isWing) {
          put(px, py, ((px + py) & 1) === 0 ? '#283647' : '#1c2533');
        } else {
          put(px, py, '#161d29');
        }
      }
    }
    if (pulseStep > 0) {
      put(13, 15, '#f1fbfa');
      put(14, 15, '#f1fbfa');
    }
    return c;
  }


  const ORDEM_WALK_PALETTE = SPR.ORDEM_WALK_PALETTE || {};
  const ORDEM_WALK_ROWS = SPR.ORDEM_WALK_ROWS || [];

  function buildOrdemPortrait(mouthOpen, blink) {
    return buildPortraitFromRows(ORDEM_FAIRY_ROWS, ORDEM_FAIRY_PALETTE, 18, 10, {
      trimBottomCorners: true,
      mouthOpen,
      blink,
      drawBlink: (put) => {
        for (const ox of [8, 16]) {
          for (let dx = 0; dx < 3; dx++) {
            put(ox + dx, 10, '#8e3730');
            put(ox + dx, 11, '#b76039');
            put(ox + dx, 12, '#150a28');
          }
        }
      },
      drawMouth: (put, m) => {
        put(12, 15, '#47132a');
        put(13, 15, '#47132a');
        put(14, 15, '#47132a');
        put(13, 16, '#f99475');
        put(14, 16, '#f99475');
        if (m > 1) {
          put(12, 16, '#75262e');
          put(15, 15, '#47132a');
          put(15, 16, '#75262e');
        }
      }
    });
  }

  function buildHiBitOrdem(pose = 'idle0') {
    const W = 64, H = 64;
    const [c, x] = mk(W, H);
    c.hib = true;
    const put = (px, py, col) => {
      const ix = Math.round(px), iy = Math.round(py);
      if (ix >= 0 && iy >= 0 && ix < W && iy < H) {
        x.fillStyle = col;
        x.fillRect(ix, iy, 1, 1);
      }
    };

    const isSil = pose === 'sil0' || pose === 'sil1' || pose === 'sil2';
    const isBlink = pose === 'idle2';
    const isTalk1 = pose === 'talk1';
    const isTalk2 = pose === 'talk2';
    const isSing = pose === 'sing1' || pose === 'sing2';
    const isCeleb = pose === 'celeb0';
    const bobY = (pose === 'idle1' || pose === 'sing1' || pose === 'sil2' || isTalk2)
      ? -1
      : isCeleb
        ? -2
        : 0;
    const wingLift = (pose === 'idle1' || pose === 'sil1' || isTalk1)
      ? 1
      : (pose === 'sing1' || pose === 'celeb0' || pose === 'sil2' || isTalk2)
        ? 2
        : 0;
    const wingPinch = (pose === 'idle1' || pose === 'sing2' || isTalk1) ? 1 : 0;

    const SIL_CORE = '#131824';
    const SIL_MID = '#202b3d';
    const SIL_RIM = pose === 'sil2' ? '#f7d75b' : (pose === 'sil1' ? '#95ecf6' : '#65b8d9');

    for (let sy = 0; sy < 64; sy++) {
      const row = ORDEM_FAIRY_ROWS[sy];
      if (!row) continue;
      for (let sx = 0; sx < 64; sx++) {
        const ch = row[sx];
        if (!ch || ch === '.') continue;

        const isLeftWing = sx <= 19 || (sx <= 21 && sy <= 31);
        const isRightWing = sx >= 44 || (sx >= 42 && sy >= 19 && sy <= 31);
        const isWing = isLeftWing || isRightWing;

        let dx = sx;
        let dy = sy + bobY;

        if (isWing) {
          const dist = Math.max(0, Math.abs(sx - 31.5) - 10);
          dy -= Math.round((wingLift * dist) / 14);
          if (wingPinch && dist > 6) {
            dx += isLeftWing ? 1 : -1;
          }
        }

        if (isSil) {
          const nL = sx > 0 ? row[sx - 1] : '.';
          const nR = sx < 63 ? row[sx + 1] : '.';
          const nU = sy > 0 ? ORDEM_FAIRY_ROWS[sy - 1][sx] : '.';
          const nD = sy < 63 ? ORDEM_FAIRY_ROWS[sy + 1][sx] : '.';
          const isEdge = nL === '.' || nR === '.' || nU === '.' || nD === '.';
          const isFlowerOrGem =
            (sx >= 35 && sx <= 42 && sy >= 10 && sy <= 18 && 'CGJKMPQRceijrstvx2'.includes(ch)) ||
            (sx >= 29 && sx <= 34 && sy >= 37 && sy <= 39 && 'vx2CDGK'.includes(ch));
          if (isEdge) put(dx, dy, SIL_RIM);
          else if (isFlowerOrGem) put(dx, dy, 'vx2'.includes(ch) ? '#f7d75b' : '#77eef8');
          else if (isWing && 'CGJKMPUVq'.includes(ch)) put(dx, dy, SIL_MID);
          else put(dx, dy, SIL_CORE);
        } else {
          const col = ORDEM_FAIRY_PALETTE[ch];
          if (col) put(dx, dy, col);
        }
      }
    }

    if (!isSil) {
      if (isBlink) {
        for (const ox of [26, 34]) {
          for (let i = 0; i < 3; i++) {
            put(ox + i, 20 + bobY, '#8e3730');
            put(ox + i, 21 + bobY, '#b76039');
            put(ox + i, 22 + bobY, '#150a28');
          }
        }
      }

      if (isTalk1 || isTalk2 || isSing || isCeleb) {
        put(30, 25 + bobY, isTalk1 ? '#75262e' : '#47132a');
        put(31, 25 + bobY, '#47132a');
        put(32, 25 + bobY, '#47132a');
        put(33, 25 + bobY, isTalk1 ? '#75262e' : '#47132a');
        put(31, 26 + bobY, '#f99475');
        put(32, 26 + bobY, '#f99475');
        if (isTalk2 || isSing || isCeleb) {
          put(30, 26 + bobY, '#75262e');
          put(33, 26 + bobY, '#75262e');
        }
        if (isSing || isCeleb) {
          put(38, 13 + bobY, '#ffffff');
          put(31, 38 + bobY, '#ffffff');
        }
      }

      if (isCeleb) {
        drawStar(x, 8, 12 + bobY, 2, '#ffffff', '#77eef8');
        drawStar(x, 55, 12 + bobY, 2, '#ffffff', '#e2adf6');
        drawStar(x, 11, 44 + bobY, 2, '#ffffff', '#f7d75b');
        drawStar(x, 52, 44 + bobY, 2, '#ffffff', '#77eef8');
      }
    }

    return c;
  }

  // ============================================================================
  // GUARDIÃS DOS BIOMAS (ARACI, IRECÊ, JUREMA) — SPRITES E RETRATOS REAIS 64x64
  // ============================================================================
  const ARACI_PALETTE = SPR.ARACI_PALETTE || {};
  const ARACI_IDLE_ROW = SPR.ARACI_IDLE_ROW || [];
  const ARACI_WALK_ROWS = SPR.ARACI_WALK_ROWS || [];
  const IRECE_PALETTE = SPR.IRECE_PALETTE || {};
  const IRECE_IDLE_ROW = SPR.IRECE_IDLE_ROW || [];
  const IRECE_WALK_ROWS = SPR.IRECE_WALK_ROWS || [];
  const JUREMA_PALETTE = SPR.JUREMA_PALETTE || {};
  const JUREMA_IDLE_ROW = SPR.JUREMA_IDLE_ROW || [];
  const JUREMA_WALK_ROWS = SPR.JUREMA_WALK_ROWS || [];

  const GUARDIAN_SPRITE_SPECS = {
    araci: {
      pal: ARACI_PALETTE,
      idleRow: ARACI_IDLE_ROW,
      walkRows: ARACI_WALK_ROWS,
      breatheCutY: 46,
      sxOff: 14,
      syOff: 2,
      spanX: 35,
      spanY: 35,
      keepX: [25, 26, 31, 32, 33, 36, 39],
      keepY: [21, 22, 23, 25, 26],
      silCore: '#101c15',
      silRims: ['#68bd59', '#a5e06c', '#f2cc6b'],
      silAccent: (sx, sy, col) => (
        sy <= 15 && col !== '#000000' && col !== '#060302' && col !== '#080706' && col !== '#151413'
          ? '#68bd59'
          : null
      ),
      stars: ['#7ec456', '#f2cc6b', '#7ef08b'],
      starPos: [[14, 18], [49, 16]],
      drawBlink: (put, oxOff = 0, oyOff = 0) => {
        for (const ox of [25, 36]) {
          for (let i = 0; i < 4; i++) {
            put(ox + i + oxOff, 21 + oyOff, '#c86543');
            put(ox + i + oxOff, 22 + oyOff, '#ea9165');
            put(ox + i + oxOff, 23 + oyOff, '#2c150d');
          }
        }
      },
      drawMouth: (put, m, oxOff = 0, oyOff = 0) => {
        if (m === 1) {
          for (let bx = 31; bx <= 33; bx++) put(bx + oxOff, 25 + oyOff, '#482215');
          put(32 + oxOff, 26 + oyOff, '#c86543');
        } else if (m >= 2) {
          for (let bx = 31; bx <= 33; bx++) {
            put(bx + oxOff, 25 + oyOff, '#2c150d');
            put(bx + oxOff, 26 + oyOff, bx === 32 ? '#e12c20' : '#c86543');
          }
        }
      }
    },
    irece: {
      pal: IRECE_PALETTE,
      idleRow: IRECE_IDLE_ROW,
      walkRows: IRECE_WALK_ROWS,
      breatheCutY: 47,
      sxOff: 14,
      syOff: 2,
      spanX: 35,
      spanY: 35,
      keepX: [25, 26, 31, 32, 35, 38],
      keepY: [18, 19, 20, 21, 23, 24],
      silCore: '#050816',
      silRims: ['#e6ffff', '#ffffff', '#ffea70'],
      silAccent: (sx, sy, col) => (
        sx >= 29 && sx <= 34 && sy >= 9 && sy <= 16 &&
        col !== '#000101' && col !== '#020505' && col !== '#0a1720' && col !== '#142135'
          ? '#9ef0ff'
          : null
      ),
      shimmerPos: [31, 12],
      stars: ['#9ef0ff', '#7af7f0', '#f2cc6b'],
      starPos: [[13, 19], [50, 18]],
      drawBlink: (put, oxOff = 0, oyOff = 0) => {
        for (const ox of [25, 35]) {
          for (let i = 0; i < 4; i++) {
            put(ox + i + oxOff, 18 + oyOff, '#d37859');
            put(ox + i + oxOff, 19 + oyOff, '#e28c69');
            put(ox + i + oxOff, 20 + oyOff, '#e28c69');
            put(ox + i + oxOff, 21 + oyOff, '#142135');
          }
        }
      },
      drawMouth: (put, m, oxOff = 0, oyOff = 0) => {
        if (m === 1) {
          put(31 + oxOff, 23 + oyOff, '#1f110c');
          put(32 + oxOff, 23 + oyOff, '#1f110c');
          put(31 + oxOff, 24 + oyOff, '#b65d42');
          put(32 + oxOff, 24 + oyOff, '#b65d42');
        } else if (m >= 2) {
          put(30 + oxOff, 23 + oyOff, '#b65d42');
          put(31 + oxOff, 23 + oyOff, '#1f110c');
          put(32 + oxOff, 23 + oyOff, '#1f110c');
          put(33 + oxOff, 23 + oyOff, '#b65d42');
          put(31 + oxOff, 24 + oyOff, '#85432c');
          put(32 + oxOff, 24 + oyOff, '#85432c');
        }
      }
    },
    jurema: {
      pal: JUREMA_PALETTE,
      idleRow: JUREMA_IDLE_ROW,
      walkRows: JUREMA_WALK_ROWS,
      breatheCutY: 48,
      sxOff: 12,
      syOff: 2,
      spanX: 35,
      spanY: 35,
      keepX: [23, 24, 28, 29, 30, 33, 35],
      keepY: [19, 20, 21, 24, 25],
      silCore: '#241310',
      silRims: ['#d96538', '#ffd35a', '#f2cc6b'],
      silAccent: (sx, sy) => (sx >= 45 && sx <= 54 && sy >= 7 && sy <= 20 ? '#ffd35a' : null),
      shimmerPos: [49, 14],
      stars: ['#ffd35a', '#f7c97e', '#ffb35c'],
      starPos: [[10, 22], [50, 7]],
      drawBlink: (put, oxOff = 0, oyOff = 0) => {
        for (const ox of [23, 33]) {
          for (let i = 0; i < 4; i++) {
            put(ox + i + oxOff, 19 + oyOff, '#d47b44');
            put(ox + i + oxOff, 20 + oyOff, '#f1a079');
            put(ox + i + oxOff, 21 + oyOff, '#2f1a13');
            put(ox + i + oxOff, 22 + oyOff, '#f1a079');
          }
        }
      },
      drawMouth: (put, m, oxOff = 0, oyOff = 0) => {
        if (m === 1) {
          for (let bx = 28; bx <= 30; bx++) {
            put(bx + oxOff, 24 + oyOff, '#2f1a13');
            put(bx + oxOff, 25 + oyOff, '#bd5b31');
          }
        } else if (m >= 2) {
          for (let bx = 28; bx <= 30; bx++) {
            put(bx + oxOff, 24 + oyOff, '#2f1a13');
            put(bx + oxOff, 25 + oyOff, bx === 29 ? '#d47b44' : '#bd5b31');
          }
          put(27 + oxOff, 24 + oyOff, '#5f2813');
          put(31 + oxOff, 24 + oyOff, '#5f2813');
        }
      }
    }
  };

  function makeGuardianActor(spec) {
    const { pal, idleRow, walkRows, breatheCutY, silCore, silRims, silAccent, shimmerPos, stars, starPos, drawBlink, drawMouth } = spec;
    const sil0 = buildSilhouetteFrame(idleRow, pal, silCore, silRims[0], silAccent);
    const sil1 = buildSilhouetteFrame(idleRow, pal, silCore, silRims[1], silAccent);
    const sil2 = buildSilhouetteFrame(idleRow, pal, silCore, silRims[2], silAccent);
    const idle0 = decodeHiBitFrame(idleRow, pal);
    const idle1 = buildBreathingFrame(idleRow, pal, breatheCutY, (x, put) => {
      if (shimmerPos) put(shimmerPos[0], shimmerPos[1] - 1, '#ffffff');
    });
    const idle2 = decodeHiBitFrame(idleRow, pal, (x, put) => drawBlink(put));
    const walk = walkRows.map(rows => decodeHiBitFrame(rows, pal));
    const talk1 = decodeHiBitFrame(idleRow, pal, (x, put) => drawMouth(put, 1));
    const talk2 = decodeHiBitFrame(idleRow, pal, (x, put) => drawMouth(put, 2));
    const sing1 = decodeHiBitFrame(idleRow, pal, (x, put) => {
      drawMouth(put, 1);
      if (shimmerPos) put(shimmerPos[0], shimmerPos[1], '#ffffff');
      drawStar(x, starPos[0][0], starPos[0][1], 2, '#ffffff', stars[0]);
    });
    const sing2 = buildBreathingFrame(idleRow, pal, breatheCutY, (x, put) => {
      drawMouth(put, 2, 0, -1);
      if (shimmerPos) put(shimmerPos[0], shimmerPos[1] - 1, '#ffffff');
      drawStar(x, starPos[1][0], starPos[1][1] - 1, 2, '#ffffff', stars[1]);
    });
    const celeb1 = buildOffsetFrame(idleRow, pal, -1, (x, put) => {
      drawMouth(put, 2, 0, -1);
      drawStar(x, starPos[0][0], starPos[0][1] - 3, 2, '#ffffff', stars[2]);
      drawStar(x, starPos[1][0], starPos[1][1] - 1, 2, '#ffffff', stars[1]);
    });
    const celeb2 = buildOffsetFrame(idleRow, pal, -2, (x, put) => {
      drawMouth(put, 2, 0, -2);
      drawStar(x, starPos[0][0], starPos[0][1] - 5, 2, '#ffffff', stars[0]);
      drawStar(x, starPos[1][0], starPos[1][1] - 3, 2, '#ffffff', stars[2]);
    });
    return {
      back_silhouette: [sil0, sil1, sil2, sil1],
      idle: [idle0, idle0, idle1, idle1],
      idleBlink: idle2,
      walk,
      talk: [idle0, talk1, talk2, talk1],
      sing: [idle0, sing1, sing2, sing1],
      celebrate: [idle0, celeb1, celeb2, celeb1]
    };
  }

  function buildGuardianPortrait(spec, mouthOpen, blink) {
    if (spec.spanX && spec.spanY) {
      return buildPortraitFromRows(spec.idleRow, spec.pal, spec.sxOff, spec.syOff, {
        spanX: spec.spanX,
        spanY: spec.spanY,
        keepX: spec.keepX,
        keepY: spec.keepY,
        mouthOpen,
        blink,
        drawBlink: (put) => spec.drawBlink(put, 0, 0),
        drawMouth: (put, m) => spec.drawMouth(put, m, 0, 0)
      });
    }
    return buildPortraitFromRows(spec.idleRow, spec.pal, spec.sxOff, spec.syOff, {
      mouthOpen,
      blink,
      drawBlink: (put) => spec.drawBlink(put, -spec.sxOff, -spec.syOff),
      drawMouth: (put, m) => spec.drawMouth(put, m, -spec.sxOff, -spec.syOff)
    });
  }

  // Notas musicais em pixel art para o `music_notes_loop`
  const NOTE_SINGLE = fromMap(SPR.NOTE_SINGLE_ROWS || [], SPR.NOTE_SINGLE_PALETTE || {});
  const NOTE_DOUBLE = fromMap(SPR.NOTE_DOUBLE_ROWS || [], SPR.NOTE_DOUBLE_PALETTE || {});

  // ============================================================================
  // ANIMAIS DE PEDRA COM MUSGO E CRISTAIS LUMINOSOS — HI-BIT 38x36 PIXELS (ESTILO OWLBOY)
  // ============================================================================
  // BICHINHOS DE PEDRA MUSICAIS (EXCLUSIVOS DA CAVERNA)
  // Criaturas de pedra arredondadas, expressivas e fofas/caricatas com coroinha
  // de cristais cintilantes, bochechinhas coradas, olhões kawaii e boquinha em "O".
  // ============================================================================
  function buildHiBitStoneAnimal(neonHi, neonMid, isSing = false, frame = 0, cheekCol = '#ff9eb5') {
    const W = 40, H = 38;
    const [c, x] = mk(W, H);
    c.hib = true;
    const put = (px, py, col) => {
      const ix = Math.round(px), iy = Math.round(py);
      if (ix >= 0 && iy >= 0 && ix < W && iy < H) {
        x.fillStyle = col;
        x.fillRect(ix, iy, 1, 1);
      }
    };
    const fillEll = (cx, cy, rx, ry, fn) => {
      for (let py = Math.floor(cy - ry - 1); py <= Math.ceil(cy + ry + 1); py++) {
        for (let px = Math.floor(cx - rx - 1); px <= Math.ceil(cx + rx + 1); px++) {
          const dx = (px - cx) / rx, dy = (py - cy) / ry;
          const d = dx * dx + dy * dy;
          if (d <= 1.0) {
            const col = fn(px, py, dx, dy, d);
            if (col) put(px, py, col);
          }
        }
      }
    };

    const ROCK_0 = '#221c1c'; // contorno
    const ROCK_1 = '#382e2c'; // sombra
    const ROCK_2 = '#544745'; // tom médio
    const ROCK_3 = '#726360'; // brilho
    const ROCK_4 = '#8f807c'; // luz superior
    const MOSS_0 = '#2f5e27';
    const MOSS_1 = '#4e943c';
    const MOSS_2 = '#79bd54';

    const squashY = (isSing && frame === 1) ? -1 : 0;
    const centerY = 23 + squashY;

    // 1. Cristais cintilantes no topo da cabeça
    const crystals = [
      [13, 10 + squashY, 7, -1],
      [20, 7 + squashY, 9, 0],
      [27, 10 + squashY, 7, 1]
    ];
    for (const [cx, cy, h, lean] of crystals) {
      for (let py = cy - h; py <= cy; py++) {
        const progress = (cy - py) / h;
        const w = Math.max(1, Math.round((1 - progress) * 2.8));
        const lx = Math.round(lean * (1 - progress));
        for (let px = cx - w + lx; px <= cx + w + lx; px++) {
          let col = neonMid;
          if (px < cx) col = (py === cy - h) ? '#ffffff' : neonHi;
          else if (px === cx) col = (py <= cy - h + 1 || (frame === 1 && ((px + py) & 1) === 0)) ? '#ffffff' : neonHi;
          put(px, py, col);
        }
      }
    }

    // 2. Corpinho arredondado gordinho e fofo (batatinha de pedra alegre)
    const bodyRx = 13.5;
    const bodyRy = 10.5 + ((isSing && frame === 0) ? 0.5 : (isSing && frame === 1) ? -0.5 : 0);
    fillEll(20, centerY, bodyRx, bodyRy, (px, py, dx, dy, d) => {
      if (d > 0.82) return ROCK_0;
      if (dy < -0.58 && dx < 0.2) return ((px + py) & 1) === 0 ? MOSS_2 : MOSS_1;
      if (dy < -0.48 && dx < 0.25 && d > 0.6) return MOSS_0;
      if (dy < -0.4 && dx > -0.3 && dx < 0.3) return ROCK_4;
      if (dx + dy < -0.15) return ROCK_3;
      if (dx + dy > 0.35) return ROCK_1;
      return ROCK_2;
    });

    // 3. Patinhas curtas redondinhas de pedra na base
    const footY = 33 + squashY;
    fillEll(14, footY, 3.8, 2.8, (px, py, dx, dy, d) => d > 0.75 ? ROCK_0 : dy < -0.2 ? ROCK_3 : ROCK_1);
    fillEll(26, footY, 3.8, 2.8, (px, py, dx, dy, d) => d > 0.75 ? ROCK_0 : dy < -0.2 ? ROCK_3 : ROCK_1);

    // 4. Bochechinhas coradas fofas (rosadas/iluminadas)
    const cheekY = centerY + 1;
    put(13, cheekY, cheekCol);
    put(14, cheekY, cheekCol);
    put(13, cheekY + 1, cheekCol);
    put(14, cheekY + 1, cheekCol);
    put(25, cheekY, cheekCol);
    put(26, cheekY, cheekCol);
    put(25, cheekY + 1, cheekCol);
    put(26, cheekY + 1, cheekCol);

    // 5. Olhos grandes expressivos e caricatos
    const eyeY = centerY - 2;
    if (isSing && frame === 1) {
      // Olhos fechados em arco de felicidade ao cantar nota aguda (^ ^)
      put(14, eyeY, ROCK_0);
      put(15, eyeY - 1, ROCK_0);
      put(16, eyeY - 1, ROCK_0);
      put(17, eyeY, ROCK_0);
      put(22, eyeY, ROCK_0);
      put(23, eyeY - 1, ROCK_0);
      put(24, eyeY - 1, ROCK_0);
      put(25, eyeY, ROCK_0);
    } else {
      // Olhões grandes brilhantes "kawaii" com brilho duplo
      for (const ox of [15, 23]) {
        put(ox - 1, eyeY - 2, ROCK_0);
        put(ox, eyeY - 2, ROCK_0);
        put(ox + 1, eyeY - 2, ROCK_0);
        put(ox + 2, eyeY - 2, ROCK_0);

        put(ox - 1, eyeY - 1, ROCK_0);
        put(ox, eyeY - 1, '#ffffff'); // Brilho principal
        put(ox + 1, eyeY - 1, '#ffffff');
        put(ox + 2, eyeY - 1, ROCK_0);

        put(ox - 1, eyeY, ROCK_0);
        put(ox, eyeY, neonMid);      // Íris
        put(ox + 1, eyeY, neonHi);   // Brilho da íris
        put(ox + 2, eyeY, ROCK_0);

        put(ox - 1, eyeY + 1, ROCK_0);
        put(ox, eyeY + 1, ROCK_0);
        put(ox + 1, eyeY + 1, '#ffffff'); // Brilho secundário
        put(ox + 2, eyeY + 1, ROCK_0);

        put(ox, eyeY + 2, ROCK_0);
        put(ox + 1, eyeY + 2, ROCK_0);
      }
    }

    // 6. Boquinha expressiva e cômica
    const mouthY = centerY + 2;
    if (isSing) {
      if (frame === 0) {
        // Boquinha em 'O' redondinha clássica
        put(18, mouthY - 1, ROCK_0);
        put(19, mouthY - 1, ROCK_0);
        put(20, mouthY - 1, ROCK_0);
        put(21, mouthY - 1, ROCK_0);

        put(17, mouthY, ROCK_0);
        put(18, mouthY, '#831843');
        put(19, mouthY, '#ec4899'); // linguinha fofa
        put(20, mouthY, '#831843');
        put(21, mouthY, ROCK_0);

        put(17, mouthY + 1, ROCK_0);
        put(18, mouthY + 1, '#831843');
        put(19, mouthY + 1, '#831843');
        put(20, mouthY + 1, '#831843');
        put(21, mouthY + 1, ROCK_0);

        put(18, mouthY + 2, ROCK_0);
        put(19, mouthY + 2, ROCK_0);
        put(20, mouthY + 2, ROCK_0);
        put(21, mouthY + 2, ROCK_0);
      } else {
        // Boquinha em 'O' mais aberta, vibrando
        put(18, mouthY - 1, ROCK_0);
        put(19, mouthY - 1, ROCK_0);
        put(20, mouthY - 1, ROCK_0);
        put(21, mouthY - 1, ROCK_0);

        put(17, mouthY, ROCK_0);
        put(18, mouthY, '#9d174d');
        put(19, mouthY, '#f472b6');
        put(20, mouthY, '#f472b6');
        put(21, mouthY, '#9d174d');
        put(22, mouthY, ROCK_0);

        put(17, mouthY + 1, ROCK_0);
        put(18, mouthY + 1, '#500724');
        put(19, mouthY + 1, '#f472b6');
        put(20, mouthY + 1, '#f472b6');
        put(21, mouthY + 1, '#500724');
        put(22, mouthY + 1, ROCK_0);

        put(17, mouthY + 2, ROCK_0);
        put(18, mouthY + 2, '#500724');
        put(19, mouthY + 2, '#500724');
        put(20, mouthY + 2, '#500724');
        put(21, mouthY + 2, '#500724');
        put(22, mouthY + 2, ROCK_0);

        put(18, mouthY + 3, ROCK_0);
        put(19, mouthY + 3, ROCK_0);
        put(20, mouthY + 3, ROCK_0);
        put(21, mouthY + 3, ROCK_0);
      }
    } else {
      // Boquinha sorridente fofa no estado idle (sorrisinho :3)
      put(17, mouthY, ROCK_0);
      put(18, mouthY + 1, ROCK_0);
      put(19, mouthY, ROCK_0);
      put(20, mouthY + 1, ROCK_0);
      put(21, mouthY, ROCK_0);
    }

    return c;
  }

  function makeStoneNeonAnimal(neonHi, neonMid, cheekCol = '#ff9eb5') {
    const idle0 = buildHiBitStoneAnimal(neonHi, neonMid, false, 0, cheekCol);
    const idle1 = buildHiBitStoneAnimal(neonHi, neonMid, false, 1, cheekCol);
    const sing0 = buildHiBitStoneAnimal(neonHi, neonMid, true, 0, cheekCol);
    const sing1 = buildHiBitStoneAnimal(neonHi, neonMid, true, 1, cheekCol);
    return {
      idle: [idle0, idle0, idle1, idle0],
      sing: [sing0, sing1, sing0, sing1]
    };
  }


  // Compila todos os sprites Hi-Bit uma única vez no SpriteBank
  const PROTAG_F_IDLE0 = decodeHiBitFrame(PROTAG_IDLE_ROWS[0], PROTAG_PIXEL_PALETTE);
  const PROTAG_F_IDLE1 = decodeHiBitFrame(PROTAG_IDLE_ROWS[1], PROTAG_PIXEL_PALETTE);
  const PROTAG_F_IDLE2 = decodeHiBitFrame(PROTAG_IDLE_ROWS[2], PROTAG_PIXEL_PALETTE);
  const PROTAG_F_IDLE2_BLINK = decodeHiBitFrame(PROTAG_IDLE_ROWS[2], PROTAG_PIXEL_PALETTE, (x, put) => drawProtagBlink(put, 19));
  const PROTAG_F_IDLE3 = decodeHiBitFrame(PROTAG_IDLE_ROWS[3], PROTAG_PIXEL_PALETTE);
  const PROTAG_WALK_FRAMES = PROTAG_WALK_ROWS.map(rows => decodeHiBitFrame(rows, PROTAG_PIXEL_PALETTE));
  const PROTAG_F_TALK1 = decodeHiBitFrame(PROTAG_IDLE_ROWS[0], PROTAG_PIXEL_PALETTE, (x, put) => drawProtagMouth(put, 1, 24));
  const PROTAG_F_TALK2 = decodeHiBitFrame(PROTAG_IDLE_ROWS[0], PROTAG_PIXEL_PALETTE, (x, put) => drawProtagMouth(put, 2, 24));
  const PROTAG_F_CELEB1 = buildOffsetFrame(PROTAG_IDLE_ROWS[0], PROTAG_PIXEL_PALETTE, -1, (x, put) => {
    drawProtagMouth(put, 2, 23);
    put(31, 40, '#ffffff');
  });
  const PROTAG_F_CELEB2 = buildOffsetFrame(PROTAG_IDLE_ROWS[0], PROTAG_PIXEL_PALETTE, -2, (x, put) => {
    drawProtagMouth(put, 2, 22);
    put(31, 39, '#ffffff');
  });
  const PROTAG_FALL_EYE_Y = [25, 26, 26, 27];
  const PROTAG_FALL_MOUTH_Y = [29, 30, 30, 31];
  const PROTAG_FALL_FRAMES = PROTAG_FALL_ROWS.map((rows, i) => decodeHiBitFrame(rows, PROTAG_PIXEL_PALETTE, (x, put) => {
    const ey = PROTAG_FALL_EYE_Y[i];
    const my = PROTAG_FALL_MOUTH_Y[i];
    put(26, ey - 1, '#f6f6f5');
    put(35, ey - 1, '#f6f6f5');
    drawProtagMouth(put, 2, my);
  }));
  const PROTAG_F_FALLEN = buildProtagFallenPose();
  const PROTAG_F_LAND29 = decodeHiBitFrame(PROTAG_LAND_ROW, PROTAG_PIXEL_PALETTE);
  const PROTAG_F_SHOCK0 = decodeHiBitFrame(PROTAG_IDLE_ROWS[0], PROTAG_PIXEL_PALETTE, (x, put) => {
    put(26, 20, '#f6f6f5');
    put(35, 20, '#f6f6f5');
    put(26, 23, '#f6f6f5');
    put(35, 23, '#f6f6f5');
    drawProtagMouth(put, 2, 24);
  });

  const FEMALE_PROTAG_F_IDLE0 = decodeHiBitFrame(FEMALE_PROTAG_IDLE_ROWS[0], FEMALE_PROTAG_PIXEL_PALETTE);
  const FEMALE_PROTAG_F_IDLE1 = decodeHiBitFrame(FEMALE_PROTAG_IDLE_ROWS[1], FEMALE_PROTAG_PIXEL_PALETTE);
  const FEMALE_PROTAG_F_IDLE2 = decodeHiBitFrame(FEMALE_PROTAG_IDLE_ROWS[2], FEMALE_PROTAG_PIXEL_PALETTE);
  const FEMALE_PROTAG_F_IDLE2_BLINK = decodeHiBitFrame(FEMALE_PROTAG_IDLE_ROWS[2], FEMALE_PROTAG_PIXEL_PALETTE, (x, put) => drawFemaleProtagBlink(put, 20));
  const FEMALE_PROTAG_F_IDLE3 = decodeHiBitFrame(FEMALE_PROTAG_IDLE_ROWS[3], FEMALE_PROTAG_PIXEL_PALETTE);
  const FEMALE_PROTAG_WALK_FRAMES = FEMALE_PROTAG_WALK_ROWS.map(rows => mirrorCanvas(decodeHiBitFrame(rows, FEMALE_PROTAG_PIXEL_PALETTE)));
  const FEMALE_PROTAG_F_TALK1 = decodeHiBitFrame(FEMALE_PROTAG_IDLE_ROWS[0], FEMALE_PROTAG_PIXEL_PALETTE, (x, put) => drawFemaleProtagMouth(put, 1, 24));
  const FEMALE_PROTAG_F_TALK2 = decodeHiBitFrame(FEMALE_PROTAG_IDLE_ROWS[0], FEMALE_PROTAG_PIXEL_PALETTE, (x, put) => drawFemaleProtagMouth(put, 2, 24));
  const FEMALE_PROTAG_F_CELEB1 = buildOffsetFrame(FEMALE_PROTAG_IDLE_ROWS[0], FEMALE_PROTAG_PIXEL_PALETTE, -1, (x, put) => {
    drawFemaleProtagMouth(put, 2, 23);
    put(31, 40, '#f3f3f4');
  });
  const FEMALE_PROTAG_F_CELEB2 = buildOffsetFrame(FEMALE_PROTAG_IDLE_ROWS[0], FEMALE_PROTAG_PIXEL_PALETTE, -2, (x, put) => {
    drawFemaleProtagMouth(put, 2, 22);
    put(31, 39, '#f3f3f4');
  });
  const FEMALE_PROTAG_FALL_FRAMES = FEMALE_PROTAG_IDLE_ROWS.map((rows, i) =>
    buildOffsetFrame(rows, FEMALE_PROTAG_PIXEL_PALETTE, i < 2 ? -1 : 0, (x, put) => {
      const dy = i < 2 ? -1 : 0;
      put(26, 20 + dy, '#f3f3f4');
      put(35, 20 + dy, '#f3f3f4');
      drawFemaleProtagMouth(put, 2, 24 + dy);
    })
  );
  const FEMALE_PROTAG_F_FALLEN = buildFemaleProtagFallenPose();
  const FEMALE_PROTAG_F_LAND29 = buildOffsetFrame(FEMALE_PROTAG_IDLE_ROWS[1], FEMALE_PROTAG_PIXEL_PALETTE, 1);
  const FEMALE_PROTAG_F_SHOCK0 = decodeHiBitFrame(FEMALE_PROTAG_IDLE_ROWS[0], FEMALE_PROTAG_PIXEL_PALETTE, (x, put) => {
    put(26, 20, '#f3f3f4');
    put(35, 20, '#f3f3f4');
    put(26, 23, '#f3f3f4');
    put(35, 23, '#f3f3f4');
    drawFemaleProtagMouth(put, 2, 24);
  });

  const ORDEM_F_SIL0 = buildHiBitOrdem('sil0');
  const ORDEM_F_SIL1 = buildHiBitOrdem('sil1');
  const ORDEM_F_SIL2 = buildHiBitOrdem('sil2');
  const ORDEM_F_IDLE0 = buildHiBitOrdem('idle0');
  const ORDEM_F_IDLE1 = buildHiBitOrdem('idle1');
  const ORDEM_F_IDLE2 = buildHiBitOrdem('idle2');
  const ORDEM_WALK_FRAMES = ORDEM_WALK_ROWS.map(rows => decodeHiBitFrame(rows, ORDEM_WALK_PALETTE));
  const ORDEM_F_TALK1 = buildHiBitOrdem('talk1');
  const ORDEM_F_TALK2 = buildHiBitOrdem('talk2');
  const ORDEM_F_SING1 = buildHiBitOrdem('sing1');
  const ORDEM_F_SING2 = buildHiBitOrdem('sing2');
  const ORDEM_F_CELEB0 = buildHiBitOrdem('celeb0');

  const PROTAGONIST_MALE_ACTOR = {
    idle: [PROTAG_F_IDLE0, PROTAG_F_IDLE1, PROTAG_F_IDLE2, PROTAG_F_IDLE3],
    idleBlink: PROTAG_F_IDLE2_BLINK,
    walk: PROTAG_WALK_FRAMES,
    talk: [PROTAG_F_IDLE0, PROTAG_F_TALK1, PROTAG_F_TALK2, PROTAG_F_TALK1],
    celebrate: [PROTAG_F_IDLE0, PROTAG_F_CELEB1, PROTAG_F_CELEB2, PROTAG_F_CELEB1],
    fall: PROTAG_FALL_FRAMES,
    recover_stand: [PROTAG_F_FALLEN, PROTAG_F_FALLEN, PROTAG_F_LAND29, PROTAG_F_IDLE0],
    shock: [PROTAG_F_SHOCK0, PROTAG_F_IDLE1]
  };

  const PROTAGONIST_FEMALE_ACTOR = {
    idle: [FEMALE_PROTAG_F_IDLE0, FEMALE_PROTAG_F_IDLE1, FEMALE_PROTAG_F_IDLE2, FEMALE_PROTAG_F_IDLE3],
    idleBlink: FEMALE_PROTAG_F_IDLE2_BLINK,
    walk: FEMALE_PROTAG_WALK_FRAMES,
    talk: [FEMALE_PROTAG_F_IDLE0, FEMALE_PROTAG_F_TALK1, FEMALE_PROTAG_F_TALK2, FEMALE_PROTAG_F_TALK1],
    celebrate: [FEMALE_PROTAG_F_IDLE0, FEMALE_PROTAG_F_CELEB1, FEMALE_PROTAG_F_CELEB2, FEMALE_PROTAG_F_CELEB1],
    fall: FEMALE_PROTAG_FALL_FRAMES,
    recover_stand: [FEMALE_PROTAG_F_FALLEN, FEMALE_PROTAG_F_FALLEN, FEMALE_PROTAG_F_LAND29, FEMALE_PROTAG_F_IDLE0],
    shock: [FEMALE_PROTAG_F_SHOCK0, FEMALE_PROTAG_F_IDLE1]
  };

  const PORTRAIT_PROTAG_MALE_SET = makePortraitSet(buildProtagonistPortrait);
  const PORTRAIT_PROTAG_FEMALE_SET = makePortraitSet(buildFemaleProtagonistPortrait);

  const playerProfile = { name: 'Protagonista', gender: 'male' };

  function getPlayerName() {
    return (playerProfile.name && playerProfile.name.trim()) ? playerProfile.name.trim() : 'Protagonista';
  }

  function resolvePlayerText(str) {
    const s = String(str ?? '');
    const pName = getPlayerName();
    return pName === 'Protagonista' ? s : s.replace(/Protagonista/g, pName);
  }

  const SpriteBank = {
    protagonist_male: PROTAGONIST_MALE_ACTOR,
    protagonist_female: PROTAGONIST_FEMALE_ACTOR,
    protagonist: PROTAGONIST_MALE_ACTOR,
    ordem: {
      back_silhouette: [ORDEM_F_SIL0, ORDEM_F_SIL1, ORDEM_F_SIL2, ORDEM_F_SIL1],
      idle: [ORDEM_F_IDLE0, ORDEM_F_IDLE1, ORDEM_F_IDLE0, ORDEM_F_IDLE1],
      idleBlink: ORDEM_F_IDLE2,
      walk: ORDEM_WALK_FRAMES,
      talk: [ORDEM_F_IDLE0, ORDEM_F_TALK1, ORDEM_F_TALK2, ORDEM_F_TALK1],
      sing: [ORDEM_F_IDLE0, ORDEM_F_SING1, ORDEM_F_SING2, ORDEM_F_SING1],
      celebrate: [ORDEM_F_CELEB0, ORDEM_F_IDLE0, ORDEM_F_CELEB0, ORDEM_F_IDLE1]
    },
    araci: makeGuardianActor(GUARDIAN_SPRITE_SPECS.araci),
    irece: makeGuardianActor(GUARDIAN_SPRITE_SPECS.irece),
    jurema: makeGuardianActor(GUARDIAN_SPRITE_SPECS.jurema),
    stoneNeonAnimals: {
      cyan: makeStoneNeonAnimal('#67e8f9', '#0891b2', '#f472b6'),
      magenta: makeStoneNeonAnimal('#f472b6', '#be185d', '#fda4af'),
      gold: makeStoneNeonAnimal('#fde047', '#ca8a04', '#f87171')
    },
    portraits: {
      portrait_protagonist_male: PORTRAIT_PROTAG_MALE_SET,
      portrait_protagonist_female: PORTRAIT_PROTAG_FEMALE_SET,
      portrait_protagonist: PORTRAIT_PROTAG_MALE_SET,
      portrait_mystery_silhouette: {
        idle: [
          buildMysterySilhouettePortrait(0),
          buildMysterySilhouettePortrait(1),
          buildMysterySilhouettePortrait(0),
          buildMysterySilhouettePortrait(0)
        ],
        talk: [
          buildMysterySilhouettePortrait(0),
          buildMysterySilhouettePortrait(1),
          buildMysterySilhouettePortrait(2),
          buildMysterySilhouettePortrait(1)
        ]
      },
      portrait_ordem: makePortraitSet(buildOrdemPortrait),
      portrait_araci: makePortraitSet((m, b) => buildGuardianPortrait(GUARDIAN_SPRITE_SPECS.araci, m, b)),
      portrait_irece: makePortraitSet((m, b) => buildGuardianPortrait(GUARDIAN_SPRITE_SPECS.irece, m, b)),
      portrait_jurema: makePortraitSet((m, b) => buildGuardianPortrait(GUARDIAN_SPRITE_SPECS.jurema, m, b))
    },
    notes: [NOTE_SINGLE, NOTE_DOUBLE]
  };

  // ============================================================================
  // INSTANCIADOR DE ATORES E EFEITOS EM LOOP (ActorAnimator)
  // Renderiza sprites Hi-Bit (640x360) com precisão 1:1 de pixel físico.
  // ============================================================================
  const SPEAKER_TO_ACTOR = {
    protagonista: 'protagonist',
    ordem: 'ordem',
    'rainha da ordem': 'ordem',
    araci: 'araci',
    'araci (floresta)': 'araci',
    'irecê': 'irece',
    irece: 'irece',
    'irecê (rio)': 'irece',
    'irece (rio)': 'irece',
    jurema: 'jurema',
    'jurema (caatinga)': 'jurema'
  };

  function setPlayerProfile({ name, gender } = {}) {
    if (typeof name === 'string' && name.trim()) {
      playerProfile.name = name.trim();
    } else if (name === 'Protagonista' || name === '') {
      playerProfile.name = 'Protagonista';
    }
    if (gender === 'female' || gender === 'menina') {
      playerProfile.gender = 'female';
      SpriteBank.protagonist = SpriteBank.protagonist_female;
      SpriteBank.portraits.portrait_protagonist = SpriteBank.portraits.portrait_protagonist_female;
    } else if (gender === 'male' || gender === 'menino') {
      playerProfile.gender = 'male';
      SpriteBank.protagonist = SpriteBank.protagonist_male;
      SpriteBank.portraits.portrait_protagonist = SpriteBank.portraits.portrait_protagonist_male;
    }
    return { ...playerProfile };
  }

  function isActorDialogueSpeaking(actorKey) {
    if (typeof DialogueBox === 'undefined' || !DialogueBox.isOpen) return false;
    const cur = DialogueBox.queue[DialogueBox.currentIndex];
    if (!cur) return false;
    if (Math.floor(DialogueBox.charProgress) >= (cur.text || '').length) return false;
    const pRef = cur.portrait !== undefined ? cur.portrait : (cur.sprite !== undefined ? cur.sprite : cur.image);
    if (pRef === 'portrait_mystery_silhouette') return false;
    if (pRef === `portrait_${actorKey}`) return true;
    if (typeof pRef === 'string' && pRef.startsWith('portrait_')) return false;
    const sp = String(cur.speaker || '').trim().toLowerCase();
    if (actorKey === 'protagonist' && (cur._isProtagonist || sp === getPlayerName().toLowerCase())) return true;
    return SPEAKER_TO_ACTOR[sp] === actorKey;
  }

  const RH = (v) => Math.round(v * 2) * 0.5;
  const ActorAnimator = {
    /**
     * Desenha um ator do SpriteBank no estado desejado (em loop a 12 FPS),
     * sincronizando automaticamente a animação de fala quando a DialogueBox está ativa.
     */
    drawActor(ctx, actorKey, stateKey, x, y, t, opts = {}) {
      const effectiveKey = actorKey || 'protagonist';
      const actor = SpriteBank[effectiveKey] || SpriteBank.protagonist;
      const isDialogueTalking = stateKey === 'idle' && isActorDialogueSpeaking(effectiveKey);
      const isCalmIdle = stateKey === 'idle' && !isDialogueTalking;
      const frames = isDialogueTalking
        ? (actor.talk || actor.sing || actor.idle)
        : (actor[stateKey] || actor.idle);
      const animFps = isDialogueTalking ? 10 : (isCalmIdle ? 2.8 : SPRITE_FPS);
      const fTick = Math.floor(t * animFps);
      const idx = opts.loop === false
        ? clamp(fTick, 0, frames.length - 1)
        : ((fTick % frames.length) + frames.length) % frames.length;
      let spr = frames[idx];

      // Piscada independente em repouso: a cada ~3.8–4.8s por ~0.13s (sem piscar 3x/s no loop de respiração)
      if (isCalmIdle && actor.idleBlink && !GameHUD.reducedMotion) {
        let keyHash = 0;
        for (let i = 0; i < effectiveKey.length; i++) {
          keyHash = ((keyHash * 31 + effectiveKey.charCodeAt(i)) | 0) & 0x7fffffff;
        }
        const blinkPeriod = 3.8 + (keyHash % 11) * 0.1;
        const blinkDur = 0.13;
        const blinkOffset = (keyHash % 17) * 0.09;
        const blinkPhase = (((t + blinkOffset) % blinkPeriod) + blinkPeriod) % blinkPeriod;
        if (blinkPhase >= blinkPeriod - blinkDur) {
          spr = actor.idleBlink;
        }
      }

      if (!spr) return;
      if (opts.flipX) spr = mirrorCanvas(spr);
      if (!spr) return;

      const scale = spr.hib ? 0.5 : 1;
      const w = spr.width * scale;
      const h = spr.height * scale;

      let dy = 0;
      if (stateKey === 'celebrate' && (idx === 1 || idx === 2)) dy = -4;
      const dx = RH(x - w / 2), drawY = RH(y - h + dy);
      ctx.drawImage(spr, dx, drawY, w, h);

      const f12 = Math.floor(t * SPRITE_FPS);
      if (stateKey === 'celebrate') {
        const starPhase = f12 % 6;
        drawStar(ctx, x - 12, y - 20 - (starPhase & 1), 2, '#ffffff', '#ffd35a');
        drawStar(ctx, x + 12, y - 18 + (starPhase & 1), 2, '#ffffff', '#9ef0ff');
      } else if (stateKey === 'shock' && (f12 & 1) === 0) {
        drawPixelChar(ctx, '!', R(x - 2), R(y - h - 9), '#ffd35a', '#140d2e');
      }
    },

    _externalPortraitCache: new Map(),

    isDrawablePortraitSource(src) {
      if (!src || typeof src !== 'object' || src._failed) return false;
      const isImg =
        src.tagName === 'IMG' ||
        (typeof HTMLImageElement !== 'undefined' && src instanceof HTMLImageElement) ||
        ('complete' in src && src.tagName !== 'CANVAS');
      if (isImg) {
        if (!src.complete) return false;
        const nw = src.naturalWidth !== undefined ? src.naturalWidth : src.width;
        const nh = src.naturalHeight !== undefined ? src.naturalHeight : src.height;
        return Number(nw) > 0 && Number(nh) > 0;
      }
      return Number(src.width) > 0 && Number(src.height) > 0;
    },

    /**
     * Resolve o quadro válido do retrato do falante.
     * Retorna `null` se o retrato for nulo, inexistente, inválido ou falhar ao carregar.
     */
    resolvePortraitFrame(portraitRef, isTalking, t) {
      if (!portraitRef || portraitRef === 'none') return null;

      if (typeof portraitRef === 'string') {
        const key = portraitRef.trim();
        if (!key || key === 'none') return null;

        const pSet = SpriteBank.portraits && SpriteBank.portraits[key];
        if (pSet) {
          const frames = isTalking ? pSet.talk : pSet.idle;
          if (!Array.isArray(frames) || frames.length === 0) return null;
          const f12 = Math.floor(t * (isTalking ? 10 : 4));
          const frame = frames[((f12 % frames.length) + frames.length) % frames.length];
          return this.isDrawablePortraitSource(frame) ? frame : null;
        }

        const cachedMap = global.CrystalAssetCache && global.CrystalAssetCache.images;
        if (cachedMap) {
          const cached = typeof cachedMap.get === 'function' ? cachedMap.get(key) : cachedMap[key];
          if (cached) {
            return this.isDrawablePortraitSource(cached) ? cached : null;
          }
        }

        if (key.includes('/') || /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(key) || key.startsWith('data:image/')) {
          let extImg = this._externalPortraitCache.get(key);
          if (!extImg && typeof Image !== 'undefined') {
            extImg = new Image();
            extImg._failed = false;
            extImg.onerror = () => {
              extImg._failed = true;
            };
            extImg.src = key;
            this._externalPortraitCache.set(key, extImg);
          }
          return this.isDrawablePortraitSource(extImg) ? extImg : null;
        }

        return null;
      }

      if (typeof portraitRef === 'object') {
        if (Array.isArray(portraitRef.idle) || Array.isArray(portraitRef.talk)) {
          const frames = (isTalking ? portraitRef.talk : portraitRef.idle) || portraitRef.idle || portraitRef.talk;
          if (!Array.isArray(frames) || frames.length === 0) return null;
          const f12 = Math.floor(t * (isTalking ? 10 : 4));
          const frame = frames[((f12 % frames.length) + frames.length) % frames.length];
          return this.isDrawablePortraitSource(frame) ? frame : null;
        }
        return this.isDrawablePortraitSource(portraitRef) ? portraitRef : null;
      }

      return null;
    },

    /**
     * Desenha um retrato válido em loop, perfeitamente centralizado e contido quando solicitado.
     */
    drawPortrait(ctx, portraitKey, isTalking, x, y, t, opts = {}) {
      const frame = opts.resolvedFrame || this.resolvePortraitFrame(portraitKey, isTalking, t);
      if (!this.isDrawablePortraitSource(frame)) return false;

      const rawW = frame.naturalWidth || frame.width || 0;
      const rawH = frame.naturalHeight || frame.height || 0;
      if (rawW <= 0 || rawH <= 0) return false;

      const baseScale = frame.hib ? 0.5 : 1;
      let dw = rawW * baseScale;
      let dh = rawH * baseScale;

      if (opts.diamondRadius) {
        const dIn = opts.diamondRadius;
        if (frame._isDiamondBust) {
          const maxBox = Math.max(8, dIn * 2 - 4);
          if (dw > maxBox || dh > maxBox) {
            const fit = Math.min(maxBox / dw, maxBox / dh);
            dw = Math.max(1, Math.floor(dw * fit));
            dh = Math.max(1, Math.floor(dh * fit));
          }
        } else {
          // Inscreve imagens retangulares dentro da área útil do losango (dw/2 + dh/2 <= dIn - 1)
          const maxSum = Math.max(6, (dIn - 1) * 2);
          if (dw + dh > maxSum) {
            const fit = maxSum / (dw + dh);
            dw = Math.max(1, Math.round(dw * fit));
            dh = Math.max(1, Math.round(dh * fit));
          }
        }
      }

      const drawX = opts.center ? RH(x - dw / 2) : (opts.anchor === 'bottom' ? RH(x - dw / 2) : R(x));
      const drawY = opts.center ? RH(y - dh / 2) : (opts.anchor === 'bottom' ? RH(y - dh) : R(y));

      if (opts.flipX) {
        if (typeof ctx.save === 'function' && typeof ctx.translate === 'function' && typeof ctx.scale === 'function') {
          ctx.save();
          ctx.translate(drawX + dw, drawY);
          ctx.scale(-1, 1);
          ctx.drawImage(frame, 0, 0, dw, dh);
          ctx.restore();
        } else if (frame.tagName === 'CANVAS') {
          ctx.drawImage(mirrorCanvas(frame), drawX, drawY, dw, dh);
        } else {
          ctx.drawImage(frame, drawX, drawY, dw, dh);
        }
      } else {
        ctx.drawImage(frame, drawX, drawY, dw, dh);
      }
      return true;
    },

    /**
     * Efeito reutilizável em loop: `music_notes_loop`
     * Notas musicais flutuando a partir de qualquer coordenada (x, y) e direção.
     */
    drawMusicNotesLoop(ctx, originX, originY, t, opts = {}) {
      const count = opts.count || 4;
      const dirX = opts.dirX !== undefined ? opts.dirX : -18;
      const dirY = opts.dirY !== undefined ? opts.dirY : -14;
      const period = opts.period || 2.4;
      const subtle = Boolean(opts.subtle);
      const alpha = opts.alpha !== undefined ? opts.alpha : (subtle ? 0.26 : 1);

      if (alpha < 1 && typeof ctx.save === 'function') {
        ctx.save();
        ctx.globalAlpha = alpha;
      }
      try {
        for (let i = 0; i < count; i++) {
          const phase = ((t + (i * period) / count) % period) / period;
          const nx = R(originX + dirX * phase + Math.sin(phase * Math.PI * 2 + i) * 4);
          const ny = R(originY + dirY * phase + Math.cos(phase * Math.PI * 2) * 3);
          const spr = SpriteBank.notes[i & 1];
          if (phase < 0.88) {
            ctx.drawImage(spr, nx, ny);
            if (!subtle && ((Math.floor(t * 12) + i) & 3) === 0) {
              P1(ctx, nx + 3, ny - 2, '#ffffff');
            }
          }
        }
      } finally {
        if (alpha < 1 && typeof ctx.restore === 'function') {
          ctx.restore();
        }
      }
    },

    /**
     * Desenha um Animal de Pedra com Cristais Neon (em loop `idle` ou `sing` quando há voz secundária).
     */
    drawStoneNeonAnimal(ctx, variantKey, isSingingExtraVoice, x, y, t, flipX = false) {
      const animSet = SpriteBank.stoneNeonAnimals[variantKey] || SpriteBank.stoneNeonAnimals.cyan;
      const frames = isSingingExtraVoice ? animSet.sing : animSet.idle;
      const f12 = Math.floor(t * SPRITE_FPS);
      let spr = frames[f12 % frames.length];
      if (flipX) spr = mirrorCanvas(spr);
      const scale = spr.hib ? 0.5 : 1;
      const w = spr.width * scale;
      const h = spr.height * scale;
      const bob = isSingingExtraVoice ? ((f12 & 1) ? -1.5 : 0) : 0;
      ctx.drawImage(spr, RH(x - w / 2), RH(y - h + bob), w, h);

      if (isSingingExtraVoice) {
        this.drawMusicNotesLoop(ctx, x, y - h - 2, t, {
          count: 2,
          dirX: flipX ? -10 : 10,
          dirY: -12,
          period: 1.2
        });
      }
    },

    /**
     * Adapta SOMENTE o ícone da fada no círculo da fase no Mapa (`.journey-fairy`)
     * para o novo estilo Hi-Bit Pixel Art do jogo, mantendo o Mapa como placeholder intacto.
     */
    adaptMapFairyIcon() {
      const fairyEl = document.querySelector('.journey-fairy');
      if (!fairyEl) return;
      const cellW = 64, cellH = 64;
      const [sheet, sctx] = mk(cellW * 4, cellH * 2);
      for (let col = 0; col < 4; col++) {
        const idleSpr = SpriteBank.ordem.idle[col % SpriteBank.ordem.idle.length];
        const walkSpr = SpriteBank.ordem.walk[col % SpriteBank.ordem.walk.length];
        sctx.drawImage(idleSpr, col * cellW, 0);
        sctx.drawImage(walkSpr, col * cellW, cellH);
      }
      const dataUrl = sheet.toDataURL('image/png');
      fairyEl.style.backgroundImage = `url("${dataUrl}")`;
      fairyEl.style.aspectRatio = '1';
      fairyEl.style.imageRendering = 'pixelated';
    },

    /**
     * Efeito reutilizável em loop: `crystal_tremble_loop`
     * Retorna o deslocamento [dx, dy] em pixels inteiros a 12 FPS e desenha faíscas se ctx for passado.
     */
    getCrystalTrembleOffset(t, active = true, ctx = null, cx = 0, cy = 0) {
      if (!active) return [0, 0];
      const JITTER = [[-1, 0], [1, -1], [-1, 1], [1, 0], [0, -1], [1, 1], [-1, -1], [0, 1]];
      const f24 = Math.floor(t * 24);
      const [dx, dy] = JITTER[((f24 % 8) + 8) % 8];
      if (ctx && (f24 & 1) === 0) {
        drawStar(ctx, cx + dx * 3, cy + dy * 3, 2, '#ffffff', '#ff7043');
      }
      return [dx, dy];
    },

    getCrystalIdleAnim(piece, t = 0) {
      const key = String(piece?.id || `${R(piece?.x || 0)}_${R(piece?.y || 0)}_${piece?.type || ''}`);
      let hash = 0;
      for (let i = 0; i < key.length; i++) {
        hash = ((hash * 31 + key.charCodeAt(i)) | 0) & 0x7fffffff;
      }
      const phase = (hash % 628) / 100;
      if (GameHUD.reducedMotion || piece?.dragging) {
        return { bobY: 0, phase, pulse: 0.5, sparkleActive: false, sparkleCorner: 1 };
      }
      const bobY = RH(Math.sin(t * 2.8 + phase) * 1.5);
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.8 + phase * 1.3);
      const sparkleActive = pulse > 0.82;
      const sparkleCorner = ((Math.floor(t * 4 + phase) & 1) === 0) ? -1 : 1;
      return { bobY, phase, pulse, sparkleActive, sparkleCorner };
    },

    drawShadowCrystalAura(ctx, x, y, t, phase = 0, baseRadius = 11.5) {
      if (!ctx) return;
      const cx = R(x), cy = R(y);
      const reduced = Boolean(GameHUD.reducedMotion);
      const animT = reduced ? 0.35 : t;
      const rScale = Math.max(0.85, baseRadius / 11.5);

      // 1. Nuvens escuras de base em roxo abissal e índigo sombrio (sem anel rígido)
      const basePuffs = 8;
      for (let i = 0; i < basePuffs; i++) {
        const ang = (i / basePuffs) * Math.PI * 2 + phase * 0.4;
        const sway = reduced ? 0 : Math.sin(animT * 2.1 + i * 1.4 + phase) * 1.6;
        const lift = reduced ? 0 : Math.cos(animT * 1.7 + i * 1.1 + phase) * 1.2;
        const rr = (9.5 + (i % 3) * 1.6) * rScale;
        const px = R(cx + Math.cos(ang) * rr + sway * 0.6);
        const py = R(cy + Math.sin(ang) * (rr * 0.88) + 1.5 + lift * 0.5);

        ctx.fillStyle = (i & 1) ? '#140524' : '#1b1038';
        ctx.fillRect(px - 2, py - 1, 5, 3);
        ctx.fillRect(px - 1, py - 2, 3, 5);
        ctx.fillStyle = (i % 3 === 0) ? '#3b0764' : '#2e1065';
        ctx.fillRect(px - 1, py - 1, 3, 2);
        if ((i & 1) === 0) {
          P1(ctx, px, py - 2, '#581c87');
        }
      }

      // 2. Volutas e fiapos de fumaça violeta subindo e ondulando organicamente
      const wisps = 7;
      for (let w = 0; w < wisps; w++) {
        const prog = ((animT * 0.46 + (w / wisps) + phase * 0.13) % 1 + 1) % 1;
        const spreadX = ((w - (wisps - 1) / 2) / 3) * 9.5 * rScale;
        const curl = Math.sin(prog * Math.PI * 2.5 + w * 1.9 + phase) * (2.6 + prog * 2.2);
        const wx = R(cx + spreadX * (0.75 + prog * 0.25) + curl);
        const wy = R(cy + 7 * rScale - prog * (22 * rScale));

        if (prog < 0.45) {
          // Nuvem densa na base/meio do cristal
          ctx.fillStyle = '#140524';
          ctx.fillRect(wx - 2, wy - 1, 4, 3);
          ctx.fillStyle = '#3b0764';
          ctx.fillRect(wx - 1, wy - 1, 3, 2);
          P1(ctx, wx, wy - 2, '#6b21a8');
        } else if (prog < 0.78) {
          // Voluta média ondulante
          ctx.fillStyle = '#2e1065';
          ctx.fillRect(wx - 1, wy, 3, 2);
          P1(ctx, wx, wy - 1, '#7e22ce');
          P1(ctx, wx + (w & 1 ? 1 : -1), wy - 2, '#9333ea');
        } else {
          // Fiapos finos violeta se dissipando no topo
          P1(ctx, wx, wy, '#6b21a8');
          P1(ctx, wx + (w & 1 ? -1 : 1), wy - 1, '#a855f7');
        }
      }
    },

    spawnShadowSmokePuff(puffs, x, y, t) {
      if (!Array.isArray(puffs)) return;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + (i & 1) * 0.2;
        const spd = 14 + (i % 3) * 8;
        puffs.push({
          t0: t,
          x0: x + Math.cos(ang) * 4,
          y0: y + Math.sin(ang) * 3,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.65 - 12,
          dur: 0.46 + (i % 2) * 0.08,
          col: i % 3 === 0 ? '#581c87' : (i & 1 ? '#2e1065' : '#140524'),
          wispCol: i & 1 ? '#a855f7' : '#7e22ce'
        });
      }
      if (puffs.length > 48) {
        puffs.splice(0, puffs.length - 48);
      }
    },

    drawShadowSmokePuffs(ctx, puffs, t) {
      if (!ctx || !Array.isArray(puffs) || puffs.length === 0) return;
      for (let i = puffs.length - 1; i >= 0; i--) {
        const pf = puffs[i];
        const age = t - pf.t0;
        if (age < 0 || age >= pf.dur) {
          if (age >= pf.dur) puffs.splice(i, 1);
          continue;
        }
        const p = age / pf.dur;
        const px = R(pf.x0 + pf.vx * age);
        const py = R(pf.y0 + pf.vy * age);
        if (p < 0.55) {
          ctx.fillStyle = pf.col;
          ctx.fillRect(px - 2, py - 1, 4, 3);
          ctx.fillRect(px - 1, py - 2, 2, 4);
          P1(ctx, px, py - 1, pf.wispCol);
        } else {
          ctx.fillStyle = pf.col;
          ctx.fillRect(px - 1, py - 1, 2, 2);
          P1(ctx, px, py - 2, pf.wispCol);
        }
      }
    },

    computeEquationMagneticState(m, phaseTime = 0) {
      if (!m) {
        return {
          pureX: 0, pureY: 0, shadowX: 0, shadowY: 0,
          isImpactShock: false, impactProgress: 0, flashRadius: 0, shockwaveRadius: 0,
          squashScaleX: 1, squashScaleY: 1, shakeX: 0, shakeY: 0
        };
      }
      const impactTime = 0.50;
      const totalTime = 0.78;
      if (phaseTime < impactTime) {
        const u = clamp(phaseTime / impactTime, 0, 1);
        const curve = u < 0.18
          ? -Math.sin((u / 0.18) * Math.PI) * 0.08
          : Math.pow((u - 0.18) / 0.82, 2.2);
        const arcY = GameHUD.reducedMotion ? 0 : Math.sin(u * Math.PI) * -4;
        return {
          pureX: R(m.pStartX + (m.midX - 6 - m.pStartX) * curve),
          pureY: R(m.pStartY + (m.midY - m.pStartY) * u + arcY),
          shadowX: R(m.sStartX + (m.midX + 6 - m.sStartX) * curve),
          shadowY: R(m.sStartY + (m.midY - m.sStartY) * u - arcY),
          isImpactShock: false,
          impactProgress: 0,
          flashRadius: 0,
          shockwaveRadius: 0,
          squashScaleX: 1,
          squashScaleY: 1,
          shakeX: 0,
          shakeY: 0
        };
      }

      const impactProgress = clamp((phaseTime - impactTime) / (totalTime - impactTime), 0, 1);
      const vib = GameHUD.reducedMotion ? 0 : Math.sin(impactProgress * Math.PI * 6) * (1 - impactProgress) * 1.5;
      const J = [[-2, 1], [2, -1], [-1, -2], [2, 2], [-2, 0], [1, -1]];
      const [jx, jy] = J[Math.floor(impactProgress * 12) % J.length];
      const damp = GameHUD.reducedMotion ? 0 : (1 - impactProgress * 0.6);
      return {
        pureX: R(m.midX - 3 + vib),
        pureY: R(m.midY),
        shadowX: R(m.midX + 3 - vib),
        shadowY: R(m.midY),
        isImpactShock: true,
        impactProgress,
        flashRadius: R(4 + impactProgress * 28),
        shockwaveRadius: R(6 + easeInOut(impactProgress) * 44),
        squashScaleX: 1 + Math.sin(impactProgress * Math.PI * 3) * 0.18,
        squashScaleY: 1 - Math.sin(impactProgress * Math.PI * 3) * 0.14,
        shakeX: R(jx * damp),
        shakeY: R(jy * damp)
      };
    },

    drawEquationMagneticShock(ctx, pureEq, shadowEq, m, phaseTime, t = 0) {
      if (!ctx || !m) return;
      const st = this.computeEquationMagneticState(m, phaseTime);
      const f16 = Math.floor(t * 16);

      if (!st.isImpactShock && pureEq && shadowEq) {
        const x1 = R(pureEq.x), y1 = R(pureEq.y);
        const x2 = R(shadowEq.x), y2 = R(shadowEq.y);
        const dist = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
        const steps = Math.max(8, Math.ceil(dist / 2));
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const env = Math.sin(u * Math.PI);
          const bx = x1 + (x2 - x1) * u;
          const by = y1 + (y2 - y1) * u;
          const off1 = Math.sin(u * Math.PI * 4 - t * 24) * env * 4.5;
          const off2 = Math.cos(u * Math.PI * 4 + t * 24) * env * 4.5;
          P1(ctx, R(bx), R(by + off1), ((i + f16) & 1) ? '#9ef0ff' : '#fff6cc');
          P1(ctx, R(bx), R(by + off2), ((i + f16) & 1) ? '#d8b4fe' : '#9333ea');
        }
        const convR = Math.max(3, R((phaseTime / 0.50) * 10));
        drawRing(ctx, R(m.midX), R(m.midY), convR, (f16 & 1) ? '#ffffff' : '#9ef0ff');
        return;
      }

      if (st.isImpactShock) {
        const cx = R(m.midX), cy = R(m.midY);
        const coreR = Math.max(2, R((1 - st.impactProgress * 0.4) * 10));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - coreR, cy - 2, coreR * 2, 4);
        ctx.fillRect(cx - 2, cy - coreR, 4, coreR * 2);
        drawRing(ctx, cx, cy, st.flashRadius > 0 ? Math.min(18, R(st.flashRadius * 0.45)) : 4, '#fff6cc');
        drawRing(ctx, cx, cy, st.shockwaveRadius, '#ffffff');
        drawRing(ctx, cx, cy, Math.max(2, R(st.shockwaveRadius * 0.65)), '#9ef0ff');
        drawRing(ctx, cx, cy, Math.max(1, R(st.shockwaveRadius * 0.4)), '#c084fc');

        // 8 raios elétricos radiais ramificados
        const rayLen = st.shockwaveRadius + 6;
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2 + (st.impactProgress * 0.6);
          const col = (k & 1) ? '#9ef0ff' : '#d8b4fe';
          for (let s = 3; s <= rayLen; s += 2) {
            const zig = ((s + k + f16) & 1) ? 1.5 : -1.5;
            const px = R(cx + Math.cos(ang) * s - Math.sin(ang) * zig);
            const py = R(cy + Math.sin(ang) * s + Math.cos(ang) * zig);
            P1(ctx, px, py, s > rayLen - 5 ? '#ffffff' : col);
          }
        }
        drawStar(ctx, cx, cy, 4, '#ffffff', '#fff6cc');
      }
    },

    drawEquationShockwave(ctx, shock, t = 0) {
      if (!ctx || !shock || shock.elapsed >= shock.duration) return;
      const p = clamp(shock.elapsed / Math.max(0.01, shock.duration), 0, 1);
      const cx = R(shock.x), cy = R(shock.y);
      const outerR = R(18 + easeInOut(p) * 42);
      const innerR = R(10 + easeInOut(p) * 28);
      if (p < 0.75) {
        drawRing(ctx, cx, cy, outerR, p < 0.35 ? '#ffffff' : '#9ef0ff');
      }
      if (p < 0.55) {
        drawRing(ctx, cx, cy, innerR, '#d8b4fe');
      }
      const sparks = 8;
      for (let k = 0; k < sparks; k++) {
        const ang = (k / sparks) * Math.PI * 2 + p * 1.4;
        const sx = R(cx + Math.cos(ang) * (outerR + 2));
        const sy = R(cy + Math.sin(ang) * (outerR + 2));
        if (p < 0.85) {
          drawStar(ctx, sx, sy, p < 0.3 ? 2 : 1, '#ffffff', (k & 1) ? '#9ef0ff' : '#c084fc');
        }
      }
    }
  };

  // ============================================================================
  // TRANSIÇÃO REUTILIZÁVEL: IRIS OUT / IRIS IN (`iris_transition`)
  // Tela preta onde um círculo vai se fechando até ficar tudo preto e vice-versa.
  // ============================================================================
  const IrisTransition = {
    active: false,
    mode: 'out', // 'out' (fechando círculo) | 'in' (abrindo círculo)
    duration: 0.9,
    elapsed: 0,
    cx: 160,
    cy: 90,
    onDone: null,

    start(mode = 'out', cx = 160, cy = 90, duration = 0.85, onDone = null) {
      this.active = true;
      this.mode = mode;
      this.cx = R(cx);
      this.cy = R(cy);
      this.duration = Math.max(0.2, duration);
      this.elapsed = 0;
      this.onDone = onDone;
    },

    update(dt) {
      if (!this.active) return;
      this.elapsed += dt;
      if (this.elapsed >= this.duration) {
        this.elapsed = this.duration;
        this.active = false;
        const cb = this.onDone;
        this.onDone = null;
        if (typeof cb === 'function') cb();
      }
    },

    render(ctx, overrideProgress = null, overrideMode = null) {
      const mode = overrideMode || this.mode;
      let p = overrideProgress !== null
        ? clamp(overrideProgress, 0, 1)
        : clamp(this.elapsed / this.duration, 0, 1);
      if (overrideProgress === null && !this.active && p === 0) return;

      // Quantizado a 24 FPS para fidelidade True Pixel Art
      p = Math.floor(p * 24) / 24;
      const maxCornerDist = Math.max(
        Math.hypot(this.cx, this.cy),
        Math.hypot(W - this.cx, this.cy),
        Math.hypot(this.cx, H - this.cy),
        Math.hypot(W - this.cx, H - this.cy)
      );
      const maxR = Math.max(200, Math.ceil(maxCornerDist) + 6);
      const radius = mode === 'out'
        ? maxR * (1 - easeInOut(p))
        : maxR * easeInOut(p);

      if (radius <= 1) {
        ctx.fillStyle = '#05030f';
        ctx.fillRect(0, 0, W, H);
        TextOverlay.maskIris(ctx, this.cx, this.cy, 0);
        return;
      }
      if (radius >= maxR - 1) return;

      for (let y = 0; y < H; y++) {
        const dy = y - this.cy;
        const dy2 = dy * dy;
        let currentColor = null;
        let runStart = 0;

        for (let x = 0; x < W; x++) {
          const dx = x - this.cx;
          const d = Math.sqrt(dx * dx + dy2) + (bay(x, y) - 7.5) * 0.35;
          let col = null;
          if (d > radius) {
            col = '#05030f';
          } else if (d > radius - 2 && ((x + y) & 1) === 0) {
            col = '#3fc6f0';
          }

          if (col !== currentColor) {
            if (currentColor !== null) {
              ctx.fillStyle = currentColor;
              ctx.fillRect(runStart, y, x - runStart, 1);
            }
            currentColor = col;
            runStart = x;
          }
        }

        if (currentColor !== null) {
          ctx.fillStyle = currentColor;
          ctx.fillRect(runStart, y, W - runStart, 1);
        }
      }
      TextOverlay.maskIris(ctx, this.cx, this.cy, radius);
    }
  };

  // ============================================================================
  // 2. CAIXA DE DIÁLOGO GLOBAL (TRUE PIXEL ART)
  // - Design único e genérico para o jogo todo.
  // - No TOPO da caixa: moldura com o formato dos encaixes das 4 gemas faltantes.
  // - No LADO ESQUERDO: retrato (somente o rosto) mais detalhado em loop.
  // ============================================================================
  const DialogueBox = {
    isOpen: false,
    queue: [],
    currentIndex: 0,
    charProgress: 0,
    charsPerSec: 28,
    onComplete: null,
    _lastSpokenCharIndex: -1,
    _voiceCooldown: 0,
    // Estado global dos 4 encaixes das gemas no topo da caixa de diálogo
    sockets: {
      fairy: false,    // Gema da Fada (Caverna — formato borboleta/losango)
      forest: false,   // Esmeralda (Floresta — formato folha/oval)
      river: false,    // Turmalina Paraíba (Rio — formato gota/onda)
      caatinga: false  // Opala de Fogo (Caatinga — formato chama/sol)
    },

    syncSocketsFromCompleted(completedIds = []) {
      const list = Array.isArray(completedIds) ? completedIds : [];
      this.sockets.fairy = Boolean(this.sockets.fairy || list.includes(5));
      this.sockets.forest = Boolean(this.sockets.forest || list.includes(10));
      this.sockets.river = Boolean(this.sockets.river || list.includes(15));
      this.sockets.caatinga = Boolean(this.sockets.caatinga || list.includes(20));
      if (typeof GameHUD !== 'undefined' && typeof GameHUD.syncAbilitiesState === 'function') {
        GameHUD.syncAbilitiesState(false);
      }
    },

    speakCurrentLine() {
      const cur = this.queue[this.currentIndex];
      if (!cur) return;
      const speaker = cur.speaker ? resolvePlayerText(cur.speaker) : '';
      const body = resolvePlayerText(cur.text || '');
      const msg = speaker ? `${speaker}: ${body}` : body;
      CrystalNarrator.announce(msg, { speak: true });
    },

    open(lines, onComplete = null) {
      const rawList = Array.isArray(lines) ? lines : [lines];
      this.queue = rawList.map((item) => {
        if (!item || typeof item !== 'object') return item;
        const rawSpeaker = item.speaker;
        const isProtagSpeaker = rawSpeaker === 'Protagonista' || rawSpeaker === getPlayerName();
        const isProtagPortrait = item.portrait === 'portrait_protagonist';
        return {
          ...item,
          _isProtagonist: Boolean(item._isProtagonist || isProtagSpeaker || isProtagPortrait),
          speaker: rawSpeaker !== undefined ? resolvePlayerText(rawSpeaker) : undefined,
          text: item.text !== undefined ? resolvePlayerText(item.text) : ''
        };
      });
      this.currentIndex = 0;
      this.charProgress = 0;
      this._lastSpokenCharIndex = -1;
      this._voiceCooldown = 0;
      this.isOpen = this.queue.length > 0;
      this.onComplete = onComplete;
      if (this.isOpen) this.speakCurrentLine();
    },

    close() {
      this.isOpen = false;
      this.queue = [];
      this.currentIndex = 0;
      this.charProgress = 0;
      this._lastSpokenCharIndex = -1;
      this._voiceCooldown = 0;
      this.onComplete = null;
      CrystalNarrator.stop();
    },

    advance() {
      if (!this.isOpen) return false;
      const cur = this.queue[this.currentIndex];
      if (!cur) return false;
      const fullLen = (cur.text || '').length;
      if (this.charProgress < fullLen) {
        this.charProgress = fullLen;
        this._lastSpokenCharIndex = fullLen - 1;
        return true;
      }
      this.currentIndex++;
      this.charProgress = 0;
      this._lastSpokenCharIndex = -1;
      this._voiceCooldown = 0;
      if (this.currentIndex >= this.queue.length) {
        this.isOpen = false;
        CrystalNarrator.stop();
        const cb = this.onComplete;
        this.onComplete = null;
        if (typeof cb === 'function') cb();
      } else {
        this.speakCurrentLine();
      }
      return true;
    },

    update(dt) {
      if (!this.isOpen) return;
      this._voiceCooldown = Math.max(0, (this._voiceCooldown || 0) - dt);
      const cur = this.queue[this.currentIndex];
      if (!cur) return;
      const fullText = resolvePlayerText(cur.text || '');
      const fullLen = fullText.length;
      if (this.charProgress < fullLen) {
        this.charProgress = Math.min(fullLen, this.charProgress + dt * this.charsPerSec);
        const curCharIdx = Math.floor(this.charProgress) - 1;
        if (curCharIdx >= 0 && curCharIdx > this._lastSpokenCharIndex && this._voiceCooldown <= 0) {
          const ch = fullText[curCharIdx] || '';
          if (ch && !/[\s.,!?;:…—\-()"']/.test(ch)) {
            const voiceTarget = cur._isProtagonist
              ? (playerProfile.gender === 'female' ? 'protagonist_female' : 'protagonist_male')
              : (cur.portrait || cur.speaker || 'protagonist_male');
            if (!GameHUD.muted && GameHUD.sfxVol > 0) {
              global.CrystalAudio?.playVoiceBlip?.(voiceTarget, ch, curCharIdx);
            }
            this._lastSpokenCharIndex = curCharIdx;
            this._voiceCooldown = 0.045;
          } else if (ch) {
            this._lastSpokenCharIndex = curCharIdx;
          }
        }
      }
    },

    drawSocketCrest(ctx, cx, by, f12, yOff = -5) {
      // Barra compacta e simétrica dos 4 encaixes, assentada sobre a borda superior da caixa sem invadir o cenário
      const cw = 54, ch = 9;
      const x0 = R(cx - cw / 2), y0 = R(by + yOff);
      ctx.fillStyle = '#2c221e';
      ctx.fillRect(x0 - 1, y0 - 1, cw + 2, ch + 2);
      ctx.fillStyle = '#4a3830';
      ctx.fillRect(x0, y0, cw, ch);
      ctx.fillStyle = '#bfa36f';
      ctx.fillRect(x0 + 1, y0, cw - 2, 1);
      ctx.fillStyle = '#8c7d70';
      ctx.fillRect(x0 + 1, y0 + ch - 1, cw - 2, 1);

      const slots = [
        [this.sockets.fairy, '#68b8c4'],
        [this.sockets.forest, '#539e43'],
        [this.sockets.river, '#4da6b8'],
        [this.sockets.caatinga, '#d96538']
      ];
      for (let i = 0; i < slots.length; i++) {
        const [lit, gemCol] = slots[i];
        const sx = x0 + 5 + i * 12;
        const sy = y0 + 2;
        ctx.fillStyle = '#bfa36f';
        ctx.fillRect(sx, sy, 8, 5);
        ctx.fillStyle = lit ? gemCol : '#211815';
        ctx.fillRect(sx + 1, sy + 1, 6, 3);
        if (lit) {
          P1(ctx, sx + 2 + (((f12 >> 2) + i) & 1), sy + 1, '#ffffff');
        }
      }
    },

    render(ctx, t) {
      if (!this.isOpen) return;
      const cur = this.queue[this.currentIndex];
      if (!cur) return;

      const f12 = Math.floor(t * SPRITE_FPS);
      const fullText = resolvePlayerText(cur.text || '');
      const visibleCount = Math.floor(this.charProgress);
      const isTalking = visibleCount < fullText.length;

      const portraitRef = cur.portrait !== undefined
        ? cur.portrait
        : (cur.sprite !== undefined ? cur.sprite : cur.image);
      const portraitFrame = ActorAnimator.resolvePortraitFrame(portraitRef, isTalking, t);
      const hasPortrait = Boolean(portraitFrame);

      const isSanctuary = Boolean(global.TruePixelWorlds?.isActiveGame?.() && global.TruePixelWorlds?.worldKey === 'sanctuary');
      const by = isSanctuary ? 136 : 132, bh = isSanctuary ? 42 : 44;
      let bx, bw, nx, crestCx, textX, textW, arrowX;
      let portraitLeft = true;
      const D = isSanctuary ? 21 : 25;
      let pcx = 34;
      const pcy = isSanctuary ? 156 : 151;

      if (hasPortrait) {
        portraitLeft = isSanctuary
          ? true
          : (cur.side
            ? cur.side === 'left'
            : (Boolean(cur._isProtagonist) || portraitRef === 'portrait_protagonist' || cur.speaker === 'Protagonista' || cur.speaker === getPlayerName()));
        pcx = portraitLeft ? 34 : W - 34;
        bx = portraitLeft ? 46 : 10;
        bw = 264;
        nx = portraitLeft ? 66 : 24;
        crestCx = isSanctuary ? 208 : (portraitLeft ? bx + bw - 38 : 218);
        textX = portraitLeft ? 65 : 20;
        textW = portraitLeft ? (bx + bw - 12 - textX) : 235;
        arrowX = portraitLeft ? bx + bw - 12 : 249;
      } else {
        // Fallback limpo: sem retrato válido -> oculta completamente o losango e expande a caixa de diálogo
        bx = 16;
        bw = W - 32;
        nx = bx + 14;
        crestCx = isSanctuary ? 208 : (bx + bw - 38);
        textX = bx + 12;
        textW = bw - 24;
        arrowX = bx + bw - 12;
      }

      // Suporte a tremor cômico de impacto ("QUE CALOR!!!") sem quebrar o alinhamento inteiro de pixels
      let shakeX = 0, shakeY = 0;
      if (cur.shake && !GameHUD.reducedMotion) {
        const f24 = Math.floor(t * 24);
        const J = [[-2, 0], [2, -1], [-1, 1], [2, 1], [-2, -1], [1, -1], [-1, 0], [1, 1]];
        [shakeX, shakeY] = J[((f24 % 8) + 8) % 8];
      }

      // Balão de Diálogo em Pergaminho (#f4eedf com borda dupla #2c221e e #8c7d70)
      drawParchmentBox(ctx, bx + shakeX, by + shakeY, bw, bh);
      if (cur.shake) {
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(bx + shakeX + 1, by + shakeY + 1, bw - 2, 1);
        ctx.fillRect(bx + shakeX + 1, by + shakeY + bh - 2, bw - 2, 1);
      }

      // Barra simétrica dos 4 encaixes alinhada na borda superior direita da caixa (à esquerda da Porta no Santuário)
      this.drawSocketCrest(ctx, crestCx + shakeX, by + shakeY, f12, isSanctuary ? -4 : -5);

      // Plaqueta do nome alinhada na mesma linha de base superior (sem colidir com os slots)
      const speaker = resolvePlayerText(cur.speaker || getPlayerName());
      const maxNameW = Math.max(54, R(crestCx - 34 - nx));
      const nameW = Math.min(112, maxNameW, measurePixelText(speaker, 9) + 18);
      this.drawNamePlate(ctx, nx + shakeX, by - 6 + shakeY, nameW, speaker);

      // Texto em amarelo com bordas pretas (alta definição)
      drawPixelText(ctx, fullText.slice(0, visibleCount), textX + shakeX, by + (isSanctuary ? 8 : 9) + shakeY, cur.shake ? '#fff66b' : '#ffea31', '#000000', textW, 10);

      // Setinha indicadora no canto inferior direito quando o texto terminou
      if (!isTalking) {
        const bob = (f12 & 1) ? 1 : 0;
        const ax = arrowX, ay = by + bh - 10 + bob;
        ctx.fillStyle = '#ffea31';
        ctx.fillRect(ax, ay, 1, 7);
        ctx.fillRect(ax + 1, ay + 1, 1, 5);
        ctx.fillRect(ax + 2, ay + 2, 1, 3);
        ctx.fillRect(ax + 3, ay + 3, 1, 1);
      }

      // Exibe a moldura em losango SOMENTE quando houver imagem/sprite válido carregado
      if (hasPortrait) {
        const flipX = cur.flipX !== undefined ? Boolean(cur.flipX) : !portraitLeft;
        this.drawDiamondPortrait(ctx, portraitRef, isTalking, pcx, pcy, D, t, flipX, portraitFrame);
      }
    },

    drawNamePlate(ctx, x, y, w, name) {
      x = R(x); y = R(y);
      const h = 12, mid = y + h / 2;
      TextOverlay.clearLogicalRect(ctx, x - 7, y, w + 14, h);
      // Pontas em losango nas laterais
      for (let i = 0; i <= 6; i++) {
        const half = 6 - i;
        ctx.fillStyle = '#2c221e';
        ctx.fillRect(x - 7 + i, R(mid - half - 0.5), 1, half * 2 + 1);
        ctx.fillRect(x + w + 6 - i, R(mid - half - 0.5), 1, half * 2 + 1);
        if (i > 1 && half > 0) {
          ctx.fillStyle = '#bfa36f';
          ctx.fillRect(x - 7 + i, R(mid - half + 0.5), 1, Math.max(1, half * 2 - 1));
          ctx.fillRect(x + w + 6 - i, R(mid - half + 0.5), 1, Math.max(1, half * 2 - 1));
        }
      }
      // Corpo da plaqueta em madeira escura com filete dourado
      ctx.fillStyle = '#2c221e';
      ctx.fillRect(x - 1, y, w + 2, h);
      ctx.fillStyle = '#6e5444';
      ctx.fillRect(x, y + 1, w, h - 2);
      ctx.fillStyle = '#86685a';
      ctx.fillRect(x, y + 1, w, 2);
      ctx.fillStyle = '#4a3830';
      ctx.fillRect(x, y + h - 3, w, 2);
      ctx.fillStyle = '#d9bf86';
      ctx.fillRect(x, y + 1, w, 1);
      drawPixelTextCentered(ctx, name, x + w / 2, y + 2, '#ffea31', '#000000', w - 4, 9);
    },

    drawDiamondPortrait(ctx, portraitKey, isTalking, cx, cy, D, t, flipX, resolvedFrame = null) {
      const frame = resolvedFrame || ActorAnimator.resolvePortraitFrame(portraitKey, isTalking, t);
      if (!frame) return;

      const dInner = D - 3;
      const diamond = (d) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - d);
        ctx.lineTo(cx + d, cy);
        ctx.lineTo(cx, cy + d);
        ctx.lineTo(cx - d, cy);
        ctx.closePath();
      };
      // Desenha o losango em faixas de pixel inteiro (sem anti-aliasing)
      const fillDiamond = (d, col) => {
        ctx.fillStyle = col;
        for (let dy = -d; dy <= d; dy++) {
          const half = d - Math.abs(dy);
          ctx.fillRect(R(cx - half), R(cy + dy), half * 2 + 1, 1);
        }
      };
      fillDiamond(D + 2, '#2c221e');       // contorno externo
      fillDiamond(D + 1, '#d9bf86');       // filete dourado
      fillDiamond(D, '#5c4938');           // moldura de madeira
      fillDiamond(D - 2, '#2c221e');       // contorno interno
      fillDiamond(dInner, '#3b4a3a');      // fundo do retrato (verde-musgo escuro)
      // Leve gradiente pictórico no fundo
      ctx.fillStyle = '#4a5c46';
      for (let dy = -dInner; dy < -dInner / 3; dy++) {
        const half = dInner - Math.abs(dy);
        ctx.fillRect(R(cx - half), R(cy + dy), half * 2 + 1, 1);
      }

      if (typeof ctx.save === 'function') ctx.save();
      if (typeof ctx.clip === 'function') {
        diamond(dInner - 0.5);
        ctx.clip();
      }
      ActorAnimator.drawPortrait(ctx, portraitKey, isTalking, cx, cy, t, {
        center: true,
        diamondRadius: dInner,
        flipX: Boolean(flipX),
        resolvedFrame: frame
      });
      if (typeof ctx.restore === 'function') ctx.restore();

      const strokeDiamond = (d, col) => {
        ctx.fillStyle = col;
        for (let dy = -d; dy <= d; dy++) {
          const half = d - Math.abs(dy);
          ctx.fillRect(R(cx - half), R(cy + dy), 1, 1);
          if (half > 0) ctx.fillRect(R(cx + half), R(cy + dy), 1, 1);
        }
      };
      strokeDiamond(14, '#2c221e');
      strokeDiamond(15, '#8c7d70');
      strokeDiamond(D - 2, '#2c221e');
      strokeDiamond(D - 1, '#5c4938');
      strokeDiamond(D, '#5c4938');
      strokeDiamond(D + 1, '#d9bf86');
      strokeDiamond(D + 2, '#2c221e');
    }
  };

  // ============================================================================
  // 3. SISTEMA DE TUTORIAL PAGINADO ESTILO OWLBOY (Vignette / Animated Tutorial Card)
  // ============================================================================
  const Q_TUT_ROWS = SPR.Q_TUT_ROWS || [];
  const SPR_PURE = fromMap(Q_TUT_ROWS, { o: '#294c66', W: '#ffffff', L: '#a8d8e6', M: '#6caac4', D: '#437794' });
  const SPR_SHADOW = fromMap(Q_TUT_ROWS, { o: '#1a122b', W: '#b8a6d9', L: '#5e4d82', M: '#413361', D: '#2a1f42' });
  const SPR_OPAL = fromMap(Q_TUT_ROWS, { o: '#541812', W: '#fff6cc', L: '#e68a49', M: '#c45131', D: '#8c2d1f' });
  const SPR_ROSE = fromMap(Q_TUT_ROWS, { o: '#59223b', W: '#fff2f5', L: '#e396b1', M: '#bf6588', D: '#8c3f60' });
  const SPR_EMERALD = fromMap(Q_TUT_ROWS, { o: '#193d20', W: '#eaffea', L: '#8ed46a', M: '#539e43', D: '#2f6328' });
  const SPR_CITRINE = fromMap(Q_TUT_ROWS, { o: '#52300a', W: '#fff9d6', L: '#f7dc7e', M: '#e3b448', D: '#875616' });
  const SPR_AQUA = fromMap(Q_TUT_ROWS, { o: '#123b45', W: '#ebffff', L: '#a8f0f0', M: '#4da6b8', D: '#1f6170' });

  function drawMiniOrb(ctx, x, y, col, rim) {
    ctx.fillStyle = rim;
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillStyle = col;
    ctx.fillRect(x - 1, y - 1, 2, 2);
    P1(ctx, x - 1, y - 1, '#ffffff');
  }

  const GHOST_CRYSTAL_MAP = {
    pure:    { spr: SPR_PURE,    orb: '#a8d8e6', rim: '#294c66' },
    white:   { spr: SPR_PURE,    orb: '#a8d8e6', rim: '#294c66' },
    shadow:  { spr: SPR_SHADOW,  orb: '#b8a6d9', rim: '#1a122b' },
    dark:    { spr: SPR_SHADOW,  orb: '#b8a6d9', rim: '#1a122b' },
    opal:    { spr: SPR_OPAL,    orb: '#f7c97e', rim: '#541812' },
    rose:    { spr: SPR_ROSE,    orb: '#fff2f5', rim: '#59223b' },
    pink:    { spr: SPR_ROSE,    orb: '#fff2f5', rim: '#59223b' },
    emerald: { spr: SPR_EMERALD, orb: '#8ed46a', rim: '#193d20' },
    citrine: { spr: SPR_CITRINE, orb: '#f7dc7e', rim: '#52300a' },
    aqua:    { spr: SPR_AQUA,    orb: '#a8f0f0', rim: '#123b45' }
  };

  const SPR_GHOST_HAND_OPEN = fromMap(SPR.GHOST_HAND_OPEN_ROWS || [], SPR.GHOST_HAND_PALETTE || {});
  const SPR_GHOST_HAND_PRESS = fromMap(SPR.GHOST_HAND_PRESS_ROWS || [], SPR.GHOST_HAND_PALETTE || {});
  const SPR_PIXEL_CURSOR = fromMap(SPR.PIXEL_CURSOR_ROWS || [], SPR.PIXEL_CURSOR_PALETTE || {});

  /**
   * Animação guia introdutória da Fase 1 (Etapa 1):
   * 1) Cursor de mouse em pixel art desliza até o cristal puro;
   * 2) Ao chegar próximo do cristal, transforma-se na mão agarrando;
   * 3) Arrasta silhueta/rastro translúcido do cristal puro até o cristal sombrio em loop suave.
   */
  function drawFase1DragGuide(ctx, anim, t = 0) {
    if (!ctx || !anim) return;
    const dur = Math.max(0.5, anim.duration || 3.0);
    const p = (((anim.t || 0) % dur) / dur);

    const fromX = anim.fromX ?? 118;
    const fromY = anim.fromY ?? 96;
    const toX = anim.toX ?? 204;
    const toY = anim.toY ?? 96;

    // Corredor livre entre os cristais para nunca sobrepor os sprites reais nem suas bolinhas
    const dir = toX >= fromX ? 1 : -1;
    const corridorStartX = fromX + dir * 20;
    const corridorEndX = toX - dir * 20;
    const guideY = R((fromY + toY) * 0.5 + 13);

    const fadeIn = p < 0.08 ? p / 0.08 : 1;
    const fadeOut = p > 0.90 ? (1 - p) / 0.10 : 1;
    const masterAlpha = clamp(fadeIn * fadeOut * 0.82, 0.08, 0.82);
    const reduced = Boolean(GameHUD.reducedMotion);

    ctx.save();
    try {
      // Trilha pontilhada sutil apenas no corredor livre central (entre os dois cristais)
      const dots = 7;
      ctx.globalAlpha = masterAlpha * 0.5;
      for (let i = 0; i <= dots; i++) {
        const u = i / dots;
        const dx = R(corridorStartX + (corridorEndX - corridorStartX) * u);
        ctx.fillStyle = (i & 1) ? '#f3e8ff' : '#c084fc';
        ctx.fillRect(dx, guideY, 2, 1);
      }
      // Ponta de seta direcional discreta no fim do corredor
      const tipX = R(corridorEndX);
      ctx.fillStyle = '#e040fb';
      ctx.fillRect(tipX - dir * 2, guideY - 2, 1, 1);
      ctx.fillRect(tipX - dir * 2, guideY + 2, 1, 1);
      ctx.fillRect(tipX - dir, guideY - 1, 1, 1);
      ctx.fillRect(tipX - dir, guideY + 1, 1, 1);

      if (reduced) {
        const midX = R((corridorStartX + corridorEndX) * 0.5);
        ctx.globalAlpha = 0.7;
        drawRing(ctx, R(toX), R(toY), 15, '#e040fb');
        ctx.drawImage(SPR_PURE, midX - 6, guideY - 6);
        ctx.drawImage(SPR_GHOST_HAND_PRESS, midX - 2, guideY + 1);
        return;
      }

      // Alvo pulsante discreto ao redor (fora) do cristal sombrio
      const targetPulse = 15 + Math.round(Math.sin(t * 5) * 1);
      ctx.globalAlpha = masterAlpha * 0.45;
      drawRing(ctx, R(toX), R(toY), targetPulse, '#e040fb');

      // Fases:
      // 0.00..0.24 -> cursor mouse entra por baixo e desliza até a base inferior do cristal puro
      // 0.24..0.38 -> transforma-se na mão aberta -> mão agarrando abaixo do cristal (sem cobri-lo)
      // 0.38..0.78 -> mão agarrando arrasta silhueta suave apenas no corredor livre central
      // 0.78..1.00 -> solta próximo ao alvo com pulso suave antes de reiniciar
      const enterStartX = fromX - 24;
      const enterStartY = fromY + 26;
      const gripX = fromX - 3;
      const gripY = fromY + 14;

      if (p < 0.24) {
        const u = easeInOut(p / 0.24);
        const mx = enterStartX + (gripX - enterStartX) * u;
        const my = enterStartY + (gripY - enterStartY) * u;
        ctx.globalAlpha = masterAlpha * 0.92;
        ctx.drawImage(SPR_PIXEL_CURSOR, R(mx), R(my));
        if (p > 0.16) {
          ctx.globalAlpha = masterAlpha * 0.55;
          drawRing(ctx, R(fromX), R(fromY), 15, '#9ef0ff');
        }
      } else if (p < 0.38) {
        const gripU = (p - 0.24) / 0.14;
        const pressing = gripU >= 0.45;
        ctx.globalAlpha = masterAlpha * 0.62;
        drawRing(ctx, R(fromX), R(fromY), pressing ? 14 : 15, pressing ? '#f3e8ff' : '#9ef0ff');
        ctx.globalAlpha = masterAlpha * 0.92;
        ctx.drawImage(pressing ? SPR_GHOST_HAND_PRESS : SPR_GHOST_HAND_OPEN, R(gripX), R(gripY));
      } else if (p < 0.78) {
        const u = easeInOut((p - 0.38) / 0.40);
        const cx = corridorStartX + (corridorEndX - corridorStartX) * u;
        const cy = guideY;

        // Rastro translúcido curto dentro do corredor livre
        for (let tr = 1; tr <= 2; tr++) {
          const tu = Math.max(0, u - tr * 0.11);
          const tx = corridorStartX + (corridorEndX - corridorStartX) * tu;
          ctx.globalAlpha = masterAlpha * (0.22 - tr * 0.06);
          ctx.drawImage(SPR_PURE, R(tx - 6), R(cy - 6));
        }

        // Silhueta translúcida do cristal sem bolinha extra (não confunde com cristal real)
        ctx.globalAlpha = masterAlpha * 0.48;
        ctx.drawImage(SPR_PURE, R(cx - 6), R(cy - 6));

        // Mão agarrando abaixo da silhueta
        ctx.globalAlpha = masterAlpha * 0.92;
        ctx.drawImage(SPR_GHOST_HAND_PRESS, R(cx - 2), R(cy + 1));
      } else {
        const relX = corridorEndX;
        const relY = guideY + 1;
        ctx.globalAlpha = masterAlpha * 0.78;
        drawRing(ctx, R(toX), R(toY), 15, '#fbbf24');
        if (p < 0.90) {
          drawStar(ctx, R(toX + 12), R(toY - 12), 2, '#ffffff', '#e040fb');
        }
        ctx.drawImage(SPR_GHOST_HAND_OPEN, R(relX), R(relY));
      }
    } finally {
      ctx.restore();
    }
  }

  /** Renderiza a dica visual translúcida da Mão Fantasma (Visão do Próximo Passo). */
  function drawGhostHandHint(ctx, anim, t = 0) {
    if (!ctx || !anim) return;
    const dur = Math.max(0.2, anim.duration || (anim.kind === 'tap' ? 1.8 : 2.2));
    const isLoop = Boolean(anim.loop);
    const p = isLoop ? (((anim.t || 0) % dur) / dur) : clamp((anim.t || 0) / dur, 0, 1);
    if (!isLoop && p >= 1) return;

    let masterAlpha;
    if (isLoop) {
      const baseAlpha = anim.alpha !== undefined ? anim.alpha : 0.82;
      masterAlpha = clamp(baseAlpha, 0.05, 0.88);
    } else {
      const fadeIn = p < 0.14 ? p / 0.14 : 1;
      const fadeOut = p > 0.84 ? (1 - p) / 0.16 : 1;
      masterAlpha = clamp(fadeIn * fadeOut * 0.78, 0.05, 0.78);
    }

    const fromX = anim.fromX ?? 160;
    const fromY = anim.fromY ?? 100;
    const toX = anim.toX ?? fromX;
    const toY = anim.toY ?? fromY;

    ctx.save();
    try {
      if (anim.kind === 'tap') {
        const tap1 = p >= 0.24 && p <= 0.44;
        const tap2 = p >= 0.54 && p <= 0.74;
        const pressing = tap1 || tap2;
        const bob = GameHUD.reducedMotion ? 0 : (pressing ? 1 : Math.round(Math.sin(t * 7) * 1.5));

        ctx.globalAlpha = masterAlpha * 0.72;
        const pulseR = 9 + Math.round(((p * 3) % 1) * 9);
        drawRing(ctx, R(fromX), R(fromY), pulseR, '#e040fb');
        if (pressing) {
          drawRing(ctx, R(fromX), R(fromY), 6, '#f3e8ff');
          drawStar(ctx, R(fromX + 9), R(fromY - 8), 2, '#ffffff', '#e040fb');
        }

        ctx.globalAlpha = masterAlpha * 0.92;
        const handSpr = pressing ? SPR_GHOST_HAND_PRESS : SPR_GHOST_HAND_OPEN;
        ctx.drawImage(handSpr, R(fromX - 2), R(fromY - 1 + bob));
      } else {
        // Animação de arrasto fantasma: aproximar -> segurar -> arco até destino -> soltar
        const dots = 9;
        ctx.globalAlpha = masterAlpha * 0.65;
        for (let i = 1; i < dots; i++) {
          const u = i / dots;
          const arcY = -Math.sin(u * Math.PI) * 14;
          const dx = R(fromX + (toX - fromX) * u);
          const dy = R(fromY + (toY - fromY) * u + arcY);
          ctx.fillStyle = (i % 2 === 0) ? '#f3e8ff' : '#c084fc';
          ctx.fillRect(dx, dy, 1, 1);
        }

        const targetPulse = 8 + Math.round(Math.sin(t * 8) * 1.5);
        drawRing(ctx, R(toX), R(toY), targetPulse, '#e040fb');

        let cx = fromX, cy = fromY;
        let hx = fromX, hy = fromY;
        let pressing = false;
        let showGhostCrystal = false;

        if (p < 0.22) {
          const u = easeInOut(p / 0.22);
          hx = fromX + (1 - u) * 10;
          hy = fromY + (1 - u) * 10;
        } else if (p < 0.34) {
          pressing = true;
          showGhostCrystal = true;
          ctx.globalAlpha = masterAlpha * 0.8;
          drawRing(ctx, R(fromX), R(fromY), 9, '#f3e8ff');
        } else if (p < 0.82) {
          pressing = true;
          showGhostCrystal = true;
          const u = easeInOut((p - 0.34) / 0.48);
          const arcY = -Math.sin(u * Math.PI) * 14;
          cx = fromX + (toX - fromX) * u;
          cy = fromY + (toY - fromY) * u + arcY;
          hx = cx;
          hy = cy;
        } else {
          showGhostCrystal = true;
          cx = toX;
          cy = toY;
          hx = toX + 3;
          hy = toY + 3;
          ctx.globalAlpha = masterAlpha * 0.85;
          drawRing(ctx, R(toX), R(toY), 11, '#fbbf24');
          drawStar(ctx, R(toX + 8), R(toY - 8), 3, '#ffffff', '#e040fb');
        }

        if (showGhostCrystal && anim.pieceType) {
          const style = GHOST_CRYSTAL_MAP[anim.pieceType] || GHOST_CRYSTAL_MAP.pure;
          ctx.globalAlpha = masterAlpha * 0.72;
          ctx.drawImage(style.spr, R(cx - 6), R(cy - 7));
          const valCount = clamp(Math.abs(Math.round(anim.pieceValue || 1)), 1, 8);
          const row1 = valCount <= 6 ? valCount : Math.ceil(valCount / 2);
          const row2 = valCount - row1;
          const spacing1 = row1 > 3 ? 4 : 5;
          const startOx1 = -((row1 - 1) * spacing1) / 2;
          for (let i = 0; i < row1; i++) {
            drawMiniOrb(ctx, R(cx + startOx1 + i * spacing1), R(cy - 10), style.orb, style.rim);
          }
          if (row2 > 0) {
            const spacing2 = row2 > 3 ? 4 : 5;
            const startOx2 = -((row2 - 1) * spacing2) / 2;
            for (let i = 0; i < row2; i++) {
              drawMiniOrb(ctx, R(cx + startOx2 + i * spacing2), R(cy - 15), style.orb, style.rim);
            }
          }
        }

        ctx.globalAlpha = masterAlpha * 0.92;
        const handSpr = pressing ? SPR_GHOST_HAND_PRESS : SPR_GHOST_HAND_OPEN;
        ctx.drawImage(handSpr, R(hx - 2), R(hy - 1));
      }

      if (anim.label) {
        const textW = measurePixelText(anim.label, 9);
        const pillW = Math.min(200, Math.max(48, textW + 14));
        const midX = R(clamp((fromX + toX) * 0.5, pillW * 0.5 + 8, W - pillW * 0.5 - 8));
        const topCandidate = Math.min(fromY, toY) - 24;
        const rawY = topCandidate >= 42 ? topCandidate : Math.max(fromY, toY) + 15;
        const pillY = R(clamp(rawY, 42, H - 20));
        const px = R(midX - pillW / 2);

        ctx.globalAlpha = masterAlpha * 0.88;
        ctx.fillStyle = '#1e1133';
        ctx.fillRect(px, pillY, pillW, 13);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(px, pillY, pillW, 1);
        ctx.fillRect(px, pillY + 12, pillW, 1);
        ctx.fillRect(px, pillY, 1, 13);
        ctx.fillRect(px + pillW - 1, pillY, 1, 13);
        drawPixelTextCentered(ctx, anim.label, midX, pillY + 3, '#f3e8ff', '#1e1133', pillW - 6, 9);
      }
    } finally {
      ctx.restore();
    }
  }

  /** Renderiza o efeito temporal Esmeralda da Floresta ao Voltar no Tempo (Rebobinar). */
  function drawTimeRewindEffect(ctx, anim, t = 0) {
    if (!ctx || !anim) return;
    const dur = Math.max(0.2, anim.duration || 0.75);
    const p = clamp((anim.t || 0) / dur, 0, 1);
    if (p >= 1) return;

    const fade = (p < 0.15 ? p / 0.15 : 1) * (p > 0.8 ? (1 - p) / 0.2 : 1);
    const trails = anim.trails || [];

    ctx.save();
    try {
      // Sutil véu de distorção temporal esmeralda na área de jogo
      ctx.globalAlpha = clamp(fade * 0.16, 0.02, 0.18);
      ctx.fillStyle = '#166534';
      ctx.fillRect(0, 36, W, H - 36);

      // Anéis temporais contraindo-se no centro da cena
      const cx = W / 2, cy = 96;
      for (let k = 0; k < 3; k++) {
        const rp = clamp((p + k * 0.18) % 1, 0, 1);
        const radius = R(92 * (1 - rp) + 10);
        ctx.globalAlpha = clamp(fade * (1 - rp) * 0.75, 0.04, 0.75);
        drawRing(ctx, cx, cy, radius, k % 2 === 0 ? '#4ade80' : '#69f0ae');
      }

      // Trilhas e cópias translúcidas dos cristais retornando às posições anteriores
      const u = easeInOut(p);
      for (const tr of trails) {
        const fx = tr.fromX ?? cx;
        const fy = tr.fromY ?? cy;
        const tx = tr.toX ?? fx;
        const ty = tr.toY ?? fy;
        const px = R(fx + (tx - fx) * u);
        const py = R(fy + (ty - fy) * u);

        ctx.globalAlpha = clamp(fade * 0.55, 0.04, 0.55);
        for (let d = 1; d <= 5; d++) {
          const du = d / 6;
          const dx = R(fx + (tx - fx) * du);
          const dy = R(fy + (ty - fy) * du);
          ctx.fillStyle = (d & 1) ? '#4ade80' : '#69f0ae';
          ctx.fillRect(dx, dy, 1, 1);
        }

        const style = GHOST_CRYSTAL_MAP[tr.pieceType] || GHOST_CRYSTAL_MAP.emerald;
        ctx.globalAlpha = clamp(fade * 0.76, 0.05, 0.76);
        ctx.drawImage(style.spr, px - 6, py - 7);
        drawRing(ctx, px, py, 9 + Math.round((1 - u) * 5), '#69f0ae');
        if (Math.floor(t * 12) % 2 === 0) {
          drawStar(ctx, px + 7, py - 7, 2, '#ecfdf5', '#4ade80');
        }
      }

      // Pílula Esmeralda indicando o retorno temporal sem obstruir a HUD superior
      const label = anim.label || 'VOLTANDO NO TEMPO!';
      const pillW = Math.min(220, Math.max(96, measurePixelText(label, 9) + 16));
      const px = R(W / 2 - pillW / 2);
      const py = 40;
      ctx.globalAlpha = clamp(fade * 0.92, 0.08, 0.92);
      ctx.fillStyle = '#062e1e';
      ctx.fillRect(px, py, pillW, 13);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(px, py, pillW, 1);
      ctx.fillRect(px, py + 12, pillW, 1);
      ctx.fillRect(px, py, 1, 13);
      ctx.fillRect(px + pillW - 1, py, 1, 13);
      drawPixelTextCentered(ctx, label, W / 2, py + 3, '#ecfdf5', '#062e1e', pillW - 6, 9);
    } finally {
      ctx.restore();
    }
  }

  /** Exibe o alerta visual de "Beco sem Saída" antes de acionar o Auto-Rewind ou Derrota. */
  function drawDeadEndAlert(ctx, phaseTime = 0, willAutoRewind = false, t = 0, pieces = []) {
    if (!ctx) return;
    const blink = (Math.floor((t || phaseTime) * 8) & 1) === 0;
    const active = (pieces || []).filter(p => p && !p.broken && (p.value || 0) > 0);

    ctx.save();
    try {
      // Halo de alerta nos cristais restantes para a criança identificar o impasse
      for (const p of active) {
        ctx.globalAlpha = blink ? 0.85 : 0.45;
        drawRing(ctx, R(p.x), R(p.y), 11 + (blink ? 1 : 0), blink ? '#ef4444' : '#f59e0b');
      }

      // Banner de alerta "BECO SEM SAÍDA!"
      const alertText = 'BECO SEM SAÍDA!';
      const bw = Math.min(180, Math.max(98, measurePixelText(alertText, 9) + 18));
      const bx = R(W / 2 - bw / 2);
      const by = 40;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#3b0a0a';
      ctx.fillRect(bx, by, bw, 13);
      ctx.fillStyle = blink ? '#ef4444' : '#f87171';
      ctx.fillRect(bx, by, bw, 1);
      ctx.fillRect(bx, by + 12, bw, 1);
      ctx.fillRect(bx, by, 1, 13);
      ctx.fillRect(bx + bw - 1, by, 1, 13);
      drawPixelTextCentered(ctx, alertText, W / 2, by + 3, '#fecaca', '#3b0a0a', bw - 6, 9);

      if (willAutoRewind) {
        const subText = 'Cristal da Floresta: Voltando...';
        const sw = Math.min(220, Math.max(138, measurePixelText(subText, 9) + 14));
        const sx = R(W / 2 - sw / 2);
        const sy = 55;
        const progress = clamp(phaseTime / 1.75, 0, 1);
        ctx.fillStyle = '#062e1e';
        ctx.fillRect(sx, sy, sw, 14);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(sx, sy, sw, 1);
        ctx.fillRect(sx, sy + 13, sw, 1);
        ctx.fillRect(sx, sy, 1, 14);
        ctx.fillRect(sx + sw - 1, sy, 1, 14);
        drawPixelTextCentered(ctx, subText, W / 2, sy + 2, '#ecfdf5', '#062e1e', sw - 6, 9);
        ctx.fillStyle = '#14532d';
        ctx.fillRect(sx + 6, sy + 10, sw - 12, 2);
        ctx.fillStyle = '#69f0ae';
        ctx.fillRect(sx + 6, sy + 10, R((sw - 12) * progress), 2);
      }
    } finally {
      ctx.restore();
    }
  }

  const TutorialModal = {
    isOpen: false,
    cards: [],
    currentIndex: 0,
    seenKeys: new Set(),
    onFinish: null,
    onDone: null,
    btnRect: { x: 194, y: 148, w: 78, h: 15 },
    pageElapsed: 0,
    pageDuration: 3.5,
    minAdvanceDelay: 0.6,
    lockHintFlash: 0,
    lastRenderTime: null,
    practiceState: null,
    practiceCompleted: false,

    isInteractiveCard(card = this.cards[this.currentIndex]) {
      return Boolean(card && card.interactivePractice);
    },

    markPracticeCompleted(msg = null) {
      const firstTime = !this.practiceCompleted;
      this.practiceCompleted = true;
      if (this.practiceState) {
        this.practiceState.completed = true;
        this.practiceState.feedbackFlash = 0.7;
        if (msg) this.practiceState.statusText = msg;
      }
      if (firstTime) {
        GameHUD.playSfx('clink');
      }
    },

    initPracticeState(preserveCompleted = false) {
      const wasCompleted = preserveCompleted ? Boolean(this.practiceCompleted) : false;
      const pr = { x: 34, y: 43, w: 252, h: 71 };
      this.practiceCompleted = wasCompleted;
      this.practiceState = {
        practiceRect: pr,
        resetBtnRect: { x: pr.x + 4, y: pr.y + 3, w: 44, h: 11 },
        eq: { x: 228, y: pr.y + 32, expanded: false },
        pieces: [
          { id: 'p1', type: 'rose', value: 2, x: 68, y: pr.y + 52, inEq: false },
          { id: 'p2', type: 'white', value: 1, x: 116, y: pr.y + 52, inEq: false },
          { id: 'p3', type: 'rose', value: 1, x: 228, y: pr.y + 32, inEq: true }
        ],
        dragPiece: null,
        eqTapStart: null,
        completed: wasCompleted,
        feedbackFlash: 0,
        statusText: wasCompleted
          ? 'Prática concluída! Continue testando ou avance!'
          : 'Arraste 1 cristal p/ a Equação ou abra e organize!'
      };
      this.layoutPracticeEquation();
    },

    layoutPracticeEquation() {
      const ps = this.practiceState;
      if (!ps || !ps.eq) return;
      const inList = ps.pieces.filter(p => p.inEq);
      if (!inList.length) return;
      const eq = ps.eq;
      const step = eq.expanded ? 16 : 10;
      const startX = eq.x - ((inList.length - 1) * step) / 2;
      inList.forEach((p, idx) => {
        if (ps.dragPiece !== p) {
          p.x = R(startX + idx * step);
          p.y = R(eq.y);
        }
      });
    },

    handlePracticePointerDown(lx, ly) {
      const ps = this.practiceState;
      if (!ps) return false;
      const rb = ps.resetBtnRect;
      if (lx >= rb.x && lx <= rb.x + rb.w && ly >= rb.y && ly <= rb.y + rb.h) {
        GameHUD.playSfx('click');
        this.initPracticeState(true);
        return true;
      }
      for (let i = ps.pieces.length - 1; i >= 0; i--) {
        const p = ps.pieces[i];
        if (p.inEq && !ps.eq.expanded) continue;
        if (Math.hypot(lx - p.x, ly - p.y) <= 13) {
          ps.dragPiece = p;
          ps.feedbackFlash = 0.25;
          GameHUD.playSfx(p.type === 'rose' ? 'roseGrab' : 'quartzGrab');
          return true;
        }
      }
      const rad = ps.eq.expanded ? 28 : 19;
      if (Math.hypot(lx - ps.eq.x, ly - ps.eq.y) <= rad) {
        ps.eqTapStart = { x: lx, y: ly, origX: ps.eq.x, origY: ps.eq.y, moved: false };
        return true;
      }
      return true;
    },

    handlePointerMove(lx, ly) {
      const ps = this.practiceState;
      if (!this.isOpen || !ps) return false;
      const pr = ps.practiceRect;
      if (ps.dragPiece) {
        ps.dragPiece.x = clamp(lx, pr.x + 12, pr.x + pr.w - 12);
        ps.dragPiece.y = clamp(ly, pr.y + 24, pr.y + pr.h - 10);
        return true;
      }
      if (ps.eqTapStart) {
        if (Math.hypot(lx - ps.eqTapStart.x, ly - ps.eqTapStart.y) >= 4) {
          ps.eqTapStart.moved = true;
          const eqMinY = ps.eq.expanded ? (pr.y + 27) : (pr.y + 22);
          const eqMaxY = ps.eq.expanded ? (pr.y + pr.h - 36) : (pr.y + pr.h - 27);
          ps.eq.x = clamp(ps.eqTapStart.origX + (lx - ps.eqTapStart.x), pr.x + 70, pr.x + pr.w - 28);
          ps.eq.y = clamp(ps.eqTapStart.origY + (ly - ps.eqTapStart.y), eqMinY, eqMaxY);
          this.layoutPracticeEquation();
        }
        return true;
      }
      return false;
    },

    handlePointerUp(lx, ly) {
      const ps = this.practiceState;
      if (!this.isOpen || !ps) return false;
      if (ps.eqTapStart) {
        const wasTap = !ps.eqTapStart.moved;
        ps.eqTapStart = null;
        if (wasTap) {
          ps.eq.expanded = !ps.eq.expanded;
          ps.feedbackFlash = 0.35;
          GameHUD.playSfx(ps.eq.expanded ? 'equationExpand' : 'equationCollapse');
          this.layoutPracticeEquation();
          ps.statusText = ps.eq.expanded
            ? 'Aberta! Arraste um cristal p/ organizar ou remover!'
            : 'Fechada! Toque para abrir ou arraste um cristal!';
        } else {
          GameHUD.playSfx('quartzDrop');
        }
        return true;
      }
      if (ps.dragPiece) {
        const p = ps.dragPiece;
        ps.dragPiece = null;
        const dropRad = ps.eq.expanded ? 29 : 21;
        const overEq = Math.hypot(p.x - ps.eq.x, p.y - ps.eq.y) <= dropRad;
        if (overEq && !p.inEq) {
          p.inEq = true;
          GameHUD.playSfx('equationExpand');
          this.markPracticeCompleted('Muito bem! Cristal adicionado à Equação!');
        } else if (!overEq && p.inEq) {
          p.inEq = false;
          GameHUD.playSfx('quartzDrop');
          this.markPracticeCompleted('Ótimo! Cristal removido da Equação!');
        } else if (overEq && p.inEq) {
          ps.pieces.sort((a, b) => a.x - b.x);
          GameHUD.playSfx('quartzDrop');
          this.markPracticeCompleted('Ótimo! Ordem atualizada na Equação!');
        } else {
          GameHUD.playSfx('quartzDrop');
        }
        this.layoutPracticeEquation();
        return true;
      }
      return false;
    },

    renderEquationPractice(ctx, vx, vy, vw, vh, t) {
      const ps = this.practiceState;
      if (!ps) return;
      ps.practiceRect = { x: vx, y: vy, w: vw, h: vh };
      ps.resetBtnRect = { x: vx + 4, y: vy + 3, w: 44, h: 11 };

      const reduced = Boolean(GameHUD.reducedMotion);
      const pulse = reduced ? 0 : (Math.floor(t * 4) & 1);
      const done = Boolean(this.practiceCompleted || ps.completed);
      const flash = (ps.feedbackFlash || 0) > 0;

      // Fundo da arena interativa
      ctx.fillStyle = flash ? '#1c2842' : '#14192b';
      ctx.fillRect(vx, vy, vw, vh);

      // Borda ativa pulsante convidativa (destaca que o quadro é jogável)
      const borderCol = done
        ? (pulse ? '#86efac' : '#4ade80')
        : (flash ? '#ffffff' : (pulse ? '#fbbf24' : '#38bdf8'));
      ctx.fillStyle = borderCol;
      ctx.fillRect(vx, vy, vw, 1);
      ctx.fillRect(vx, vy + vh - 1, vw, 1);
      ctx.fillRect(vx, vy, 1, vh);
      ctx.fillRect(vx + vw - 1, vy, 1, vh);
      // Cantos reforçados para evidenciar área interativa
      ctx.fillStyle = done ? '#4ade80' : '#ffea31';
      ctx.fillRect(vx + 1, vy + 1, 5, 1);
      ctx.fillRect(vx + 1, vy + 1, 1, 5);
      ctx.fillRect(vx + vw - 6, vy + 1, 5, 1);
      ctx.fillRect(vx + vw - 2, vy + 1, 1, 5);
      ctx.fillRect(vx + 1, vy + vh - 2, 5, 1);
      ctx.fillRect(vx + 1, vy + vh - 6, 1, 5);
      ctx.fillRect(vx + vw - 6, vy + vh - 2, 5, 1);
      ctx.fillRect(vx + vw - 2, vy + vh - 6, 1, 5);

      // Botão Limpar / Reiniciar Treino (canto superior esquerdo)
      const rb = ps.resetBtnRect;
      ctx.fillStyle = '#14111c';
      ctx.fillRect(rb.x - 1, rb.y - 1, rb.w + 2, rb.h + 2);
      ctx.fillStyle = '#2b436e';
      ctx.fillRect(rb.x, rb.y, rb.w, rb.h);
      ctx.fillStyle = '#92e8ff';
      ctx.fillRect(rb.x, rb.y, rb.w, 1);
      drawPixelTextCentered(ctx, '↺ Reset', rb.x + rb.w / 2, rb.y + 2, '#ffffff', '#000000', rb.w - 4, 8);

      // Selo destacado "✋ PRÁTICA INTERATIVA" (bem visível, 1 linha limpa, sem colidir com o círculo da equação)
      const badge = { x: vx + 52, y: vy + 3, w: 112, h: 11 };
      GameHUD.drawInteractivePracticeBadge(ctx, badge, done, t);

      // Mensagem de feedback imediato logo abaixo da barra superior (bem acima das bolinhas dos cristais)
      drawPixelText(ctx, ps.statusText, vx + 6, vy + 18, done ? '#86efac' : '#92e8ff', '#000000', 158, 8);

      // Seta tracejada convidativa enquanto ainda não praticou
      if (!done) {
        const shift = reduced ? 0 : (Math.floor(t * 6) % 6);
        for (let sx = 140; sx <= 184; sx += 8) {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(sx + shift, R(vy + 49), 3, 1);
        }
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(190, R(vy + 47), 1, 5);
        ctx.fillRect(191, R(vy + 48), 1, 3);
        ctx.fillRect(192, R(vy + 49), 1, 1);
      }

      // Aura da Equação Prática (rótulo SEMPRE fora e abaixo da borda inferior do círculo)
      const eq = ps.eq;
      const auraR = eq.expanded ? 24 : 16;
      drawRing(ctx, R(eq.x), R(eq.y), auraR, eq.expanded ? '#f472b6' : '#cfa3c4');
      if (eq.expanded) {
        drawRing(ctx, R(eq.x), R(eq.y), auraR + 2, 'rgba(244, 114, 182, 0.45)');
      }
      const eqTag = eq.expanded ? 'ABERTA (arraste)' : 'TOQUE P/ ABRIR';
      const eqTagY = R(eq.y + auraR + 4);
      drawPixelTextCentered(ctx, eqTag, R(eq.x), eqTagY, eq.expanded ? '#4ade80' : '#fbbf24', '#000000', 104, 7);

      // Cristais do treino (afastados para baixo, longe do botão ↺ Reset)
      for (const p of ps.pieces) {
        const spr = p.type === 'rose' ? SPR_ROSE : SPR_PURE;
        const orbCol = p.type === 'rose' ? '#ff99cc' : '#a8d8e6';
        const rimCol = p.type === 'rose' ? '#59223b' : '#294c66';
        const px = R(p.x), py = R(p.y);
        ctx.drawImage(spr, px - 6, py - 7);
        for (let k = 0; k < p.value; k++) {
          const dx = (k - (p.value - 1) / 2) * 5;
          drawMiniOrb(ctx, R(px + dx), py - 11, orbCol, rimCol);
        }
      }
    },

    calculatePageDuration(card) {
      if (!card) return 3.0;
      const plainText = String(card.body || '')
        .replace(/\{[a-zA-Z0-9_#]+:([^}]+)\}/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1');
      const words = plainText.split(/\s+/).filter(Boolean).length;
      return Math.max(3.0, Math.min(5.0, 1.8 + words * 0.16));
    },

    isPageLocked() {
      if (GameHUD && GameHUD.godMode) return false;
      const card = this.cards[this.currentIndex];
      if (card && card.interactivePractice) {
        return !this.practiceCompleted;
      }
      const minDelay = Number.isFinite(this.minAdvanceDelay) ? this.minAdvanceDelay : 0.6;
      return this.pageElapsed < minDelay;
    },

    speakCurrentCard() {
      const card = this.cards[this.currentIndex];
      if (!card) return;
      const title = card.title ? `${card.title}. ` : '';
      const body = card.body || '';
      CrystalNarrator.announce(`${title}${body}`, { speak: true });
    },

    open(cards, onFinish = null, onlyNew = false) {
      const rawList = Array.isArray(cards) ? cards : [cards];
      const list = rawList.filter(c => {
        if (!onlyNew || !c.id) return true;
        if (this.seenKeys.has(c.id)) return false;
        return true;
      });
      if (!list.length) {
        if (typeof onFinish === 'function') onFinish();
        return;
      }
      this.cards = list;
      this.currentIndex = 0;
      this.isOpen = true;
      this.onFinish = onFinish;
      this.onDone = onFinish;
      this.pageElapsed = 0;
      this.pageDuration = this.calculatePageDuration(list[0]);
      this.lockHintFlash = 0;
      this.lastRenderTime = null;
      this.practiceCompleted = false;
      if (list[0].interactivePractice === 'equation_practice') {
        this.initPracticeState(false);
      } else {
        this.practiceState = null;
      }
      if (list[0].id) this.seenKeys.add(list[0].id);
      GameHUD?.recordTutorialViewed?.(rawList);
      GameHUD.playSfx('tutorialOpen');
      this.speakCurrentCard();
    },

    close() {
      this.isOpen = false;
      this.cards = [];
      this.currentIndex = 0;
      this.pageElapsed = 0;
      this.lastRenderTime = null;
      this.practiceState = null;
      this.practiceCompleted = false;
      this.onFinish = null;
      this.onDone = null;
      CrystalNarrator.stop();
    },

    nextStep() {
      if (!this.isOpen) return false;
      this.currentIndex++;
      if (this.currentIndex < this.cards.length) {
        const cur = this.cards[this.currentIndex];
        if (cur && cur.id) this.seenKeys.add(cur.id);
        this.pageElapsed = 0;
        this.pageDuration = this.calculatePageDuration(cur);
        this.lockHintFlash = 0;
        this.lastRenderTime = null;
        this.practiceCompleted = false;
        if (cur && cur.interactivePractice === 'equation_practice') {
          this.initPracticeState(false);
        } else {
          this.practiceState = null;
        }
        GameHUD.playSfx('tutorialAdvance');
        this.speakCurrentCard();
        return true;
      }
      this.isOpen = false;
      this.pageElapsed = 0;
      this.lastRenderTime = null;
      this.practiceState = null;
      this.practiceCompleted = false;
      CrystalNarrator.stop();
      GameHUD.playSfx('tutorialClose');
      const cb = this.onFinish || this.onDone;
      this.onFinish = null;
      this.onDone = null;
      if (typeof cb === 'function') cb();
      return true;
    },

    handleClick(lx, ly) {
      if (!this.isOpen) return false;
      const card = this.cards[this.currentIndex];
      if (card && card.interactivePractice === 'equation_practice' && this.practiceState) {
        const pr = this.practiceState.practiceRect;
        if (lx >= pr.x && lx <= pr.x + pr.w && ly >= pr.y && ly <= pr.y + pr.h) {
          return this.handlePracticePointerDown(lx, ly);
        }
      }
      const b = this.btnRect;
      const onBtn = (lx >= b.x - 8 && lx <= b.x + b.w + 8 && ly >= b.y - 6 && ly <= b.y + b.h + 6);
      const onCard = (lx >= 24 && lx <= 296 && ly >= 18 && ly <= 162);
      const allowCardTap = !(card && card.interactivePractice);
      if (onBtn || (allowCardTap && onCard)) {
        if (this.isPageLocked()) {
          if (card && card.interactivePractice) {
            GameHUD.playSfx('error');
            if (this.practiceState) {
              this.practiceState.feedbackFlash = 0.45;
              this.practiceState.statusText = 'Pratique 1× acima antes de avançar!';
            }
          } else {
            this.lockHintFlash = 0.35;
          }
          return false;
        }
        return this.nextStep();
      }
      return false;
    },

    drawVignette(ctx, type, vx, vy, vw, vh, t) {
      ctx.fillStyle = '#241d1a';
      ctx.fillRect(vx, vy, vw, vh);
      ctx.fillStyle = '#8c7d70';
      ctx.fillRect(vx, vy, vw, 1);
      ctx.fillRect(vx, vy + vh - 1, vw, 1);
      ctx.fillRect(vx, vy, 1, vh);
      ctx.fillRect(vx + vw - 1, vy, 1, vh);

      const phase = (t % 2.4) / 2.4;
      const cy = R(vy + vh / 2 + 2);

      if (type === 'drag_and_shadow') {
        const sx = vx + vw - 44;
        const px = phase < 0.65
          ? R(vx + 36 + easeInOut(phase / 0.65) * (sx - (vx + 36)))
          : sx;

        if (phase < 0.72) {
          ctx.drawImage(SPR_SHADOW, sx - 6, cy - 7);
          drawMiniOrb(ctx, sx, cy - 11, '#b8a6d9', '#1a122b');
          ctx.drawImage(SPR_PURE, px - 6, cy - 7);
          drawMiniOrb(ctx, px, cy - 11, '#a8d8e6', '#294c66');
          ctx.fillStyle = '#f2cc6b';
          ctx.fillRect(px + 3, cy + 4, 3, 3);
        } else {
          const r = R((phase - 0.72) * 45);
          drawRing(ctx, sx, cy, r, '#a8d8e6');
          drawStar(ctx, sx, cy, 4, '#ffffff', '#f2cc6b');
        }
      } else if (type === 'obstacle_decay') {
        const stage = Math.floor(phase * 3);
        const ox = R(vx + vw / 2 - 14), oy = vy + 6;
        for (let k = 0; k < 3; k++) {
          const lit = k <= stage;
          ctx.fillStyle = lit ? '#7ec456' : '#3b3332';
          ctx.fillRect(vx + 22 + k * 14, cy - 2, 8, 6);
        }
        const hBar = (3 - stage) * 8;
        ctx.fillStyle = '#524846';
        ctx.fillRect(ox + 24, oy + (24 - hBar), 16, hBar);
        if (stage > 0) drawStar(ctx, ox + 32, oy + (24 - hBar), 3, '#ffffff', '#f2cc6b');
      } else if (type === 'fire_opal') {
        const near = phase > 0.25 && phase < 0.75;
        const [jx, jy] = ActorAnimator.getCrystalTrembleOffset(t, near, ctx, vx + 96, cy);
        const ox = near ? vx + 80 : R(vx + 40 + Math.sin(phase * Math.PI) * 34);
        ctx.drawImage(SPR_PURE, vx + 94 + jx, cy - 7 + jy);
        drawMiniOrb(ctx, vx + 98 + jx, cy - 11 + jy, '#a8d8e6', '#294c66');
        if (!near) drawMiniOrb(ctx, vx + 104 + jx, cy - 10 + jy, '#a8d8e6', '#294c66');
        ctx.drawImage(SPR_OPAL, ox - jx, cy - 7 - jy);
        drawMiniOrb(ctx, ox + 6 - jx, cy - 11 - jy, '#f7c97e', '#541812');
      } else if (type === 'rose_quartz' || type === 'aura_equation') {
        const expanded = phase > 0.35 && phase < 0.75;
        const r = expanded ? 16 : 11;
        drawRing(ctx, R(vx + vw / 2), cy, r, '#cfa3c4');
        ctx.drawImage(SPR_ROSE, R(vx + vw / 2 - (expanded ? 12 : 8)), cy - 7);
        ctx.drawImage(SPR_PURE, R(vx + vw / 2 + (expanded ? 3 : 0)), cy - 7);
      } else if (type === 'emerald_altar') {
        const ax = R(vx + vw / 2 + 18);
        ctx.fillStyle = '#3b3332';
        ctx.fillRect(ax - 8, cy + 5, 16, 6);
        ctx.drawImage(SPR_EMERALD, ax - 6, cy - 8);
        drawRing(ctx, ax, cy, 12, '#7ec456');
        const boosted = phase >= 0.52;
        const px = phase < 0.52
          ? R(vx + 46 + easeInOut(phase / 0.52) * (ax - 18 - (vx + 46)))
          : R(ax - 18 - easeInOut((phase - 0.52) / 0.48) * 30);
        ctx.drawImage(SPR_PURE, px - 6, cy - 7);
        drawMiniOrb(ctx, px - 3, cy - 11, '#a8d8e6', '#294c66');
        drawMiniOrb(ctx, px + 3, cy - 11, '#a8d8e6', '#294c66');
        if (boosted) {
          drawMiniOrb(ctx, px - 8, cy - 9, '#a8d8e6', '#294c66');
          drawMiniOrb(ctx, px + 8, cy - 9, '#a8d8e6', '#294c66');
          drawStar(ctx, ax - 8, cy - 6, 3, '#ffffff', '#8ed46a');
        }
      } else if (type === 'citrine_split' || type === 'aqua_drop') {
        const spr = type === 'citrine_split' ? SPR_CITRINE : SPR_AQUA;
        const orbCol = type === 'citrine_split' ? '#f7dc7e' : '#a8f0f0';
        const rimCol = type === 'citrine_split' ? '#52300a' : '#123b45';
        const mx = R(vx + vw / 2);
        if (phase < 0.45) {
          ctx.drawImage(spr, mx - 6, cy - 7);
          for (const dx of [-7, -2, 3, 8]) drawMiniOrb(ctx, mx + dx, cy - 11, orbCol, rimCol);
          if (phase > 0.3) drawRing(ctx, mx, cy, 11, '#ffffff');
        } else {
          const sep = R(6 + easeInOut(clamp((phase - 0.45) / 0.35, 0, 1)) * 18);
          ctx.drawImage(spr, mx - sep - 6, cy - 7);
          drawMiniOrb(ctx, mx - sep - 3, cy - 11, orbCol, rimCol);
          drawMiniOrb(ctx, mx - sep + 3, cy - 11, orbCol, rimCol);
          ctx.drawImage(spr, mx + sep - 6, cy - 7);
          drawMiniOrb(ctx, mx + sep - 3, cy - 11, orbCol, rimCol);
          drawMiniOrb(ctx, mx + sep + 3, cy - 11, orbCol, rimCol);
          if (phase < 0.65) drawStar(ctx, mx, cy - 2, 3, '#ffffff', orbCol);
        }
      } else if (type === 'forest_ninja_slice') {
        const mx = R(vx + vw / 2);
        const my = cy;
        // Desenha corte ninja: cristais sobem, rastro de corte corta ambos, 'COMBO X2!' aparece
        if (phase < 0.45) {
          const u = phase / 0.45;
          const arcY = R(cy + 10 - Math.sin(u * Math.PI) * 16);
          ctx.drawImage(SPR_EMERALD, mx - 16, arcY - 7);
          ctx.drawImage(SPR_PURE, mx + 6, arcY - 7);
        } else if (phase < 0.58) {
          // Rastro do corte
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(mx - 24, cy - 10);
          ctx.lineTo(mx + 24, cy + 10);
          ctx.stroke();
          drawStar(ctx, mx, cy, 4, '#ffffff', '#6ef58c');
        } else {
          // Metades se separando
          const sep = R((phase - 0.58) * 36);
          ctx.drawImage(SPR_EMERALD, mx - 20 - sep, cy - 7 + sep * 0.5);
          ctx.drawImage(SPR_PURE, mx + 10 + sep, cy - 7 + sep * 0.5);
          drawPixelTextCentered(ctx, 'COMBO X2!', mx, cy - 12, '#fbbf24', '#1f1410', 60, 7);
        }
      } else if (type === 'caatinga_circle') {
        const sx = R(vx + vw / 2 + 24);
        drawRing(ctx, sx, cy, 11, '#FBBF24');
        if (phase < 0.52) {
          const px = R(vx + 44 + easeInOut(phase / 0.52) * (sx - (vx + 44)));
          ctx.drawImage(SPR_OPAL, px - 6, cy - 7);
          for (const dx of [-4, 0, 4]) drawMiniOrb(ctx, px + dx, cy - 11, '#f7c97e', '#541812');
        } else {
          drawRing(ctx, sx, cy, 7, '#e68a49');
          ctx.fillStyle = '#c45131';
          ctx.fillRect(sx - 4, cy - 4, 9, 9);
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + t * 2;
            P1(ctx, R(sx + Math.cos(ang) * 9), R(cy + Math.sin(ang) * 9), '#fff6cc');
          }
          drawStar(ctx, sx, cy - 10, 3, '#ffffff', '#FBBF24');
        }
      } else if (type === 'caatinga_square' || type === 'caatinga_order') {
        const mx = R(vx + vw / 2);
        const swapped = type === 'caatinga_order' && phase >= 0.5;
        const borderCol = swapped ? '#e396b1' : '#a8d8e6';
        const coreCol = swapped ? '#6caac4' : '#bf6588';
        ctx.drawImage(swapped ? SPR_ROSE : SPR_PURE, mx - 54, cy - 7);
        ctx.drawImage(swapped ? SPR_PURE : SPR_ROSE, mx - 34, cy - 7);
        ctx.fillStyle = '#9b72cf';
        ctx.fillRect(mx - 42, cy, 8, 2);
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(mx + 14, cy - 10, 20, 20);
        ctx.fillStyle = borderCol;
        ctx.fillRect(mx + 15, cy - 9, 18, 18);
        ctx.fillStyle = coreCol;
        ctx.fillRect(mx + 19, cy - 5, 10, 10);
        drawStar(ctx, mx + 24, cy - 11, 2, '#ffffff', '#FBBF24');
      } else if (type === 'caatinga_rectangle' || type === 'caatinga_trapezoid') {
        const mx = R(vx + vw / 2);
        ctx.drawImage(SPR_PURE, mx - 54, cy - 7);
        ctx.drawImage(SPR_OPAL, mx - 34, cy - 7);
        ctx.fillStyle = '#9b72cf';
        ctx.fillRect(mx - 42, cy, 8, 2);
        if (type === 'caatinga_rectangle') {
          ctx.fillStyle = '#FBBF24';
          ctx.fillRect(mx + 10, cy - 8, 26, 16);
          ctx.fillStyle = '#a8d8e6';
          ctx.fillRect(mx + 11, cy - 7, 24, 14);
          ctx.fillStyle = '#c45131';
          ctx.fillRect(mx + 15, cy - 4, 16, 8);
        } else {
          for (let dy = -8; dy <= 7; dy++) {
            const hw = R(8 + ((dy + 8) / 15) * 6);
            ctx.fillStyle = dy === -8 || dy === 7 ? '#FBBF24' : '#a8d8e6';
            ctx.fillRect(mx + 22 - hw, cy + dy, hw * 2, 1);
            if (dy > -5 && dy < 4) {
              ctx.fillStyle = '#c45131';
              ctx.fillRect(mx + 22 - (hw - 3), cy + dy, (hw - 3) * 2, 1);
            }
          }
        }
      } else if (type === 'caatinga_tessellation' || type === 'caatinga_nested') {
        const mx = R(vx + vw / 2);
        const sep = phase < 0.5 ? R(14 * (1 - easeInOut(phase / 0.5))) : 0;
        ctx.fillStyle = '#a8d8e6';
        ctx.fillRect(mx - 14 - sep, cy - 7, 13, 14);
        ctx.fillStyle = '#6caac4';
        ctx.fillRect(mx - 11 - sep, cy - 4, 7, 8);
        ctx.fillStyle = '#a8d8e6';
        ctx.fillRect(mx + sep, cy - 7, 13, 14);
        ctx.fillStyle = '#6caac4';
        ctx.fillRect(mx + 3 + sep, cy - 4, 7, 8);
        if (sep === 0) {
          ctx.fillStyle = '#FBBF24';
          ctx.fillRect(mx - 15, cy - 8, 29, 1);
          ctx.fillRect(mx - 15, cy + 7, 29, 1);
          drawStar(ctx, mx, cy - 10, 3, '#ffffff', '#FBBF24');
        }
      } else if (type === 'caatinga_shell_game') {
        const mx = R(vx + vw / 2);
        const swap = Math.sin(phase * Math.PI * 2) * 26;
        const cups = [R(mx - 26 + swap), mx, R(mx + 26 - swap)];
        for (let i = 0; i < 3; i++) {
          const cxCup = cups[i];
          ctx.fillStyle = '#D97706';
          ctx.fillRect(cxCup - 8, cy - 6, 16, 12);
          ctx.fillStyle = '#FBBF24';
          ctx.fillRect(cxCup - 6, cy - 8, 12, 2);
          ctx.fillStyle = '#92400e';
          ctx.fillRect(cxCup - 9, cy + 5, 18, 2);
        }
        if (phase < 0.25 || phase > 0.8) {
          drawStar(ctx, cups[0], cy - 11, 3, '#ffffff', '#FBBF24');
        }
      } else if (type === 'leftover_crystals') {
        const sx = vx + vw - 44;
        const leftX = vx + 42;
        const px = phase < 0.55
          ? R(vx + 92 + easeInOut(phase / 0.55) * (sx - (vx + 92)))
          : sx;

        // Cristal que sobra em segurança à esquerda
        ctx.drawImage(SPR_PURE, leftX - 6, cy - 7);
        for (const dx of [-5, 0, 5]) drawMiniOrb(ctx, leftX + dx, cy - 11, '#a8d8e6', '#294c66');

        if (phase < 0.6) {
          ctx.drawImage(SPR_SHADOW, sx - 6, cy - 7);
          drawMiniOrb(ctx, sx - 3, cy - 11, '#b8a6d9', '#1a122b');
          drawMiniOrb(ctx, sx + 3, cy - 11, '#b8a6d9', '#1a122b');
          ctx.drawImage(SPR_PURE, px - 6, cy - 7);
          drawMiniOrb(ctx, px - 3, cy - 11, '#a8d8e6', '#294c66');
          drawMiniOrb(ctx, px + 3, cy - 11, '#a8d8e6', '#294c66');
        } else {
          drawRing(ctx, sx, cy, R((phase - 0.6) * 42), '#a8d8e6');
          drawStar(ctx, sx, cy, 4, '#ffffff', '#f2cc6b');
        }

        if (phase >= 0.52) {
          drawRing(ctx, leftX, cy, 13, '#4ade80');
          drawStar(ctx, leftX - 10, cy - 8, 2, '#ffffff', '#4ade80');
          drawPixelTextCentered(ctx, 'SOBROU = OK!', leftX + 26, cy - 4, '#4ade80', '#000000', 84, 8);
        }
      } else if (type === 'aura_equation_practice') {
        const expanded = phase > 0.35 && phase < 0.85;
        const r = expanded ? 16 : 11;
        drawRing(ctx, R(vx + vw / 2 + 18), cy, r, '#f472b6');
        ctx.drawImage(SPR_ROSE, R(vx + vw / 2 + 12), cy - 7);
        const px = phase < 0.35
          ? R(vx + 36 + easeInOut(phase / 0.35) * ((vx + vw / 2 - 4) - (vx + 36)))
          : R(vx + vw / 2 + 24);
        ctx.drawImage(SPR_PURE, px, cy - 7);
        drawPixelText(ctx, expanded ? 'ORGANIZAR!' : 'ARRASTE + TOQUE!', vx + 12, cy - 12, '#38bdf8', '#000000', 96, 8);
      } else if (type === 'river_fraction') {
        const mx = R(vx + vw / 2 + 8);
        const pfW = 74, pfH = Math.max(32, vh - 8);
        const pTop = R(vy + (vh - pfH) / 2);
        const barY = R(pTop + pfH / 2);
        const matched = phase >= 0.52;
        const glow = Math.sin(t * 8) * 0.5 + 0.5;

        // Plataforma de Fração ampliada (TOPO e BASE claramente separados)
        ctx.fillStyle = '#101724';
        ctx.fillRect(mx - pfW / 2 - 1, pTop - 1, pfW + 2, pfH + 2);
        ctx.fillStyle = matched ? '#24142a' : '#182436';
        ctx.fillRect(mx - pfW / 2, pTop, pfW, pfH);
        ctx.fillStyle = matched ? '#ff69b4' : '#57d1de';
        ctx.fillRect(mx - pfW / 2 + 4, barY - 1, pfW - 8, 2);

        // Rótulos TOPO e BASE na lateral esquerda da plataforma
        drawPixelText(ctx, 'TOPO', mx - pfW / 2 - 32, pTop + 4, '#38bdf8', '#000000', 32, 8);
        drawPixelText(ctx, 'BASE', mx - pfW / 2 - 32, barY + 5, '#fbbf24', '#000000', 32, 8);

        // Cristal no TOPO (valor 4)
        ctx.drawImage(SPR_AQUA, mx - 6, pTop + 4);
        for (const dx of [-7, -2, 3, 8]) drawMiniOrb(ctx, mx + dx, pTop + 2, '#a8f0f0', '#123b45');

        // Cristais indo para a BASE (dois cristais 2 = 4)
        const slide = clamp(phase / 0.52, 0, 1);
        const srcX1 = R(vx + 22 + easeInOut(slide) * ((mx - 14) - (vx + 22)));
        const srcX2 = R(vx + 40 + easeInOut(slide) * ((mx + 6) - (vx + 40)));
        const botY = barY + 5;
        ctx.drawImage(SPR_AQUA, srcX1 - 3, botY);
        drawMiniOrb(ctx, srcX1 + 1, botY - 2, '#a8f0f0', '#123b45');
        drawMiniOrb(ctx, srcX1 + 6, botY - 2, '#a8f0f0', '#123b45');
        ctx.drawImage(SPR_AQUA, srcX2 - 3, botY);
        drawMiniOrb(ctx, srcX2 + 1, botY - 2, '#a8f0f0', '#123b45');
        drawMiniOrb(ctx, srcX2 + 6, botY - 2, '#a8f0f0', '#123b45');

        if (matched) {
          drawRing(ctx, mx, barY, 22 + glow * 3, '#ff69b4');
          drawPixelText(ctx, 'IGUAIS!', mx + pfW / 2 + 6, barY - 4, '#4ade80', '#000000', 54, 8);
        } else {
          drawPixelText(ctx, 'ARRASTE!', vx + 10, pTop + 3, '#fbbf24', '#000000', 48, 8);
        }
      } else if (type === 'river_divide') {
        const mx = R(vx + vw / 2 - 34);
        const pfW = 66, pfH = Math.max(32, vh - 8);
        const pTop = R(vy + (vh - pfH) / 2);
        const barY = R(pTop + pfH / 2);
        const glow = Math.sin(t * 8) * 0.5 + 0.5;
        const divided = phase >= 0.48;

        if (!divided) {
          ctx.fillStyle = '#24142a';
          ctx.fillRect(mx - pfW / 2, pTop, pfW, pfH);
          ctx.fillStyle = '#ff69b4';
          ctx.fillRect(mx - pfW / 2 + 4, barY - 1, pfW - 8, 2);
          ctx.drawImage(SPR_AQUA, mx - 6, pTop + 4);
          ctx.drawImage(SPR_AQUA, mx - 6, barY + 4);
          drawRing(ctx, mx, barY, 19 + glow * 4, '#ff69b4');
        } else {
          drawStar(ctx, mx, barY, 5, '#ffffff', '#ff69b4');
          drawRing(ctx, mx, barY, R((phase - 0.48) * 52), '#ff85c8');
        }

        // Botão demonstrativo de DIVIDIR e cristal resultante = 1
        drawPixelText(ctx, 'CLIQUE DIVIDIR!', mx + pfW / 2 + 8, pTop + 4, divided ? '#4ade80' : '#ff85c8', '#000000', 96, 8);

        const outX = divided
          ? R(mx + pfW / 2 + 18 + easeInOut((phase - 0.48) / 0.52) * 34)
          : mx + pfW / 2 + 18;
        if (divided) {
          ctx.drawImage(SPR_AQUA, outX, barY);
          drawMiniOrb(ctx, outX + 6, barY - 3, '#a8f0f0', '#123b45');
          drawPixelText(ctx, '= 1', outX + 16, barY + 2, '#92e8ff', '#000000', 26, 8);
        }
      } else if (type === 'river_melody') {
        const mx = R(vx + vw / 2);
        const activeIdx = Math.floor(t * 2) % 5;
        const freqsCols = ['#5ee7ff', '#70ea85', '#ffd64d', '#ff8c3b', '#ff6bc9'];
        for (let i = 0; i < 5; i++) {
          const cxGem = mx - 40 + i * 20;
          const isAct = i === activeIdx;
          const gemY = cy + (isAct ? -6 : 2);
          ctx.fillStyle = freqsCols[i];
          ctx.fillRect(cxGem - 4, gemY - 4, 8, 8);
          if (isAct) {
            drawStar(ctx, cxGem, gemY - 9, 2, '#ffffff', freqsCols[i]);
            drawPixelChar(ctx, '♪', cxGem - 2, gemY - 14, '#ffffff', '#111338');
          }
        }
      }
    },

    render(ctx, t) {
      if (!this.isOpen || !this.cards.length) return;
      const card = this.cards[this.currentIndex];
      if (!card) return;

      // Atualiza o tempo decorrido na página atual com proteção contra saltos de clock
      if (this.lastRenderTime != null && Number.isFinite(t)) {
        let dt = t - this.lastRenderTime;
        if (dt > 0 && dt < 0.5) {
          this.pageElapsed += dt;
          if (this.lockHintFlash > 0) {
            this.lockHintFlash = Math.max(0, this.lockHintFlash - dt);
          }
          if (this.practiceState && this.practiceState.feedbackFlash > 0) {
            this.practiceState.feedbackFlash = Math.max(0, this.practiceState.feedbackFlash - dt);
          }
        }
      }
      this.lastRenderTime = t;

      // Véu escuro suave sobre o fundo (respeitando a zona segura do HUD superior 0..22)
      ctx.fillStyle = 'rgba(10, 8, 6, 0.65)';
      ctx.fillRect(0, SAFE_ZONES.HUD_TOP_MAX_Y, W, H - SAFE_ZONES.HUD_TOP_MAX_Y);
      TextOverlay.dimLogicalRect(ctx, 0, SAFE_ZONES.HUD_TOP_MAX_Y, W, H - SAFE_ZONES.HUD_TOP_MAX_Y, 'rgba(10, 8, 6, 0.65)');

      // Card com enquadramento ampliado e folga clara abaixo da barra superior do HUD (y >= 24)
      const cx = 24, cy = SAFE_ZONES.CONTENT_MIN_Y, cw = 272, ch = 144;
      this.btnRect = { x: cx + cw - 88, y: cy + ch - 20, w: 78, h: 15 };

      drawParchmentBox(ctx, cx, cy, cw, ch, { headerH: 16, headerBg: '#3d2b24' });

      // Cabeçalho + paginação bem enquadrados (amarelo com bordas pretas)
      const stepLabel = `Página ${this.currentIndex + 1}/${this.cards.length}`;
      drawPixelText(ctx, card.title || 'Como Jogar', cx + 10, cy + 6, '#ffea31', '#000000', 168, 9);
      drawPixelText(ctx, stepLabel, cx + 10, cy + 6, '#fff66b', '#000000', cw - 20, 9, 'right');

      const isInteractive = Boolean(card.interactivePractice);
      const isLocked = this.isPageLocked();

      // Suporte à etapa interativa de treino (Equação Cristalina) ou vinheta ampliada (Fração Cristalina)
      if (card.interactivePractice === 'equation_practice') {
        if (!this.practiceState) this.initPracticeState(false);
        this.renderEquationPractice(ctx, cx + 10, cy + 19, cw - 20, 71, t);
        drawJustifiedPixelText(ctx, card.body || '', cx + 12, cy + 93, cw - 24, 10, '#ffea31', '#000000');
      } else {
        const vigH = card.largeVignette ? 54 : 36;
        const bodyY = card.largeVignette ? (cy + 78) : (cy + 62);
        const bodyLH = card.largeVignette ? 10 : 11;
        this.drawVignette(ctx, card.vignette || 'drag_and_shadow', cx + 10, cy + 21, cw - 20, vigH, t);
        drawJustifiedPixelText(ctx, card.body || '', cx + 12, bodyY, cw - 24, bodyLH, '#ffea31', '#000000');
      }

      if (isInteractive) {
        // Páginas interativas: SEM barra de timer! Indicador de objetivo prático na base esquerda
        const ob = { x: cx + 12, y: cy + ch - 20, w: cw - 108, h: 15 };
        const done = Boolean(this.practiceCompleted);
        const pulseOb = GameHUD.reducedMotion ? 0 : (Math.floor(t * 4) & 1);
        ctx.fillStyle = '#0f1422';
        ctx.fillRect(ob.x - 1, ob.y - 1, ob.w + 2, ob.h + 2);
        ctx.fillStyle = done ? '#0e3422' : (GameHUD.godMode ? '#281845' : '#1f1c36');
        ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
        ctx.fillStyle = done ? '#4ade80' : (GameHUD.godMode ? '#ffea31' : (pulseOb ? '#fbbf24' : '#38bdf8'));
        ctx.fillRect(ob.x, ob.y, ob.w, 1);
        ctx.fillRect(ob.x, ob.y + ob.h - 1, ob.w, 1);
        ctx.fillRect(ob.x, ob.y, 1, ob.h);
        ctx.fillRect(ob.x + ob.w - 1, ob.y, 1, ob.h);
        const obText = done
          ? '✓ Prática concluída!'
          : (GameHUD.godMode ? '⚡ God Mode: liberado' : 'Pratique 1× para liberar');
        const obCol = done ? '#86efac' : (GameHUD.godMode ? '#ffea31' : '#ffe887');
        drawPixelTextCentered(ctx, obText, ob.x + ob.w / 2, ob.y + 4, obCol, '#000000', ob.w - 6, 8);
        if (done) {
          drawStar(ctx, ob.x + 8, ob.y + 7, 2, '#ffffff', '#4ade80');
        }
      } else {
        // Indicador sutil de leitura + feedback claro de avanço após ~600ms (cards de leitura)
        const barX = cx + 12;
        const barY = cy + ch - 7;
        const barW = cw - 108;
        const barH = 3;
        const minDelay = Math.max(0.1, Number.isFinite(this.minAdvanceDelay) ? this.minAdvanceDelay : 0.6);
        const ratio = isLocked ? Math.max(0, Math.min(1, this.pageElapsed / minDelay)) : 1;

        const hintText = isLocked
          ? 'Preparando leitura...'
          : 'Toque ou pressione Espaço para continuar';
        const hintCol = isLocked
          ? ((this.lockHintFlash || 0) > 0 ? '#ffe887' : '#cbd5e1')
          : '#92e8ff';
        GameHUD.renderSingleLineHudText(ctx, hintText, barX, cy + ch - 18, barW, hintCol, '#000000', 5.6);

        // Trilho sutil da barra
        ctx.fillStyle = '#0f1422';
        ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
        ctx.fillStyle = '#1c2438';
        ctx.fillRect(barX, barY, barW, barH);

        // Preenchimento animado suave
        const fillW = Math.round(barW * ratio);
        if (fillW > 0) {
          ctx.fillStyle = ratio >= 1 ? '#fbbf24' : '#38bdf8';
          ctx.fillRect(barX, barY, fillW, barH);
          ctx.fillStyle = ratio >= 1 ? '#fff6a0' : '#a5f3fc';
          ctx.fillRect(barX, barY, fillW, 1);
          if (ratio < 1) {
            P1(ctx, barX + fillW - 1, barY + 1, '#ffffff');
          } else {
            drawStar(ctx, barX + fillW - 2, barY + 1, 2, '#ffffff', '#fbbf24');
          }
        }
      }

      // Botão para avançar/concluir no canto inferior direito
      const b = this.btnRect;
      const isLast = this.currentIndex >= this.cards.length - 1;
      const btnText = isLast ? 'Começar!' : 'Avançar >';

      if (isLocked) {
        // Estado bloqueado/em leitura: cores escuras e sem destaque
        ctx.fillStyle = '#0f1422';
        ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
        ctx.fillStyle = '#1b2334';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#2d3b54';
        ctx.fillRect(b.x, b.y, b.w, 1);
        ctx.fillRect(b.x, b.y + b.h - 1, b.w, 1);
        drawPixelTextCentered(ctx, btnText, b.x + b.w / 2, b.y + 4, '#6b7d9b', '#000000', b.w - 4, 9);
      } else {
        // Estado liberado: destaque vibrante com pulso sutil
        const pulse = (Math.floor(t * 4) & 1) ? 1 : 0;
        ctx.fillStyle = '#14111c';
        ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
        ctx.fillStyle = isLast ? '#2b689c' : '#324b81';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = pulse ? '#ffe887' : '#92e8ff';
        ctx.fillRect(b.x, b.y, b.w, 1);
        ctx.fillRect(b.x, b.y + b.h - 1, b.w, 1);
        drawPixelTextCentered(ctx, btnText, b.x + b.w / 2, b.y + 4, '#ffffff', '#000000', b.w - 4, 9);
      }
    }
  };

  // ============================================================================
  // 4. BARRA DE HUD SUPERIOR + PAUSE + RECOMEÇAR + MUDO + CONFIGURAÇÕES (Estilo Owlboy)
  // ============================================================================
  const RESTART_ICON_SPR = fromMap(SPR.RESTART_ICON_ROWS || [], SPR.RESTART_ICON_PALETTE || {});
  const HOME_ICON_SPR = fromMap(SPR.HOME_ICON_ROWS || [], SPR.HOME_ICON_PALETTE || {});
  const GUIDE_BOOK_ICON_SPR = fromMap(SPR.GUIDE_BOOK_ICON_ROWS || [], SPR.GUIDE_BOOK_ICON_PALETTE || {});
  const SETTINGS_GEAR_ICON_SPR = fromMap(SPR.SETTINGS_GEAR_ICON_ROWS || [], SPR.SETTINGS_GEAR_ICON_PALETTE || {});

  function isMobileOrTouch() {
    if (typeof window === 'undefined') return false;
    if (typeof document !== 'undefined' && document.body?.classList?.contains('is-touch-device')) return true;
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua)) return true;
    const hasTouch = ('ontouchstart' in window) || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return Boolean(hasTouch && (coarse || window.innerWidth <= 1024));
  }

  function drawVirtualTouchButton(ctx, rect, label = '⎵ ESPAÇO', active = false) {
    if (!rect || !ctx) return;
    const { x, y, w, h } = rect;
    TextOverlay.clearLogicalRect(ctx, x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = 'rgba(8, 12, 28, 0.85)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = active ? '#2b8bc2' : '#1b3a69';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = active ? '#ffffff' : '#92e8ff';
    ctx.fillRect(x, y, w, 1);
    ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h);
    ctx.fillRect(x + w - 1, y, 1, h);
    drawPixelTextCentered(ctx, label, x + w / 2, y + Math.max(2, Math.floor((h - 8) / 2)), active ? '#ffea31' : '#ffffff', '#000000', w - 6, 9);
  }

  const GameHUD = {
    worldLabel: 'Caverna',
    paused: false,
    settingsOpen: false,
    guideOpen: false,
    guideWorld: 'caverna',
    guideItemIndex: 0,
    guideCardPage: 0,
    guideLayout: null,
    unlockedTutorials: new Set(),
    lastViewedTutorialKey: null,
    guideIntroShown: false,
    guideIntroActive: false,
    guideIntroOnDone: null,
    guideIntroBtnRect: { x: 202, y: 100, w: 72, h: 15 },
    _lastHideSteps: false,
    _abilitiesVisible: false,
    muted: false,
    musicVol: 50,
    sfxVol: 50,
    voice: false,
    highContrast: false,
    colorblind: false,
    reducedMotion: false,
    assist: false,
    godMode: false,
    restartFlashUntil: 0,

    // Sistema de Habilidades dos Cristais Primordiais (y >= SAFE_ZONES.CONTENT_MIN_Y)
    abilityButtons: {
      vision: { id: 'vision', num: 1, label: 'Visão',  x: 4,  y: SAFE_ZONES.CONTENT_MIN_Y, w: 52, h: 16 },
      rewind: { id: 'rewind', num: 2, label: 'Voltar', x: 60, y: SAFE_ZONES.CONTENT_MIN_Y, w: 52, h: 16 }
    },
    abilities: {
      vision: { unlocked: true, charges: 1, maxCharges: 1, usedCount: 0, infinite: false, flashUntil: 0, chargeSources: ['base'] },
      rewind: { unlocked: true, charges: 1, maxCharges: 1, usedCount: 0, infinite: false, flashUntil: 0, chargeSources: ['base'] }
    },
    abilityParticles: [],
    onUseAbility1: null,
    onUseAbility2: null,

    // Botões na barra superior (320x20) — sem Pause e com botão Casa (home) ao lado de Configurações:
    buttons: {
      guide:      { x: 120, y: 2, w: 32, h: 16 },
      map:        { x: 154, y: 2, w: 32, h: 16 },
      restart:    { x: 188, y: 2, w: 44, h: 16 },
      fullscreen: { x: 234, y: 2, w: 18, h: 16 },
      mute:       { x: 254, y: 2, w: 20, h: 16 },
      settings:   { x: 276, y: 2, w: 20, h: 16 },
      home:       { x: 298, y: 2, w: 20, h: 16 }
    },

    get guideCatalog() {
      return this.getGuideCatalog();
    },

    getGuideCatalog() {
      return {
        caverna: {
          label: 'Caverna',
          items: [
            { key: 'FASE1_INTRO', title: 'Cristais/Sombras', unlockLevel: 1, cards: StandardTutorialCards.FASE1_INTRO },
            { key: 'FASE2_OPAL', title: 'Opala de Fogo', unlockLevel: 2, cards: StandardTutorialCards.FASE2_OPAL },
            { key: 'FASE2_LEFTOVER', title: 'Sobras Cristais', unlockLevel: 2, cards: StandardTutorialCards.FASE2_LEFTOVER },
            { key: 'FASE3_ROSE_AND_AURA', title: 'Quartzo Rosa', unlockLevel: 3, cards: StandardTutorialCards.FASE3_ROSE_AND_AURA },
            { key: 'FASE3_EQUATION_AURA', title: 'Equação Crist.', unlockLevel: 3, cards: StandardTutorialCards.FASE3_EQUATION_AURA }
          ]
        },
        floresta: {
          label: 'Floresta',
          items: [
            { key: 'FOREST_EMERALD', title: 'Altar Esmeralda', unlockLevel: 6, cards: StandardTutorialCards.FOREST_EMERALD },
            { key: 'FOREST_CITRINE', title: 'Citrino Solar', unlockLevel: 7, cards: StandardTutorialCards.FOREST_CITRINE },
            { key: 'FOREST_SLICING_NINJA', title: 'Corte Cristalino', unlockLevel: 10, cards: StandardTutorialCards.FOREST_SLICING_NINJA }
          ]
        },
        rio: {
          label: 'Rio',
          items: [
            { key: 'RIVER_FRACTION_PLATFORM', title: 'Fração Cristalina', unlockLevel: 11, cards: StandardTutorialCards.RIVER_FRACTION_PLATFORM },
            { key: 'RIVER_AQUA', title: 'Água-Marinha', unlockLevel: 11, linkedKeys: ['RIVER_FRACTION_PLATFORM'], cards: StandardTutorialCards.RIVER_AQUA },
            { key: 'RIVER_MELODY_SIMON', title: 'Sinfonia Águas', unlockLevel: 15, cards: StandardTutorialCards.RIVER_MELODY_SIMON }
          ]
        },
        caatinga: {
          label: 'Caatinga',
          items: [
            { key: 'CAATINGA_CIRCLE', title: 'Anel de Luz', unlockLevel: 16, cards: StandardTutorialCards.CAATINGA_CIRCLE },
            { key: 'CAATINGA_SQUARE', title: 'Quadrado/Cores', unlockLevel: 17, cards: StandardTutorialCards.CAATINGA_SQUARE },
            { key: 'CAATINGA_RECTANGLE', title: 'Molde Retâng.', unlockLevel: 17, cards: StandardTutorialCards.CAATINGA_RECTANGLE },
            { key: 'CAATINGA_TRAPEZOID', title: 'Molde Trapézio', unlockLevel: 17, cards: StandardTutorialCards.CAATINGA_TRAPEZOID },
            { key: 'CAATINGA_TESSELLATION', title: 'Juntar Formas', unlockLevel: 18, cards: StandardTutorialCards.CAATINGA_TESSELLATION },
            { key: 'CAATINGA_NESTED', title: 'Super Encaixes', unlockLevel: 19, cards: StandardTutorialCards.CAATINGA_NESTED },
            { key: 'CAATINGA_SHELL_GAME', title: 'Potinhos Areia', unlockLevel: 20, cards: StandardTutorialCards.CAATINGA_SHELL_GAME }
          ]
        }
      };
    },

    findGuideEntryByKey(key) {
      if (!key) return null;
      const cat = this.getGuideCatalog();
      for (const wKey of ['caverna', 'floresta', 'rio', 'caatinga']) {
        const items = cat[wKey]?.items || [];
        const idx = items.findIndex(it => it.key === key);
        if (idx >= 0) return { worldKey: wKey, index: idx, item: items[idx] };
      }
      return null;
    },

    resolveTutorialKeyFromCards(cards) {
      const list = Array.isArray(cards) ? cards : (cards ? [cards] : []);
      if (!list.length) return null;
      const ids = new Set(list.map(c => c?.id).filter(Boolean));
      const cat = this.getGuideCatalog();
      for (const wKey of ['caverna', 'floresta', 'rio', 'caatinga']) {
        for (const item of (cat[wKey]?.items || [])) {
          if (item.cards === cards) return item.key;
          if (Array.isArray(item.cards) && item.cards.some(c => c?.id && ids.has(c.id))) {
            return item.key;
          }
        }
      }
      return null;
    },

    getTutorialKeysForCompleted(completedList = []) {
      const doneSet = new Set(Array.isArray(completedList) ? completedList : []);
      const keys = [];
      const cat = this.getGuideCatalog();
      for (const wKey of ['caverna', 'floresta', 'rio', 'caatinga']) {
        for (const item of (cat[wKey]?.items || [])) {
          if (Number.isInteger(item.unlockLevel) && doneSet.has(item.unlockLevel)) {
            keys.push(item.key);
          }
        }
      }
      return keys;
    },

    syncTutorialProgress(data = {}) {
      if (Array.isArray(data.unlockedTutorials)) {
        this.unlockedTutorials = new Set(data.unlockedTutorials.filter(k => typeof k === 'string' && k.trim()));
      }
      if (Array.isArray(data.completed)) {
        for (const k of this.getTutorialKeysForCompleted(data.completed)) {
          this.unlockedTutorials.add(k);
        }
      }
      if ('lastViewedTutorialKey' in data) {
        this.lastViewedTutorialKey = (typeof data.lastViewedTutorialKey === 'string' && data.lastViewedTutorialKey.trim())
          ? data.lastViewedTutorialKey.trim()
          : null;
      }
      if (typeof data.guideIntroShown === 'boolean') {
        this.guideIntroShown = data.guideIntroShown;
      }
    },

    recordTutorialViewed(keyOrCards) {
      const key = typeof keyOrCards === 'string'
        ? keyOrCards
        : this.resolveTutorialKeyFromCards(keyOrCards);
      if (!key) return null;
      this.unlockedTutorials.add(key);
      // Desbloqueia itens vinculados sem modal próprio (ex: Água-Marinha no Rio 1)
      const cat = this.getGuideCatalog();
      for (const wKey of ['caverna', 'floresta', 'rio', 'caatinga']) {
        for (const item of (cat[wKey]?.items || [])) {
          if (Array.isArray(item.linkedKeys) && item.linkedKeys.includes(key)) {
            this.unlockedTutorials.add(item.key);
          }
        }
      }
      this.lastViewedTutorialKey = key;
      if (typeof global.CrystalApp?.recordTutorialViewed === 'function') {
        global.CrystalApp.recordTutorialViewed(key, true);
      }
      return key;
    },

    isTutorialUnlocked(key) {
      if (this.godMode) return true;
      if (!key) return false;
      if (this.unlockedTutorials.has(key)) return true;
      const entry = this.findGuideEntryByKey(key);
      if (!entry) return false;
      const item = entry.item;
      if (Array.isArray(item.cards) && item.cards.some(c => c?.id && TutorialModal.seenKeys.has(c.id))) {
        return true;
      }
      if (Array.isArray(item.linkedKeys) && item.linkedKeys.some(lk => this.unlockedTutorials.has(lk))) {
        return true;
      }
      const completed = Array.isArray(global.CrystalApp?.state?.completed)
        ? global.CrystalApp.state.completed
        : [];
      if (Number.isInteger(item.unlockLevel) && completed.includes(item.unlockLevel)) {
        return true;
      }
      return false;
    },

    isWorldHasUnlockedTutorial(wKey) {
      if (this.godMode) return true;
      const cat = this.getGuideCatalog();
      const items = cat[wKey]?.items || [];
      return items.some(it => this.isTutorialUnlocked(it.key));
    },

    openGuideAtLastViewed() {
      const isInSanctuary = Boolean(global.TruePixelWorlds?.isActiveGame?.() && global.TruePixelWorlds?.worldKey === 'sanctuary');
      if (!isInSanctuary) {
        try { global.FinalPhaseMusic?.stop?.(); } catch (_) {}
      }
      const completed = Array.isArray(global.CrystalApp?.state?.completed)
        ? global.CrystalApp.state.completed
        : [];
      for (const k of this.getTutorialKeysForCompleted(completed)) {
        this.unlockedTutorials.add(k);
      }

      if (this.lastViewedTutorialKey && this.isTutorialUnlocked(this.lastViewedTutorialKey)) {
        const entry = this.findGuideEntryByKey(this.lastViewedTutorialKey);
        if (entry) {
          this.guideWorld = entry.worldKey;
          this.guideItemIndex = entry.index;
          this.guideCardPage = 0;
          this.ensureGuideLayout();
          this.speakCurrentGuideEntry();
          return entry;
        }
      }

      // Fallback: último tutorial desbloqueado na ordem da campanha
      const cat = this.getGuideCatalog();
      let lastUnlocked = null;
      for (const wKey of ['caverna', 'floresta', 'rio', 'caatinga']) {
        const items = cat[wKey]?.items || [];
        for (let i = 0; i < items.length; i++) {
          if (this.isTutorialUnlocked(items[i].key)) {
            lastUnlocked = { worldKey: wKey, index: i, item: items[i] };
          }
        }
      }
      if (lastUnlocked) {
        this.guideWorld = lastUnlocked.worldKey;
        this.guideItemIndex = lastUnlocked.index;
      } else {
        this.guideWorld = 'caverna';
        this.guideItemIndex = 0;
      }
      this.guideCardPage = 0;
      this.ensureGuideLayout();
      this.speakCurrentGuideEntry();
      return lastUnlocked;
    },

    speakCurrentGuideEntry() {
      const cat = this.getGuideCatalog();
      const worldData = cat[this.guideWorld] || cat.caverna;
      const items = worldData.items || [];
      const curItem = items[this.guideItemIndex] || items[0];
      if (!curItem) return;
      if (!this.isTutorialUnlocked(curItem.key)) {
        CrystalNarrator.announce(`Guia de ${worldData.label}: Tutorial bloqueado. Avance na jornada para desbloquear.`, { speak: true });
        return;
      }
      const cards = Array.isArray(curItem.cards) ? curItem.cards : [];
      const card = cards[clamp(this.guideCardPage, 0, Math.max(0, cards.length - 1))];
      if (!card) return;
      const pageSuffix = cards.length > 1 ? ` (Página ${this.guideCardPage + 1} de ${cards.length})` : '';
      CrystalNarrator.announce(`Guia, ${worldData.label}: ${card.title || curItem.title}${pageSuffix}. ${card.body || ''}`, { speak: true });
    },

    openGuideIntro(onDone = null) {
      const isInSanctuary = Boolean(global.TruePixelWorlds?.isActiveGame?.() && global.TruePixelWorlds?.worldKey === 'sanctuary');
      if (!isInSanctuary) {
        try { global.FinalPhaseMusic?.stop?.(); } catch (_) {}
      }
      if (this.guideIntroShown) {
        if (typeof onDone === 'function') onDone();
        return false;
      }
      this.guideIntroActive = true;
      this.guideIntroOnDone = onDone;
      this.playSfx('tutorialOpen');
      CrystalNarrator.announce('Dica: Seu Guia de Tutoriais. Sempre que quiser rever uma mecânica, toque no botão Guia lá em cima!', { speak: true });
      return true;
    },

    dismissGuideIntro(openGuideAfter = false) {
      if (!this.guideIntroActive) return false;
      this.guideIntroActive = false;
      this.guideIntroShown = true;
      CrystalNarrator.stop();
      if (typeof global.CrystalApp?.markGuideIntroShown === 'function') {
        global.CrystalApp.markGuideIntroShown(true);
      }
      const cb = this.guideIntroOnDone;
      this.guideIntroOnDone = null;
      if (typeof cb === 'function') cb();
      if (openGuideAfter) {
        this.settingsOpen = false;
        this.paused = false;
        this.guideOpen = true;
        this.openGuideAtLastViewed();
      }
      return true;
    },

    drawMiniLock(ctx, x, y, col = '#8b829e') {
      const lx = R(x), ly = R(y);
      ctx.fillStyle = col;
      ctx.fillRect(lx + 1, ly, 3, 1);
      ctx.fillRect(lx + 1, ly + 1, 1, 2);
      ctx.fillRect(lx + 3, ly + 1, 1, 2);
      ctx.fillRect(lx, ly + 3, 5, 4);
      ctx.fillStyle = '#141826';
      ctx.fillRect(lx + 2, ly + 4, 1, 2);
    },

    drawInteractivePracticeBadge(ctx, rect, done = false, t = 0) {
      if (!ctx || !rect) return;
      const pulse = this.reducedMotion ? 0 : (Math.floor(t * 4) & 1);
      const { x, y, w, h } = rect;
      TextOverlay.clearLogicalRect(ctx, x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = '#0f1422';
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = done ? '#14532d' : (pulse ? '#1e40af' : '#0f5e6e');
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = done ? '#4ade80' : '#fbbf24';
      ctx.fillRect(x, y, w, 1);
      ctx.fillRect(x, y + h - 1, w, 1);
      ctx.fillRect(x, y, 1, h);
      ctx.fillRect(x + w - 1, y, 1, h);
      const label = done ? '✓ PRÁTICA INTERATIVA' : '✋ PRÁTICA INTERATIVA';
      const col = done ? '#86efac' : '#ffe887';
      const ty = y + Math.max(1, Math.floor((h - 7) / 2));
      if (!renderHDCanvasLine(ctx, label, x + w / 2, ty, col, '#000000', w - 4, 7.2, 'center', { fontPx: 5.5, preserveColor: true })) {
        drawPixelTextCentered(ctx, label, x + w / 2, ty, col, '#000000', Math.max(w - 4, 140), 7);
      }
    },

    ensureGuideLayout() {
      const cx = 6, cy = SAFE_ZONES.CONTENT_MIN_Y, cw = 308, ch = 152;
      const lx = cx + 5, ly = cy + 19, lw = 108;
      const rx = cx + 117, ry = cy + 19, rw = 186;
      const worldTabRects = {
        caverna:  { x: lx,      y: ly,      w: 53, h: 12 },
        floresta: { x: lx + 55, y: ly,      w: 53, h: 12 },
        rio:      { x: lx,      y: ly + 14, w: 53, h: 12 },
        caatinga: { x: lx + 55, y: ly + 14, w: 53, h: 12 }
      };
      const cat = this.getGuideCatalog();
      const worldData = cat[this.guideWorld] || cat.caverna;
      const items = worldData.items || [];
      const rowH = 13;
      const listStartY = ly + 29;
      const itemRects = items.map((item, idx) => ({
        index: idx,
        item,
        x: lx,
        y: listStartY + idx * (rowH + 1),
        w: lw,
        h: rowH
      }));
      this.guideLayout = {
        modalRect: { x: cx, y: cy, w: cw, h: ch },
        leftRect: { x: lx, y: ly, w: lw, h: ch - 23 },
        rightRect: { x: rx, y: ry, w: rw, h: ch - 23 },
        closeBtn: { x: cx + cw - 48, y: cy + 2, w: 42, h: 12 },
        worldTabRects,
        itemRects,
        prevPageRect: { x: rx + rw - 44, y: ry + 2, w: 12, h: 11 },
        nextPageRect: { x: rx + rw - 14, y: ry + 2, w: 12, h: 11 }
      };
      return this.guideLayout;
    },

    // Botões e barras clicáveis do Modal de Configurações (unificados com CrystalSettings)
    settingsBtns: {
      musMinus:      { x: 118, y: 42, w: 18, h: 13 },
      musBar:        { x: 140, y: 42, w: 68, h: 13 },
      musPlus:       { x: 212, y: 42, w: 18, h: 13 },
      sfxMinus:      { x: 118, y: 58, w: 18, h: 13 },
      sfxBar:        { x: 140, y: 58, w: 68, h: 13 },
      sfxPlus:       { x: 212, y: 58, w: 18, h: 13 },
      muteBtn:       { x: 38,  y: 75, w: 118, h: 13 },
      fullscreenBtn: { x: 164, y: 75, w: 118, h: 13 },
      voiceBtn:      { x: 38,  y: 91, w: 118, h: 13 },
      contrastBtn:   { x: 164, y: 91, w: 118, h: 13 },
      colorblindBtn: { x: 38,  y: 107, w: 118, h: 13 },
      motionBtn:     { x: 164, y: 107, w: 118, h: 13 },
      assistBtn:     { x: 38,  y: 123, w: 244, h: 13 },
      closeBtn:      { x: 106, y: 141, w: 108, h: 15 }
    },

    onRestart: null,
    onGoMap: null,
    onGoHome: null,
    onMuteChange: null,
    onGodModeChange: null,

    isFullscreen() {
      if (typeof document === 'undefined') return false;
      return Boolean(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      );
    },

    async toggleFullscreen(targetElement) {
      if (typeof document === 'undefined') return false;
      try {
        if (this.isFullscreen()) {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (document.webkitExitFullscreen) {
            await document.webkitExitFullscreen();
          } else if (document.mozCancelFullScreen) {
            await document.mozCancelFullScreen();
          } else if (document.msExitFullscreen) {
            await document.msExitFullscreen();
          }
          return false;
        } else {
          const el = targetElement || document.documentElement;
          if (el.requestFullscreen) {
            await el.requestFullscreen();
          } else if (el.webkitRequestFullscreen) {
            await el.webkitRequestFullscreen();
          } else if (el.mozRequestFullScreen) {
            await el.mozRequestFullScreen();
          } else if (el.msRequestFullscreen) {
            await el.msRequestFullscreen();
          }
          return true;
        }
      } catch (err) {
        console.warn('Fullscreen toggle failed:', err);
        return this.isFullscreen();
      }
    },

    hasInfiniteAbilities() {
      return Boolean(this.godMode);
    },

    isMapLocked() {
      return false;
    },

    syncGodModeBadge() {
      if (typeof document === 'undefined' || !document.body) return;
      let badge = document.getElementById('godModeBadge');
      if (!badge && typeof document.createElement === 'function') {
        badge = document.createElement('div');
        badge.id = 'godModeBadge';
        badge.setAttribute('aria-live', 'polite');
        if (badge.style) {
          badge.style.cssText = [
            'position:fixed',
            'left:10px',
            'bottom:10px',
            'z-index:9999',
            'pointer-events:none',
            'padding:4px 10px',
            'background:rgba(28, 16, 48, 0.92)',
            'border:2px solid #ffea31',
            'border-radius:4px',
            'color:#ffea31',
            'font-family:"Fredoka","Segoe UI",sans-serif',
            'font-size:12px',
            'font-weight:800',
            'letter-spacing:0.6px',
            'text-shadow:1px 1px 0 #000',
            'box-shadow:0 0 10px rgba(255, 234, 49, 0.45)'
          ].join(';');
        }
        badge.textContent = '⚡ GOD MODE ATIVO';
        document.body.appendChild(badge);
      }
      if (badge) {
        badge.hidden = !this.godMode;
        if (badge.style) {
          badge.style.display = this.godMode ? 'block' : 'none';
        }
      }
    },

    setGodMode(active, silent = false) {
      const next = Boolean(active);
      if (this.godMode === next) {
        this.syncGodModeBadge();
        this.syncAbilitiesState(false);
        return this.godMode;
      }
      this.godMode = next;
      this.syncGodModeBadge();
      this.syncAbilitiesState(false);
      if (!silent) {
        this.playSfx(this.godMode ? 'reward' : 'click');
      }
      if (typeof this.onGodModeChange === 'function') {
        this.onGodModeChange(this.godMode);
      }
      return this.godMode;
    },

    toggleGodMode(silent = false) {
      return this.setGodMode(!this.godMode, silent);
    },

    inRect(x, y, r, padX = 2, padY = 2) {
      return x >= (r.x - padX) && x <= (r.x + r.w + padX) && y >= (r.y - padY) && y <= (r.y + r.h + padY);
    },

    syncAudio() {
      if (this.musicVol > 0 && this.musicVol <= 1) this.musicVol = Math.round(this.musicVol * 100);
      if (this.sfxVol > 0 && this.sfxVol <= 1) this.sfxVol = Math.round(this.sfxVol * 100);
      const isMuted = !!this.muted;
      const effMus = isMuted ? 0 : clamp(this.musicVol / 100, 0, 1);
      const effSfx = isMuted ? 0 : clamp(this.sfxVol / 100, 0, 1);

      try {
        if (global.CrystalAudio) {
          global.CrystalAudio.setVolume?.(effSfx);
          global.CrystalAudio.setEnabled?.(!isMuted && this.sfxVol > 0);
          global.CrystalAudio.setMasterMuted?.(isMuted);
          global.CrystalAudio.setMusicVolume?.(effMus);
        }
        try { global.FinalPhaseMusic?.syncVolume?.(); } catch (_) {}
        if (global.CrystalMenuAudio) {
          global.CrystalMenuAudio.setVolume?.(effMus);
          const tr = global.CrystalMenuAudio.track;
          if (tr) {
            tr.muted = isMuted || effMus <= 0;
            tr._fadeTargetVol = effMus;
            if (!tr._fadingIn) {
              tr.volume = effMus;
            }
            const onHomeOrCredits = typeof document === 'undefined' ||
              !document.body?.dataset?.screen ||
              document.body.dataset.screen === 'home' ||
              Boolean(global.RollingCredits?.active);
            if (!tr.muted && effMus > 0 && tr.paused && onHomeOrCredits) {
              if (global.RollingCredits?.active && typeof global.CrystalMenuAudio.playForCredits === 'function') {
                global.CrystalMenuAudio.playForCredits();
              } else {
                global.CrystalMenuAudio.play?.();
              }
            }
          }
        }
        if (typeof document !== 'undefined') {
          document.querySelectorAll('audio, video').forEach((media) => {
            media.muted = isMuted || effMus <= 0;
            if (media._fadeTargetVol === undefined) {
              media.volume = effMus;
            }
          });
          const musInput = document.getElementById('musicVolume');
          const musOut = document.getElementById('musicValue');
          const musPct = Math.round(isMuted ? 0 : this.musicVol);
          if (musInput) musInput.value = String(musPct);
          if (musOut) musOut.textContent = `${musPct}%`;

          const fxInput = document.getElementById('fxVolume');
          const fxOut = document.getElementById('fxValue');
          const fxPct = Math.round(isMuted ? 0 : this.sfxVol);
          if (fxInput) fxInput.value = String(fxPct);
          if (fxOut) fxOut.textContent = `${fxPct}%`;
        }
      } catch (_) {}

      if (typeof this.onMuteChange === 'function') {
        this.onMuteChange(isMuted, effMus, effSfx);
      }
    },

    playSfx(kind = 'click') {
      if (this.muted || this.sfxVol <= 0) return;
      try {
        if (global.CrystalAudio) {
          global.CrystalAudio.unlock?.();
          global.CrystalAudio.setEnabled?.(true);
          global.CrystalAudio.setVolume?.(clamp(this.sfxVol / 100, 0, 1));
          if (kind === 'starChime1' || kind === 'starChime2' || kind === 'starChime3') {
            const starIdx = Number(kind.slice(-1)) || 1;
            if (typeof global.CrystalAudio.starChime === 'function') {
              global.CrystalAudio.starChime(starIdx);
            } else {
              global.CrystalAudio.reward?.(starIdx + 1);
            }
          } else if (typeof global.CrystalAudio[kind] === 'function') {
            global.CrystalAudio[kind](2);
          } else if (kind === 'timeRewind') {
            global.CrystalAudio.equationCollapse?.(2);
            global.CrystalAudio.reward?.(2);
          }
        }
      } catch (_) {}
    },

    toggleMute() {
      const nextMuted = !this.muted;
      CrystalSettings.update({ muted: nextMuted });
      if (!this.muted) {
        this.playSfx('click');
      }
      CanvasA11y.announce(this.muted ? 'Áudio geral silenciado.' : 'Áudio geral ativado.', { speak: false });
    },

    triggerRestart() {
      const isInSanctuary = Boolean(global.TruePixelWorlds?.isActiveGame?.() && global.TruePixelWorlds?.worldKey === 'sanctuary');
      if (!isInSanctuary) {
        try { global.FinalPhaseMusic?.stop?.(); } catch (_) {}
      }
      global.CrystalApp?.clearToast?.();
      this.paused = false;
      this.settingsOpen = false;
      this.guideOpen = false;
      this.guideIntroActive = false;
      this.guideIntroOnDone = null;
      this.restartFlashUntil = (typeof performance !== 'undefined' ? performance.now() : 0) + 280;
      this.resetAbilityCharges();
      this.playSfx('click');
      if (typeof this.onRestart === 'function') {
        this.onRestart();
      } else if (global.TruePixelWorlds && global.TruePixelWorlds.isActiveGame?.()) {
        global.TruePixelWorlds.restartCurrentPhase();
      } else if (global.CaveChapter1 && typeof global.CaveChapter1.restartCurrentPhase === 'function') {
        global.CaveChapter1.restartCurrentPhase();
      }
    },

    triggerGoHome() {
      try { global.FinalPhaseMusic?.stop?.(); } catch (_) {}
      try { global.RollingCredits?.stop?.(); } catch (_) {}
      global.CrystalApp?.clearToast?.();
      this.paused = false;
      this.settingsOpen = false;
      this.guideOpen = false;
      this.guideIntroActive = false;
      this.guideIntroOnDone = null;
      this._abilitiesVisible = false;
      if (typeof DialogueBox !== 'undefined' && typeof DialogueBox.close === 'function') DialogueBox.close();
      if (typeof TutorialModal !== 'undefined' && typeof TutorialModal.close === 'function') TutorialModal.close();
      this.playSfx('click');

      if (typeof this.onGoHome === 'function') {
        this.onGoHome();
        return;
      }

      try {
        global.CaveChapter1?.stopMusicAudio?.();
        global.CaveChapter1?.deactivateCanvas?.();
      } catch (_) {}
      try {
        global.TruePixelWorlds?.stopMusicAudio?.();
        global.TruePixelWorlds?.deactivateCanvas?.();
      } catch (_) {}
      try {
        global.CrystalAudio?.stopAllMusic?.();
      } catch (_) {}
      TextOverlay.hide();

      if (global.CrystalApp && typeof global.CrystalApp.goto === 'function') {
        global.CrystalApp.goto('home');
      }
    },

    isSpecialOrModalActive(hideSteps = false) {
      if (hideSteps) return true;
      if (this.paused || this.settingsOpen || this.guideOpen || this.guideIntroActive) return true;
      if (typeof TutorialModal !== 'undefined' && TutorialModal.isOpen) return true;

      const cave = global.CaveChapter1;
      if (cave && typeof cave.isActiveGame === 'function' && cave.isActiveGame()) {
        const cp = String(cave.phase || '');
        if (
          cp === 'musical_vignette' ||
          cp === 'musical_part1_shadows' ||
          cp === 'musical_part2_bright' ||
          cp === 'celebrate_complete' ||
          cp === 'world_celebrate_complete' ||
          cp === 'game_over' ||
          cp === 'walk_to_forest_exit'
        ) {
          return true;
        }
      }

      const worlds = global.TruePixelWorlds;
      if (worlds && typeof worlds.isActiveGame === 'function' && worlds.isActiveGame()) {
        const wp = String(worlds.phase || '');
        if (
          worlds.worldKey === 'sanctuary' ||
          worlds.forestNinja ||
          worlds.riverMelody ||
          worlds.shellGame ||
          wp.startsWith('forest_ninja_') ||
          wp === 'river_melody_game' ||
          wp.startsWith('shell_game_') ||
          wp === 'musical_vignette' ||
          wp === 'musical_part1_shadows' ||
          wp === 'musical_part2_bright' ||
          wp === 'celebrate_complete' ||
          wp === 'world_celebrate_complete' ||
          wp === 'game_over' ||
          wp === 'walk_to_world_exit' ||
          wp === 'final_intro_mystery' ||
          wp === 'final_guardian_enter' ||
          wp === 'final_last_dance' ||
          wp === 'final_wall_thanks' ||
          wp === 'final_musical_order_puzzle' ||
          wp === 'final_gem_delivery' ||
          wp === 'final_gate_opening'
        ) {
          return true;
        }
      }

      return false;
    },

    resolveAbilityKey(idOrNum) {
      if (idOrNum === 2 || idOrNum === '2' || idOrNum === 'rewind' || idOrNum === 'undo') {
        return 'rewind';
      }
      if (idOrNum === 1 || idOrNum === '1' || idOrNum === 'vision' || idOrNum === 'ghost') {
        return 'vision';
      }
      return 'vision';
    },

    syncAbilitiesState(resetCharges = false) {
      const completed = Array.isArray(global.CrystalApp?.state?.completed)
        ? global.CrystalApp.state.completed
        : [];
      const sockets = (typeof DialogueBox !== 'undefined' && DialogueBox.sockets) ? DialogueBox.sockets : {};
      const riverDone = Boolean(sockets.river || completed.includes(15));
      const caatingaDone = Boolean(sockets.caatinga || completed.includes(20));

      const bonus = (riverDone ? 1 : 0) + (caatingaDone ? 1 : 0);
      const sources = ['base'];
      if (riverDone) sources.push('river');
      if (caatingaDone) sources.push('caatinga');

      const updateOne = (key) => {
        const st = this.abilities[key];
        const unlocked = true;
        const maxCharges = 1 + bonus;
        if (resetCharges) {
          st.usedCount = 0;
        }
        st.unlocked = unlocked;
        st.maxCharges = maxCharges;
        st.infinite = Boolean(this.godMode);
        st.chargeSources = sources.slice();
        if (this.godMode) {
          st.charges = Math.max(3, maxCharges);
        } else {
          st.usedCount = clamp(st.usedCount || 0, 0, maxCharges);
          st.charges = Math.max(0, maxCharges - st.usedCount);
        }
      };

      updateOne('vision');
      updateOne('rewind');
      return this.abilities;
    },

    getAbilityState(idOrNum) {
      this.syncAbilitiesState(false);
      const key = this.resolveAbilityKey(idOrNum);
      return this.abilities[key];
    },

    isAbilityUnlocked(idOrNum) {
      return Boolean(this.getAbilityState(idOrNum).unlocked);
    },

    getMaxAbilityCharges(idOrNum) {
      return this.getAbilityState(idOrNum).maxCharges || 0;
    },

    canUseAbility(idOrNum) {
      const st = this.getAbilityState(idOrNum);
      return Boolean(st && st.unlocked && (this.godMode || st.charges > 0));
    },

    resetAbilityCharges() {
      this.syncAbilitiesState(true);
      this.abilityParticles = [];
    },

    spawnAbilityParticles(key) {
      const btn = this.abilityButtons[key] || this.abilityButtons.vision;
      const cx = btn.x + btn.w * 0.5;
      const cy = btn.y + btn.h * 0.5;
      const palette = key === 'vision'
        ? ['#e040fb', '#c084fc', '#92e8ff', '#ffffff']
        : ['#4ade80', '#69f0ae', '#ffe887', '#ffffff'];
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + (i & 1 ? 0.25 : 0);
        const sp = 0.35 + (i % 3) * 0.25;
        this.abilityParticles.push({
          x: cx + Math.cos(ang) * 4,
          y: cy + Math.sin(ang) * 3,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 0.15,
          life: 18 + (i % 4) * 3,
          col: palette[i % palette.length]
        });
      }
    },

    useAbility(idOrNum) {
      this.syncAbilitiesState(false);
      const key = this.resolveAbilityKey(idOrNum);
      const st = this.abilities[key];
      if (!st || !st.unlocked || (!this.godMode && st.charges <= 0)) {
        this.playSfx('error');
        return false;
      }

      const cb = key === 'vision' ? this.onUseAbility1 : this.onUseAbility2;
      if (typeof cb === 'function') {
        const res = cb(key, { ...st });
        if (res === false) {
          return false;
        }
      }

      if (!this.godMode) {
        st.usedCount = (st.usedCount || 0) + 1;
        st.charges = Math.max(0, st.maxCharges - st.usedCount);
      }
      st.flashUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 360;
      this.spawnAbilityParticles(key);
      this.playSfx('tutorialAdvance');
      return true;
    },

    drawCrystalAbilityButton(ctx, btn, st, key, t) {
      const x = R(btn.x), y = R(btn.y), w = R(btn.w), h = R(btn.h);
      const hc = CanvasA11y.isHighContrast();
      TextOverlay.clearLogicalRect(ctx, x, y, w, h);
      const isVision = key === 'vision';
      const nowMs = typeof performance !== 'undefined' ? performance.now() : 0;
      const flashing = nowMs < (st.flashUntil || 0);
      const ready = st.unlocked && (st.infinite || st.charges > 0);
      const pulse = ready ? ((Math.floor(t * 4) & 1) === 0) : false;

      // Cores cristalinas por mundo de origem:
      // Visão = Gema da Caverna (ametista #e040fb / #c084fc)
      // Voltar = Esmeralda da Floresta (#4ade80 / #69f0ae)
      const rimCol = hc
        ? (ready ? '#ffea31' : '#94a3b8')
        : (!st.unlocked
          ? '#323c54'
          : (!ready ? '#4a5568' : (isVision ? (flashing ? '#ffffff' : '#e040fb') : (flashing ? '#ffffff' : '#4ade80'))));
      const hiCol = hc
        ? '#ffffff'
        : (!st.unlocked ? '#45516e' : (isVision ? '#c084fc' : '#69f0ae'));
      const bgCol = hc
        ? (ready ? '#050814' : '#101420')
        : (!st.unlocked
          ? '#141826'
          : (flashing ? (isVision ? '#4c1d95' : '#14532d') : (ready ? (isVision ? '#2a1647' : '#113524') : '#1c2130')));

      // Moldura facetada cristalina (cantos chanfrados)
      ctx.fillStyle = '#0d0f1a';
      ctx.fillRect(x, y + 1, w, h - 2);
      ctx.fillRect(x + 1, y, w - 2, h);

      ctx.fillStyle = bgCol;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);

      // Filete cristalino externo + chanfro superior
      ctx.fillStyle = rimCol;
      ctx.fillRect(x + 2, y, w - 4, 1);
      ctx.fillRect(x + 2, y + h - 1, w - 4, 1);
      ctx.fillRect(x, y + 2, 1, h - 4);
      ctx.fillRect(x + w - 1, y + 2, 1, h - 4);
      P1(ctx, x + 1, y + 1, hiCol);
      P1(ctx, x + w - 2, y + 1, hiCol);
      P1(ctx, x + 1, y + h - 2, hiCol);
      P1(ctx, x + w - 2, y + h - 2, hiCol);

      // Ícone do cristal primordial à esquerda (losango Caverna vs gota/folha Esmeralda Floresta)
      const ix = x + 6, iy = y + 8;
      if (!st.unlocked) {
        ctx.fillStyle = '#5a6580';
        ctx.fillRect(ix - 2, iy - 1, 5, 4);
        ctx.fillRect(ix - 1, iy - 3, 3, 2);
      } else if (isVision) {
        ctx.fillStyle = ready ? '#e040fb' : '#6b7280';
        ctx.fillRect(ix - 2, iy - 3, 5, 6);
        ctx.fillRect(ix - 3, iy - 1, 7, 2);
        P1(ctx, ix - 1, iy - 2, '#ffffff');
        if (ready && pulse) P1(ctx, ix + 3, iy - 4, '#c084fc');
      } else {
        ctx.fillStyle = ready ? '#4ade80' : '#6b7280';
        ctx.fillRect(ix - 2, iy - 3, 5, 6);
        ctx.fillRect(ix - 3, iy - 2, 7, 4);
        P1(ctx, ix - 1, iy - 2, '#ffffff');
        P1(ctx, ix + 2, iy + 2, '#69f0ae');
      }

      // Rótulo da habilidade
      const labelCol = !st.unlocked ? '#64748b' : (ready ? '#ffffff' : '#94a3b8');
      this.renderSingleLineHudText(ctx, btn.label, x + 12, y + 3, w - 15, labelCol, '#000000', 5.6);

      // Indicadores de cargas disponíveis na base direita com cores das gemas de origem
      if (st.unlocked) {
        if (st.infinite || this.godMode) {
          this.renderSingleLineHudText(ctx, '∞', x + w - 11, y + 6, 10, '#ffea31', '#000000', 6.2);
        } else {
          const maxC = st.maxCharges || 1;
          for (let i = 0; i < maxC; i++) {
            const src = (st.chargeSources && st.chargeSources[i]) || 'base';
            const gemCol = src === 'caatinga'
              ? '#fbbf24'
              : (src === 'river' ? '#38bdf8' : (isVision ? '#e040fb' : '#4ade80'));
            const gx = x + w - 6 - (maxC - 1 - i) * 6;
            const gy = y + h - 5;
            ctx.fillStyle = '#0f1320';
            ctx.fillRect(gx - 1, gy - 1, 5, 5);
            ctx.fillStyle = i < st.charges ? gemCol : '#1e2638';
            ctx.fillRect(gx, gy, 3, 3);
            if (i < st.charges) {
              P1(ctx, gx, gy, '#ffffff');
            }
          }
        }
      }
    },

    renderAbilities(ctx, t = 0) {
      if (!ctx) return;
      this.syncAbilitiesState(false);
      this.drawCrystalAbilityButton(ctx, this.abilityButtons.vision, this.abilities.vision, 'vision', t);
      this.drawCrystalAbilityButton(ctx, this.abilityButtons.rewind, this.abilities.rewind, 'rewind', t);

      // Partículas cristalinas ao acionar habilidades
      if (this.abilityParticles && this.abilityParticles.length > 0) {
        const nextParticles = [];
        for (const p of this.abilityParticles) {
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 1;
          if (p.life > 0) {
            P1(ctx, R(p.x), R(p.y), p.col);
            nextParticles.push(p);
          }
        }
        this.abilityParticles = nextParticles;
      }
    },

    handleClick(x, y) {
      // Tolerância tátil mobile para botões da barra superior (somente se não acertou um botão exato)
      if (isMobileOrTouch() && y >= 0 && y <= 26 && !this.guideIntroActive && !this.guideOpen && !this.settingsOpen) {
        const topBtns = [
          this.buttons.guide,
          this.buttons.map,
          this.buttons.restart,
          this.buttons.fullscreen,
          this.buttons.mute,
          this.buttons.settings,
          this.buttons.home
        ];
        const exactHit = topBtns.some((b) => this.inRect(x, y, b, 0, 0));
        if (!exactHit) {
          let bestBtn = null;
          let bestDist = Infinity;
          for (const b of topBtns) {
            if (this.inRect(x, y, b, 1, 6)) {
              const cx = b.x + b.w * 0.5;
              const cy = b.y + b.h * 0.5;
              const d = Math.hypot(x - cx, y - cy);
              if (d < bestDist) {
                bestDist = d;
                bestBtn = b;
              }
            }
          }
          if (bestBtn) {
            x = bestBtn.x + bestBtn.w * 0.5;
            y = bestBtn.y + bestBtn.h * 0.5;
          }
        }
      }

      // Callout de apresentação do botão Guia (mostrado 1× após o 1º tutorial da Fase 1)
      if (this.guideIntroActive) {
        if (this.inRect(x, y, this.buttons.map, 1) || this.inRect(x, y, this.buttons.home, 1)) {
          this.dismissGuideIntro(false);
        } else {
          if (this.inRect(x, y, this.buttons.guide, 2)) {
            this.playSfx('click');
            this.dismissGuideIntro(true);
            return true;
          }
          if (this.inRect(x, y, this.guideIntroBtnRect, 4) || (x >= 36 && x <= 284 && y >= 32 && y <= 122)) {
            this.playSfx('tutorialClose');
            this.dismissGuideIntro(false);
            return true;
          }
          return true;
        }
      }

      if (this.inRect(x, y, this.buttons.map, 1)) {
        if (this.isMapLocked()) {
          this.playSfx('error');
          global.CrystalApp?.notify?.('Conclua a Caverna para liberar o Mapa!');
          return true;
        }
        this.paused = false;
        this.settingsOpen = false;
        this.guideOpen = false;
        global.CrystalApp?.clearToast?.();
        this.playSfx('click');
        try { global.FinalPhaseMusic?.stop?.(); } catch (_) {}
        if (typeof this.onGoMap === 'function') {
          this.onGoMap();
        } else if (global.CrystalApp?.goto) {
          global.CrystalApp.goto('map');
        }
        return true;
      }
      if (this.inRect(x, y, this.buttons.restart, 1)) {
        this.guideOpen = false;
        this.triggerRestart();
        return true;
      }
      if (this.inRect(x, y, this.buttons.mute, 1)) {
        this.toggleMute();
        return true;
      }
      if (this.inRect(x, y, this.buttons.fullscreen, 1)) {
        this.toggleFullscreen();
        this.playSfx('click');
        return true;
      }
      if (this.inRect(x, y, this.buttons.settings, 1)) {
        this.guideOpen = false;
        this.paused = false;
        this.settingsOpen = !this.settingsOpen;
        this.playSfx('click');
        this.syncAudio();
        if (this.settingsOpen) {
          CrystalNarrator.announce('Configurações abertas.', { speak: true });
        } else {
          CrystalNarrator.stop();
        }
        return true;
      }
      if (this.inRect(x, y, this.buttons.home, 1)) {
        this.triggerGoHome();
        return true;
      }
      if (this.inRect(x, y, this.buttons.guide, 1)) {
        this.settingsOpen = false;
        this.paused = false;
        this.guideOpen = !this.guideOpen;
        if (this.guideOpen) {
          this.openGuideAtLastViewed();
        } else {
          CrystalNarrator.stop();
        }
        this.playSfx('click');
        this.syncAudio();
        return true;
      }

      if (this.guideOpen) {
        const gl = this.ensureGuideLayout();
        if (this.inRect(x, y, gl.closeBtn, 2)) {
          this.guideOpen = false;
          CrystalNarrator.stop();
          this.playSfx('click');
          this.syncAudio();
          return true;
        }
        for (const wKey of ['caverna', 'floresta', 'rio', 'caatinga']) {
          const tr = gl.worldTabRects[wKey];
          if (tr && this.inRect(x, y, tr, 1)) {
            this.guideWorld = wKey;
            const cat = this.getGuideCatalog();
            const wItems = cat[wKey]?.items || [];
            // Se o último tutorial visto pertence a esta aba e está desbloqueado, seleciona-o; senão, o 1º desbloqueado
            const lastIdx = this.lastViewedTutorialKey
              ? wItems.findIndex(it => it.key === this.lastViewedTutorialKey && this.isTutorialUnlocked(it.key))
              : -1;
            const firstUnlockedIdx = wItems.findIndex(it => this.isTutorialUnlocked(it.key));
            this.guideItemIndex = lastIdx >= 0 ? lastIdx : (firstUnlockedIdx >= 0 ? firstUnlockedIdx : 0);
            this.guideCardPage = 0;
            this.ensureGuideLayout();
            this.playSfx('click');
            this.speakCurrentGuideEntry();
            return true;
          }
        }
        for (const ir of gl.itemRects) {
          if (this.inRect(x, y, ir, 1)) {
            const unlocked = this.isTutorialUnlocked(ir.item.key);
            this.guideItemIndex = ir.index;
            this.guideCardPage = 0;
            this.playSfx(unlocked ? 'click' : 'error');
            this.speakCurrentGuideEntry();
            return true;
          }
        }
        const cat = this.getGuideCatalog();
        const curWorld = cat[this.guideWorld] || cat.caverna;
        const curItem = (curWorld.items || [])[this.guideItemIndex] || curWorld.items[0];
        if (curItem && this.isTutorialUnlocked(curItem.key)) {
          const totalPages = Array.isArray(curItem.cards) ? curItem.cards.length : 1;
          if (totalPages > 1) {
            if (this.inRect(x, y, gl.prevPageRect, 2)) {
              this.guideCardPage = (this.guideCardPage - 1 + totalPages) % totalPages;
              this.playSfx('click');
              this.speakCurrentGuideEntry();
              return true;
            }
            if (this.inRect(x, y, gl.nextPageRect, 2)) {
              this.guideCardPage = (this.guideCardPage + 1) % totalPages;
              this.playSfx('click');
              this.speakCurrentGuideEntry();
              return true;
            }
          }
        }
        return true;
      }

      if (this.settingsOpen) {
        const sb = this.settingsBtns;
        if (this.inRect(x, y, sb.musMinus)) {
          const nextMus = Math.max(0, this.musicVol - 20);
          CrystalSettings.update({ music: nextMus / 100 });
          this.playSfx('click');
          CanvasA11y.announce(`Música: ${Math.round(nextMus)}%`);
          return true;
        }
        if (this.inRect(x, y, sb.musPlus)) {
          const nextMus = Math.min(100, this.musicVol + 20);
          const patch = { music: nextMus / 100 };
          if (nextMus > 0 && this.muted) patch.muted = false;
          CrystalSettings.update(patch);
          this.playSfx('click');
          CanvasA11y.announce(`Música: ${Math.round(nextMus)}%`);
          return true;
        }
        if (this.inRect(x, y, sb.musBar)) {
          const ratio = clamp((x - sb.musBar.x) / sb.musBar.w, 0, 1);
          const nextMus = clamp(Math.round((ratio * 100) / 20) * 20, 0, 100);
          const patch = { music: nextMus / 100 };
          if (nextMus > 0 && this.muted) patch.muted = false;
          CrystalSettings.update(patch);
          this.playSfx('click');
          CanvasA11y.announce(`Música: ${Math.round(nextMus)}%`);
          return true;
        }
        if (this.inRect(x, y, sb.sfxMinus)) {
          const nextFx = Math.max(0, this.sfxVol - 20);
          CrystalSettings.update({ fx: nextFx / 100 });
          this.playSfx('clink');
          CanvasA11y.announce(`Efeitos: ${Math.round(nextFx)}%`);
          return true;
        }
        if (this.inRect(x, y, sb.sfxPlus)) {
          const nextFx = Math.min(100, this.sfxVol + 20);
          const patch = { fx: nextFx / 100 };
          if (nextFx > 0 && this.muted) patch.muted = false;
          CrystalSettings.update(patch);
          this.playSfx('clink');
          CanvasA11y.announce(`Efeitos: ${Math.round(nextFx)}%`);
          return true;
        }
        if (this.inRect(x, y, sb.sfxBar)) {
          const ratio = clamp((x - sb.sfxBar.x) / sb.sfxBar.w, 0, 1);
          const nextFx = clamp(Math.round((ratio * 100) / 20) * 20, 0, 100);
          const patch = { fx: nextFx / 100 };
          if (nextFx > 0 && this.muted) patch.muted = false;
          CrystalSettings.update(patch);
          this.playSfx('clink');
          CanvasA11y.announce(`Efeitos: ${Math.round(nextFx)}%`);
          return true;
        }
        if (this.inRect(x, y, sb.muteBtn)) {
          this.toggleMute();
          return true;
        }
        if (this.inRect(x, y, sb.fullscreenBtn)) {
          this.toggleFullscreen();
          this.playSfx('click');
          return true;
        }
        if (this.inRect(x, y, sb.voiceBtn)) {
          const next = !CrystalSettings.get().voice;
          CrystalSettings.update({ voice: next });
          this.playSfx('click');
          if (next) {
            CrystalNarrator.announce('Narrador ativado.', { speak: true });
          } else {
            CanvasA11y.announce('Narrador desativado.', { speak: false });
          }
          return true;
        }
        if (this.inRect(x, y, sb.contrastBtn)) {
          const next = !CrystalSettings.get().contrast;
          CrystalSettings.update({ contrast: next });
          this.playSfx('click');
          CanvasA11y.announce(next ? 'Alto contraste ativado.' : 'Alto contraste desativado.');
          return true;
        }
        if (this.inRect(x, y, sb.colorblindBtn)) {
          const next = !CrystalSettings.get().colorblind;
          CrystalSettings.update({ colorblind: next });
          this.playSfx('click');
          CanvasA11y.announce(next ? 'Paleta daltônica ativada.' : 'Paleta daltônica desativada.');
          return true;
        }
        if (this.inRect(x, y, sb.motionBtn)) {
          const next = !this.reducedMotion;
          CrystalSettings.update({ motion: next });
          this.playSfx('click');
          CanvasA11y.announce(next ? 'Movimentos reduzidos ativados.' : 'Movimentos normais ativados.');
          return true;
        }
        if (this.inRect(x, y, sb.assistBtn)) {
          const next = !CrystalSettings.get().assist;
          CrystalSettings.update({ assist: next });
          this.playSfx('click');
          CanvasA11y.announce(next ? 'Ritmo tranquilo ativado.' : 'Ritmo tranquilo desativado.');
          return true;
        }
        if (this.inRect(x, y, sb.closeBtn)) {
          this.settingsOpen = false;
          CrystalNarrator.stop();
          this.playSfx('click');
          this.syncAudio();
          return true;
        }
        return true;
      }

      if (!this.isSpecialOrModalActive(this._lastHideSteps)) {
        if (this.isAbilityUnlocked('vision') && this.inRect(x, y, this.abilityButtons.vision, 1)) {
          this.useAbility('vision');
          return true;
        }
        if (this.isAbilityUnlocked('rewind') && this.inRect(x, y, this.abilityButtons.rewind, 1)) {
          this.useAbility('rewind');
          return true;
        }
      }

      return false;
    },

    drawButtonBox(ctx, r, active = false) {
      const hc = CanvasA11y.isHighContrast();
      TextOverlay.clearLogicalRect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2);
      ctx.fillStyle = hc ? '#000000' : '#171029';
      ctx.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
      ctx.fillStyle = hc
        ? (active ? '#1d2d5c' : '#080c1a')
        : (active ? 'rgba(78, 48, 122, 0.96)' : 'rgba(46, 32, 78, 0.92)');
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = hc ? (active ? '#ffffff' : '#ffea31') : (active ? '#f2cc6b' : '#8d78b8');
      ctx.fillRect(r.x, r.y, r.w, 1);
      ctx.fillRect(r.x, r.y + r.h - 1, r.w, 1);
      ctx.fillRect(r.x, r.y, 1, r.h);
      ctx.fillRect(r.x + r.w - 1, r.y, 1, r.h);
    },

    drawVolumeBar(ctx, r, val, isMuted) {
      ctx.fillStyle = '#2c221e';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = '#8c7d70';
      ctx.fillRect(r.x, r.y, r.w, 1);
      ctx.fillRect(r.x, r.y + r.h - 1, r.w, 1);
      const steps = 5;
      const activeSteps = isMuted ? 0 : Math.round((val / 100) * steps);
      for (let i = 0; i < steps; i++) {
        const bx = r.x + 3 + i * 10;
        const by = r.y + 3;
        ctx.fillStyle = i < activeSteps ? '#539e43' : '#423630';
        ctx.fillRect(bx, by, 8, r.h - 6);
        if (i < activeSteps) {
          ctx.fillStyle = '#a5e06c';
          ctx.fillRect(bx, by, 8, 2);
        }
      }
    },

    renderSingleLineHudText(ctx, text, x, y, maxW, col = '#ffffff', strokeCol = '#000000', baseFontPx = 6.6) {
      const s = String(text || '');
      if (!s) return;
      if (TextOverlay.isActiveFor(ctx)) {
        const measured = TextOverlay.measureLogicalText(ctx, s, baseFontPx);
        const estW = Math.max(1, measured !== null ? measured : measurePixelText(s));
        const scale = estW > maxW ? Math.max(0.72, maxW / estW) : 1;
        const fontPx = Math.max(5.2, baseFontPx * scale);
        TextOverlay.drawLine(ctx, s, x, y, col, strokeCol, maxW, fontPx + 1.4, 'left', {
          fontPx,
          preserveColor: true
        });
        return;
      }
      if (ctx && typeof ctx.fillText === 'function') {
        const estW = Math.max(1, measurePixelText(s));
        const scale = estW > maxW ? Math.max(0.68, maxW / estW) : 1;
        const fontPx = Math.round(Math.max(5, baseFontPx * scale));
        if (typeof ctx.save === 'function') ctx.save();
        ctx.font = `700 ${fontPx}px "Fredoka", "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.lineWidth = 1;
        ctx.strokeStyle = strokeCol;
        const baseY = Math.round(y + fontPx * 0.9);
        const dx = Math.round(x);
        const mw = Math.round(maxW);
        if (typeof ctx.strokeText === 'function') ctx.strokeText(s, dx, baseY, mw);
        ctx.fillStyle = col;
        ctx.fillText(s, dx, baseY, mw);
        if (typeof ctx.restore === 'function') ctx.restore();
      } else {
        drawPixelText(ctx, s, Math.round(x), Math.round(y), col, strokeCol, Math.round(maxW), 8);
      }
    },

    renderTopBar(ctx, levelNum, currentStep, totalSteps, hideSteps = false, customTitle = null) {
      this._lastHideSteps = Boolean(hideSteps);
      const hc = CanvasA11y.isHighContrast();
      TextOverlay.clearLogicalRect(ctx, 0, 0, W, 20);
      // Barra Superior Esculpida (0..20, zona reservada 0..22) em roxo translúcido harmônico
      ctx.fillStyle = hc ? '#050814' : 'rgba(26, 18, 48, 0.92)';
      ctx.fillRect(0, 0, W, 20);
      ctx.fillStyle = hc ? '#ffea31' : '#7660a8';
      ctx.fillRect(0, 19, W, 1);
      ctx.fillStyle = hc ? '#ffffff' : '#92e8ff';
      ctx.fillRect(0, 19, 8, 1);
      ctx.fillRect(W - 8, 19, 8, 1);

      const labelPrefix = this.worldLabel || 'Caverna';
      const titleStr = customTitle || `${labelPrefix} - Fase ${levelNum}`;
      const rightLimit = hideSteps ? (this.buttons.guide.x - 4) : (this.buttons.guide.x - 4);

      if (!hideSteps) {
        const safeSteps = Math.max(1, Number(totalSteps) || 1);
        const safeCur = clamp(Number(currentStep) || 1, 1, safeSteps);
        const stepStr = `Etapa ${safeCur}/${safeSteps}`;
        const dotStep = safeSteps > 5 ? 3 : 4;
        const dotsTotalW = Math.min(20, Math.max(4, (safeSteps - 1) * dotStep + 3));
        const dotsStartX = rightLimit - dotsTotalW;
        const stepTextW = Math.min(38, Math.max(30, measurePixelText(stepStr)));
        const stepX = Math.max(54, dotsStartX - stepTextW - 2);
        const titleMaxW = Math.max(46, stepX - 6);

        this.renderSingleLineHudText(ctx, titleStr, 4, 6, titleMaxW, '#ffffff', '#000000', 6.0);
        this.renderSingleLineHudText(ctx, stepStr, stepX, 6, stepTextW + 2, '#92e8ff', '#000000', 5.8);

        for (let s = 1; s <= safeSteps; s++) {
          const dx = R(dotsStartX + (s - 1) * ((dotsTotalW - 3) / Math.max(1, safeSteps - 1))), dy = 10;
          const done = s < safeCur;
          const cur = s === safeCur;
          ctx.fillStyle = done ? '#52e697' : cur ? '#92e8ff' : '#2a3556';
          ctx.fillRect(dx - 1, dy - 2, 3, 4);
          if (done || cur) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(dx, dy - 1, 1, 2);
          }
        }
      } else {
        this.renderSingleLineHudText(ctx, titleStr, 5, 6, rightLimit - 6, '#ffffff', '#000000', 6.4);
      }

      // Botão GUIA DE TUTORIAIS (Livro aberto + Rótulo "Guia")
      const bguide = this.buttons.guide;
      this.drawButtonBox(ctx, bguide, this.guideOpen);
      ctx.drawImage(GUIDE_BOOK_ICON_SPR, bguide.x + 2, bguide.y + 4);
      drawPixelTextCentered(ctx, 'Guia', bguide.x + 11 + (bguide.w - 12) / 2, bguide.y + 4, this.guideOpen ? '#ffea31' : '#ffe887', '#000000', bguide.w - 12, 8);

      // Botão MAPA (Bloqueado dentro da Caverna até concluí-la, salvo God Mode)
      const bmap = this.buttons.map;
      const mapLocked = this.isMapLocked();
      if (mapLocked) {
        TextOverlay.clearLogicalRect(ctx, bmap.x - 1, bmap.y - 1, bmap.w + 2, bmap.h + 2);
        ctx.fillStyle = '#181420';
        ctx.fillRect(bmap.x - 1, bmap.y - 1, bmap.w + 2, bmap.h + 2);
        ctx.fillStyle = '#241e2e';
        ctx.fillRect(bmap.x, bmap.y, bmap.w, bmap.h);
        ctx.fillStyle = '#524b62';
        ctx.fillRect(bmap.x, bmap.y, bmap.w, 1);
        ctx.fillRect(bmap.x, bmap.y + bmap.h - 1, bmap.w, 1);
        ctx.fillRect(bmap.x, bmap.y, 1, bmap.h);
        ctx.fillRect(bmap.x + bmap.w - 1, bmap.y, 1, bmap.h);
        // Pequeno cadeado pixel art à esquerda + texto esmaecido
        ctx.fillStyle = '#8b829e';
        ctx.fillRect(bmap.x + 3, bmap.y + 7, 5, 5);
        ctx.fillRect(bmap.x + 4, bmap.y + 5, 3, 2);
        drawPixelTextCentered(ctx, 'Mapa', bmap.x + 4 + (bmap.w - 4) / 2, bmap.y + 4, '#6e6882', '#000000', bmap.w - 8, 8);
      } else {
        this.drawButtonBox(ctx, bmap, false);
        drawPixelTextCentered(ctx, 'Mapa', bmap.x + bmap.w / 2, bmap.y + 4, '#92e8ff', '#000000', bmap.w - 4, 8);
      }

      // Botão REINICIAR FASE (↻ Reiniciar — equilibrado com a paleta roxa translúcida do HUD)
      const br = this.buttons.restart;
      const nowMs = typeof performance !== 'undefined' ? performance.now() : 0;
      const flashing = nowMs < this.restartFlashUntil;
      TextOverlay.clearLogicalRect(ctx, br.x - 1, br.y - 1, br.w + 2, br.h + 2);
      ctx.fillStyle = '#171029';
      ctx.fillRect(br.x - 1, br.y - 1, br.w + 2, br.h + 2);
      ctx.fillStyle = flashing ? '#4c3485' : 'rgba(42, 30, 72, 0.92)';
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.fillStyle = flashing ? '#92e8ff' : '#7d6ca8';
      ctx.fillRect(br.x, br.y, br.w, 1);
      ctx.fillRect(br.x, br.y + br.h - 1, br.w, 1);
      ctx.fillRect(br.x, br.y, 1, br.h);
      ctx.fillRect(br.x + br.w - 1, br.y, 1, br.h);
      ctx.drawImage(RESTART_ICON_SPR, br.x + 3, br.y + 3);
      drawPixelTextCentered(ctx, 'Reiniciar', br.x + 13 + (br.w - 14) / 2, br.y + 5, flashing ? '#92e8ff' : '#e6ecff', '#000000', br.w - 14, 8);

      // Botão TELA CHEIA (⛶ / 🗗)
      const bf = this.buttons.fullscreen;
      const isFull = this.isFullscreen();
      this.drawButtonBox(ctx, bf, isFull);
      const fx = bf.x + 9, fy = bf.y + 8;
      const iconCol = isFull ? '#ffe033' : '#92e8ff';
      if (isFull) {
        P1(ctx, fx - 4, fy - 3, iconCol);
        P1(ctx, fx - 3, fy - 3, iconCol);
        P1(ctx, fx - 3, fy - 4, iconCol);
        P1(ctx, fx + 3, fy - 3, iconCol);
        P1(ctx, fx + 2, fy - 3, iconCol);
        P1(ctx, fx + 2, fy - 4, iconCol);
        P1(ctx, fx - 4, fy + 2, iconCol);
        P1(ctx, fx - 3, fy + 2, iconCol);
        P1(ctx, fx - 3, fy + 3, iconCol);
        P1(ctx, fx + 3, fy + 2, iconCol);
        P1(ctx, fx + 2, fy + 2, iconCol);
        P1(ctx, fx + 2, fy + 3, iconCol);
      } else {
        P1(ctx, fx - 5, fy - 4, iconCol);
        P1(ctx, fx - 4, fy - 4, iconCol);
        P1(ctx, fx - 5, fy - 3, iconCol);
        P1(ctx, fx + 4, fy - 4, iconCol);
        P1(ctx, fx + 3, fy - 4, iconCol);
        P1(ctx, fx + 4, fy - 3, iconCol);
        P1(ctx, fx - 5, fy + 3, iconCol);
        P1(ctx, fx - 4, fy + 3, iconCol);
        P1(ctx, fx - 5, fy + 2, iconCol);
        P1(ctx, fx + 4, fy + 3, iconCol);
        P1(ctx, fx + 3, fy + 3, iconCol);
        P1(ctx, fx + 4, fy + 2, iconCol);
      }

      // Botão DEIXAR NO MUDO (🔊 / 🔇)
      const bm = this.buttons.mute;
      this.drawButtonBox(ctx, bm, this.muted);
      ctx.fillStyle = this.muted ? '#d96538' : '#7ec456';
      ctx.fillRect(bm.x + 4, bm.y + 6, 3, 4);
      ctx.fillRect(bm.x + 7, bm.y + 5, 2, 6);
      ctx.fillRect(bm.x + 9, bm.y + 4, 2, 8);
      if (this.muted) {
        P1(ctx, bm.x + 13, bm.y + 5, '#e65c4f');
        P1(ctx, bm.x + 14, bm.y + 6, '#e65c4f');
        P1(ctx, bm.x + 15, bm.y + 7, '#e65c4f');
        P1(ctx, bm.x + 16, bm.y + 8, '#e65c4f');
        P1(ctx, bm.x + 16, bm.y + 5, '#e65c4f');
        P1(ctx, bm.x + 15, bm.y + 6, '#e65c4f');
        P1(ctx, bm.x + 14, bm.y + 7, '#e65c4f');
        P1(ctx, bm.x + 13, bm.y + 8, '#e65c4f');
      } else {
        P1(ctx, bm.x + 13, bm.y + 6, '#a8d8e6');
        P1(ctx, bm.x + 13, bm.y + 9, '#a8d8e6');
        P1(ctx, bm.x + 15, bm.y + 5, '#ffffff');
        P1(ctx, bm.x + 15, bm.y + 10, '#ffffff');
      }

      // Botão CONFIGURAÇÕES (⚙ Engrenagem nítida com 8 dentes)
      const bs = this.buttons.settings;
      this.drawButtonBox(ctx, bs, this.settingsOpen);
      ctx.drawImage(SETTINGS_GEAR_ICON_SPR, bs.x + 5, bs.y + 3);

      // Botão CASA / MENU INICIAL (⌂ — posicionado imediatamente ao lado de Configurações)
      const bh = this.buttons.home;
      this.drawButtonBox(ctx, bh, false);
      ctx.drawImage(HOME_ICON_SPR, bh.x + 5, bh.y + 3);

      // Habilidades (Visão / Voltar) e Selo GOD MODE:
      // Nunca renderizados sobre VÍDEO DEMO, vinhetas, TutorialModal, modais do HUD ou minigames especiais
      const hideOverlays = this.isSpecialOrModalActive(hideSteps);
      this._abilitiesVisible = !hideOverlays;

      if (!hideOverlays) {
        const nowSec = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
        this.renderAbilities(ctx, nowSec);

        if (this.godMode) {
          const bx = 116, by = SAFE_ZONES.CONTENT_MIN_Y, bw = 56, bhg = 11;
          TextOverlay.clearLogicalRect(ctx, bx, by, bw, bhg);
          ctx.fillStyle = 'rgba(24, 14, 42, 0.88)';
          ctx.fillRect(bx, by, bw, bhg);
          ctx.fillStyle = '#ffea31';
          ctx.fillRect(bx, by, bw, 1);
          ctx.fillRect(bx, by + bhg - 1, bw, 1);
          ctx.fillRect(bx, by, 1, bhg);
          ctx.fillRect(bx + bw - 1, by, 1, bhg);
          this.renderSingleLineHudText(ctx, 'GOD MODE', bx + 4, by + 2, bw - 6, '#ffea31', '#000000', 5.4);
        }
      }
    },

    renderGuideModal(ctx, t = 0) {
      const gl = this.ensureGuideLayout();
      const { modalRect: m, leftRect: lr, rightRect: rr, closeBtn, worldTabRects, itemRects, prevPageRect, nextPageRect } = gl;

      drawParchmentBox(ctx, m.x, m.y, m.w, m.h, { headerH: 15, headerBg: '#163b6c' });
      drawPixelText(ctx, 'Guia de Tutoriais', m.x + 8, m.y + 4, '#ffe887', '#000000', 180, 9);

      // Botão Fechar no cabeçalho
      this.drawButtonBox(ctx, closeBtn, true);
      drawPixelTextCentered(ctx, 'Fechar', closeBtn.x + closeBtn.w / 2, closeBtn.y + 3, '#ffffff', '#000000', closeBtn.w - 4, 8);

      // Fundo da Coluna Esquerda (Mundos + Lista de Títulos)
      ctx.fillStyle = '#141826';
      ctx.fillRect(lr.x - 1, lr.y - 1, lr.w + 2, lr.h + 2);

      // Abas de Mundo 2x2
      const cat = this.getGuideCatalog();
      for (const wKey of ['caverna', 'floresta', 'rio', 'caatinga']) {
        const tr = worldTabRects[wKey];
        const active = this.guideWorld === wKey;
        const hasUnlocked = this.isWorldHasUnlockedTutorial(wKey);
        this.drawButtonBox(ctx, tr, active);
        if (!hasUnlocked && !this.godMode) {
          this.drawMiniLock(ctx, tr.x + 2, tr.y + 2, active ? '#cbd5e1' : '#7b879e');
          drawPixelTextCentered(ctx, cat[wKey].label, tr.x + 4 + (tr.w - 4) / 2, tr.y + 3, active ? '#cbd5e1' : '#8b97ad', '#000000', tr.w - 8, 8);
        } else {
          drawPixelTextCentered(ctx, cat[wKey].label, tr.x + tr.w / 2, tr.y + 3, active ? '#ffea31' : '#ffffff', '#000000', tr.w - 4, 8);
        }
      }

      // Lista de tutoriais separados por mundo na coluna esquerda (com desbloqueio gradual e sem spoilers)
      for (const ir of itemRects) {
        const selected = this.guideItemIndex === ir.index;
        const unlocked = this.isTutorialUnlocked(ir.item.key);
        if (unlocked) {
          ctx.fillStyle = selected ? '#2b4a7a' : '#1d2438';
          ctx.fillRect(ir.x, ir.y, ir.w, ir.h);
          if (selected) {
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(ir.x, ir.y, 2, ir.h);
          }
          drawPixelText(ctx, ir.item.title, ir.x + 5, ir.y + 3, selected ? '#ffe887' : '#d6e4ff', '#000000', ir.w - 7, 8);
        } else {
          ctx.fillStyle = selected ? '#212638' : '#151926';
          ctx.fillRect(ir.x, ir.y, ir.w, ir.h);
          if (selected) {
            ctx.fillStyle = '#64748b';
            ctx.fillRect(ir.x, ir.y, 2, ir.h);
          }
          this.drawMiniLock(ctx, ir.x + 4, ir.y + 3, selected ? '#94a3b8' : '#64748b');
          drawPixelText(ctx, '???', ir.x + 13, ir.y + 3, selected ? '#94a3b8' : '#5b677d', '#000000', ir.w - 16, 8);
        }
      }

      // Fundo da Coluna Direita (Card Completo do Tutorial Selecionado ou Tela Bloqueada sem spoilers)
      ctx.fillStyle = '#181c2b';
      ctx.fillRect(rr.x, rr.y, rr.w, rr.h);
      ctx.fillStyle = '#5577b2';
      ctx.fillRect(rr.x, rr.y, rr.w, 1);
      ctx.fillRect(rr.x, rr.y + rr.h - 1, rr.w, 1);
      ctx.fillRect(rr.x, rr.y, 1, rr.h);
      ctx.fillRect(rr.x + rr.w - 1, rr.y, 1, rr.h);

      const worldData = cat[this.guideWorld] || cat.caverna;
      const items = worldData.items || [];
      const curItem = items[this.guideItemIndex] || items[0];
      if (!curItem) return;

      if (!this.isTutorialUnlocked(curItem.key)) {
        drawPixelText(ctx, 'Tutorial Bloqueado', rr.x + 6, rr.y + 4, '#94a3b8', '#000000', rr.w - 12, 9);
        // Quadro com cadeado grande em True Pixel Art (sem revelar mecânica futura)
        const bx = rr.x + 5, by = rr.y + 18, bw = rr.w - 10, bh = 54;
        ctx.fillStyle = '#111524';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx, by, bw, 1);
        ctx.fillRect(bx, by + bh - 1, bw, 1);
        ctx.fillRect(bx, by, 1, bh);
        ctx.fillRect(bx + bw - 1, by, 1, bh);

        const lx = R(bx + bw / 2), ly = R(by + bh / 2 + 2);
        // Arco do cadeado grande
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(lx - 6, ly - 15, 12, 3);
        ctx.fillRect(lx - 8, ly - 12, 3, 7);
        ctx.fillRect(lx + 5, ly - 12, 3, 7);
        // Corpo do cadeado grande
        ctx.fillStyle = '#334155';
        ctx.fillRect(lx - 11, ly - 6, 22, 18);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(lx - 10, ly - 5, 20, 16);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(lx - 10, ly - 5, 20, 2);
        // Buraco da chave
        ctx.fillStyle = '#111524';
        ctx.fillRect(lx - 2, ly, 4, 4);
        ctx.fillRect(lx - 1, ly + 4, 2, 4);

        drawJustifiedPixelText(
          ctx,
          'Avance na jornada e descubra novas fases para {gold:desbloquear} este tutorial no seu {cyan:Guia}!',
          rr.x + 8,
          rr.y + 78,
          rr.w - 16,
          10,
          '#cbd5e1',
          '#000000'
        );
        return;
      }

      const cards = (Array.isArray(curItem.cards) && curItem.cards.length) ? curItem.cards : [];
      if (!cards.length) return;

      const pageIdx = clamp(this.guideCardPage, 0, cards.length - 1);
      const card = cards[pageIdx];

      drawPixelText(ctx, card.title || curItem.title, rr.x + 5, rr.y + 4, '#ffea31', '#000000', cards.length > 1 ? rr.w - 54 : rr.w - 10, 9);

      if (cards.length > 1) {
        this.drawButtonBox(ctx, prevPageRect, false);
        drawPixelTextCentered(ctx, '<', prevPageRect.x + prevPageRect.w / 2, prevPageRect.y + 2, '#ffffff', '#000000', 10, 8);
        drawPixelTextCentered(ctx, `${pageIdx + 1}/${cards.length}`, rr.x + rr.w - 23, rr.y + 4, '#fff66b', '#000000', 22, 8);
        this.drawButtonBox(ctx, nextPageRect, false);
        drawPixelTextCentered(ctx, '>', nextPageRect.x + nextPageRect.w / 2, nextPageRect.y + 2, '#ffffff', '#000000', 10, 8);
      }

      TutorialModal.drawVignette(ctx, card.vignette || 'drag_and_shadow', rr.x + 5, rr.y + 16, rr.w - 10, 44, t);
      drawJustifiedPixelText(ctx, card.body || '', rr.x + 6, rr.y + 64, rr.w - 12, 10, '#ffea31', '#000000');
    },

    renderGuideIntroCallout(ctx, t = 0) {
      const bguide = this.buttons.guide;
      const pulse = this.reducedMotion ? 0 : (Math.floor(t * 4) & 1);
      const bob = this.reducedMotion ? 0 : (pulse ? -1 : 0);

      // Realce luminoso ao redor do botão GUIA na barra superior
      ctx.fillStyle = pulse ? '#ffea31' : '#ffffff';
      ctx.fillRect(bguide.x - 2, bguide.y - 2, bguide.w + 4, 1);
      ctx.fillRect(bguide.x - 2, bguide.y + bguide.h + 1, bguide.w + 4, 1);
      ctx.fillRect(bguide.x - 2, bguide.y - 2, 1, bguide.h + 4);
      ctx.fillRect(bguide.x + bguide.w + 1, bguide.y - 2, 1, bguide.h + 4);
      drawStar(ctx, bguide.x - 2, bguide.y + 1, 2, '#ffffff', '#ffea31');
      drawStar(ctx, bguide.x + bguide.w + 1, bguide.y + bguide.h, 2, '#ffffff', '#92e8ff');

      // Seta pixel art apontando diretamente para o botão Guia (respeitando zona segura 0..22)
      const ax = R(bguide.x + bguide.w / 2);
      const ay = Math.max(SAFE_ZONES.HUD_TOP_MAX_Y, 22 + bob);
      ctx.fillStyle = '#0f1422';
      ctx.fillRect(ax - 5, ay + 5, 11, 5);
      ctx.fillStyle = '#ffea31';
      ctx.fillRect(ax, ay, 1, 1);
      ctx.fillRect(ax - 1, ay + 1, 3, 1);
      ctx.fillRect(ax - 2, ay + 2, 5, 1);
      ctx.fillRect(ax - 3, ay + 3, 7, 1);
      ctx.fillRect(ax - 4, ay + 4, 9, 1);
      ctx.fillRect(ax - 2, ay + 5, 5, 5);

      // Card explicativo logo abaixo da seta
      const cx = 36, cy = 32, cw = 248, ch = 88;
      this.guideIntroBtnRect = { x: cx + cw - 82, y: cy + ch - 20, w: 72, h: 15 };
      drawParchmentBox(ctx, cx, cy, cw, ch, { headerH: 15, headerBg: '#163b6c' });
      drawPixelText(ctx, 'Dica: Seu Guia de Tutoriais', cx + 8, cy + 4, '#ffe887', '#000000', cw - 16, 9);

      drawJustifiedPixelText(
        ctx,
        'Sempre que quiser rever uma mecânica, toque no botão {gold:Guia} lá em cima! Novos tutoriais são {green:desbloqueados} conforme você avança.',
        cx + 10,
        cy + 22,
        cw - 20,
        10,
        '#ffea31',
        '#000000'
      );

      // Botão "Entendi!"
      const b = this.guideIntroBtnRect;
      ctx.fillStyle = '#14111c';
      ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
      ctx.fillStyle = '#2b689c';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = pulse ? '#ffe887' : '#92e8ff';
      ctx.fillRect(b.x, b.y, b.w, 1);
      ctx.fillRect(b.x, b.y + b.h - 1, b.w, 1);
      drawPixelTextCentered(ctx, 'Entendi!', b.x + b.w / 2, b.y + 4, '#ffffff', '#000000', b.w - 4, 9);
    },

    renderModals(ctx, t = 0) {
      if (!this.settingsOpen && !this.guideOpen && !this.guideIntroActive) return;

      ctx.fillStyle = 'rgba(10, 8, 6, 0.55)';
      ctx.fillRect(0, SAFE_ZONES.HUD_TOP_MAX_Y, W, H - SAFE_ZONES.HUD_TOP_MAX_Y);
      TextOverlay.dimLogicalRect(ctx, 0, SAFE_ZONES.HUD_TOP_MAX_Y, W, H - SAFE_ZONES.HUD_TOP_MAX_Y, 'rgba(10, 8, 6, 0.55)');

      if (this.guideIntroActive) {
        this.renderGuideIntroCallout(ctx, t);
        return;
      }

      if (this.guideOpen) {
        this.renderGuideModal(ctx, t);
        return;
      }

      if (this.settingsOpen) {
        const cx = 26, cy = 24, cw = 268, ch = 140;
        drawParchmentBox(ctx, cx, cy, cw, ch, { headerH: 15, headerBg: '#163b6c' });
        drawPixelTextCentered(ctx, 'Configurações de Som e Acessibilidade', cx + cw / 2, cy + 6, '#ffffff', '#000000', cw - 16, 9);

        const sb = this.settingsBtns;
        const cfg = CrystalSettings.get();
        drawPixelText(ctx, 'Música:', cx + 12, sb.musMinus.y + 3, '#92e8ff', '#000000', 76, 9);
        this.drawButtonBox(ctx, sb.musMinus, false);
        drawPixelTextCentered(ctx, '-', sb.musMinus.x + sb.musMinus.w / 2, sb.musMinus.y + 4, '#ffffff', '#000000', 14, 9);
        this.drawVolumeBar(ctx, sb.musBar, this.musicVol, this.muted);
        this.drawButtonBox(ctx, sb.musPlus, false);
        drawPixelTextCentered(ctx, '+', sb.musPlus.x + sb.musPlus.w / 2, sb.musPlus.y + 4, '#ffffff', '#000000', 14, 9);
        drawPixelText(ctx, `${this.muted ? 0 : Math.round(this.musicVol)}%`, sb.musPlus.x + 22, sb.musMinus.y + 3, '#ffffff', '#000000', 40, 9);

        drawPixelText(ctx, 'Efeitos:', cx + 12, sb.sfxMinus.y + 3, '#92e8ff', '#000000', 76, 9);
        this.drawButtonBox(ctx, sb.sfxMinus, false);
        drawPixelTextCentered(ctx, '-', sb.sfxMinus.x + sb.sfxMinus.w / 2, sb.sfxMinus.y + 4, '#ffffff', '#000000', 14, 9);
        this.drawVolumeBar(ctx, sb.sfxBar, this.sfxVol, this.muted);
        this.drawButtonBox(ctx, sb.sfxPlus, false);
        drawPixelTextCentered(ctx, '+', sb.sfxPlus.x + sb.sfxPlus.w / 2, sb.sfxPlus.y + 4, '#ffffff', '#000000', 14, 9);
        drawPixelText(ctx, `${this.muted ? 0 : Math.round(this.sfxVol)}%`, sb.sfxPlus.x + 22, sb.sfxMinus.y + 3, '#ffffff', '#000000', 40, 9);

        this.drawButtonBox(ctx, sb.muteBtn, this.muted);
        drawPixelTextCentered(ctx, this.muted ? 'Mudo: Sim' : 'Som: Ativo', sb.muteBtn.x + sb.muteBtn.w / 2, sb.muteBtn.y + 3, '#ffffff', '#000000', sb.muteBtn.w - 4, 8);

        const isFull = this.isFullscreen();
        this.drawButtonBox(ctx, sb.fullscreenBtn, isFull);
        drawPixelTextCentered(ctx, isFull ? 'Janela [F]' : 'Tela Cheia [F]', sb.fullscreenBtn.x + sb.fullscreenBtn.w / 2, sb.fullscreenBtn.y + 3, isFull ? '#ffe033' : '#ffffff', '#000000', sb.fullscreenBtn.w - 4, 8);

        this.drawButtonBox(ctx, sb.voiceBtn, cfg.voice);
        drawPixelTextCentered(ctx, cfg.voice ? 'Narrador: Sim' : 'Narrador: Não', sb.voiceBtn.x + sb.voiceBtn.w / 2, sb.voiceBtn.y + 3, cfg.voice ? '#ffea31' : '#cbd5e1', '#000000', sb.voiceBtn.w - 4, 8);

        this.drawButtonBox(ctx, sb.contrastBtn, cfg.contrast);
        drawPixelTextCentered(ctx, cfg.contrast ? 'Contraste: Alto' : 'Contraste: Padrão', sb.contrastBtn.x + sb.contrastBtn.w / 2, sb.contrastBtn.y + 3, cfg.contrast ? '#ffea31' : '#cbd5e1', '#000000', sb.contrastBtn.w - 4, 8);

        this.drawButtonBox(ctx, sb.colorblindBtn, cfg.colorblind);
        drawPixelTextCentered(ctx, cfg.colorblind ? 'Daltônico: Sim' : 'Daltônico: Não', sb.colorblindBtn.x + sb.colorblindBtn.w / 2, sb.colorblindBtn.y + 3, cfg.colorblind ? '#56b4e9' : '#cbd5e1', '#000000', sb.colorblindBtn.w - 4, 8);

        this.drawButtonBox(ctx, sb.motionBtn, this.reducedMotion);
        drawPixelTextCentered(ctx, this.reducedMotion ? 'Movim.: Reduz.' : 'Movim.: Normal', sb.motionBtn.x + sb.motionBtn.w / 2, sb.motionBtn.y + 3, this.reducedMotion ? '#92e8ff' : '#cbd5e1', '#000000', sb.motionBtn.w - 4, 8);

        this.drawButtonBox(ctx, sb.assistBtn, cfg.assist);
        drawPixelTextCentered(ctx, cfg.assist ? 'Ritmo Tranquilo: Ativo' : 'Ritmo Tranquilo: Desativado', sb.assistBtn.x + sb.assistBtn.w / 2, sb.assistBtn.y + 3, cfg.assist ? '#86efac' : '#cbd5e1', '#000000', sb.assistBtn.w - 4, 8);

        this.drawButtonBox(ctx, sb.closeBtn, true);
        drawPixelTextCentered(ctx, 'Voltar ao Jogo', sb.closeBtn.x + sb.closeBtn.w / 2, sb.closeBtn.y + 4, '#ffffff', '#000000', sb.closeBtn.w - 4, 9);
      }
    }
  };

  // Cards padrões de Tutorial do Jogo em Pergaminho Estilo Owlboy (com acentuação completa e destaques dinâmicos)
  const StandardTutorialCards = {
    FASE1_INTRO: [
      {
        id: 'tut_drag_and_shadow_once',
        title: 'Cristais e Sombras',
        vignette: 'drag_and_shadow',
        body: '{cyan:Arraste os cristais puros} até os {purple:cristais sombrios} de {gold:mesmo valor} (bolinhas) para {green:anulá-los}! Os {orange:cristais sombrios estão presos pelas sombras} e não podem ser movidos.'
      },
      {
        id: 'tut_obstacle_decay',
        title: 'Caminho Bloqueado',
        vignette: 'obstacle_decay',
        body: 'Cada etapa resolvida {cyan:enfraquece a barreira de pedra} do cenário até {green:liberar a passagem} para a próxima área!'
      }
    ],
    FASE2_OPAL: [
      {
        id: 'tut_fire_opal',
        title: 'Opala de Fogo',
        vignette: 'fire_opal',
        body: 'Ao aproximar a {gold:Opala de Fogo} de um cristal, ambos {orange:tremem} e {orange:subtraem 1 bolinha} por vez. {cyan:Afaste para parar}!'
      }
    ],
    FASE2_LEFTOVER: [
      {
        id: 'tut_leftover_crystals',
        title: 'Podem Sobrar Cristais!',
        vignette: 'leftover_crystals',
        body: '{gold:Nem todos os cristais} da tela precisam ser usados! {green:Podem sobrar cristais} puros ou opalas no campo após você {cyan:anular todas as sombras}!'
      }
    ],
    FASE3_ROSE_AND_AURA: [
      {
        id: 'tut_rose_quartz',
        title: 'Quartzo Rosa',
        vignette: 'rose_quartz',
        body: 'O {pink:Quartzo Rosa} {cyan:soma igual} ao Quartzo Branco, mas {orange:cristais de cores diferentes não podem se fundir}!'
      }
    ],
    FASE3_EQUATION_AURA: [
      {
        id: 'tut_aura_equation',
        title: 'Equação Cristalina',
        vignette: 'aura_equation',
        body: '{cyan:Arraste cristais} para dentro da {pink:Equação Cristalina} para somá-los, ou {gold:toque nela para expandir} e {green:organizar seu interior}!'
      },
      {
        id: 'tut_aura_equation_practice',
        title: 'Treino: Equação Cristalina',
        vignette: 'aura_equation_practice',
        interactivePractice: 'equation_practice',
        body: '{cyan:Arraste cristais} para a {pink:Equação} e {gold:toque nela} para expandir e organizar a ordem sem penalidade!'
      }
    ],
    FOREST_EMERALD: [
      {
        id: 'tut_emerald_altar',
        title: 'Altar de Esmeralda',
        vignette: 'emerald_altar',
        body: 'Aproxime um {cyan:cristal puro} do {green:Altar de Esmeralda} para {gold:duplicar suas bolinhas} de energia {orange:uma única vez}!'
      }
    ],
    FOREST_CITRINE: [
      {
        id: 'tut_citrine_split',
        title: 'Citrino Solar',
        vignette: 'citrine_split',
        body: '{gold:Toque rápido} em um {gold:Citrino Solar} com {cyan:número par} de bolinhas para {green:dividi-lo em dois} cristais iguais!'
      }
    ],
    FOREST_SLICING_NINJA: [
      {
        id: 'tut_forest_ninja',
        title: 'Corte Cristalino da Floresta',
        vignette: 'forest_ninja_slice',
        body: '{cyan:Deslize o dedo ou mouse} para {green:cortar cristais puros} no ar! Faça {gold:combos cortando múltiplos}. Cortar sombras {orange:desconta 2s}!'
      }
    ],
    RIVER_AQUA: [
      {
        id: 'tut_aqua_drop',
        title: 'Água-Marinha',
        vignette: 'aqua_drop',
        body: '{cyan:Toque rápido} em uma {cyan:Água-Marinha par} para {green:partir em duas gotas iguais}, ou {gold:junte duas gotas} para {gold:somar suas bolinhas}!'
      }
    ],
    RIVER_FRACTION_PLATFORM: [
      {
        id: 'tut_river_fraction',
        title: 'Fração Cristalina: Passo 1',
        vignette: 'river_fraction',
        largeVignette: true,
        body: 'Coloque cristais no {cyan:TOPO} e na {gold:BASE} da plataforma. Arraste os cristais até formar a {green:mesma medida mostrada no desenho} do lado direito!'
      },
      {
        id: 'tut_river_divide',
        title: 'Fração Cristalina: Passo 2',
        vignette: 'river_divide',
        largeVignette: true,
        body: 'Quando o {green:TOPO e a BASE combinam}, a barra {pink:brilha em rosa} e vai {gold:Dividir sozinha} para criar o novo {cyan:cristal de luz}!'
      }
    ],
    RIVER_MELODY_SIMON: [
      {
        id: 'tut_river_melody',
        title: 'Sinfonia das Águas',
        vignette: 'river_melody',
        body: '{gold:Observe o cristal de referência por 1s} e acompanhe os {cyan:5 cristais flutuando}. Depois, {green:toque na ordem exata} para {green:harmonizar o rio}!'
      }
    ],
    CAATINGA_CIRCLE: [
      {
        id: 'tut_caatinga_circle',
        title: 'O Anel de Luz',
        vignette: 'caatinga_circle',
        body: '{cyan:Arraste 1 cristal} até o {gold:Anel Brilhante} amarelo para transformá-lo em {green:Círculo de Cristal} e {green:apagar a sombra redonda}!'
      }
    ],
    CAATINGA_SQUARE: [
      {
        id: 'tut_caatinga_square',
        title: 'O Molde Quadrado',
        vignette: 'caatinga_square',
        body: 'Este molde pede {gold:2 cristais}! Leve um de cada vez ao {cyan:Quadrado Brilhante} — os dois precisam ter o {green:mesmo número de bolinhas}!'
      },
      {
        id: 'tut_caatinga_order',
        title: 'Borda e Miolo',
        vignette: 'caatinga_order',
        body: '{orange:A ordem muda as cores}! O {cyan:1º cristal pinta a borda de fora} e o {pink:2º cristal pinta o miolo de dentro} da forma!'
      }
    ],
    CAATINGA_RECTANGLE: [
      {
        id: 'tut_caatinga_rectangle',
        title: 'O Molde Retângulo',
        vignette: 'caatinga_rectangle',
        body: 'Leve {gold:2 cristais com bolinhas diferentes} para o {cyan:Retângulo Brilhante}: o {cyan:1º pinta a borda} e o {pink:2º pinta o miolo}!'
      }
    ],
    CAATINGA_TRAPEZOID: [
      {
        id: 'tut_caatinga_trapezoid',
        title: 'O Molde Trapézio',
        vignette: 'caatinga_trapezoid',
        body: 'Coloque {gold:2 cristais} no {cyan:Trapézio Brilhante}: o {cyan:1º pinta a borda} e o {pink:2º pinta o miolo} da nova forma!'
      }
    ],
    CAATINGA_TESSELLATION: [
      {
        id: 'tut_caatinga_tessellation',
        title: 'Quebra-Cabeça de Formas',
        vignette: 'caatinga_tessellation',
        body: '{green:Encoste duas formas prontas} para montar {gold:formas maiores} (2 Quadrados viram Retângulo; Trapézio + Triângulo viram Pentágono). {cyan:Toque para separar}!'
      }
    ],
    CAATINGA_NESTED: [
      {
        id: 'tut_caatinga_nested',
        title: 'Super Encaixes',
        vignette: 'caatinga_nested',
        body: '{green:Junte Triângulos iguais} para montar {gold:Losangos ou Hexágono}, e leve formas prontas até a {pink:roda brilhante} para apagar as {purple:sombras juntas}!'
      }
    ],
    CAATINGA_SHELL_GAME: [
      {
        id: 'tut_caatinga_shell_game',
        title: 'Dança dos Potinhos',
        vignette: 'caatinga_shell_game',
        body: '{gold:Olhe bem onde a Opala brilhou} antes do potinho abaixar! Siga os potinhos deslizando na areia e {green:toque no certo} nas {green:6 rodadas}!'
      }
    ]
  };

  // ============================================================================
  // COREOGRAFIA DE VITÓRIA E MENU DE CONCLUSÃO TEMÁTICO POR BIOMA (TRUE PIXEL ART)
  // Reutilizado por CaveChapter1 (Caverna) e TruePixelWorlds (Floresta, Rio,
  // Caatinga e Santuário Final). Respeita GameHUD.reducedMotion.
  // ============================================================================
  const SIDE_STAR_MAP = SPR.SIDE_STAR_MAP || [];
  const CENTER_STAR_MAP = SPR.CENTER_STAR_MAP || [];

  function extractStarInterior(rows) {
    const pts = [];
    if (!Array.isArray(rows) || !rows.length) return pts;
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch !== '.' && ch !== 'O') pts.push([x, y]);
      }
    }
    return pts;
  }

  let _starSpriteCache = null;
  function getStarSprites() {
    if (_starSpriteCache) return _starSpriteCache;
    const goldPal = { O: '#2b1606', D: '#b56510', M: '#eab308', L: '#fde047', W: '#ffffff' };
    const socketPal = { O: '#120f1c', D: '#221d33', M: '#2f2945', L: '#423a5e', W: '#554b75' };
    const flashPal = { O: '#fde047', D: '#fef08a', M: '#ffffff', L: '#ffffff', W: '#ffffff' };
    _starSpriteCache = {
      side: {
        lit: fromMap(SIDE_STAR_MAP, goldPal),
        socket: fromMap(SIDE_STAR_MAP, socketPal),
        flash: fromMap(SIDE_STAR_MAP, flashPal),
        w: (SIDE_STAR_MAP[0] && SIDE_STAR_MAP[0].length) || 19,
        h: SIDE_STAR_MAP.length || 19,
        interior: extractStarInterior(SIDE_STAR_MAP)
      },
      center: {
        lit: fromMap(CENTER_STAR_MAP, goldPal),
        socket: fromMap(CENTER_STAR_MAP, socketPal),
        flash: fromMap(CENTER_STAR_MAP, flashPal),
        w: (CENTER_STAR_MAP[0] && CENTER_STAR_MAP[0].length) || 23,
        h: CENTER_STAR_MAP.length || 23,
        interior: extractStarInterior(CENTER_STAR_MAP)
      }
    };
    return _starSpriteCache;
  }

  const VICTORY_BIOME_THEMES = {
    cave: {
      dimColor: 'rgba(8, 10, 26, 0.36)',
      outline: '#080917',
      frameOuter: '#1c244c',
      frameMid: '#131836',
      frameInner: '#0d1129',
      borderPrimary: '#5ce1f6',
      borderSecondary: '#a96ef5',
      borderHighlight: '#dffbff',
      headerBg: '#162f61',
      headerTrim: '#7cd8f5',
      titleColor: '#ffffff',
      line1Color: '#ffea31',
      line2Color: '#92e8ff',
      btnOutline: '#080917',
      btnFill: '#1e508a',
      btnFillHover: '#2c6eb8',
      btnTop: '#8aeaff',
      btnBottom: '#102a4d',
      btnSheen: '#e6fcff',
      waveColors: ['#5ce1f6', '#a96ef5', '#ffffff'],
      particleColors: ['#92e8ff', '#c084fc', '#ffffff', '#67e8f9'],
      starAccent: '#67e8f9'
    },
    forest: {
      dimColor: 'rgba(8, 20, 12, 0.36)',
      outline: '#120d08',
      frameOuter: '#5e3a22',
      frameMid: '#422817',
      frameInner: '#13261a',
      borderPrimary: '#34d399',
      borderSecondary: '#16a34a',
      borderHighlight: '#bbf7d0',
      headerBg: '#1a4227',
      headerTrim: '#6ee7b7',
      titleColor: '#fef08a',
      line1Color: '#ffffff',
      line2Color: '#86efac',
      btnOutline: '#0f1f14',
      btnFill: '#1f6e3c',
      btnFillHover: '#2b8f50',
      btnTop: '#86efac',
      btnBottom: '#134224',
      btnSheen: '#fef9c3',
      waveColors: ['#34d399', '#fde047', '#ffffff'],
      particleColors: ['#fde047', '#86efac', '#34d399', '#fef9c3'],
      starAccent: '#86efac'
    },
    river: {
      dimColor: 'rgba(5, 22, 34, 0.36)',
      outline: '#061722',
      frameOuter: '#155e75',
      frameMid: '#0e4257',
      frameInner: '#0a2336',
      borderPrimary: '#22d3ee',
      borderSecondary: '#38bdf8',
      borderHighlight: '#e0faff',
      headerBg: '#104a63',
      headerTrim: '#67e8f9',
      titleColor: '#e0faff',
      line1Color: '#fef08a',
      line2Color: '#67e8f9',
      btnOutline: '#061722',
      btnFill: '#0e7490',
      btnFillHover: '#0891b2',
      btnTop: '#a5f3fc',
      btnBottom: '#083344',
      btnSheen: '#ecfeff',
      waveColors: ['#22d3ee', '#7dd3fc', '#ffffff'],
      particleColors: ['#67e8f9', '#bae6fd', '#ffffff', '#22d3ee'],
      starAccent: '#67e8f9'
    },
    caatinga: {
      dimColor: 'rgba(28, 12, 6, 0.36)',
      outline: '#1f0d05',
      frameOuter: '#b85c28',
      frameMid: '#8a3d18',
      frameInner: '#2b150c',
      borderPrimary: '#fbbf24',
      borderSecondary: '#f97316',
      borderHighlight: '#fef08a',
      headerBg: '#7a2b10',
      headerTrim: '#fbbf24',
      titleColor: '#fef08a',
      line1Color: '#ffffff',
      line2Color: '#fdba74',
      btnOutline: '#1f0d05',
      btnFill: '#c2410c',
      btnFillHover: '#ea580c',
      btnTop: '#fde047',
      btnBottom: '#7c2d12',
      btnSheen: '#fef9c3',
      waveColors: ['#fbbf24', '#fb923c', '#ffffff'],
      particleColors: ['#fbbf24', '#fb923c', '#fef08a', '#f97316'],
      starAccent: '#fb923c'
    },
    sanctuary: {
      dimColor: 'rgba(18, 12, 28, 0.38)',
      outline: '#1a1004',
      frameOuter: '#d99b26',
      frameMid: '#9a6514',
      frameInner: '#1e1430',
      borderPrimary: '#fde047',
      borderSecondary: '#c084fc',
      borderHighlight: '#ffffff',
      headerBg: '#4a2b0a',
      headerTrim: '#fde047',
      titleColor: '#fff7b2',
      line1Color: '#ffffff',
      line2Color: '#a5f3fc',
      btnOutline: '#1a1004',
      btnFill: '#b45309',
      btnFillHover: '#d97706',
      btnTop: '#fef08a',
      btnBottom: '#78350f',
      btnSheen: '#ffffff',
      waveColors: ['#fde047', '#c084fc', '#67e8f9'],
      particleColors: ['#fde047', '#c084fc', '#34d399', '#22d3ee', '#fb923c', '#ffffff'],
      starAccent: '#fef08a'
    }
  };

  function getVictoryTheme(worldKey) {
    return VICTORY_BIOME_THEMES[worldKey] || VICTORY_BIOME_THEMES.cave;
  }

  function easeOutBack(p) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  }

  function drawCornerCrystal(ctx, x, y, flipX, flipY, colDark, colMid, colLight, colSpec) {
    const sx = flipX ? -1 : 1;
    const sy = flipY ? -1 : 1;
    const plot = (dx, dy, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(R(x + dx * sx), R(y + dy * sy), 1, 1);
    };
    // Pequeno aglomerado de cristal lapidado 7x7 nos cantos da Caverna
    const pts = [
      [0, 0, colSpec], [1, 0, colLight], [2, 0, colMid], [3, 0, colDark],
      [0, 1, colLight], [1, 1, colSpec], [2, 1, colLight], [3, 1, colMid], [4, 1, colDark],
      [0, 2, colMid], [1, 2, colLight], [2, 2, colMid], [3, 2, colDark],
      [0, 3, colDark], [1, 3, colMid], [2, 3, colDark],
      [1, 4, colDark],
      [4, 0, colLight], [5, 0, colMid], [5, 1, colDark]
    ];
    for (let i = 0; i < pts.length; i++) {
      plot(pts[i][0], pts[i][1], pts[i][2]);
    }
  }

  function drawCornerLeaf(ctx, x, y, flipX, flipY) {
    const sx = flipX ? -1 : 1;
    const sy = flipY ? -1 : 1;
    const plot = (dx, dy, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(R(x + dx * sx), R(y + dy * sy), 1, 1);
    };
    // Folhas esmeralda esculpidas com gota de orvalho especular
    const pts = [
      [0, 0, '#14532d'], [1, 0, '#16a34a'], [2, 0, '#34d399'], [3, 0, '#86efac'], [4, 0, '#16a34a'],
      [0, 1, '#16a34a'], [1, 1, '#34d399'], [2, 1, '#bbf7d0'], [3, 1, '#34d399'], [4, 1, '#15803d'], [5, 1, '#14532d'],
      [0, 2, '#34d399'], [1, 2, '#86efac'], [2, 2, '#16a34a'], [3, 2, '#14532d'],
      [0, 3, '#16a34a'], [1, 3, '#34d399'], [2, 3, '#15803d'],
      [1, 4, '#14532d'], [0, 4, '#14532d'],
      [2, 2, '#fef08a'] // micro gota/luz dourada
    ];
    for (let i = 0; i < pts.length; i++) {
      plot(pts[i][0], pts[i][1], pts[i][2]);
    }
  }

  function drawCornerAquaDroplet(ctx, x, y, flipX, flipY, t) {
    const sx = flipX ? -1 : 1;
    const sy = flipY ? -1 : 1;
    const plot = (dx, dy, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(R(x + dx * sx), R(y + dy * sy), 1, 1);
    };
    const glint = (Math.floor(t * 6) & 1) === 0 ? '#ffffff' : '#a5f3fc';
    const pts = [
      [0, 0, '#0e7490'], [1, 0, '#22d3ee'], [2, 0, '#67e8f9'], [3, 0, '#0e7490'],
      [0, 1, '#22d3ee'], [1, 1, glint], [2, 1, '#a5f3fc'], [3, 1, '#22d3ee'], [4, 1, '#0891b2'],
      [0, 2, '#67e8f9'], [1, 2, '#a5f3fc'], [2, 2, '#22d3ee'], [3, 2, '#0e7490'],
      [0, 3, '#0e7490'], [1, 3, '#22d3ee'], [2, 3, '#0e7490'],
      [1, 4, '#0891b2']
    ];
    for (let i = 0; i < pts.length; i++) {
      plot(pts[i][0], pts[i][1], pts[i][2]);
    }
  }

  function drawCornerSolarOpal(ctx, x, y, t) {
    const cx = R(x), cy = R(y);
    const pulse = (Math.floor(t * 8) & 1) === 0;
    // Medalhão solar de opala de fogo 7x7
    ctx.fillStyle = '#451a03';
    ctx.fillRect(cx - 3, cy - 2, 7, 5);
    ctx.fillRect(cx - 2, cy - 3, 5, 7);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(cx - 2, cy - 2, 5, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(cx - 1, cy - 1, 3, 3);
    ctx.fillStyle = pulse ? '#ffffff' : '#fef08a';
    ctx.fillRect(cx, cy, 1, 1);
    // Raios cardeais solares
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cx, cy - 4, 1, 1);
    ctx.fillRect(cx, cy + 4, 1, 1);
    ctx.fillRect(cx - 4, cy, 1, 1);
    ctx.fillRect(cx + 4, cy, 1, 1);
  }

  function drawCornerPrimordialGem(ctx, x, y, mainCol, lightCol, specCol, t) {
    const cx = R(x), cy = R(y);
    const shine = (Math.floor(t * 6) & 1) === 0;
    // Engaste dourado + gema primordial losangular
    ctx.fillStyle = '#2b1606';
    ctx.fillRect(cx - 3, cy - 3, 7, 7);
    ctx.fillStyle = '#f5c84c';
    ctx.fillRect(cx - 2, cy - 2, 5, 5);
    ctx.fillStyle = mainCol;
    ctx.fillRect(cx - 1, cy - 2, 3, 5);
    ctx.fillRect(cx - 2, cy - 1, 5, 3);
    ctx.fillStyle = lightCol;
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    ctx.fillStyle = shine ? '#ffffff' : specCol;
    ctx.fillRect(cx - 1, cy - 1, 1, 1);
  }

  function drawThemedCompletionFrame(ctx, bx, by, bw, bh, worldKey, t, phaseTime, reducedMotion) {
    bx = R(bx); by = R(by); bw = R(bw); bh = R(bh);
    const theme = getVictoryTheme(worldKey);
    const hc = CanvasA11y.isHighContrast();
    TextOverlay.clearLogicalRect(ctx, bx, by, bw, bh);

    // Sombra projetada profunda sob o card
    ctx.fillStyle = hc ? 'rgba(0, 0, 0, 0.88)' : 'rgba(4, 3, 10, 0.62)';
    ctx.fillRect(bx + 3, by + 4, bw, bh);

    // Contorno externo chanfrado
    ctx.fillStyle = hc ? '#000000' : theme.outline;
    ctx.fillRect(bx + 2, by, bw - 4, bh);
    ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
    ctx.fillRect(bx, by + 2, bw, bh - 4);

    // Corpo da moldura do bioma
    ctx.fillStyle = hc ? '#111827' : theme.frameOuter;
    ctx.fillRect(bx + 2, by + 1, bw - 4, bh - 2);
    ctx.fillRect(bx + 1, by + 2, bw - 2, bh - 4);

    // Chanfro intermediário e miolo escuro contrastado
    ctx.fillStyle = hc ? '#080c18' : theme.frameMid;
    ctx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
    ctx.fillStyle = hc ? '#040610' : theme.frameInner;
    ctx.fillRect(bx + 5, by + 5, bw - 10, bh - 10);

    // Borda luminosa temática ao redor do miolo
    ctx.fillStyle = hc ? '#ffea31' : theme.borderPrimary;
    ctx.fillRect(bx + 4, by + 4, bw - 8, 1);
    ctx.fillRect(bx + 4, by + bh - 5, bw - 8, 1);
    ctx.fillRect(bx + 4, by + 4, 1, bh - 8);
    ctx.fillRect(bx + bw - 5, by + 4, 1, bh - 8);

    // Detalhes específicos na moldura por bioma
    const f12 = Math.floor(t * SPRITE_FPS);
    if (worldKey === 'cave') {
      // Facetas alternadas ciano/ametista nas bordas + brilho especular
      for (let x = bx + 12; x < bx + bw - 12; x += 10) {
        ctx.fillStyle = ((x >> 1) & 1) ? theme.borderSecondary : theme.borderHighlight;
        ctx.fillRect(x, by + 4, 4, 1);
        ctx.fillRect(x, by + bh - 5, 4, 1);
      }
      for (let y = by + 12; y < by + bh - 12; y += 10) {
        ctx.fillStyle = theme.borderSecondary;
        ctx.fillRect(bx + 4, y, 1, 4);
        ctx.fillRect(bx + bw - 5, y, 1, 4);
      }
      // Pequenos cristais lapidados nos 4 cantos
      drawCornerCrystal(ctx, bx + 2, by + 2, false, false, '#2e1065', '#9333ea', '#5ce1f6', '#ffffff');
      drawCornerCrystal(ctx, bx + bw - 3, by + 2, true, false, '#2e1065', '#9333ea', '#5ce1f6', '#ffffff');
      drawCornerCrystal(ctx, bx + 2, by + bh - 3, false, true, '#164e63', '#0891b2', '#a855f7', '#e0faff');
      drawCornerCrystal(ctx, bx + bw - 3, by + bh - 3, true, true, '#164e63', '#0891b2', '#a855f7', '#e0faff');
    } else if (worldKey === 'forest') {
      // Veios de madeira antiga na moldura externa
      ctx.fillStyle = '#784c2c';
      for (let x = bx + 10; x < bx + bw - 10; x += 14) {
        ctx.fillRect(x, by + 2, 7, 1);
        ctx.fillRect(x + 3, by + bh - 3, 6, 1);
      }
      // Vinhas verdes entrelaçando as laterais
      for (let y = by + 14; y < by + bh - 14; y += 6) {
        const off = ((y >> 2) & 1) ? 0 : 1;
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(bx + 2 + off, y, 2, 3);
        ctx.fillRect(bx + bw - 4 - off, y, 2, 3);
        ctx.fillStyle = '#86efac';
        ctx.fillRect(bx + 2 + off, y, 1, 1);
        ctx.fillRect(bx + bw - 3 - off, y, 1, 1);
      }
      // Folhas esmeralda nos 4 cantos
      drawCornerLeaf(ctx, bx + 1, by + 1, false, false);
      drawCornerLeaf(ctx, bx + bw - 2, by + 1, true, false);
      drawCornerLeaf(ctx, bx + 1, by + bh - 2, false, true);
      drawCornerLeaf(ctx, bx + bw - 2, by + bh - 2, true, true);
    } else if (worldKey === 'river') {
      // Filetes d'água e ondulações cintilantes nas bordas superior e inferior
      const waveShift = reducedMotion ? 0 : f12;
      for (let x = bx + 10; x < bx + bw - 10; x += 2) {
        const wv = ((x + waveShift * 2) % 12) < 5;
        ctx.fillStyle = wv ? '#a5f3fc' : '#0891b2';
        ctx.fillRect(x, by + 2, 2, 1);
        ctx.fillRect(x, by + bh - 3, 2, 1);
        if (((x + waveShift * 3) % 18) === 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, by + 4, 2, 1);
          ctx.fillRect(x, by + bh - 5, 2, 1);
        }
      }
      // Gotículas/conchas polidas nos 4 cantos
      drawCornerAquaDroplet(ctx, bx + 2, by + 2, false, false, t);
      drawCornerAquaDroplet(ctx, bx + bw - 3, by + 2, true, false, t);
      drawCornerAquaDroplet(ctx, bx + 2, by + bh - 3, false, true, t);
      drawCornerAquaDroplet(ctx, bx + bw - 3, by + bh - 3, true, true, t);
    } else if (worldKey === 'caatinga') {
      // Entalhes geométricos de arenito esculpido na moldura
      for (let x = bx + 12; x < bx + bw - 12; x += 8) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(x, by + 2, 4, 1);
        ctx.fillRect(x, by + bh - 3, 4, 1);
        ctx.fillStyle = '#6b2d14';
        ctx.fillRect(x + 4, by + 2, 2, 1);
        ctx.fillRect(x + 4, by + bh - 3, 2, 1);
      }
      // Medalhões solares de opala de fogo nos 4 cantos
      drawCornerSolarOpal(ctx, bx + 4, by + 4, t);
      drawCornerSolarOpal(ctx, bx + bw - 5, by + 4, t + 0.25);
      drawCornerSolarOpal(ctx, bx + 4, by + bh - 5, t + 0.5);
      drawCornerSolarOpal(ctx, bx + bw - 5, by + bh - 5, t + 0.75);
    } else if (worldKey === 'sanctuary') {
      // Borda prismática dourada celebrando as 4 Gemas Primordiais
      const prismCols = ['#fde047', '#c084fc', '#34d399', '#22d3ee', '#fb923c', '#ffffff'];
      const shift = reducedMotion ? 0 : Math.floor(t * 8);
      for (let x = bx + 12; x < bx + bw - 12; x += 6) {
        const col = prismCols[(Math.floor((x - bx) / 6) + shift) % prismCols.length];
        ctx.fillStyle = col;
        ctx.fillRect(x, by + 4, 4, 1);
        ctx.fillRect(x, by + bh - 5, 4, 1);
      }
      // As 4 Gemas Primordiais engastadas nos 4 cantos!
      drawCornerPrimordialGem(ctx, bx + 5, by + 5, '#9333ea', '#c084fc', '#e0faff', t);
      drawCornerPrimordialGem(ctx, bx + bw - 6, by + 5, '#16a34a', '#4ade80', '#dcfce7', t + 0.2);
      drawCornerPrimordialGem(ctx, bx + 5, by + bh - 6, '#0891b2', '#22d3ee', '#ecfeff', t + 0.4);
      drawCornerPrimordialGem(ctx, bx + bw - 6, by + bh - 6, '#ea580c', '#fb923c', '#fef08a', t + 0.6);
    }

    // Faixa de cabeçalho temática
    const headerH = 18;
    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(bx + 5, by + 5, bw - 10, headerH);
    ctx.fillStyle = theme.headerTrim;
    ctx.fillRect(bx + 5, by + 5 + headerH, bw - 10, 1);
    // Detalhe sutil no divisor do cabeçalho
    ctx.fillStyle = theme.borderHighlight;
    ctx.fillRect(bx + R(bw / 2) - 24, by + 5 + headerH, 48, 1);

    // Brilho de varredura na moldura na entrada do card (e pulso suave contínuo)
    if (!reducedMotion && phaseTime >= 0.12 && phaseTime <= 0.95) {
      const sp = clamp((phaseTime - 0.12) / 0.72, 0, 1);
      const sx = bx + 6 + R(sp * (bw - 24));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, by + 4, 14, 1);
      ctx.fillRect(bx + bw - 6 - R(sp * (bw - 24)) - 14, by + bh - 5, 14, 1);
    }
  }

  function drawBiomeAmbientParticles(ctx, bx, by, bw, bh, worldKey, t, reducedMotion) {
    const theme = getVictoryTheme(worldKey);
    const cols = theme.particleColors;
    const count = reducedMotion ? 4 : 10;
    const f12 = reducedMotion ? 0 : t * 12;

    if (typeof ctx.save === 'function') ctx.save();
    ctx.globalAlpha = 0.38;
    try {
      for (let k = 0; k < count; k++) {
        const seed = k * 73 + 19;
        const speed = 0.55 + (k % 4) * 0.25;
        const spanW = bw + 44;
        const spanH = bh + 28;
        const baseX = (bx - 22) + ((seed * 17) % spanW);
        const driftX = reducedMotion ? 0 : Math.sin(t * (1.2 + (k % 3) * 0.5) + k) * 3;
        const px = R(baseX + driftX);
        const py = R((by + bh + 12) - (((seed * 11 + f12 * speed * 1.4) % spanH)));
        const col = cols[k % cols.length];

        // Partículas atmosféricas discretas de 1px (sem forma de orbe nem halo branco)
        P1(ctx, px, py, col);
        if (worldKey === 'caatinga' && (k & 1) === 0) {
          P1(ctx, px, py + 1, '#ea580c');
        }
      }
    } finally {
      if (typeof ctx.restore === 'function') ctx.restore();
    }
  }

  function drawSculptedStar(ctx, cx, cy, isCenter, age, t, starIndex, reducedMotion, accentCol) {
    const sprites = getStarSprites();
    const spec = isCenter ? sprites.center : sprites.side;
    cx = R(cx);
    cy = R(cy);

    // Estado ainda apagado (encaixe esculpido aguardando acender na sequência)
    if (age < 0) {
      const dx = R(cx - spec.w / 2);
      const dy = R(cy - spec.h / 2);
      if (typeof ctx.drawImage === 'function') {
        ctx.drawImage(spec.socket, dx, dy);
      }
      return;
    }

    // Escala com overshoot de impacto (0 -> 1.36 -> 0.93 -> 1.0)
    let scale = 1.0;
    if (!reducedMotion && age < 0.28) {
      if (age < 0.11) {
        const u = age / 0.11;
        scale = 0.25 + (1.36 - 0.25) * (1 - Math.pow(1 - u, 2));
      } else if (age < 0.20) {
        const u = (age - 0.11) / 0.09;
        scale = 1.36 + (0.93 - 1.36) * u;
      } else {
        const u = (age - 0.20) / 0.08;
        scale = 0.93 + (1.0 - 0.93) * u;
      }
    }

    // Aura luminosa dourada pulsante atrás da estrela (anéis concêntricos suaves em pixel art)
    const auraPulse = reducedMotion ? 0 : Math.sin(t * 4.5 + starIndex * 1.4) * 1.2;
    const auraR = R((isCenter ? 13 : 10) + auraPulse);
    if (typeof ctx.save === 'function') ctx.save();
    ctx.globalAlpha = 0.24;
    drawRing(ctx, cx, cy, auraR, '#fde047');
    ctx.globalAlpha = 0.16;
    drawRing(ctx, cx, cy, Math.max(3, auraR - 2), '#fef08a');
    ctx.globalAlpha = 0.14;
    drawRing(ctx, cx, cy, auraR + 2, accentCol || '#fde047');
    if (typeof ctx.restore === 'function') ctx.restore();

    // Anel de choque dourado e partículas de faísca no impacto de acendimento
    if (!reducedMotion && age < 0.42) {
      const p = age / 0.42;
      const ringR = R(5 + p * (isCenter ? 20 : 16));
      drawRing(ctx, cx, cy, ringR, p < 0.4 ? '#ffffff' : (p < 0.75 ? '#fde047' : '#f59e0b'));
      if (p < 0.65) {
        drawRing(ctx, cx, cy, Math.max(2, ringR - 3), '#fef08a');
      }
      const sparkCount = isCenter ? 10 : 8;
      for (let s = 0; s < sparkCount; s++) {
        const ang = (s / sparkCount) * Math.PI * 2 + starIndex * 0.35;
        const dist = 5 + p * (isCenter ? 22 : 17);
        const sx = R(cx + Math.cos(ang) * dist);
        const sy = R(cy + Math.sin(ang) * dist);
        P1(ctx, sx, sy, (s & 1) ? '#ffffff' : (s % 3 === 0 ? accentCol : '#fde047'));
        if (p < 0.5) {
          P1(ctx, R(cx + Math.cos(ang) * (dist - 2)), R(cy + Math.sin(ang) * (dist - 2)), '#fef08a');
        }
      }
    }

    // Desenho da estrela esculpida em pixel art (snapped integer pixels)
    const dw = Math.max(3, R(spec.w * scale));
    const dh = Math.max(3, R(spec.h * scale));
    const dx = R(cx - dw / 2);
    const dy = R(cy - dh / 2);
    if (typeof ctx.drawImage === 'function') {
      ctx.drawImage(spec.lit, dx, dy, dw, dh);
      // Clarão especular breve no pico do impacto
      if (!reducedMotion && age < 0.11) {
        if (typeof ctx.save === 'function') ctx.save();
        ctx.globalAlpha = clamp(1 - age / 0.11, 0, 1) * 0.85;
        ctx.drawImage(spec.flash, dx, dy, dw, dh);
        if (typeof ctx.restore === 'function') ctx.restore();
      }
    }

    // Varredura luminosa (shimmer) diagonal contínua recortada no interior da estrela
    if (!reducedMotion && age >= 0.25) {
      const cycle = (t * 1.15 - starIndex * 0.28) % 2.4;
      if (cycle >= 0 && cycle < 0.72) {
        const u = cycle / 0.72;
        const diagMin = -spec.h;
        const diagMax = spec.w;
        const sweep = diagMin + u * (diagMax - diagMin);
        const pts = spec.interior;
        for (let i = 0; i < pts.length; i++) {
          const px = pts[i][0];
          const py = pts[i][1];
          const d = Math.abs((px - py) - sweep);
          if (d <= 1.25) {
            ctx.fillStyle = d <= 0.6 ? '#ffffff' : '#fef9c3';
            ctx.fillRect(dx + px, dy + py, 1, 1);
          }
        }
      }
    }

    // Cintilação contínua de microestrelas ao redor da estrela acesa
    if (age >= 0.22) {
      const microSpots = isCenter
        ? [[-12, -8], [12, -9], [-13, 6], [13, 5], [0, -14]]
        : [[-10, -7], [10, -6], [0, 11]];
      const phaseTick = reducedMotion ? 0 : Math.floor(t * 7 + starIndex * 2);
      for (let m = 0; m < microSpots.length; m++) {
        const active = reducedMotion ? (m === 0) : (((phaseTick + m * 3) % 5) < 2);
        if (!active) continue;
        const mx = cx + microSpots[m][0];
        const my = cy + microSpots[m][1];
        const sz = (!reducedMotion && ((phaseTick + m) % 5 === 0)) ? 2 : 1;
        drawStar(ctx, mx, my, sz, '#ffffff', (m & 1) ? accentCol : '#fde047');
      }
    }
  }

  function drawBiomeActionButton(ctx, b, label, worldKey, t, reducedMotion) {
    const theme = getVictoryTheme(worldKey);
    const x = R(b.x), y = R(b.y), w = R(b.w), h = R(b.h);
    const pulse = !reducedMotion && ((Math.floor(t * 3.5) & 1) === 0);

    // Sombra sob botão
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(x, y + 2, w + 1, h);

    // Borda externa escura chanfrada
    ctx.fillStyle = theme.btnOutline;
    ctx.fillRect(x - 1, y, w + 2, h);
    ctx.fillRect(x, y - 1, w, h + 2);

    // Corpo do botão com bevel 3D pixel art
    ctx.fillStyle = pulse ? theme.btnFillHover : theme.btnFill;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = theme.btnTop;
    ctx.fillRect(x + 1, y, w - 2, 1);
    ctx.fillRect(x, y + 1, 1, h - 2);
    ctx.fillStyle = theme.btnBottom;
    ctx.fillRect(x + 1, y + h - 1, w - 2, 1);
    ctx.fillRect(x + w - 1, y + 1, 1, h - 2);

    // Brilho diagonal animado sutil varrendo o botão
    if (!reducedMotion) {
      const cycle = (t * 0.85) % 2.6;
      if (cycle < 0.75) {
        const u = cycle / 0.75;
        const sx = x + R(u * (w + 12)) - 6;
        if (typeof ctx.save === 'function') ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = theme.btnSheen;
        for (let ry = 1; ry < h - 1; ry++) {
          const px = sx - Math.floor(ry * 0.45);
          if (px >= x + 1 && px < x + w - 4) {
            ctx.fillRect(px, y + ry, 4, 1);
          }
        }
        if (typeof ctx.restore === 'function') ctx.restore();
      }
    }

    // Pontos especulares nos cantos superiores do botão
    P1(ctx, x + 2, y + 2, '#ffffff');
    P1(ctx, x + w - 3, y + 2, '#ffffff');

    drawPixelTextCentered(ctx, label, x + w / 2, y + 5, '#ffffff', '#000000', w - 8, 9);
  }

  const VictoryChoreography = {
    THEMES: VICTORY_BIOME_THEMES,
    STAR_DELAYS: [0.46, 0.78, 1.10],
    DEFAULT_BTN_RECT: { x: 102, y: 114, w: 116, h: 18 },

    getTheme: getVictoryTheme,

    resetAudioState(host) {
      if (!host) return;
      host._victoryAudioState = {
        fanfarePlayed: false,
        starsPlayed: [false, false, false]
      };
      this.resetAnnouncement();
    },

    _lastVictorySignature: '',

    resetAnnouncement() {
      this._lastVictorySignature = '';
    },

    announceCompletion(opts = {}) {
      const title = opts.title || 'Fase Concluída!';
      const line1 = opts.line1 || '';
      const line2 = opts.line2 || '';
      const stars = clamp(Number(opts.stars ?? 3) || 3, 1, 3);
      const sig = `${title}|${line1}|${line2}|${stars}`;
      if (this._lastVictorySignature === sig) return;
      this._lastVictorySignature = sig;
      const parts = [title, line1, line2, `${stars} de 3 estrelas conquistadas.`, 'Pressione Enter ou Espaço para continuar.'].filter(Boolean);
      CrystalNarrator.announce(parts.join(' '), { speak: true });
    },

    updateCompletionAudio(host, phaseTime, isWorldFinale, reducedMotion) {
      if (!host) return;
      if (!host._victoryAudioState || phaseTime < 0.05) {
        if (!host._victoryAudioState) {
          this.resetAudioState(host);
        }
      }
      const st = host._victoryAudioState;
      if (!st.fanfarePlayed) {
        st.fanfarePlayed = true;
        GameHUD.playSfx(isWorldFinale ? 'worldFinaleFanfare' : 'victoryFanfare');
      }
      for (let i = 0; i < 3; i++) {
        if (!st.starsPlayed[i] && phaseTime >= this.STAR_DELAYS[i]) {
          st.starsPlayed[i] = true;
          GameHUD.playSfx(`starChime${i + 1}`);
        }
      }
    },

    getCelebrationJumpOffset(phaseTime, reducedMotion, offsetSeed = 0) {
      if (reducedMotion) return 0;
      const t = Math.max(0, phaseTime - offsetSeed);
      // Dois saltos alegres iniciais seguidos de balanço rítmico suave
      if (t < 0.42) {
        const p = t / 0.42;
        return -R(Math.sin(p * Math.PI) * 8);
      }
      if (t < 0.80) {
        const p = (t - 0.42) / 0.38;
        return -R(Math.sin(p * Math.PI) * 5);
      }
      return -R(Math.abs(Math.sin((t - 0.80) * 3.4)) * 2);
    },

    renderStepResolvingFX(ctx, opts = {}) {
      const worldKey = opts.worldKey || 'cave';
      const theme = getVictoryTheme(worldKey);
      const pt = Math.max(0, opts.phaseTime || 0);
      const tq = opts.tq || 0;
      const reducedMotion = Boolean(opts.reducedMotion);
      const origin = opts.waveOrigin || { x: 160, y: 96 };
      const rad = Math.max(0, opts.waveRadius || 0);
      const bx = opts.barrierX !== undefined ? opts.barrierX : 260;
      const by = opts.barrierY !== undefined ? opts.barrierY : 106;
      const actors = Array.isArray(opts.actors) ? opts.actors : [];

      // 1. Onda de purificação cristalina em múltiplos anéis + partículas temáticas na frente da onda
      if (rad > 2 && rad < 340) {
        const wc = theme.waveColors;
        drawRing(ctx, origin.x, origin.y, R(rad), wc[2]);
        if (rad > 6) drawRing(ctx, origin.x, origin.y, R(rad - 4), wc[0]);
        if (rad > 12) drawRing(ctx, origin.x, origin.y, R(rad - 9), wc[1]);
        if (!reducedMotion) {
          const moteCount = 14;
          for (let m = 0; m < moteCount; m++) {
            const ang = (m / moteCount) * Math.PI * 2 + pt * 1.4;
            const mx = R(origin.x + Math.cos(ang) * rad);
            const my = R(origin.y + Math.sin(ang) * rad);
            if (mx >= 0 && mx < W && my >= 20 && my < H) {
              drawStar(ctx, mx, my, (m & 1) ? 2 : 1, '#ffffff', theme.particleColors[m % theme.particleColors.length]);
            }
          }
        }
      }

      // 2. Clarão suave no cristal / barreira purificada + partículas subindo do bioma
      if (pt < 1.35) {
        const flashP = pt < 0.35 ? (pt / 0.35) : clamp(1 - (pt - 0.35) / 0.85, 0, 1);
        if (flashP > 0.04) {
          if (typeof ctx.save === 'function') ctx.save();
          ctx.globalAlpha = flashP * (reducedMotion ? 0.32 : 0.55);
          const fr = R(10 + flashP * 18);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(R(bx - fr), R(by - 2), fr * 2, 4);
          ctx.fillRect(R(bx - 2), R(by - fr), 4, fr * 2);
          ctx.fillStyle = theme.borderPrimary;
          ctx.fillRect(R(bx - R(fr * 0.6)), R(by - R(fr * 0.6)), R(fr * 1.2), R(fr * 1.2));
          if (typeof ctx.restore === 'function') ctx.restore();
          drawRing(ctx, bx, by, R(6 + pt * 26), theme.borderHighlight);
        }

        // Partículas temáticas saindo da barreira purificada
        const pCount = reducedMotion ? 5 : 14;
        for (let k = 0; k < pCount; k++) {
          const ang = -Math.PI * 0.85 + (k / Math.max(1, pCount - 1)) * Math.PI * 0.7;
          const dist = 6 + pt * (26 + (k % 4) * 11);
          const px = R(bx + Math.cos(ang) * dist + Math.sin(pt * 5 + k) * 3);
          const py = R(by + Math.sin(ang) * dist - pt * 12);
          if (px >= 0 && px < W && py >= 20 && py < H) {
            const col = theme.particleColors[k % theme.particleColors.length];
            if (worldKey === 'river' && (k % 3 === 0)) {
              drawRing(ctx, px, py, 2, col);
            } else {
              drawStar(ctx, px, py, (k % 3 === 0) ? 2 : 1, '#ffffff', col);
            }
          }
        }
      }

      // 3. Faíscas musicais e notas ao redor dos personagens comemorando
      for (let a = 0; a < actors.length; a++) {
        const act = actors[a];
        if (!act) continue;
        ActorAnimator.drawMusicNotesLoop(ctx, act.x, act.y - 26, tq, {
          count: reducedMotion ? 2 : 4,
          dirX: (a & 1) ? -12 : 12,
          dirY: -22,
          period: 1.25
        });
        if (!reducedMotion) {
          for (let s = 0; s < 3; s++) {
            const sx = R(act.x + Math.sin(pt * 6 + s * 2.1 + a) * 14);
            const sy = R(act.y - 14 - ((pt * 28 + s * 9) % 24));
            drawStar(ctx, sx, sy, 1, '#ffffff', theme.particleColors[(s + a) % theme.particleColors.length]);
          }
        }
      }
    },

    renderCompletionOverlay(ctx, opts = {}) {
      const worldKey = opts.worldKey || 'cave';
      const theme = getVictoryTheme(worldKey);
      const isWorldFinale = Boolean(opts.isWorldFinale);
      const phaseTime = Math.max(0, opts.phaseTime || 0);
      const t = opts.t || phaseTime;
      const reducedMotion = Boolean(opts.reducedMotion);

      // 1. Vinheta de fundo suave preservando a visibilidade dos personagens comemorando
      const dimAlpha = reducedMotion ? 1 : clamp(phaseTime / 0.32, 0, 1);
      if (typeof ctx.save === 'function') ctx.save();
      ctx.globalAlpha = dimAlpha;
      ctx.fillStyle = theme.dimColor;
      ctx.fillRect(0, 20, W, H - 20);
      if (typeof ctx.restore === 'function') ctx.restore();
      TextOverlay?.dimLogicalRect?.(ctx, 0, 20, W, H - 20, theme.dimColor);

      // 2. Explosão inicial de aura cristalina / raios solares antes e durante a entrada do card
      if (!reducedMotion && phaseTime < 0.65) {
        const bp = phaseTime / 0.65;
        const r1 = R(16 + bp * 115);
        drawRing(ctx, 160, 86, r1, bp < 0.45 ? '#ffffff' : theme.borderPrimary);
        if (bp > 0.12) {
          drawRing(ctx, 160, 86, R(bp * 88), theme.borderSecondary);
        }
      }

      // Raios quentes (Caatinga) ou prismáticos (Santuário) sutis atrás do card
      if (worldKey === 'caatinga' || worldKey === 'sanctuary' || isWorldFinale) {
        const rayCount = 8;
        const rot = reducedMotion ? 0 : t * 0.35;
        if (typeof ctx.save === 'function') ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = worldKey === 'caatinga' ? '#fbbf24' : theme.borderPrimary;
        for (let r = 0; r < rayCount; r++) {
          const ang = rot + (r / rayCount) * Math.PI * 2;
          for (let d = 28; d < 126; d += 6) {
            const rx = R(160 + Math.cos(ang) * d);
            const ry = R(84 + Math.sin(ang) * d * 0.62);
            if (rx >= 0 && rx < W && ry >= 20 && ry < H) {
              ctx.fillRect(rx - 1, ry - 1, 3, 2);
            }
          }
        }
        if (typeof ctx.restore === 'function') ctx.restore();
      }

      // 3. Entrada animada do card (slide + overshoot suave; instantânea em reducedMotion)
      const bw = 248, bh = 122;
      const bx = 36;
      const targetBy = 24;
      let offsetY = 0;
      if (!reducedMotion && phaseTime < 0.46) {
        const u = clamp((phaseTime - 0.06) / 0.40, 0, 1);
        const eased = u <= 0 ? 0 : easeOutBack(u);
        offsetY = R((1 - eased) * 32);
      }
      const by = targetBy + offsetY;

      // Partículas temáticas do bioma atrás/em volta do card
      drawBiomeAmbientParticles(ctx, bx, by, bw, bh, worldKey, t, reducedMotion);

      // Moldura temática exclusiva do bioma
      drawThemedCompletionFrame(ctx, bx, by, bw, bh, worldKey, t, phaseTime, reducedMotion);

      // 4. Textos de cabeçalho e celebração
      const title = opts.title || 'Fase Concluída!';
      const line1 = opts.line1 || '';
      const line2 = opts.line2 || '';

      drawPixelTextCentered(ctx, title, bx + bw / 2, by + 9, theme.titleColor, '#000000', bw - 22, 9);
      if (line2) {
        drawPixelTextCentered(ctx, line1, bx + bw / 2, by + 26, theme.line1Color, '#000000', bw - 22, 9);
        drawPixelTextCentered(ctx, line2, bx + bw / 2, by + 38, theme.line2Color, '#000000', bw - 22, 9);
      } else if (line1) {
        drawPixelTextCentered(ctx, line1, bx + bw / 2, by + 30, theme.line1Color, '#000000', bw - 22, 10);
      }

      // 5. Três estrelas grandes de 5 pontas esculpidas em arco triunfal com entrada sequencial
      const starPositions = [
        { cx: bx + bw / 2 - 38, cy: by + 68, isCenter: false },
        { cx: bx + bw / 2,      cy: by + 61, isCenter: true  },
        { cx: bx + bw / 2 + 38, cy: by + 68, isCenter: false }
      ];
      for (let i = 0; i < 3; i++) {
        const sp = starPositions[i];
        const delay = reducedMotion ? 0 : this.STAR_DELAYS[i];
        const age = phaseTime - delay;
        drawSculptedStar(ctx, sp.cx, sp.cy, sp.isCenter, age, t, i, reducedMotion, theme.starAccent);
      }

      // 6. Botão temático do bioma ("Continuar >" / "Ir à [Próximo Mundo] >")
      const baseBtn = opts.buttonRect || this.DEFAULT_BTN_RECT;
      const btnRect = {
        x: baseBtn.x,
        y: baseBtn.y + offsetY,
        w: baseBtn.w,
        h: baseBtn.h
      };
      drawBiomeActionButton(ctx, btnRect, opts.buttonLabel || 'Continuar >', worldKey, t, reducedMotion);
      this.announceCompletion(opts);
    }
  };

  const TruePixelEngine = {
    W,
    H,
    SAFE_ZONES,
    SPRITE_FPS,
    SIM_HZ,
    BAYER,
    bay,
    mulberry,
    c32,
    mk,
    fromMap,
    silhouette,
    ensureSpriteModules,
    mirrorCanvas,
    bakeBufferToCanvas,
    P1,
    drawRing,
    drawStar,
    measurePixelText,
    wrapPixelLines,
    drawPixelChar,
    drawPixelText,
    drawPixelTextCentered,
    TextOverlay,
    RICH_COLOR_MAP,
    parseRichTokens,
    wrapJustifiedLines,
    drawJustifiedPixelText,
    drawParchmentBox,
    drawGhostHandHint,
    drawFase1DragGuide,
    drawTimeRewindEffect,
    drawDeadEndAlert,
    isMobileOrTouch,
    drawVirtualTouchButton,
    SpriteBank,
    ActorAnimator,
    IrisTransition,
    DialogueBox,
    TutorialModal,
    GameHUD,
    VictoryChoreography,
    StandardTutorialCards,
    playerProfile,
    getPlayerName,
    resolvePlayerText,
    setPlayerProfile,
    CrystalSettings,
    CrystalNarrator,
    CanvasA11y,
    WORLD_CATALOG,
    getWorldMeta
  };

  CrystalSettings.load();

  if (typeof global.addEventListener === 'function' && !global._crystalGodModeKeyBound) {
    global._crystalGodModeKeyBound = true;
    global.addEventListener('keydown', (e) => {
      if (!e || e.repeat) return;
      const isCtrlShiftG = e.ctrlKey && e.shiftKey && (e.key === 'G' || e.key === 'g' || e.code === 'KeyG');
      const isF9 = e.key === 'F9' || e.code === 'F9';
      if (isCtrlShiftG || isF9) {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        GameHUD.toggleGodMode();
      }
    });
  }

  global.CrystalSettings = CrystalSettings;
  global.CrystalNarrator = CrystalNarrator;
  global.CanvasA11y = CanvasA11y;
  global.CrystalWorldCatalog = WORLD_CATALOG;
  global.TruePixelEngine = TruePixelEngine;
})(typeof window !== 'undefined' ? window : globalThis);
