(() => {
  'use strict';

  const tile = 32;
  const reefCols = 224;
  const cols = 282;
  const rows = 110;
  const width = cols * tile;
  const height = rows * tile;
  const spawn = { x: 386, y: -9 };
  const floor = [
    [0, 248], [140, 370], [300, 420], [490, 442], [700, 487], [850, 516],
    [970, 390], [1080, 465], [1210, 628], [1370, 590], [1550, 760],
    [1700, 725], [1840, 877], [2050, 787], [2200, 650], [2340, 737],
    [2470, 805], [2580, 1050], [2700, 900], [2820, 1260], [2950, 1710],
    [3090, 1955], [3270, 2010], [3380, 1790], [3470, 1660],
    [3560, 1450], [3680, 1410], [3790, 1150], [3900, 780], [4160, 520],
    [4400, 690], [4670, 980], [4880, 1120], [5020, 1570], [5160, 2200],
    [5350, 2830], [5540, 3030], [5730, 2910], [5940, 2590], [6100, 2150],
    [6280, 1590], [6430, 1320], [6630, 1450], [6800, 1120], [6990, 920], [7168, 760],
    [7310, 1000], [7490, 1500], [7670, 2350], [7840, 3240], [8090, 3350],
    [8450, 3350], [8750, 3300], [9024, 2990],
  ];

  const wreck = {
    name: 'Старый затонувший корабль',
    hatchWidth: 160,
    entry: 8096,
    breach: [3008, 3136],
    ghostHome: { x: 8496, y: 2848 },
    decks: [
      { left: 7904, right: 8960, top: 2496, bottom: 2720, hatch: 8640, loot: [2, 3, 2, 3], guards: [1] },
      { left: 7968, right: 8896, top: 2720, bottom: 2944, hatch: 8096, loot: [2, 3, 3, 4], guards: [2, 3] },
      { left: 8032, right: 8832, top: 2944, bottom: 3200, loot: [3, 4, 3, 4], guards: [2, 3] },
    ],
  };
  function wreckDeck(x, y) {
    return wreck.decks.find(deck => x >= deck.left && x < deck.right && y >= deck.top && y < deck.bottom);
  }
  function inHatch(x, hatch) {
    return x >= hatch && x < hatch + wreck.hatchWidth;
  }

  const passages = [
    [94, [[1344, 526], [1350, 720], [1180, 860], [930, 860], [804, 940], [636, 1060]]],
    [76, [[640, 1040], [650, 1170], [852, 1290], [1050, 1290], [1235, 1155], [1400, 1100], [1530, 950], [1430, 812]]],
    [59, [[925, 870], [1024, 985], [960, 1130], [1050, 1280]]],
    [69, [[690, 1130], [510, 1070], [390, 1090]]],
    [104, [[1910, 798], [1920, 969], [2090, 1095], [2300, 1085], [2440, 995], [2580, 985]]],
    [69, [[2100, 1100], [2110, 1254], [1930, 1370], [1750, 1390], [1580, 1315], [1510, 1160], [1430, 1130]]],
    [86, [[2320, 1090], [2410, 1240], [2320, 1430], [2380, 1570], [2540, 1690], [2730, 1630], [2890, 1470], [2990, 1440]]],
    [64, [[1930, 1370], [2000, 1530], [1840, 1660], [1640, 1640]]],
    [72, [[2380, 1570], [2270, 1740], [2135, 1870], [1950, 1890], [1770, 2010], [1570, 2000]]],
    [67, [[2730, 1630], [2810, 1810], [2650, 1950], [2520, 1960], [2460, 2070], [2210, 2110], [2070, 2050], [1980, 1885]]],
    [61, [[3510, 1330], [3635, 1520], [3760, 1670], [3720, 1830], [3540, 1920], [3300, 1900]]],
    [75, [[3745, 1670], [3890, 1620], [3970, 1695], [3980, 1835]]],
    [84, [[4015, 1850], [4170, 1990], [4410, 2110], [4620, 2055], [4820, 2140], [5080, 2060], [5250, 2070]]],
    [75, [[4340, 655], [4380, 878], [4570, 1060], [4560, 1290], [4760, 1450], [4910, 1390], [5070, 1335]]],
    [66, [[4560, 1280], [4360, 1370], [4200, 1460], [4090, 1390]]],
    [79, [[4770, 1445], [4785, 1650], [4690, 1750], [4650, 2035]]],
    [90, [[5330, 2520], [5160, 2635], [5000, 2710], [4840, 2640], [4750, 2490], [4620, 2360], [4610, 2130]]],
    [79, [[5000, 2710], [5040, 2920], [4860, 3080], [4620, 3120], [4460, 3200]]],
    [85, [[5660, 2790], [5780, 2980], [5940, 3040], [6060, 3150], [6280, 3210]]],
    [84, [[5810, 2410], [6050, 2490], [6280, 2620], [6460, 2540], [6640, 2630], [6750, 2830]]],
    [73, [[6430, 2550], [6530, 2340], [6720, 2295], [6810, 2120], [6750, 1910], [6850, 1720], [6830, 1030]]],
    [70, [[6680, 2625], [6580, 2855], [6450, 2980], [6250, 3190]]],
    [74, [[6375, 1300], [6410, 1510], [6550, 1630], [6720, 1570], [6870, 1690]]],
  ];

  const rooms = [
    [637, 1085, 158, 128], [397, 1090, 106, 95], [855, 1270, 180, 112],
    [2080, 1115, 155, 126], [1740, 1390, 126, 111], [1640, 1630, 106, 112],
    [2545, 1645, 174, 150], [1920, 1875, 110, 95], [1550, 2000, 127, 105],
    [2220, 2080, 174, 123], [3965, 1825, 112, 112],
    [4440, 2110, 152, 114], [4220, 1445, 110, 115], [4750, 2500, 125, 110],
    [5000, 2720, 146, 140], [4455, 3195, 166, 126], [6050, 3130, 140, 116],
    [6340, 3210, 194, 155], [6290, 2610, 167, 120], [6770, 2820, 176, 132],
    [6550, 1640, 140, 100], [6740, 2275, 126, 116],
  ];

  const islands = [
    [890, 214, 146, 43], [1636, 480, 218, 72], [2178, 342, 145, 53],
    [2670, 625, 155, 57], [3160, 770, 270, 62], [3320, 1250, 182, 94],
    [3760, 400, 150, 78], [2936, 1030, 75, 94],
    [750, 1115, 42, 47], [2175, 1114, 33, 42],
    [4540, 385, 170, 66], [4810, 645, 217, 85], [5210, 990, 192, 93],
    [5535, 1330, 238, 115], [5700, 1820, 155, 78], [5485, 2190, 96, 106],
    [6065, 1130, 155, 76], [6380, 710, 210, 58], [6765, 480, 171, 60],
  ];

  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const mix = (a, b, t) => a + (b - a) * t;
  function seed(n) {
    const value = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return value - Math.floor(value);
  }
  function seaFloor(x) {
    for (let i = 1; i < floor.length; i++) {
      const [right, bottom] = floor[i];
      if (right < x) continue;
      const [left, top] = floor[i - 1];
      return mix(top, bottom, (x - left) / (right - left));
    }
    return floor.at(-1)[1];
  }
  function distanceToSegment(x, y, a, b) {
    const u = b[0] - a[0];
    const v = b[1] - a[1];
    const t = clamp(((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v), 0, 1);
    return Math.hypot(x - (a[0] + u * t), y - (a[1] + v * t));
  }
  function ellipse(x, y, [cx, cy, rx, ry]) {
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  }
  function rock(x, y) {
    const deck = wreckDeck(x, y);
    if (deck) {
      if (y < wreck.decks[0].top + tile) return !inHatch(x, wreck.entry);
      if (y >= deck.bottom - tile) return !inHatch(x, deck.hatch);
      if (x < deck.left + tile) return true;
      if (x >= deck.right - tile) {
        const [start, end] = wreck.breach;
        return y < start || y >= end;
      }
      return false;
    }
    const ripple = 11 * Math.sin(x * .026 + y * .018) + 8 * Math.cos(x * .049 - y * .031);
    if (y < seaFloor(x) + ripple) return islands.some(room => ellipse(x, y, room) < 1 + ripple / 85);
    if (rooms.some(room => ellipse(x, y, room) < 1 + ripple / 105)) return false;
    for (const [radius, points] of passages) {
      for (let i = 1; i < points.length; i++) {
        if (distanceToSegment(x, y, points[i - 1], points[i]) < radius + ripple) return false;
      }
    }
    return true;
  }

  const terrain = Array.from({ length: rows }, (_, j) =>
    Uint8Array.from({ length: cols }, (_, i) => Number(rock((i + .5) * tile, (j + .5) * tile)))
  );
  // Two equal map windows separated by ten rows of solid rock.
  const caveTop = height + 10 * tile;
  const portals = [{ x: 8340, y: 3000 }, { x: 4480, y: caveTop + 1540 }];
  const caveZone = { id: 'grotto', name: 'Затопленные пещеры' };
  const pockets = [];
  const chambers = [];
  const cavePatrols = [];
  function carveCaves() {
    // Coordinates below are relative to the ceiling of the second map.
    const routes = [
      [[220,640],[840,410],[1440,690],[2060,450],[2640,640],[3330,380],[3920,620],[4770,440],[5400,700],[6230,420],[7050,640],[7810,430],[8750,660]],
      [[340,1520],[940,1190],[1590,1480],[2220,1220],[3020,1620],[3780,1210],[4480,1540],[5210,1340],[6040,1630],[6730,1230],[7390,1530],[8150,1200],[8730,1430]],
      [[260,2140],[910,2360],[1500,1990],[2320,2340],[2950,2100],[3630,2400],[4380,2190],[5130,2350],[5730,2070],[6340,2310],[7160,2050],[7950,2390],[8680,2050]],
      [[320,3170],[1100,2840],[1900,3110],[2720,2810],[3450,3160],[4200,2890],[4940,3150],[5650,2740],[6480,3100],[7190,2840],[7860,3120],[8730,2850]],
    ];
    function hollow(x, y, rx, ry) {
      for (let j = Math.max(1, Math.floor((y - ry) / tile)); j < Math.min(rows - 1, (y + ry) / tile); j++) {
        for (let i = Math.max(1, Math.floor((x - rx) / tile)); i < Math.min(cols - 1, (x + rx) / tile); i++) {
          if (ellipse((i + .5) * tile, (j + .5) * tile, [x,y,rx,ry]) < 1) terrain[caveTop / tile + j][i] = 0;
        }
      }
    }
    function tunnel([x,y], [u,v], radius) {
      const steps = Math.ceil(Math.hypot(u - x, v - y) / 24);
      const bend = seed(x + v) * 260 - 130;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const shift = bend * Math.sin(t * Math.PI);
        const r = radius + 35 * Math.sin(t * 8 + x) + 24 * seed(i + y);
        hollow(mix(x,u,t) + (v-y)*shift/900, mix(y,v,t) - (u-x)*shift/900, r, r);
      }
    }
    const shafts = [[0,2,4,7,9,11],[1,3,5,6,8,10,12],[0,2,4,6,9,11]];

    routes.forEach((route, row) => route.forEach((point, i) => {
      const [x,y] = point;
      hollow(x, y, 215 + 150 * seed(x), 155 + 105 * seed(y + i));
      if (i) tunnel(route[i-1], point, 108 + 50 * seed(x+y));
      if (shafts[row]?.includes(i)) tunnel(point, routes[row+1][i], 106);
      chambers.push({ x, y: caveTop + y });
    }));
    // [chamber index, predator type] per gallery. Keep pursuit radii clear
    // of the portal and the three air pockets, even for deep sharks.
    const guards = [
      [[1,0], [3,1], [5,0], [8,2], [11,1]],
      [[0,1], [2,2], [5,2], [8,1], [10,3]],
      [[2,2], [4,3], [7,2], [9,3], [11,2]],
      [[2,3], [4,2], [6,3], [8,2], [10,3]],
    ];
    guards.forEach((group, row) => {
      for (const [index, type] of group) {
        const [x, y] = routes[row][index];
        cavePatrols.push({ x, y: caveTop + y, type });
      }
    });

    // One refuge above the portal and two in the outer galleries.
    // Allow about 15 seconds at top speed including acceleration and turns.
    for (const [x, y] of [[4480, 1415], [435, 3045], [8780, 405]]) {
      hollow(x, y - 20, 158, 147);
      pockets.push({ x, y: caveTop + y });
    }
  }
  function inPocket(x, y) {
    return y >= caveTop && pockets.some(p => y <= p.y && ellipse(x, y, [p.x, p.y, 136, 123]) <= 1);
  }
  while (terrain.length < caveTop / tile + rows) terrain.push(new Uint8Array(cols).fill(1));
  carveCaves();

  function cell(i, j) {
    if (i < 0 || i >= cols || j >= terrain.length) return 1;
    return j < 0 ? 0 : terrain[j][i];
  }
  function solid(x, y) {
    return Boolean(cell(Math.floor(x / tile), Math.floor(y / tile)));
  }
  function fits(x, y, radius = 10) {
    const diagonal = radius * .71;
    return !solid(x, y) && !solid(x + radius, y) && !solid(x - radius, y)
      && !solid(x, y + radius) && !solid(x, y - radius)
      && !solid(x + diagonal, y + diagonal) && !solid(x - diagonal, y + diagonal)
      && !solid(x + diagonal, y - diagonal) && !solid(x - diagonal, y - diagonal);
  }
  function lineClear(x, y, toX, toY) {
    const count = Math.ceil(Math.hypot(toX - x, toY - y) / 14);
    for (let i = 1; i < count; i++) {
      if (solid(mix(x, toX, i / count), mix(y, toY, i / count))) return false;
    }
    return true;
  }

  const treasureTypes = [
    { name: 'Морская звезда', plural: 'Морские звёзды', xp: 25, color: '#ff9e8d' },
    { name: 'Жемчужина', plural: 'Жемчуг', xp: 60, color: '#a9eaf9' },
    { name: 'Золото', plural: 'Золото', xp: 125, color: '#ffcc72' },
    { name: 'Артефакт', plural: 'Артефакты', xp: 290, color: '#c8acf9' },
    { name: 'Реликвия', plural: 'Реликвии', xp: 485, color: '#f7e1a3' },
  ];
  const treasureSites = [
    [480, 150, 0], [305, 245, 0], [580, 320, 0], [785, 350, 0], [1048, 308, 0],
    [150, 235, 0], [694, 407, 1], [1248, 506, 1], [1630, 625, 1],
    [2010, 507, 0], [2270, 536, 1], [2554, 831, 1], [3655, 1070, 1],
    [1354, 720, 1], [1010, 882, 1], [410, 1085, 2], [817, 1288, 2],
    [1415, 1086, 2], [2120, 1030, 1], [2460, 1017, 1], [1660, 1360, 2],
    [1660, 1645, 2], [2510, 1565, 2], [2740, 1600, 2], [3225, 1840, 2],
    [3600, 1910, 2], [3980, 1868, 3], [1540, 2010, 3], [2275, 2088, 3],
    [3260, 1055, 1], [3060, 1560, 2], [365, 355, 0],
    [4480, 275, 0], [4610, 555, 1], [4840, 805, 1], [5260, 750, 1], [5850, 1000, 1],
    [6250, 650, 0], [6910, 760, 1], [4240, 1450, 2], [4570, 1200, 2], [4720, 1695, 2],
    [5140, 1430, 2], [6450, 1520, 1], [6605, 1650, 2], [6790, 2120, 2], [6750, 2265, 2],
    [4450, 2080, 2], [4830, 2170, 2], [5530, 2050, 2], [5670, 2570, 2],
    [4740, 2475, 2], [5105, 2680, 3], [6425, 2525, 2], [5815, 2980, 3],
    [6770, 2855, 4], [4455, 3200, 4], [6400, 3230, 4],
  ].map(([x, y, type], id) => ({ id, x, y, type }));
  const mineSites = [
    [1170, 384], [1810, 625], [2410, 625], [2850, 746], [3340, 950], [3520, 1090],
    [1100, 850], [1100, 1247], [1490, 980], [1980, 1030], [2408, 1240],
    [1920, 1370], [2480, 1610], [2770, 1720], [3050, 1640],
    [3710, 1620], [3855, 1670], [2040, 1887], [1700, 2000], [2390, 2040],
    [4740, 865], [5180, 1225], [5455, 1565], [5620, 2080], [6000, 1410], [6790, 900],
    [4400, 1320], [4780, 1570], [4210, 1995], [4735, 2035], [4870, 2615],
    [4650, 3080], [5770, 2900], [6160, 3165], [6510, 2905], [6700, 2680], [6800, 2030],
  ];
  const predatorTypes = [
    { name: 'Барракуда', hp: 1, patrol: 66, chase: 180, range: 185, size: 17, xp: 45, damage: 1, color: '#a0d1c7' },
    { name: 'Рифовая акула', hp: 2, patrol: 77, chase: 227, range: 230, size: 31, xp: 95, damage: 1, color: '#6cabb7' },
    { name: 'Пещерная мурена', hp: 3, patrol: 65, chase: 242, range: 205, size: 27, xp: 145, damage: 1, color: '#a1af7b' },
    { name: 'Глубинная акула', hp: 4, patrol: 75, chase: 271, range: 245, size: 40, xp: 240, damage: 2, color: '#9b83af' },
    { name: 'Малый электроскат', hp: 3, patrol: 55, chase: 160, range: 210, size: 32, xp: 195, color: '#63c3ba', electric: { level: 1, radius: 105 } },
    { name: 'Большой электроскат', hp: 5, patrol: 65, chase: 184, range: 245, size: 42, xp: 290, color: '#8bafd9', electric: { level: 2, radius: 131 } },
    { name: 'Гигантский электроскат', hp: 7, patrol: 75, chase: 202, range: 275, size: 54, xp: 420, color: '#af95eb', electric: { level: 3, radius: 158 } },
  ];
  const predatorSites = [
    [872, 320, 0], [1400, 360, 0], [1900, 500, 0], [2380, 535, 1], [2820, 550, 1],
    [1190, 860, 0], [667, 1140, 2], [925, 1250, 1], [2210, 1050, 1], [1730, 1410, 2],
    [2580, 1670, 2], [3180, 1530, 1], [3260, 1835, 3], [3755, 1770, 2],
    [1955, 1890, 3], [2220, 2135, 3], [1570, 1940, 2],
    [4610, 570, 0], [4950, 940, 1], [5500, 1070, 1], [6630, 910, 0],
    [4560, 1110, 2], [4770, 1450, 2], [6610, 1640, 2], [6800, 2130, 3],
    [4540, 2070, 2], [5200, 1970, 1], [5630, 2300, 3], [4980, 2710, 3],
    [6690, 2780, 4], [4570, 3150, 5], [6260, 3190, 6],
    // A fourth value is the chance that the patrol appears in a new expedition.
    [1120, 102, 3, .07], [1880, 86, 1, .07], [3110, 74, 3, .05],
    [4320, 115, 1, .08], [5650, 67, 3, .06], [6860, 98, 1, .06],
    [1450, 590, 1, .23], [2620, 802, 3, .25], [3700, 775, 1, .27],
    [5130, 765, 3, .29], [6280, 980, 3, .32], [6940, 840, 1, .26],
    [3200, 1620, 3, .58], [5480, 2450, 3, .75], [5755, 2580, 3, .83],
    [5970, 2250, 3, .70], [6550, 2350, 2, .70],
  ];
  const zones = [
    { id: 'bay', name: 'Зелёная бухта', x: 510, y: 275 },
    { id: 'reef', name: 'Коралловый риф', x: 2030, y: 300 },
    { id: 'grotto', name: 'Известковые гроты', x: 1130, y: 1040 },
    { id: 'trench', name: 'Синий разлом', x: 3140, y: 1395 },
    { id: 'ruins', name: 'Затонувшие руины', x: 2040, y: 1930 },
    { id: 'shelf', name: 'Восточный шельф', x: 5520, y: 645 },
    { id: 'storm', name: 'Грозовой желоб', x: 5550, y: 2490 },
    { id: 'vault', name: 'Хранилище приливов', x: 6130, y: 3400 },
    { id: 'wreck', name: wreck.name, mapName: 'Старый корабль', x: 8400, y: 2330 },
  ];
  function zone(x, y) {
    if (y >= caveTop) return caveZone;
    if (x >= 7840 && y >= 2320) return zones[8];
    if (x > 4140) {
      if (y >= 2670) return zones[7];
      return y > 1660 ? zones[6] : zones[5];
    }
    if (y > 1710 && (x < 2850 || x > 3630)) return zones[4];
    if (x > 2730 && y > 660) return zones[3];
    if (y > 768 && x < 2750) return zones[2];
    return x < 980 ? zones[0] : zones[1];
  }
  const layoutVersion = 1;
  const depthLimits = [380, 1000, 1760, 2500, height];
  const treasureWeights = [[78, 19, 2.6, .4], [37, 51, 10.5, 1.5], [13, 36, 43, 8], [5, 19, 58, 18], [3, 9, 47, 41]];
  const predatorWeights = [[92, 6, 1, 1, 0], [50, 38, 9, 3, 0], [20, 36, 30, 13, 1], [8, 17, 34, 34, 7], [3, 10, 31, 42, 14]];
  const relicGuards = [[55, 29], [56, 30], [57, 31]];
  const rayPatrols = [
    { type: 4, left: 5040, right: 5728, top: 1120, bottom: 1450 },
    { type: 5, left: 5824, right: 6320, top: 1730, bottom: 1995 },
  ];
  let habitat;

  function depthBand(y) {
    return depthLimits.findIndex(limit => y <= limit);
  }

  function distanceSquared(a, b) {
    return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  }

  // Keep the original placement area so older expeditions keep their generated locations.
  function findPlacementPoints() {
    const distances = new Int16Array(reefCols * rows).fill(-1);
    const queue = [];
    for (let i = 0; i < reefCols; i++) {
      if (cell(i, 0)) continue;
      distances[i] = 0;
      queue.push(i);
    }
    const points = [];
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head];
      const i = index % reefCols;
      const j = Math.floor(index / reefCols);
      const x = (i + .5) * tile;
      const y = (j + .5) * tile;
      const distance = distances[index];
      if (distance > 175) continue;
      if (y >= 60 && x >= 35 && x <= reefCols * tile - 35
        && !mineSites.some(([mx, my]) => (mx - x) ** 2 + (my - y) ** 2 < 65 ** 2)) {
        points.push({ x, y, distance, band: depthBand(y), fitsPredator: fits(x, y, 17) });
      }
      for (const [nx, ny] of [[i-1, j], [i+1, j], [i, j-1], [i, j+1]]) {
        if (ny < 0 || nx >= reefCols || cell(nx, ny)) continue;
        const next = ny * reefCols + nx;
        if (distances[next] !== -1) continue;
        distances[next] = distance + 1;
        queue.push(next);
      }
    }
    return points;
  }

  function findHabitats() {
    const points = findPlacementPoints();
    const treasureHabitats = treasureSites.map(anchor => {
      const band = depthBand(anchor.y);
      return points.filter(point => point.band === band
        && (anchor.id === 0 ? Math.abs(point.x - spawn.x) < 220 && point.y < 246 : Math.abs(point.x - anchor.x) < 680));
    });
    const predatorHabitats = predatorSites.map(([x, y, , chance]) => {
      const band = depthBand(y);
      const nearSurface = chance !== undefined && y < 150;
      return points.filter(point => point.band === band && point.fitsPredator
        && Math.abs(point.x - x) < 780 && (point.y >= 380 || point.x > 720)
        && (!nearSurface || point.y <= 170));
    });
    const relicHabitats = relicGuards.map(([relicId, guardId]) => {
      const anchor = treasureSites[relicId];
      const species = predatorTypes[predatorSites[guardId][2]];
      const radius = species.electric.radius;
      const chamber = points.filter(point => point.y > 2510 && distanceSquared(point, anchor) < (148 + radius) ** 2);
      return chamber.filter(point => point.y > 2610 && distanceSquared(point, anchor) < 148 ** 2)
        .map(relic => ({
          relic,
          guards: chamber.filter(point => {
            const distance = distanceSquared(point, relic);
            return point.fitsPredator && distance >= 69 ** 2 && distance < radius ** 2
              && lineClear(point.x, point.y, relic.x, relic.y);
          }),
        })).filter(pair => pair.guards.length);
    });
    const rayHabitats = rayPatrols.map(({ left, right, top, bottom }) =>
      points.filter(({ x, y, distance }) => x >= left && x <= right && y >= top && y <= bottom
        && distance <= Math.floor(y / tile) + 4 && fits(x, y, 45)));
    return { treasures: treasureHabitats, predators: predatorHabitats, relics: relicHabitats, rays: rayHabitats };
  }

  function generateLayout(layoutSeed) {
    if (!habitat) habitat = findHabitats();
    let state = layoutSeed >>> 0;
    function random() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    }
    function weighted(weights) {
      let value = random() * weights.reduce((total, weight) => total + weight, 0);
      for (let i = 0; i < weights.length; i++) {
        value -= weights[i];
        if (value < 0) return i;
      }
      return weights.length - 1;
    }
    function pick(points) {
      return points[Math.floor(random() * points.length)];
    }
    const treasureLocations = [];
    const predatorLocations = [];
    const apart = (points, point, distance) =>
      points.every(other => distanceSquared(point, other) >= distance ** 2);

    const treasures = new Array(treasureSites.length);
    const predators = new Array(predatorSites.length);
    for (const [chamber, [relicId, guardId]] of relicGuards.entries()) {
      const anchor = treasureSites[relicId];
      const [gx, gy, speciesId] = predatorSites[guardId];
      const pair = pick(habitat.relics[chamber]);
      const relic = pair ? pair.relic : anchor;
      const guard = pair ? pick(pair.guards) : { x: gx, y: gy };
      treasures[relicId] = { id: relicId, type: anchor.type, x: relic.x, y: relic.y };
      predators[guardId] = { x: guard.x, y: guard.y, type: speciesId, active: true };
      treasureLocations.push(relic);
      predatorLocations.push(guard);
    }

    for (const anchor of treasureSites) {
      if (treasures[anchor.id]) continue;
      const band = depthBand(anchor.y);
      const local = habitat.treasures[anchor.id].filter(point =>
        apart(treasureLocations, point, 86) && apart(predatorLocations, point, 88));
      const point = pick(local) || anchor;
      treasures[anchor.id] = { id: anchor.id, x: point.x, y: point.y, type: weighted(treasureWeights[band]) };
      treasureLocations.push(point);
    }

    for (const [id, [x, y, original, chance]] of predatorSites.entries()) {
      if (predators[id]) continue;
      const band = depthBand(y);
      const travelsNearSurface = chance !== undefined && y < 150;
      const active = chance === undefined || random() < chance;
      const type = travelsNearSurface ? original : weighted(predatorWeights[band]);
      const local = habitat.predators[id].filter(point =>
        apart(predatorLocations, point, 168) && apart(treasureLocations, point, 56));
      const point = pick(local) || { x, y };
      predators[id] = { x: point.x, y: point.y, type, active };
      if (active) predatorLocations.push(point);
    }
    for (const deck of wreck.decks) {
      const types = [...deck.loot, ...deck.guards];
      const slotWidth = (deck.right - deck.left - 4 * tile) / types.length;
      types.forEach((type, index) => {
        const x = deck.left + 2 * tile + (index + .23 + random() * .54) * slotWidth;
        const y = deck.top + 2 * tile + random() * (deck.bottom - deck.top - 4 * tile);
        if (index < deck.loot.length) treasures.push({ id: treasures.length, x, y, type });
        else predators.push({ x, y, type, active: true });
      });
    }
    // Add the patrols after the original sites to preserve positions and IDs in saved expeditions.
    for (const [index, { type }] of rayPatrols.entries()) {
      const sites = habitat.rays[index];
      const open = sites.filter(point => apart(predatorLocations, point, 150)
        && apart(treasureLocations, point, 72));
      const { x, y } = pick(open.length ? open : sites);
      predators.push({ x, y, type, active: true });
    }
    for (const room of chambers) {
      if (room.x === portals[1].x && room.y === portals[1].y) continue;
      treasures.push({ id: treasures.length, x: room.x + random() * 180 - 90,
        y: room.y + 65, type: 1 + Math.floor(random() * 4) });
    }
    // Append without changing saved ocean IDs or the treasure sequence.
    for (const patrol of cavePatrols) predators.push({ ...patrol, active: true });
    return { treasures, predators };
  }

  window.DepthWorld = {
    tile, cols, rows, width, height, spawn, clamp, mix, seed, terrain, cell, solid,
    fits, lineClear, treasureTypes, mineSites, predatorTypes, zones, zone, generateLayout, layoutVersion,
    wreck, wreckDeck, caveTop, caveZone, portals, pockets, inPocket, chambers,
  };
})();
