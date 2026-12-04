// config.js — 星渊远航的全部调参与世界数据：星球、站点、遗迹与任务目标。
// 一处改数，全局生效；不含任何逻辑。

export const TUNING = {
  worldRadius: 4200,
  thrustAccel: 170, // 推进加速度（单位/秒²）
  maxSpeed: 420,
  dragPerSecond: 0.10, // 微弱阻尼，让漂移摸得到又不至于滑走
  turnRate: 3.4,
  fuelMax: 100,
  fuelBurnPerSecond: 5.5, // 全推力油耗
  energyMax: 100,
  energyRegenPerSecond: 2.5,
  scanCost: 5,
  scanRadius: 950,
  scanRevealRadius: 950,
  hullMax: 100,
  asteroidDamage: 12,
  surveySeconds: 3, // 勘测读条
  dockSpeedMax: 60, // 靠近速度上限，太快撞不上
  missionSols: 12, // 任务期限
  solSeconds: 45, // 一昼夜=45 真实秒
  refuelIceBonus: 30, // 霜镜冰水补给
};

export const STAR = {
  name: '烛龙',
  kind: 'star',
  x: 0,
  y: 0,
  radius: 250,
  gravity: 26000,
  color: '#ffb347',
  blurb: '烛龙星系的恒星。引力阱深，别靠太近。',
};

// 每颗行星：位置、半径、引力、产出、风貌。
export const PLANETS = [
  {
    id: 'rongyan',
    name: '熔炉岩',
    kind: 'planet',
    x: -1500, y: -900, radius: 150, gravity: 5200,
    palette: ['#7a1f0d', '#c33d12', '#ff7a2a', '#ffd23e'],
    surface: 'lava',
    blurb: '熔岩裂谷遍布的铁镍世界，矿石富集。',
    surveyYield: { ore: 46, data: 8, fuel: 0 },
    surveyText: '熔炉岩勘测完成：裂谷矿脉裸露，矿石 +46；地热读数异常，数据 +8。',
  },
  {
    id: 'taiyuan',
    name: '苔原',
    kind: 'planet',
    x: 1400, y: -1100, radius: 170, gravity: 5600,
    palette: ['#274b5f', '#4f7d8c', '#9fc6c0', '#e8f4ee'],
    surface: 'tundra',
    blurb: '冻土苔原之下埋着古河道，宜居评估 B 级。',
    surveyYield: { ore: 18, data: 22, fuel: 0 },
    surveyText: '苔原勘测完成：古河道沉积层取样，数据 +22；浅层矿 +18。',
  },
  {
    id: 'yunjing',
    name: '云鲸',
    kind: 'planet',
    x: 1950, y: 850, radius: 260, gravity: 9000,
    palette: ['#8a5a2b', '#d9a05b', '#f2d492', '#7d6aa8'],
    surface: 'gas',
    blurb: '环带气态巨行星，风暴眼里藏着东西。',
    ringed: true,
    surveyYield: { ore: 10, data: 30, fuel: 0 },
    surveyText: '云鲸勘测完成：风暴眼光谱分析，数据 +30；环带冰粒取样，矿石 +10。',
  },
  {
    id: 'shuangjing',
    name: '霜镜',
    kind: 'planet',
    x: -1750, y: 1250, radius: 180, gravity: 5800,
    palette: ['#1d3a5f', '#4d8fc2', '#a8d4f0', '#ffffff'],
    surface: 'ice',
    blurb: '冰封水世界。冰水可以精炼成燃料。',
    surveyYield: { ore: 12, data: 14, fuel: 30 },
    surveyText: '霜镜勘测完成：冰芯钻取，燃料 +30；冰下湖回波，数据 +14。',
  },
];

export const STATIONS = [
  {
    id: 'chenxi',
    name: '晨曦站',
    kind: 'home',
    x: 0, y: -1950, radius: 70, gravity: 0,
    blurb: '你的母港。停靠补满燃料、修复船体。',
  },
  {
    id: 'canyang',
    name: '残阳站',
    kind: 'station',
    x: 320, y: 1750, radius: 62, gravity: 0,
    blurb: '失联二十年的前哨站，信号断断续续。',
    surveyYield: { ore: 6, data: 34, fuel: 0 },
    surveyText: '残阳站勘测完成：黑匣子破译，数据 +34；舱内拾荒，矿石 +6。',
  },
];

// 三处遗迹：须先扫描发现，再飞近挖掘。
export const RELICS = [
  {
    id: 'relic-rongyan',
    name: '熔炉岩碑',
    planetId: 'rongyan',
    dx: 96, dy: -118, // 相对行星中心
    hint: '熔炉岩地表有规则几何热源，扫描可定位。',
    foundText: '发现遗迹：熔炉岩碑——一块刻满星图的黑石，遗物 +1。',
  },
  {
    id: 'relic-shuangjing',
    name: '霜镜方尖碑',
    planetId: 'shuangjing',
    dx: -120, dy: 96,
    hint: '霜镜冰盖下有直角回波，扫描可定位。',
    foundText: '发现遗迹：霜镜方尖碑——冰层里竖着发光的碑，遗物 +1。',
  },
  {
    id: 'relic-belt',
    name: '漂浮残骸',
    planetId: null,
    x: 2650, y: -1250,
    hint: '小行星带里有一段不属于任何已知飞船的残骸。',
    foundText: '发现遗迹：漂浮残骸——船壳上刻着与星碑同源的纹路，遗物 +1。',
  },
];

export const ASTEROID_BELT = {
  inner: 2500,
  outer: 3100,
  count: 42,
  minRadius: 14,
  maxRadius: 42,
};

// 任务目标（按完成顺序展示）。
export const OBJECTIVES = [
  { id: 'survey', label: '勘测全部 4 颗行星', done: (s) => s.surveyedPlanets.size >= 4 },
  { id: 'station', label: '勘测残阳站', done: (s) => s.surveyedStations.has('canyang') },
  { id: 'relics', label: '找回 3 件遗物', done: (s) => s.relicsFound.size >= 3 },
  { id: 'return', label: '返回晨曦站复命', done: (s) => s.returnedHome },
];

export const SHIP = {
  name: '拾星号',
  callsign: 'SX-07',
  blurb: '单人勘测船拾星号，任务：绘出烛龙星系，找回三件遗物，12 天内回家。',
};

export const STRINGS = {
  title: '星渊远航',
  subtitle: 'STARFARER VOYAGE · 烛龙星系勘测任务',
  startHint: 'WASD / 方向键推进 · Q 或空格扫描 · 靠近目标按住 E 勘测 · 滚轮缩放 · P 暂停',
};
