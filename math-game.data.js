/* 数学小游戏数据层：角色/形状/配色/纹理/世界/关卡/文案。
   纯数据与纯函数，不依赖 DOM，可在浏览器（window.MathGameData）与 Node 测试共用。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MathGameData = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function circle(cx, cy, r) {
    return 'M' + (cx - r) + ' ' + cy + ' a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0' +
      ' a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0 Z';
  }

  function starPath(cx, cy, outer, inner, spikes) {
    var pts = [];
    for (var i = 0; i < spikes * 2; i++) {
      var rr = i % 2 ? inner : outer;
      var a = (Math.PI * 2 * i) / (spikes * 2) - Math.PI / 2;
      pts.push((cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1));
    }
    return 'M' + pts.join(' L') + ' Z';
  }

  /* 12 种可辨识轮廓，每种给出若干填充路径（viewBox 0 0 100 100）与脸部锚点。 */
  var SHAPES = {
    leaf: {
      label: '树叶', face: { x: 50, y: 50 },
      paths: ['M50 8 C80 22 90 54 50 92 C10 54 20 22 50 8 Z']
    },
    apple: {
      label: '苹果', face: { x: 50, y: 62 },
      paths: [circle(50, 64, 30), 'M50 34 L50 14 L60 18 L50 22 Z']
    },
    strawberry: {
      label: '草莓', face: { x: 50, y: 60 },
      paths: ['M50 28 C78 28 86 54 70 76 C60 90 40 90 30 76 C14 54 22 28 50 28 Z',
        'M38 28 L50 14 L62 28 Z']
    },
    cloud: {
      label: '云朵', face: { x: 50, y: 58 },
      paths: [circle(34, 54, 19), circle(52, 46, 24), circle(68, 56, 17),
        'M20 58 Q20 74 40 74 L64 74 Q82 74 82 58 Z']
    },
    fish: {
      label: '小鱼', face: { x: 58, y: 50 },
      paths: ['M24 50 C36 30 68 30 80 50 C68 70 36 70 24 50 Z', 'M24 50 L8 38 L8 62 Z']
    },
    rocket: {
      label: '火箭', face: { x: 50, y: 44 },
      paths: ['M50 8 C64 28 68 52 60 78 L40 78 C32 52 36 28 50 8 Z',
        'M40 64 L26 84 L40 80 Z', 'M60 64 L74 84 L60 80 Z']
    },
    flower: {
      label: '花朵', face: { x: 50, y: 52 },
      paths: [circle(50, 26, 13), circle(74, 44, 13), circle(66, 72, 13),
        circle(34, 72, 13), circle(26, 44, 13), circle(50, 52, 15)]
    },
    car: {
      label: '小车', face: { x: 50, y: 52 },
      paths: ['M16 52 Q16 42 28 42 L34 42 L42 28 Q44 24 50 24 L66 24 Q72 24 76 32 L82 42 L88 46 Q94 48 94 56 L94 66 Q94 72 88 72 L12 72 Q6 72 6 66 L6 58 Q6 52 16 52 Z',
        circle(30, 74, 11), circle(70, 74, 11)]
    },
    bear: {
      label: '小熊', face: { x: 50, y: 56 },
      paths: [circle(50, 54, 33), circle(26, 26, 13), circle(74, 26, 13)]
    },
    balloon: {
      label: '气球', face: { x: 50, y: 46 },
      paths: ['M50 10 C72 10 84 30 84 50 C84 68 68 82 50 82 C32 82 16 68 16 50 C16 30 28 10 50 10 Z',
        'M46 82 L54 82 L50 92 Z']
    },
    moon: {
      label: '月亮', face: { x: 46, y: 48 },
      paths: ['M64 12 C34 18 22 44 30 66 C36 82 54 92 70 86 C50 80 44 56 54 36 C58 26 62 18 64 12 Z']
    },
    star: {
      label: '星星', face: { x: 50, y: 52 },
      paths: [starPath(50, 50, 47, 35, 5)]
    }
  };

  var SHAPE_IDS = Object.keys(SHAPES);

  var PALETTES = [
    { id: 'red', label: '红', primary: '#ff6b6b', accent: '#7a1e1e' },
    { id: 'blue', label: '蓝', primary: '#4d96ff', accent: '#123f78' },
    { id: 'green', label: '绿', primary: '#43c17a', accent: '#14512f' },
    { id: 'yellow', label: '黄', primary: '#ffc61a', accent: '#7a5a00' },
    { id: 'purple', label: '紫', primary: '#a06bff', accent: '#43227a' },
    { id: 'orange', label: '橙', primary: '#ff9f43', accent: '#7a3d00' }
  ];

  var TEXTURES = ['solid', 'dots', 'stripes', 'stars'];

  /* 24 个图鉴角色 = 12 形状 × 2 变体（不同配色/纹理），三要素组合唯一。 */
  var CHARACTERS = [];
  for (var i = 0; i < SHAPE_IDS.length; i++) {
    var shapeId = SHAPE_IDS[i];
    var pa = PALETTES[i % PALETTES.length];
    var ta = TEXTURES[i % TEXTURES.length];
    var pb = PALETTES[(i + 3) % PALETTES.length];
    var tb = TEXTURES[(i + 1) % TEXTURES.length];
    CHARACTERS.push({
      id: shapeId + '_a', shape: shapeId, palette: pa.id, texture: ta,
      name: pa.label + SHAPES[shapeId].label
    });
    CHARACTERS.push({
      id: shapeId + '_b', shape: shapeId, palette: pb.id, texture: tb,
      name: pb.label + SHAPES[shapeId].label
    });
  }

  var MOODS = ['normal', 'happy', 'doubt', 'surprised', 'sleepy', 'wink'];

  var WORLDS = [
    {
      id: 'forest', name: '森林', maxNumber: 5, theme: 'forest',
      levels: [
        { id: 'w1l1', world: 'forest', no: 1, maxNumber: 5 },
        { id: 'w1l2', world: 'forest', no: 2, maxNumber: 5 },
        { id: 'w1l3', world: 'forest', no: 3, maxNumber: 5 },
        { id: 'w1l4', world: 'forest', no: 4, maxNumber: 5 }
      ]
    },
    {
      id: 'ocean', name: '海洋', maxNumber: 10, theme: 'ocean',
      levels: [
        { id: 'w2l1', world: 'ocean', no: 1, maxNumber: 10 },
        { id: 'w2l2', world: 'ocean', no: 2, maxNumber: 10 },
        { id: 'w2l3', world: 'ocean', no: 3, maxNumber: 10 },
        { id: 'w2l4', world: 'ocean', no: 4, maxNumber: 10 }
      ]
    },
    {
      id: 'space', name: '太空', maxNumber: 10, theme: 'space',
      levels: [
        { id: 'w3l1', world: 'space', no: 1, maxNumber: 10 },
        { id: 'w3l2', world: 'space', no: 2, maxNumber: 10 },
        { id: 'w3l3', world: 'space', no: 3, maxNumber: 10 },
        { id: 'w3l4', world: 'space', no: 4, maxNumber: 10 }
      ]
    }
  ];

  var LEVEL_LIST = [];
  WORLDS.forEach(function (w) { w.levels.forEach(function (l) { LEVEL_LIST.push(l); }); });

  var COPY = {
    title: '数字小乐园',
    prompts: {
      count: '有几个？',
      compare: '哪边多？',
      add: '一共几个？',
      subtract: '还剩几个？',
      patternEnd: '下一个是谁？',
      patternMid: '谁不见了？',
      sort: '从小到大点一点'
    },
    encourage: ['再试一次', '差一点啦', '再想想', '你可以的'],
    retry: '再想想',
    correct: '太棒了',
    win: '通关啦',
    stars: '星星',
    start: '开始',
    daily: '每日挑战',
    gallery: '图鉴',
    settings: '设置',
    parent: '家长角',
    back: '返回',
    again: '再来一关',
    toMap: '回地图',
    tutorialSkip: '跳过',
    tutorialNext: '下一步',
    localOnly: '仅保存在本设备，不上传',
    sfx: '音效',
    music: '音乐',
    motion: '动效',
    motionStandard: '标准',
    motionReduced: '减弱',
    reset: '重置进度',
    resetConfirm: '再次点击确认重置',
    quiet: '玩得安静',
    family: '家长角',
    seen: '遇见',
    familiar: '熟悉'
  };

  var GALLERY_TOTAL = CHARACTERS.length;

  return {
    SHAPES: SHAPES,
    SHAPE_IDS: SHAPE_IDS,
    PALETTES: PALETTES,
    TEXTURES: TEXTURES,
    CHARACTERS: CHARACTERS,
    CHARACTER_IDS: CHARACTERS.map(function (c) { return c.id; }),
    MOODS: MOODS,
    WORLDS: WORLDS,
    LEVEL_LIST: LEVEL_LIST,
    COPY: COPY,
    GALLERY_TOTAL: GALLERY_TOTAL,
    circle: circle
  };
});
