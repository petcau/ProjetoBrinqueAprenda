'use strict';
/**
 * Paletas de gemas, fragmentos ASCII, arcos de orbes, formas e paletas dos biomas (Caverna, Floresta, Rio, Caatinga, Porta Ancestral).
 */
(function (global) {
  const S = global.TruePixelSprites || (global.TruePixelSprites = {});

  const CAVE_GEM_PALETTES = {
    white_pure: {
      W: '#ffffff', H: '#e3f4f7', L: '#a8d8e6', M: '#6caac4', D: '#437794', K: '#294c66'
    },
    white_shadow: {
      W: '#d8f3fa', H: '#9ad0e3', L: '#5b9bb8', M: '#386c8a', D: '#1f425c', K: '#2a123d'
    },
    rose_pure: {
      W: '#fff2f5', H: '#f7cad8', L: '#e396b1', M: '#bf6588', D: '#8c3f60', K: '#59223b'
    },
    rose_shadow: {
      W: '#ffe0eb', H: '#eba0bc', L: '#c45e86', M: '#8f355b', D: '#591936', K: '#2d0b2e'
    },
    opal_pure: {
      W: '#fff6cc', H: '#f7c97e', L: '#e68a49', M: '#c45131', D: '#8c2d1f', K: '#541812'
    },
    opal_shadow: {
      W: '#ffe8b8', H: '#e89e54', L: '#c45e28', M: '#8c3314', D: '#54180b', K: '#2b0924'
    },
    flash: {
      W: '#ffffff', H: '#ffffff', L: '#ffffff', M: '#ffffff', D: '#e8f6ff', K: '#b8ecff'
    }
  };

  const WORLD_GEM_PALETTES = {
    white_pure: {
      W: '#ffffff', H: '#e3f4f7', L: '#a8d8e6', M: '#6caac4', D: '#437794', K: '#294c66'
    },
    white_shadow: {
      W: '#d8f3fa', H: '#9ad0e3', L: '#5b9bb8', M: '#386c8a', D: '#1f425c', K: '#2a123d'
    },
    rose_pure: {
      W: '#fff2f5', H: '#f7cad8', L: '#e396b1', M: '#bf6588', D: '#8c3f60', K: '#59223b'
    },
    rose_shadow: {
      W: '#ffe0eb', H: '#eba0bc', L: '#c45e86', M: '#8f355b', D: '#591936', K: '#2d0b2e'
    },
    opal_pure: {
      W: '#fff6cc', H: '#f7c97e', L: '#e68a49', M: '#c45131', D: '#8c2d1f', K: '#541812'
    },
    opal_shadow: {
      W: '#ffe8b8', H: '#e89e54', L: '#c45e28', M: '#8c3314', D: '#54180b', K: '#2b0924'
    },
    citrine_pure: {
      W: '#fffbe0', H: '#f7df86', L: '#e6b84c', M: '#c48a2b', D: '#8c5a18', K: '#54320b'
    },
    citrine_shadow: {
      W: '#fff3ba', H: '#e6c34c', L: '#bf9024', M: '#875e12', D: '#523408', K: '#291230'
    },
    aqua_pure: {
      W: '#edffff', H: '#b8f5f2', L: '#6bd4db', M: '#3ca1b0', D: '#236c7a', K: '#133f4a'
    },
    aqua_shadow: {
      W: '#c9faf7', H: '#6cd4d0', L: '#399ca1', M: '#1f6970', D: '#103e45', K: '#221038'
    },
    emerald_core: {
      W: '#ecffea', H: '#b2f09e', L: '#7ec456', M: '#4b943b', D: '#2c6324', K: '#183b14'
    },
    emerald_pure: {
      W: '#ecffea', H: '#b2f09e', L: '#7ec456', M: '#4b943b', D: '#2c6324', K: '#183b14'
    },
    shadow_bomb: {
      W: '#6d2e82', H: '#451859', L: '#2c0c3b', M: '#1e0529', D: '#12021c', K: '#0a0010'
    }
  };

  const SHARD_ROWS = [
    ['..W..', '.LWM.', 'LLMMD', '.MDD.', '..D..'],
    ['.LW..', 'LLMMD', '.MDDD', '..D..'],
    ['.LW.', 'WMMD', 'MDDD', '.DD.'],
    ['..WW.', '.LMMM', 'DDDD.']
  ];

  const SHARD_PALETTES = {
    pure:    { W: '#ffffff', L: '#dff4ff', M: '#6caac4', D: '#437794' },
    rose:    { W: '#ffffff', L: '#f7cad8', M: '#bf6588', D: '#8c3f60' },
    opal:    { W: '#fff6cc', L: '#e68a49', M: '#c45131', D: '#8c2d1f' },
    citrine: { W: '#fffbe0', L: '#f7df86', M: '#c48a2b', D: '#8c5a18' },
    aqua:    { W: '#edffff', L: '#6bd4db', M: '#3ca1b0', D: '#236c7a' },
    emerald: { W: '#ecffea', L: '#8ed46a', M: '#4b943b', D: '#2c6324' },
    shadow:  { W: '#b8a6d9', L: '#5e4d82', M: '#413361', D: '#2a1f42' },
    rock:    { W: '#6e635f', L: '#524846', M: '#3b3332', D: '#262020' }
  };

  const EXTERNAL_ORB_ARCS_CAVE = {
    1: [[0, -14.5]],
    2: [[-4.5, -14], [4.5, -14]],
    3: [[-7.5, -12.5], [0, -15], [7.5, -12.5]],
    4: [[-9.5, -11], [-3.5, -14.5], [3.5, -14.5], [9.5, -11]],
    5: [[-11, -9.5], [-6, -13.5], [0, -15.5], [6, -13.5], [11, -9.5]],
    6: [[-12, -8.5], [-7.5, -12.5], [-2.5, -15], [2.5, -15], [7.5, -12.5], [12, -8.5]]
  };

  const EXTERNAL_ORB_ARCS_WORLDS = {
    1: [[0, -14.5]],
    2: [[-4.5, -14], [4.5, -14]],
    3: [[-7.5, -12.5], [0, -15], [7.5, -12.5]],
    4: [[-9.5, -11], [-3.5, -14.5], [3.5, -14.5], [9.5, -11]],
    5: [[-11, -9.5], [-6, -13.5], [0, -15.5], [6, -13.5], [11, -9.5]],
    6: [[-12, -8.5], [-7.5, -12.5], [-2.5, -15], [2.5, -15], [7.5, -12.5], [12, -8.5]],
    7: [
      [-11.5, -10.5], [-4, -13.5], [4, -13.5], [11.5, -10.5],
      [-7.5, -19.5], [0, -21], [7.5, -19.5]
    ],
    8: [
      [-11.5, -10.5], [-4, -13.5], [4, -13.5], [11.5, -10.5],
      [-11.5, -18], [-4, -21], [4, -21], [11.5, -18]
    ],
    9: [
      [-14, -9.5], [-7, -12.5], [0, -14], [7, -12.5], [14, -9.5],
      [-10.5, -18.5], [-3.5, -21], [3.5, -21], [10.5, -18.5]
    ],
    10: [
      [-14, -9.5], [-7, -12.5], [0, -14], [7, -12.5], [14, -9.5],
      [-14, -17], [-7, -20], [0, -21.5], [7, -20], [14, -17]
    ],
    11: [
      [-17.5, -9], [-10.5, -12], [-3.5, -14], [3.5, -14], [10.5, -12], [17.5, -9],
      [-14, -18], [-7, -20.5], [0, -21.5], [7, -20.5], [14, -18]
    ],
    12: [
      [-17.5, -9], [-10.5, -12], [-3.5, -14], [3.5, -14], [10.5, -12], [17.5, -9],
      [-17.5, -16.5], [-10.5, -19.5], [-3.5, -21.5], [3.5, -21.5], [10.5, -19.5], [17.5, -16.5]
    ]
  };

  const SHAPE_COLOR_MAP = {
    white:   { hi: '#ffffff', mid: '#e2e8f0', lo: '#64748b', rim: '#1e293b' },
    rose:    { hi: '#ffe4ef', mid: '#ff6ba8', lo: '#b82562', rim: '#4a0d26' },
    opal:    { hi: '#fff0b8', mid: '#ff7b24', lo: '#b83209', rim: '#4a1204' },
    citrine: { hi: '#fffbd1', mid: '#ffd426', lo: '#b87d00', rim: '#422c00' },
    aqua:    { hi: '#d9fffb', mid: '#1ad1c2', lo: '#0d7a73', rim: '#06373a' },
    emerald: { hi: '#e3ffe8', mid: '#38d968', lo: '#197a38', rim: '#0a3618' },
    shadow:  { hi: '#e2d4f7', mid: '#6e5794', lo: '#392a54', rim: '#171026' }
  };

  const SHAPE_BANNERS = {
    circle:    'CÍRCULO!',
    square:    'QUADRADO!',
    rectangle: 'RETÂNGULO!',
    triangle:  'TRIÂNGULO!',
    trapezoid: 'TRAPÉZIO!',
    rhombus:   'LOSANGO!',
    pentagon:  'PENTÁGONO!',
    hexagon:   'HEXÁGONO!'
  };

  const BIOME_PALETTES = {
    forest: {
      seed: 3102,
      dark: {
        sky: ['#18241e', '#22332a', '#2e4537', '#3f5e4a'],
        canopy: ['#111f15', '#1a301f', '#26452c', '#36613b'],
        far: '#142119', mid: '#0f1a13', midHi: '#243b2c',
        bark: ['#1a120d', '#2b1e16', '#3d2c20'],
        soil: ['#140e0b', '#211712', '#2e2019', '#3d2b22'],
        root: ['#17100c', '#2b1d15', '#422e21'],
        moss: ['#1d3b1d', '#2b5429', '#3e7337', '#58944c'],
        vine: ['#1a361a', '#2b5429', '#477d3f'],
        bloom: '#a6d97e',
        cA: '#3d7a47', cHi: '#a8e6b0', cLo: '#214728'
      },
      cinematic: {
        sky: ['#06100a', '#0b1c12', '#112b1b', '#193d27'],
        canopy: ['#040a06', '#09140c', '#0f2114', '#18331f'],
        far: '#08140d', mid: '#050d08', midHi: '#142e1d',
        bark: ['#0a0705', '#140e0a', '#211710'],
        soil: ['#080504', '#120c09', '#1c130e', '#261a14'],
        root: ['#0a0705', '#17100c', '#261b14'],
        moss: ['#102611', '#1b3d1c', '#285729', '#39783a'],
        vine: ['#0e2110', '#18381a', '#2a572c'],
        bloom: '#68c958',
        cA: '#68c958', cHi: '#ffffff', cLo: '#275920'
      },
      lit: {
        sky: ['#2c5942', '#47825a', '#76b379', '#bee3ab'],
        canopy: ['#183d20', '#265c2e', '#3a823e', '#61b357'],
        far: '#234a34', mid: '#193826', midHi: '#3d704d',
        bark: ['#241710', '#3d281c', '#573b29'],
        soil: ['#1f140f', '#33221a', '#4a3226', '#614233'],
        root: ['#241710', '#422b1e', '#634330'],
        moss: ['#2a6627', '#439638', '#6ec24c', '#a3e870'],
        vine: ['#265923', '#3e8735', '#68bd51'],
        bloom: '#ffe37a',
        cA: '#68cf57', cHi: '#f2ffeb', cLo: '#2d6e26'
      }
    },
    river: {
      seed: 4203,
      dark: {
        sky: ['#172536', '#22364d', '#2f4966', '#426485'],
        far: '#142030', mid: '#0e1826', midHi: '#23364f',
        fallCol: '#39526b', fallHi: '#628aa3',
        bank: ['#161c1f', '#222b30', '#303c42', '#425259'],
        pebble: ['#18222b', '#283847', '#3c5163', '#5a768c'],
        water: ['#0f2536', '#183b54', '#245473', '#387696'],
        moss: ['#193d3b', '#245753', '#34736c', '#4b948a'],
        reed: ['#16332c', '#234f44', '#397362'],
        cA: '#3d8799', cHi: '#a8eef5', cLo: '#1f4c59'
      },
      cinematic: {
        sky: ['#060e18', '#0b1829', '#11243d', '#193554'],
        far: '#08111f', mid: '#050b14', midHi: '#152a45',
        fallCol: '#1f4e5c', fallHi: '#57d1de',
        bank: ['#080c10', '#11171f', '#1a232e', '#263342'],
        pebble: ['#0b1017', '#16202b', '#243342', '#384e63'],
        water: ['#071624', '#0d263b', '#153a57', '#215478'],
        moss: ['#0e292c', '#164044', '#225b61', '#317d85'],
        reed: ['#0b2121', '#143837', '#215754'],
        cA: '#57d1de', cHi: '#ffffff', cLo: '#215963'
      },
      lit: {
        sky: ['#30749c', '#509ec4', '#80cde8', '#cff2fc'],
        far: '#285e7d', mid: '#1d4761', midHi: '#4283a6',
        fallCol: '#8cebf5', fallHi: '#ffffff',
        bank: ['#1f3038', '#2f4752', '#446573', '#608999'],
        pebble: ['#1f2d38', '#334859', '#506c82', '#7ca0ba'],
        water: ['#124f73', '#1c729e', '#2c9cc4', '#5bd1eb'],
        moss: ['#1f6351', '#319479', '#54c4a2', '#8fedca'],
        reed: ['#1e573e', '#32825a', '#59b37f'],
        cA: '#54d2e0', cHi: '#ebffff', cLo: '#256c78'
      }
    },
    caatinga: {
      seed: 5304,
      dark: {
        sky: ['#3d251b', '#573424', '#75462f', '#995e3d'],
        sunCore: '#ffd280', sunHalo: '#b87240',
        far: '#331d16', mid: '#241410', midHi: '#4f2f23',
        soil: ['#2e1b13', '#472a1c', '#633c27', '#805034'],
        crack: '#1c0f0a',
        rock: ['#291812', '#42271d', '#613a2b', '#82513d'],
        cactus: ['#2b331d', '#3e4a29', '#59693a'],
        flower: '#e68a49',
        moss: ['#4a4021', '#695a2d', '#87743b', '#a8914a'],
        cA: '#9e5031', cHi: '#ffd7b8', cLo: '#542414'
      },
      cinematic: {
        sky: ['#140908', '#24100d', '#381914', '#52251c'],
        sunCore: '#ffb35c', sunHalo: '#7a3b1e',
        far: '#1a0c0a', mid: '#0f0706', midHi: '#331a14',
        soil: ['#170c08', '#26150e', '#382016', '#4d2c1e'],
        crack: '#0b0503',
        rock: ['#140b08', '#24140e', '#382017', '#4f2e22'],
        cactus: ['#162111', '#223319', '#324a24'],
        flower: '#ff9100',
        moss: ['#262111', '#3b331a', '#544825', '#706032'],
        cA: '#e6783e', cHi: '#ffffff', cLo: '#662812'
      },
      lit: {
        sky: ['#9e4f28', '#c97434', '#eba449', '#ffe18c'],
        sunCore: '#fff9d6', sunHalo: '#ffd066',
        far: '#7d3f24', mid: '#5c2c1a', midHi: '#ab5e36',
        soil: ['#5c2f1b', '#804427', '#a65d33', '#cc7a45'],
        crack: '#36190e',
        rock: ['#4a2518', '#6e3a25', '#965438', '#bf724d'],
        cactus: ['#2c5920', '#448230', '#6db84b'],
        flower: '#fff5b8',
        moss: ['#456e26', '#679938', '#93c754', '#c2eb7a'],
        cA: '#f0803c', cHi: '#fff8db', cLo: '#823415'
      }
    },
    sanctuary: {
      seed: 6405,
      dark: {
        sky: ['#0f1633', '#16214a', '#203066', '#2e4385'],
        far: '#0c1229', mid: '#080c1f', midHi: '#1c2b59',
        rock: ['#0d1229', '#161f42', '#213063', '#31468a'],
        moss: ['#1c3c59', '#295780', '#3a79ad', '#56a1d9'],
        cA: '#5eb8cf', cHi: '#e6fcff', cLo: '#2b5d6e'
      },
      cinematic: {
        sky: ['#070a1a', '#0c122b', '#121b40', '#1a2759'],
        far: '#090e21', mid: '#050814', midHi: '#17234d',
        rock: ['#090c1c', '#101633', '#19234d', '#24336b'],
        moss: ['#132b3d', '#1d4059', '#2b5d80', '#3d80ad'],
        cA: '#6ad8eb', cHi: '#ffffff', cLo: '#296373'
      },
      lit: {
        sky: ['#1e336b', '#2f4e94', '#4a72bd', '#7ca7e8'],
        far: '#182a59', mid: '#111e42', midHi: '#34559c',
        rock: ['#141d42', '#1f2e66', '#2e448f', '#4260bd'],
        moss: ['#295a8f', '#3d81bd', '#5caee0', '#9ee6ff'],
        cA: '#70deed', cHi: '#ffffff', cLo: '#327282'
      }
    }
  };

  Object.assign(S, {
    CAVE_GEM_PALETTES,
    WORLD_GEM_PALETTES,
    SHARD_ROWS,
    SHARD_PALETTES,
    EXTERNAL_ORB_ARCS_CAVE,
    EXTERNAL_ORB_ARCS_WORLDS,
    SHAPE_COLOR_MAP,
    SHAPE_BANNERS,
    BIOME_PALETTES
  });
})(typeof window !== 'undefined' ? window : globalThis);
