'use strict';
/**
 * Matrizes de sprites ASCII de interface, ícones do HUD, cursor, notas musicais, estrelas e gemas do menu.
 */
(function (global) {
  const S = global.TruePixelSprites || (global.TruePixelSprites = {});

  const NOTE_SINGLE_ROWS = [
    '..ooo.',
    '..oCBo',
    '..oCo.',
    '..oCo.',
    'oooCo.',
    'oWCCo.',
    'oCCoo.',
    '.ooo..'
  ];
  const NOTE_SINGLE_PALETTE = { o: '#140d2e', W: '#ffffff', C: '#9ef0ff', B: '#3fc6f0' };

  const NOTE_DOUBLE_ROWS = [
    '..oooooo.',
    '..oMMMMBo',
    '..oMo..oM',
    '..oMo..oM',
    'oooMo.ooM',
    'oWMMo.oWM',
    'oMMoo.oMM',
    '.ooo...oo'
  ];
  const NOTE_DOUBLE_PALETTE = { o: '#140d2e', W: '#ffffff', M: '#ffc6f2', B: '#ff72e0' };

  const Q_TUT_ROWS = [
    '......o......',
    '.....oWo.....',
    '....oLWLo....',
    '...oLLWMLo...',
    '..oLLWLMMDo..',
    '.oLLWWLMMMDo.',
    '.oLLLWLMMMDo.',
    '.oLLLWLMMMDo.',
    '.oLLLWLMMMDo.',
    '.oLLLWLMMMDo.',
    '.oLLLLMDDDDo.',
    '..oLLLMDDDo..',
    '...oLLMDDo...',
    '....oLMDo....',
    '.....ooo.....'
  ];

  const GHOST_HAND_OPEN_ROWS = [
    '..oo.......',
    '.oWLo......',
    '.oLMo.oo...',
    '.oLMooLLo..',
    '..oLLLMMo..',
    'ooLLLLMMDo.',
    'oWLLLMMMMo.',
    'oLLLMMMMDo.',
    '.oLLMMMMDo.',
    '..oMMMMDo..',
    '...oMDDo...',
    '....ooo....'
  ];

  const GHOST_HAND_PRESS_ROWS = [
    '...........',
    '..oo.......',
    '.oWLo.oo...',
    '.oLMooLLo..',
    '.oLLLMMMo..',
    '.oWLLLMMDo.',
    '.oLLLMMMMo.',
    '..oLLMMMDo.',
    '...oMMMDo..',
    '...oMMDo...',
    '....ooo....',
    '...........'
  ];
  const GHOST_HAND_PALETTE = { o: '#3b0764', W: '#ffffff', L: '#f3e8ff', M: '#c084fc', D: '#a855f7' };

  const PIXEL_CURSOR_ROWS = [
    'oo.......',
    'oWo......',
    'oWWo.....',
    'oWLWo....',
    'oWLLWo...',
    'oWLLLWo..',
    'oWLLLLWo.',
    'oWLLoooo.',
    'oWLoWo...',
    'oWo.oWo..',
    '.o...oo..'
  ];
  const PIXEL_CURSOR_PALETTE = { o: '#140d2e', W: '#ffffff', L: '#e2d4f7' };

  const RESTART_ICON_ROWS = [
    '..ooGGGoo.',
    '.oGWWWWGo.',
    'oGWooooYWo',
    'oWo..oYYYo',
    'oWo...oYYo',
    'oWo......o',
    'oGWo....o.',
    '.oGWWWWGo.',
    '..ooGGGoo.',
    '..........'
  ];
  const RESTART_ICON_PALETTE = { o: '#1f1410', G: '#a8d8e6', W: '#ffffff', Y: '#f2cc6b' };

  const HOME_ICON_ROWS = [
    '.....o.....',
    '....oYo....',
    '...oYYYo...',
    '..oYYRYYo..',
    '.oYRWWWRYo.',
    'oYoWWWWWoYo',
    '.ooWWdWWoo.',
    '..oWWdWWo..',
    '..oWWdWWo..',
    '..ooooooo..'
  ];
  const HOME_ICON_PALETTE = { o: '#14111c', Y: '#ffe887', R: '#f2cc6b', W: '#e8f8ff', d: '#4f78c4' };

  const GUIDE_BOOK_ICON_ROWS = [
    '.oo...oo.',
    'oWWo.oWWo',
    'oWLWoWLWo',
    'oWWWVWWWo',
    'oWLWoWLWo',
    'oWWWVWWWo',
    'oGoWoWoGo',
    '.ooGGGoo.',
    '...ooo...'
  ];
  const GUIDE_BOOK_ICON_PALETTE = { o: '#1a1126', W: '#fff8dc', L: '#b8945a', V: '#9c6f2c', G: '#f2c14e' };

  const SETTINGS_GEAR_ICON_ROWS = [
    '....ooo....',
    '.oo.oHo.oo.',
    'oHMoHMHoMHo',
    '.oMMWWWMMo.',
    'ooMWoooWMoo',
    'oHMo...oMHo',
    'ooMWoooWMoo',
    '.oMMWWWMMo.',
    'oMDoDMDoDMo',
    '.oo.oDo.oo.',
    '....ooo....'
  ];
  const SETTINGS_GEAR_ICON_PALETTE = { o: '#120d21', H: '#e0f7ff', W: '#b8ecff', M: '#7cc6e8', D: '#4c88b0' };

  const SIDE_STAR_MAP = [
    '.........O.........',
    '........OLO........',
    '.......OLWLO.......',
    '.......OLWMO.......',
    '......OLLWMLO......',
    '......OLLWMMO......',
    'OOOOOOLLLWMMMOOOOOO',
    '.OLLLLWWLMMMMMMMLO.',
    '..OLLWWLMMMMMMMMO..',
    '...OLLWLMMMMMMDO...',
    '....OLLMMMMMMDO....',
    '....OLMMMMMMMDO....',
    '...OLMMMMOMMMMDO...',
    '...OLMMDO.ODMMDO...',
    '..OLMMDO...ODMMDO..',
    '..OLMDO.....ODMDO..',
    '.OLMDO.......ODMDO.',
    '.OODO.........ODDO.',
    '.OO.............OO.'
  ];

  const CENTER_STAR_MAP = [
    '...........O...........',
    '..........OLO..........',
    '.........OLWLO.........',
    '.........OLWMO.........',
    '........OLLWMLO........',
    '........OLLWMMO........',
    '.......OLLLWMMMO.......',
    'OOOOOOOLLLWMMMMMOOOOOOO',
    '.OLLLLLWWLMMMMMMMMMMMO.',
    '..OLLLWWLMMMMMMMMMMDO..',
    '...OLLWWLMMMMMMMMMDO...',
    '....OLLWLMMMMMMMMDO....',
    '.....OLLMMMMMMMMDO.....',
    '.....OLMMMMMMMMMDO.....',
    '....OLMMMMMOMMMMMDO....',
    '....OLMMMMO.OMMMMDO....',
    '...OLMMMDO...ODMMMDO...',
    '...OLMMDO.....ODMMDO...',
    '..OLMMDO.......ODMMDO..',
    '..OLMDO.........ODMDO..',
    '.OLMDO...........ODMDO.',
    '.OODO.............ODDO.',
    '.OO.................OO.'
  ];

  const MENU_HI_GEM_PAL = {
    o: '#3b1d08', d: '#8c4e12', G: '#d6861e', g: '#f5b838', H: '#fff2a6', W: '#ffffff',
    s: '#072413', e: '#0d4a26', E: '#168742', m: '#28cf68', L: '#74f79d', M: '#d8ffe6', y: '#ffd23f', Y: '#fff59e',
    u: '#072042', b: '#0c4e82', B: '#127db3', t: '#19c2db', C: '#5cf7ff', A: '#ccffff', p: '#f2b8ff',
    n: '#3b0b07', r: '#80190c', R: '#c72e12', O: '#f56216', a: '#ffa624', f: '#ffe45e', c: '#fff8cc', i: '#ff6ec7', v: '#78faff'
  };

  const MENU_EMERALD_HI_ROWS = [
    '...........dd............',
    '..........dEedd..........',
    '........ddEMMLed.........',
    '.......dEEEMMLeed........',
    '......dEEEELWmeeed.......',
    '.....dEEEggLLmGGeed......',
    '....dEEEEgggHgGGeeed.....',
    '...dEEEELLLgHgmmmeeeo....',
    '...dLLLLLLLegsmmmmmmo....',
    '..dLLLLLLLLegsmmmmmmmo...',
    '..dLLLLLLLeHLgsmmmmmmmo..',
    '.dLLLLLLLeHMLLdsmmmmmmo..',
    '.dLLLLLLLeHMLLdsmmmmmmmo.',
    '.dMMLLLLeHMLmmmdsmmmmmmo.',
    'dMMMLLLLeHLLHmmdsmmmmmmo.',
    'dMMMLLLeHLLHWHmmdsmmmmmo.',
    'dggMLLeHLLLHWgmmmdsmmmGo.',
    'dggggmegEmHYYygEEdsEGGGo.',
    'dLLLggegEmmgygEEEdsGGmmmo',
    'dLLLmmgegmmdydEEdsGEEmmmo',
    'dmmmmmmmsgmmdEEdsEEEEEEEo',
    'dmmmmmmmsdmmEEEdsEEEEEEo.',
    'dmmmmmmmmsdmeedsEEEEEEEo.',
    'dEEEEEEEEsdmeedseeeeeeeo.',
    'dEEEEEEEEEsdedseeeeeeeeo.',
    '.dEEEEEEEEEsdseeeeeeeeo..',
    '.oEEEEEEEEEsdseeeeeeeeo..',
    '..oEEEEggggHHHGGGGeeeeo..',
    '..oEEEEEEggHHHGGeeeeeo...',
    '...oEEEEggLLLmmddeeeo....',
    '...ooEEEggLLWmmddeeeo....',
    '.....oEEggLLLmmddeeo.....',
    '......ooggLLLmmddoo......',
    '........ogLLLmmoo........',
    '.........ooLLmo..........',
    '...........ooo...........'
  ];

  const MENU_PARAIBA_HI_ROWS = [
    '...........GG..........',
    '..........GBBGG........',
    '..........GWWBBGG......',
    '........GGWWWBBBBGG....',
    '.......GtAAAWWBBBBBGG..',
    '......GtCCCCtttBBBBBBu.',
    '....GGtgggHHHGGGBBBBBu.',
    '...GCCCCgggGGGGttttttu.',
    '...GCCCggCCCCCGGtttttu.',
    '...GCCggWCCBCCCGGttttu.',
    '..GCCCggWtAAABCGGttttu.',
    '..GCCCgWWAAAAACCGttttu.',
    '.GCCCCCWAAAAAAtCtttttu.',
    '.GAAAACWAAWWAttCtCCCCu.',
    'GAAAAACtAAWWAttBCCWCu..',
    'GAAAAACAAWWWAAttCCWCu..',
    'GAAAAACAAAAAAAttBCCCCu.',
    'GAAWWACAAAAAAAttBCCCCCu',
    'GAAApACACCppptttBCCCCCu',
    'GAAAAACCCCpppppBBCCCCCu',
    'GBBBBBBCCCCCCppBbbbbbuu',
    'GBBBBggCCCCCCpBBGGbbu..',
    '.GBBBggBCCCCCBBbGGbbu..',
    '.GBBBBggCCCBBBBGGbbbbu.',
    '..uBBBBgggCBBGGGbbbbbu.',
    '...uBBBgggHHHGGGbbbbu..',
    '....uBBBggHHHGGbbbbbu..',
    '.....uBBBApppAbbbbbu...',
    '......uBBApppAbbbbbu...',
    '.......uBCCCBBbbbbu....',
    '........uCCCBBbbbu.....',
    '.........uCCBBbuu......',
    '..........uCBBu........',
    '..........uuuu.........'
  ];

  const MENU_OPAL_HI_ROWS = [
    '...........OOOR............',
    '............OO.............',
    '............OO.............',
    '............OO.............',
    '............OWR............',
    '...........OfccR...........',
    '.........ddffccfd..........',
    '........dOOffccfRd.........',
    '.......dOOOffccfRRdd.......',
    '.....ddRRRaafffaaRRRd......',
    '....dRRRRRaafWfaaRRRRr.....',
    '...daaaaaaaaaOOOOOOOOOr....',
    '...daaaaaaaaHHgOOOOOOOOr...',
    '...daaaaaaGGHHgddOOOOOOr...',
    '..daaaaaaGGaaaaaddOOOOOOr..',
    '.daaaaaaHHaaaaaaaggOOOOOOr.',
    '.daaaaaGHaaaacaaRRgdOOOOOr.',
    'daaaaaaGGaacccccRRddOOOOOr.',
    'daaaaaaGaavccWcfRRRdOOOOOr.',
    'daaaffaHaaccWWWffRRgOaaOOOr',
    'dfffffOHaacWWWWWcRRgRaaaaar',
    'dfffffOgaaccWWWffRRgRaaaaar',
    'dffOOOOGaaOffWffvRRdRRRRaar',
    'dOOOOOOGGOOffcffRRddRRRRRRr',
    'dOOOOOOGgOOiOcORRRgdRRRRRRr',
    'dOOOOOOOggOOOOORRggRRRRRRRr',
    'dOOOOOOOOGGOOOORddRRRRRRRr.',
    '.dOOOOOOOOGGgggddRRRRRRRRr.',
    '.dOOOOOOOOOOgggRRRRRRRRRRr.',
    '.rRRRRRRRggHHHHHGGrrrrrrr..',
    '..rRRRRRRRRHHHHHrrrrrrrr...',
    '...rRRRRRROOfffOOrrrrrrr...',
    '....rRRRRROOfcfOOrrrrrr....',
    '.....rrRRROOfffOOrrrrr.....',
    '.......rRRRaaaRRrrrr.......',
    '........rrRaaaRRrr.........',
    '..........raaaRrr..........',
    '...........raar............',
    '............rrr............'
  ];

  Object.assign(S, {
    NOTE_SINGLE_ROWS,
    NOTE_SINGLE_PALETTE,
    NOTE_DOUBLE_ROWS,
    NOTE_DOUBLE_PALETTE,
    Q_TUT_ROWS,
    GHOST_HAND_OPEN_ROWS,
    GHOST_HAND_PRESS_ROWS,
    GHOST_HAND_PALETTE,
    PIXEL_CURSOR_ROWS,
    PIXEL_CURSOR_PALETTE,
    RESTART_ICON_ROWS,
    RESTART_ICON_PALETTE,
    HOME_ICON_ROWS,
    HOME_ICON_PALETTE,
    GUIDE_BOOK_ICON_ROWS,
    GUIDE_BOOK_ICON_PALETTE,
    SETTINGS_GEAR_ICON_ROWS,
    SETTINGS_GEAR_ICON_PALETTE,
    SIDE_STAR_MAP,
    CENTER_STAR_MAP,
    MENU_HI_GEM_PAL,
    MENU_EMERALD_HI_ROWS,
    MENU_PARAIBA_HI_ROWS,
    MENU_OPAL_HI_ROWS
  });
})(typeof window !== 'undefined' ? window : globalThis);
