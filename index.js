const ACCENT = '#8b7cf6';

// 内置预设：一套完整的「外观」——排版形态 + 歌词 + 频谱 + 背景光，套用即成型。
// 窗口类偏好（字号、行距、字体、对齐、控制条位置、穿透）不覆盖，保留用户自己的习惯。
// 这是四套预设共用的底：各自的差异写在 data 里，没写的就落回这一层。
const LOOK_BASE = {
  // —— 排版形态：默认连续词幕，扇形 / 3D / 固定行槽由各预设自己开 ——
  layoutMode: 'continuous',
  lyricDir: 'up',
  fanOn: false,
  fanAngle: 15,
  fanArc: 100,
  fanTilt: 0,
  d3On: false,
  // —— 动效 ——
  bootFade: true,
  lineEnter: true,
  lineEnterAmt: 26,
  breath: true,
  breathAmt: 15,
  breathBg: true,
  floatOn: false,
  floatAmt: 6,
  floatMs: 3200,
  pulseOn: false,
  pulseMs: 520,
  pulseScale: 1.5,
  pulseBlur: 2,
  pulseZ: 40,
  pulseSway: 20,
  scrollEase: 'out',
  easeX1: 22,
  easeY1: 61,
  easeX2: 36,
  easeY2: 100,
  springK: 180,
  springZ: 80,
  scrollDurUp: 440,
  scrollDurDown: 440,
  scrollDelay: 0,
  scrollDepartLast: false,
  scrollSync: false,
  scrollStagger: 0,
  scrollStaggerRev: false,
  // —— 歌词 ——
  followAccent: false,
  playedColorMode: 'custom',
  ghostColorMode: 'custom',
  specColorMode: 'custom',
  sideColorMode: 'custom',
  sideCustom: false,
  strokeColorMode: 'dark',
  strokeColor: '#000000',
  charMode: 'auto',
  charStyle: 'fill',
  charJump: 2,
  lineGlow: 'line',
  longGlow: true,
  longGlowMin: 700,
  longGlowAmt: 45,
  longScale: 8,
  charOutline: 0,
  charShadow: 0,
  curPlate: 0,
  focusBlur: true,
  focusBlurAmt: 50,
  rowBlur: 0,
  transMode: 'cur',
  transScale: 42,
  transOpacity: 80,
  romaMode: 'off',
  romaScale: 36,
  romaOpacity: 68,
  subGap: 32,
  interludeShow: true,
  interludeGap: 6,
  interludeSize: 24,
  interludeHold: 50,
  idleCover: true,
  idleDelay: 5,
  metaShow: true,
  metaSize: 12,
  // —— 窗口 / 封面 ——
  bgOpacity: 62,
  bgCover: true,
  bgCoverBlur: 24,
  bgCoverDim: 52,
  cornerCover: false,
  cornerCoverSize: 46,
  coverStage: false,
  coverStageCol: 46,
  coverStageSize: 74,
  coverStageSpin: true,
  coverStageSpinMs: 24000,
  bgOrder: ['cover', 'glow', 'side', 'grain'],
  layerOpacity: { cover: 100, glow: 100, side: 100, grain: 100 },
  // —— 频谱 ——
  spectrumStyle: 'wave',
  spectrumHeight: 12,
  layers: 2,
  waveSmooth: 2,
  // 波浪外观：'default' = 原来的多层渐变叠浪；'ripple' = 浪尖回声
  // （主浪线 + 回声/浪峰细线 + 浪尖白光）。老存档没有这个键，一律按 default 画。
  waveStyle: 'default',
  // 浪尖回声 + 自定义单色的「单色渐变」开关：关 = 纯单色，开 = 三段相近色沿整条波浪渐变
  waveSolidGrad: false,
  // 浪尖回声的两条附属细线开关（只在最上层画；开 = 画，关 = 不画）
  waveEchoLine: true,
  waveCrestLine: true,
  // 频段 → 层 的映射与每层观感（1.25.37）
  waveSlot: '012',
  waveOpa0: 13, waveOpa1: 26, waveOpa2: 100,
  waveBlur0: 9, waveBlur1: 0, waveBlur2: 0,
  spectrumColorMode: 'solid',
  gain: 100,
  punch: 100,
  peakCap: true,
  barWidth: 2,
  barGap: 5,
  specMirror: false,
  specMirrorAmt: 30,
  chorusFx: true,
  // —— 侧边 ——
  sideBars: true,
  sideMode: 'ticks',
  sideWidth: 3,
  sideLength: 220,
  sideGlow: 10,
  sideHue: 60,
  beamSpeed: 40,
  tickCount: 26,
  tickLen: 26,
  // 星翼：从窗口边缘往内伸出的翼展（px，原图短轴半幅）
  wingSpan: 76,
  // —— 背景光 ——
  bgGlow: true,
  bgGlowStrength: 45,
  glowStyle: 'field',
  grain: true,
  grainAmount: 55,
};

// 预设不碰的键：窗口类偏好，属于用户自己的习惯，换外观不该动它。
// 保存 / 套用 / 脏检查三处共用这一张表，免得一边算进去一边不算。
const PRESET_KEEP = [
  'fontSizeRatio',
  'lineGap',
  'fontFamily',
  'lyricAlign',
  'ctrlShow',
  'ctrlIdleOpacity',
  'ctrlX',
  'ctrlY',
  'ctrlScale',
  'windowEdit',
  'clickThrough',
  'specDelay',
];

const PRESET_KEYS = ['followAccent', 'lyricColor', 'ghostColor', 'tipColor', 'sheenColor', 'spectrumColor', 'sideTint'];

const DEFAULTS = {
  bgOpacity: 62,
  metaShow: true,
  metaSize: 12,
  bgOrder: ['cover', 'glow', 'side', 'grain'],
  charMode: 'auto',
  glowScope: 'note',
  glowTail: 1500,
  glowKeep: false,
  glowAuto: true,
  // 间奏三种表现：dots 三个点 / line 收成一条呼吸线 / off 什么都不画。
  // 另两个旧键（interludeShow / interludeLine）还留着：只在老配置没写
  // interludeStyle 时用来反推，面板上不再暴露
  interludeStyle: 'line',
  interludeShow: true,
  interludeGap: 6,
  // 间奏省略号：点的直径（占当前行字号 %）与独占空档的高度（占行高 %）
  interludeSize: 24,
  interludeHold: 50,
  // 间奏时整块词幕收成一条线：len = 占歌词可用宽度 %，thick = 线粗 px，amp = 跟低频起伏的幅度 px
  interludeLine: true,
  interludeLineLen: 62,
  interludeLineThick: 2,
  interludeLineAmp: 6,
  scrollEase: 'out',
  // 自定义曲线：两个控制点，按百分比存（100 = 1.00）。y > 100 就是过冲回弹
  easeX1: 22,
  easeY1: 61,
  easeX2: 36,
  easeY2: 100,
  // 物理弹簧：刚度 k（ω₀²）与阻尼比 ζ（按百分比存，80 = 0.80，< 100 才会过冲）
  springK: 180,
  springZ: 80,
  scrollDurUp: 440,
  scrollDurDown: 440,
  scrollDelay: 0,
  // 触发时机：唱完最后一个字才走；按剩余时间反推起点，保证开唱时刚好落位
  scrollDepartLast: false,
  scrollSync: false,
  // 换行错峰：每远一行晚多少毫秒（0 = 整排同时动）
  scrollStagger: 0,
  scrollStaggerRev: false,
  // 换行脉冲：换行瞬间整块做一次「呼吸」（推进 / 缩放 / 模糊 / 侧摆），过去就归零
  pulseOn: false,
  pulseMs: 520,
  pulseScale: 1.5,
  pulseBlur: 2,
  pulseZ: 40,
  pulseSway: 20,
  layerOpacity: { cover: 100, glow: 100, side: 100, grain: 100 },
  lyricAlign: 'center',
  layoutMode: 'continuous',
  // 歌词进行方向：up = 下一句在下、整排往上走；down = 下一句在上、整排往下走
  lyricDir: 'up',
  fixedRows: 5,
  fixedRowPos: 3,
  lineGap: 100,
  cornerCover: false,
  cornerCoverSize: 46,
  coverStage: false,
  coverStageCol: 46,
  coverStageSize: 74,
  coverStageSpin: true,
  coverStageSpinMs: 24000,
  bootFade: true,
  lineEnter: true,
  lineEnterAmt: 26,
  breath: true,
  breathAmt: 15,
  floatOn: false,
  floatAmt: 6,
  floatMs: 3200,
  fanOn: false,
  fanAngle: 15,
  fanArc: 100,
  fanTilt: 0,
  d3On: false,
  d3Xb: 0,
  d3Yb: 0,
  d3Zb: 0,
  d3Xg: 0,
  d3Yg: 0,
  d3Zg: 0,
  d3Cur: 0,
  d3Depth: 100,
  d3OffX: 0,
  d3OffY: 0,
  d3OffZ: 0,
  d3Decay: 'lin',
  d3RowX: 0,
  d3RowY: 0,
  d3RowZ: 0,
  d3RowScale: 0,
  d3Light: 0,
  d3LightAng: -35,
  d3LightColor: '#ffffff',
  d3CamX: 50,
  d3CamY: 50,
  d3Persp: 900,
  d3Auto: 0,
  d3Nod: 30,
  d3AutoMs: 6000,
  subGap: 32,
  breathBg: true,
  peakCap: true,
  idleCover: true,
  idleDelay: 5,
  transMode: 'cur',
  transScale: 42,
  transOpacity: 80,
  romaScale: 36,
  romaOpacity: 68,
  romaMode: 'off',
  charStyle: 'fill',
  charJump: 2,
  lineGlow: 'line',
  longGlow: true,
  longGlowMin: 700,
  longGlowAmt: 45,
  longScale: 8,
  focusBlur: true,
  focusBlurAmt: 50,
  rowBlur: 0,
  charOutline: 0,
  charShadow: 0,
  curPlate: 0,
  fontFamily: 'system',
  ctrlShow: true,
  ctrlIdleOpacity: 55,
  ctrlX: 50,
  ctrlY: 93,
  ctrlEdit: false,
  ctrlScale: 100,
  windowEdit: false,
  bgGlow: false,
  bgGlowStrength: 45,
  glowStyle: 'field',
  grain: true,
  grainAmount: 55,
  bgCover: false,
  bgCoverBlur: 24,
  bgCoverDim: 52,
  fontSizeRatio: 16,
  spectrumStyle: 'wave',
  spectrumColorMode: 'solid',
  specLowColor: '#ff5f4d',
  specMidColor: '#ffc14d',
  specHighColor: '#43e0c0',
  spectrumHeight: 12,
  specMirror: false,
  specMirrorAmt: 30,
  chorusFx: true,
  gain: 100,
  punch: 100,
  // 频谱整体滞后多少毫秒：跟着这台设备/这副耳机走，不进预设（见 PRESET_KEEP）
  specDelay: 0,
  layers: 2,
  // 1.25.37 新加的波浪项。**必须写在 DEFAULTS 里**，不能只写 LOOK_BASE ——
  // 设置页的 draft 是 `{...DEFAULTS}` 铺出来的（见 renderSettings 里的 reactive），
  // LOOK_BASE 只负责"套预设时盖哪一层"。只写 LOOK_BASE 的话 draft 里根本没有这些键，
  // 滑条拿到 undefined，界面上就是「undefined%」、滑块量程也是 NaN。
  waveSmooth: 2,
  waveStyle: 'default',
  waveSolidGrad: false,
  waveEchoLine: true,
  waveCrestLine: true,
  waveSlot: '012',
  waveOpa0: 13, waveOpa1: 26, waveOpa2: 100,
  waveBlur0: 9, waveBlur1: 0, waveBlur2: 0,
  sideBars: true,
  sideMode: 'ticks',
  sideWidth: 3,
  sideLength: 220,
  sideGlow: 10,
  sideHue: 60,
  wingSpan: 76,
  followAccent: true,
  playedColorMode: 'accent',
  ghostColorMode: 'gray',
  strokeColorMode: 'dark',
  specColorMode: 'accent',
  strokeColor: '#000000',
  sideCustom: false,
  sideColorMode: 'spec',
  sideTint: '#8b7cf6',
  lyricColor: '#ffffff',
  ghostColor: '#8a8a94',
  spectrumColor: '#8b7cf6',
  barWidth: 2,
  barGap: 5,
  tickCount: 26,
  tickLen: 26,
  beamSpeed: 40,
  tipColor: '#ffffff',
  sheenColor: '#ff8a80',
  progress: true,
  clickThrough: false,
};

// 预设是「完整快照」：先把全部默认值铺一遍，再盖 LOOK_BASE，最后盖这一套的差异。
// 这样 DEFAULTS 里新增任何一项，四套内置预设都自动带上，
// 不会出现「套了预设反而把新开关丢回默认」的半套用状态。
const presetData = extra => {
  const base = JSON.parse(JSON.stringify(DEFAULTS));
  PRESET_KEEP.forEach(key => { delete base[key]; });
  return {
    ...base,
    ...JSON.parse(JSON.stringify(LOOK_BASE)),
    ...JSON.parse(JSON.stringify(extra || {})),
  };
};

const BUILTIN_PRESETS = [
  // 1. 经典词幕：波浪 + 贴边光。整套里最「安静」的一套，也是默认观感。
  {
    id: 'night-red',
    name: '暗夜红',
    data: presetData({
      lyricColor: '#ff4d4d',
      ghostColor: '#8a8a94',
      tipColor: '#ffd6d2',
      sheenColor: '#ff8f88',
      spectrumColor: '#ff4d4d',
      sideTint: '#ff4d4d',
      spectrumStyle: 'wave',
      layers: 2,
      // 这一套是最安静的：波浪配最平滑的一档，让整条线只留乐句的起伏。
      waveSmooth: 3,
      spectrumHeight: 12,
      spectrumColorMode: 'solid',
      specLowColor: '#ff2f45',
      specMidColor: '#ff7a3d',
      specHighColor: '#ffc2a0',
      gain: 105,
      punch: 110,
      sideMode: 'beam',
      sideWidth: 3,
      sideLength: 240,
      sideGlow: 12,
      sideHue: 0,
      beamSpeed: 40,
      bgGlow: true,
      glowStyle: 'field',
      bgGlowStrength: 42,
      bgCover: true,
      bgCoverBlur: 26,
      bgCoverDim: 58,
      breathAmt: 18,
      scrollEase: 'out',
      scrollDurUp: 420,
      scrollDurDown: 420,
    }),
  },
  // 2. 3D 弧幕：整块后仰、越远越仰，配柱形倒影和弹簧滚动。
  {
    id: 'cool-blue',
    name: '冷调蓝',
    data: presetData({
      lyricColor: '#5aa9ff',
      ghostColor: '#7d8798',
      tipColor: '#d6ebff',
      sheenColor: '#8fc4ff',
      spectrumColor: '#5aa9ff',
      sideTint: '#5aa9ff',
      // 基准后仰 6°，每远一行再多仰 10°（负的远近差 = 弧面朝观众）
      d3On: true,
      d3Xb: 6,
      d3Xg: -10,
      d3Depth: 100,
      d3Cur: 35,
      d3Persp: 900,
      d3Decay: 'lin',
      d3RowScale: -4,
      // 光从左上来，转向光的行提亮、转开的压暗
      d3Light: 35,
      d3LightAng: -35,
      d3LightColor: '#8fc4ff',
      spectrumStyle: 'bars',
      waveSmooth: 2,
      barWidth: 2,
      barGap: 4,
      spectrumHeight: 13,
      spectrumColorMode: 'rainbow',
      specLowColor: '#2f6bff',
      specMidColor: '#3fc0ff',
      specHighColor: '#a8f0ff',
      specMirror: true,
      specMirrorAmt: 22,
      sideMode: 'beam',
      sideWidth: 2,
      sideLength: 280,
      sideGlow: 16,
      sideHue: 90,
      beamSpeed: 45,
      bgGlow: true,
      glowStyle: 'aurora',
      bgGlowStrength: 55,
      bgCover: true,
      bgCoverBlur: 30,
      bgCoverDim: 62,
      scrollEase: 'spring',
      springK: 180,
      springZ: 82,
    }),
  },
  // 3. 圆环频谱 + 3D 弧面：左边一栏转着的圆盘，柱子绕着它向外辐射；
  //    整排绕 Y 轴拧 74°，越远越仰，两侧再挂一条边缘光。
  //    结构与动效来自「预设 2」（用户自己调出来的那套），配色仍是这一套原本的暖金 ——
  //    所有颜色都是写死的，不跟封面走（playedColorMode / specColorMode / sideColorMode = custom）。
  //    默认是连续词幕；想钉住视线就把布局切到固定行槽（这里备了 9 行、落在第 5 行）。
  {
    id: 'warm-gold',
    name: '暖金',
    data: presetData({
      // —— 暖金配色：这套预设的"身份"，换歌不变 ——
      playedColorMode: 'custom',
      ghostColorMode: 'custom',
      specColorMode: 'custom',
      sideColorMode: 'custom',
      strokeColorMode: 'dark',
      lyricColor: '#f2b544',
      ghostColor: '#8f8877',
      tipColor: '#ffe9bd',
      sheenColor: '#ffcf7a',
      spectrumColor: '#f2b544',
      sideTint: '#f2b544',
      // 圆环按绕圈的角度取色：正下方起笔偏低频（暗橙），正上方偏高频（米白）
      spectrumColorMode: 'rainbow',
      specLowColor: '#ff8a00',
      specMidColor: '#ffc44d',
      specHighColor: '#ffe9b0',
      strokeColor: '#000000',
      // —— 排版与 3D（来自预设 2）——
      fixedRows: 9,
      fixedRowPos: 5,
      fanOn: true,
      fanAngle: 45,
      fanArc: 200,
      d3On: true,
      d3Xb: 15,
      d3Yb: 74,
      d3Zb: -7,
      d3Xg: 21,
      d3Cur: 30,
      d3Decay: 'slow',
      d3RowY: 30,
      d3Persp: 950,
      d3CamX: 100,
      d3LightAng: 45,
      d3Nod: 100,
      d3AutoMs: 16000,
      // —— 文字 ——
      bgOpacity: 100,
      metaSize: 18,
      bgOrder: ['glow', 'cover', 'side', 'grain'],
      glowScope: 'sweep',
      glowTail: 1000,
      glowKeep: true,
      lineEnterAmt: 10,
      breathAmt: 40,
      floatOn: true,
      idleCover: false,
      idleDelay: 30,
      transMode: 'all',
      transScale: 48,
      transOpacity: 75,
      romaScale: 48,
      charJump: 18,
      lineGlow: 'char',
      longGlowMin: 750,
      longGlowAmt: 50,
      longScale: 20,
      focusBlurAmt: 100,
      charOutline: 15,
      charShadow: 10,
      // —— 滚动与换行（弹簧，两个方向同长）——
      scrollEase: 'spring',
      easeX1: 0,
      easeY1: -50,
      easeX2: 0,
      easeY2: -50,
      springK: 90,
      springZ: 110,
      scrollStagger: 50,
      pulseScale: 1,
      pulseZ: 50,
      pulseSway: 0,
      // —— 封面与背景 ——
      coverStage: true,
      coverStageSize: 66,
      cornerCover: true,
      cornerCoverSize: 68,
      bgCoverBlur: 12,
      bgCoverDim: 90,
      grainAmount: 65,
      bgGlow: false,
      glowStyle: 'aurora',
      bgGlowStrength: 100,
      // —— 频谱（圆环）与侧光 ——
      spectrumStyle: 'ring',
      waveSmooth: 2,
      spectrumHeight: 13,
      specMirrorAmt: 28,
      gain: 165,
      punch: 110,
      layers: 3,
      barWidth: 6,
      barGap: 5,
      sideMode: 'beam',
      sideWidth: 7,
      sideLength: 340,
      sideGlow: 12,
      beamSpeed: 65,
      tickCount: 56,
      tickLen: 48,
    }),
  },
  // 4. 扇形 + 换行脉冲：越远的行倾角越大，滚动时整块沿圆弧摆。
  {
    id: 'mono-white',
    name: '单色白',
    data: presetData({
      lyricColor: '#ffffff',
      ghostColor: '#8d8d96',
      tipColor: '#ffffff',
      sheenColor: '#e8e8ee',
      spectrumColor: '#dfe3ea',
      sideTint: '#dfe3ea',
      fanOn: true,
      fanAngle: 20,
      fanArc: 110,
      fanTilt: 40,
      pulseOn: true,
      pulseMs: 560,
      pulseScale: 1.35,
      pulseBlur: 1.5,
      pulseZ: 30,
      pulseSway: 18,
      spectrumStyle: 'bars',
      waveSmooth: 2,
      barWidth: 2,
      barGap: 6,
      spectrumHeight: 12,
      spectrumColorMode: 'solid',
      specMirror: true,
      specMirrorAmt: 28,
      sideMode: 'ticks',
      tickCount: 26,
      tickLen: 26,
      // 这一套刻意不要背景光：干净的灰阶，全靠字形和扇形撑
      bgGlow: false,
      glowStyle: 'field',
      bgCover: true,
      bgCoverBlur: 34,
      bgCoverDim: 66,
      scrollEase: 'inout',
      scrollDurUp: 460,
      scrollDurDown: 460,
    }),
  },
];

// 设置弹窗顶部的两段说明（标题下那一块）：
//   · 介绍 = 原来宿主导弹里显示的 manifest.description（改了 manifest 记得两边同步）
//   · 更新内容 = 最近一版更新了什么
// 宿主原本把 manifest.description 直接画成标题下的一段文字；现在 define 时传
// description: ' ' 把它顶掉（不能传空串：宿主对空串会回退到 manifest.description），
// 由面板自己在顶部画「介绍 / 更新内容」两个页签，再用 CSS 把宿主那条空白段落收起来。
const ABOUT_TEXT = '可拖到副屏的独立歌词窗：鼓点闪光由 BPM 时钟驱动 —— 从低频起音里自相关测速、起音只用来校准相位，所以鼓点漏一下也不会漏闪、误报也不会多闪。频谱用一把整首歌里固定不动的尺子量：低频到高频按实测倾斜一次拉平，强弱靠整排一起抬高，不逐帧重新归一化 —— 所以强的地方真的画得高、弱的地方就是矮，不会反过来。不占主界面、不替换播放页。高度自定义：排版、字效、3D 角度、频谱形态、背景光逐项可调，四套预设一键换风格 —— 想要什么感觉，自己搭。';
const UPDATE_TEXT = '优化柱形频谱样式，新增波浪频谱样式并新增可调项，新增侧边样式，新增频谱上下翻转镜像，设置面板小修';

// 设置面板的样式表。
// 面板渲染在宿主的设置弹窗里（宿主给的是 min(640px, 92vw) 的弹窗，标题栏由宿主画），
// 所以这里只做「弹窗里面那一块」。样式走独立 <style> 而不是继续全部内联：
// 胶囊/开关/滑块的 hover、focus、过渡、::-webkit-slider-thumb 这些内联写不了，
// 硬写也只能每帧重算。颜色一律先取宿主的主题变量（--color-primary 等），
// 取不到才退回自己的一套暗色 —— 亮色主题下不会变成一块看不清的灰。
const PANEL_CSS = `
.ls-panel{--ls-a:var(--color-primary,#f0384a);--ls-t:var(--color-text-main,rgba(255,255,255,.94));
  --ls-d:var(--color-text-secondary,rgba(255,255,255,.52));--ls-line:rgba(255,255,255,.1);
  position:relative;display:flex;flex-direction:column;height:clamp(400px,64vh,566px);
  border-radius:18px;overflow:hidden;background:#141318;color:var(--ls-t);isolation:isolate;
  box-shadow:0 20px 50px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.1);
  font-size:13px;line-height:1.4}
.ls-panel *{box-sizing:border-box}
.ls-panel button{font:inherit;color:inherit}
.ls-bg{position:absolute;inset:0;z-index:-1;overflow:hidden;
  background:radial-gradient(120% 90% at 18% 0%,#1d1a22 0%,#141318 55%,#0f0f13 100%)}
.ls-bg-a,.ls-bg-b{position:absolute;width:440px;height:440px;border-radius:50%;filter:blur(44px);opacity:.5}
.ls-bg-a{left:-130px;top:-190px;
  background:radial-gradient(circle,color-mix(in srgb,var(--ls-a) 84%,transparent),transparent 68%)}
.ls-bg-b{right:-150px;bottom:-210px;background:radial-gradient(circle,rgba(74,108,240,.72),transparent 68%)}
.ls-veil{position:absolute;inset:0;background:linear-gradient(140deg,rgba(14,13,18,.34),rgba(9,9,12,.62))}

/* —— 顶部「介绍 / 更新内容」页签（替代宿主原本那行简介）—— */
/* 只在宿主的插件设置弹窗里、且里面是我们的面板时才收起它自带的描述段和 mt-2 间距，
   别波及其他插件的设置弹窗（这份 <style> 是挂在 document.head 常驻的） */
.plugin-settings-dialog:has(.ls-wrap) .dialog-description{display:none!important}
.plugin-settings-dialog:has(.ls-wrap) .dialog-body{margin-top:0!important}
.ls-wrap{display:flex;flex-direction:column;gap:10px;min-width:0}
.ls-about{display:flex;flex-direction:column;gap:4px;min-width:0;font-size:14px;line-height:1.625;
  color:var(--color-text-secondary,rgba(255,255,255,.6))}
.ls-about-tabs{display:flex;align-items:flex-end;gap:18px;border-bottom:1px solid rgba(255,255,255,.1)}
.ls-about-tab{position:relative;border:0;background:none;padding:0 0 7px;margin:0;cursor:pointer;
  font:inherit;font-size:13px;font-weight:600;line-height:1.4;letter-spacing:.01em;
  color:var(--color-text-secondary,rgba(255,255,255,.5));transition:color .16s}
.ls-about-tab:hover{color:var(--color-text-main,rgba(255,255,255,.86))}
.ls-about-tab.on{color:var(--color-text-main,rgba(255,255,255,.96))}
.ls-about-tab.on:after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;border-radius:2px;
  background:var(--color-primary,#f0384a)}
.ls-about-tab:focus-visible{outline:2px solid var(--color-primary,#f0384a);outline-offset:2px;border-radius:4px}
.ls-about-txt{padding-top:2px;white-space:pre-wrap;overflow-wrap:anywhere}

.ls-home,.ls-detail{position:relative;display:flex;flex-direction:column;height:100%;padding:13px;gap:10px;min-height:0}
.ls-top{display:flex;align-items:center;gap:8px;flex:0 0 auto;min-height:28px}
.ls-head-txt{display:flex;flex-direction:column;gap:1px;min-width:0}
.ls-title{font-size:15px;font-weight:700;letter-spacing:-.01em;white-space:nowrap}
.ls-sub{font-size:10.5px;color:var(--ls-d);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-spacer{flex:1 1 auto}
/* 详情页右上角的动作按钮收成一组：窄窗下整组掉到第二行（见下面 container 查询），
   不至于把标题压成 0 宽、把最后一颗挤出面板 */
.ls-acts{display:flex;align-items:center;gap:6px;margin-left:auto}
.ls-search{width:148px;height:28px;border-radius:999px;border:1px solid rgba(255,255,255,.14);
  background:rgba(255,255,255,.07);color:var(--ls-t);padding:0 11px;font-size:11.5px;outline:none;
  transition:border-color .18s,box-shadow .18s;margin-left:auto}
.ls-search::placeholder{color:rgba(255,255,255,.34)}
.ls-search:focus{border-color:var(--ls-a);box-shadow:0 0 0 3px color-mix(in srgb,var(--ls-a) 22%,transparent)}
.ls-back,.ls-ghost{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);
  border-radius:999px;height:26px;padding:0 11px;font-size:11.5px;cursor:pointer;
  transition:background .16s,border-color .16s;white-space:nowrap}
.ls-back:hover,.ls-ghost:hover{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.24)}
.ls-badge{font-size:10.5px;padding:2px 8px;border-radius:999px;white-space:nowrap;
  background:color-mix(in srgb,var(--ls-a) 22%,transparent);color:var(--ls-a)}
/* 详情页右上角的「保存到当前预设」：有改动才出现，是这一屏唯一的主操作，所以用实心 */
.ls-save{border:0;border-radius:999px;height:26px;padding:0 12px;font-size:11.5px;
  font-weight:600;cursor:pointer;white-space:nowrap;background:var(--ls-a);color:#101014;
  box-shadow:0 0 0 1px color-mix(in srgb,var(--ls-a) 48%,transparent),
    0 2px 10px color-mix(in srgb,var(--ls-a) 28%,transparent);transition:filter .16s}
.ls-save:hover{filter:brightness(1.09)}
.ls-save:active{filter:brightness(.94)}

.ls-bento{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));
  grid-auto-rows:minmax(0,1fr);gap:7px}
.ls-tile{border-radius:13px;padding:9px 10px;border:1px solid rgba(255,255,255,.1);
  background:rgba(255,255,255,.055);-webkit-backdrop-filter:blur(18px) saturate(150%);
  backdrop-filter:blur(18px) saturate(150%);display:flex;flex-direction:column;gap:1px;
  cursor:pointer;text-align:left;position:relative;overflow:hidden;min-width:0;
  transition:background .16s,transform .16s,border-color .16s}
.ls-tile:hover{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2);transform:translateY(-1px)}
.ls-tile:focus-visible{outline:2px solid var(--ls-a);outline-offset:1px}
.ls-tile-h{display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:600;
  color:rgba(255,255,255,.55);letter-spacing:.02em;white-space:nowrap;overflow:hidden}
.ls-tile-h svg{width:12px;height:12px;flex:0 0 auto;opacity:.9}
.ls-tile-big{font-size:16px;font-weight:700;letter-spacing:-.02em;line-height:1.15;margin-top:auto;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-tile-sm{font-size:10px;color:rgba(255,255,255,.42);line-height:1.3;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis}
.ls-tile-dot{position:absolute;top:8px;right:8px;width:5px;height:5px;border-radius:50%;
  background:var(--ls-a);box-shadow:0 0 7px var(--ls-a)}
.ls-tile.is-hero{grid-column:span 2;grid-row:span 2;
  background:linear-gradient(155deg,color-mix(in srgb,var(--ls-a) 26%,transparent),rgba(255,255,255,.04) 62%);
  border-color:color-mix(in srgb,var(--ls-a) 34%,transparent)}
.ls-tile.is-hero .ls-tile-big{font-size:20px}
.ls-dots{display:flex;gap:4px;margin-top:6px}
.ls-dots i{width:9px;height:9px;border-radius:50%;box-shadow:0 0 0 1px rgba(255,255,255,.28)}
.ls-dots i.on{box-shadow:0 0 0 2px rgba(255,255,255,.85)}

.ls-scroll{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:9px;overflow-y:auto;
  padding-right:2px;scrollbar-width:thin}
.ls-scroll::-webkit-scrollbar{width:6px}
.ls-scroll::-webkit-scrollbar-thumb{background:rgba(255,255,255,.16);border-radius:3px}
.ls-card{border-radius:14px;border:1px solid rgba(255,255,255,.11);background:rgba(22,21,27,.42);
  -webkit-backdrop-filter:blur(22px) saturate(160%);backdrop-filter:blur(22px) saturate(160%);
  padding:1px 14px;flex:0 0 auto}
.ls-group-label{font-size:10.5px;font-weight:600;letter-spacing:.06em;color:rgba(255,255,255,.4);
  padding:9px 0 1px}

.ls-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;
  padding:10px 0;min-width:0}
.ls-card>*+*{border-top:1px solid var(--ls-line)}
.ls-card>*:last-child{padding-bottom:9px}
.ls-indent>*+*{border-top:0}
.ls-row.is-block{grid-template-columns:minmax(0,1fr);row-gap:7px}
.ls-row-txt{min-width:0}
.ls-tline{display:flex;align-items:center;gap:6px;min-width:0}
.ls-t{font-size:12.5px;font-weight:600;line-height:1.35;min-width:0}
/* 偏离了当前预设的项：标题前一个小圆点，鼠标停上去看原值。
   不整行染色 —— 一屏十几行、改五六项全染色就变成一堵花墙，反而找不到 */
.ls-chg{width:5px;height:5px;border-radius:50%;flex:0 0 auto;background:var(--ls-a);
  box-shadow:0 0 7px color-mix(in srgb,var(--ls-a) 65%,transparent)}
/* 预设里的原值：跟标题并排，比标题小一号、用主题色。它同时是个按钮 ——
   点一下把这一项退回预设值，所以悬停要给点反馈，不然没人会想到能点 */
.ls-was{flex:0 1 auto;font-family:inherit;font-size:10.5px;line-height:1.3;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis;max-width:130px;color:var(--ls-a);opacity:.82;
  border:0;background:color-mix(in srgb,var(--ls-a) 16%,transparent);padding:1px 4px;margin:0 -2px;border-radius:6px;
  cursor:pointer;transition:background .14s,opacity .14s}
.ls-was:hover{opacity:1;background:color-mix(in srgb,var(--ls-a) 28%,transparent)}
.ls-was:active{background:color-mix(in srgb,var(--ls-a) 32%,transparent)}
.ls-d{font-size:11px;color:var(--ls-d);line-height:1.45;margin-top:2px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.ls-indent{padding-left:11px;border-left:2px solid rgba(255,255,255,.13);margin:1px 0}
.ls-indent .ls-row+.ls-row{border-top-color:rgba(255,255,255,.07)}
.ls-subtitle{font-size:11px;font-weight:600;color:rgba(255,255,255,.55);padding:8px 0 2px;
  letter-spacing:.02em}

.ls-reset-dot{width:17px;height:17px;border-radius:50%;border:1px solid rgba(255,255,255,.2);
  background:transparent;display:flex;align-items:center;justify-content:center;font-size:10px;
  line-height:1;cursor:pointer;opacity:.55;flex:0 0 auto;transition:opacity .16s,border-color .16s}
.ls-reset-dot:hover{opacity:1;border-color:var(--ls-a);color:var(--ls-a)}

.ls-sw{position:relative;width:38px;height:22px;flex:0 0 auto;display:block;cursor:pointer}
.ls-sw input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.ls-sw i{position:absolute;inset:0;border-radius:999px;background:rgba(255,255,255,.16);
  transition:background .18s,box-shadow .18s;pointer-events:none}
.ls-sw i::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;
  background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.45);transition:transform .18s}
.ls-sw input:checked+i{background:var(--ls-a);box-shadow:0 0 14px color-mix(in srgb,var(--ls-a) 45%,transparent)}
.ls-sw input:checked+i::after{transform:translateX(16px)}
.ls-sw input:focus-visible+i{outline:2px solid var(--ls-a);outline-offset:2px}

.ls-slider{display:flex;align-items:center;gap:9px;width:170px;min-width:0;flex:0 0 auto}
.ls-range{-webkit-appearance:none;appearance:none;flex:1 1 auto;min-width:0;height:18px;background:transparent;margin:0}
.ls-range::-webkit-slider-runnable-track{height:4px;border-radius:999px;
  background:linear-gradient(90deg,var(--ls-a) 0 var(--ls-p,50%),rgba(255,255,255,.18) var(--ls-p,50%) 100%)}
.ls-range::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;margin-top:-4px;
  border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.5);cursor:pointer}
.ls-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px color-mix(in srgb,var(--ls-a) 30%,transparent)}
.ls-val{flex:0 0 auto;min-width:40px;text-align:right;font-size:11.5px;color:var(--ls-d);
  font-variant-numeric:tabular-nums;white-space:nowrap}

.ls-seg{display:flex;flex-wrap:wrap;gap:4px;min-width:0}
.ls-seg-b{border-radius:999px;padding:4px 10px;font-size:11.5px;cursor:pointer;white-space:nowrap;
  border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:rgba(255,255,255,.66);
  transition:background .14s,color .14s,border-color .14s}
.ls-seg-b:hover{background:rgba(255,255,255,.11);color:var(--ls-t)}
.ls-seg-b.on{background:rgba(255,255,255,.92);border-color:transparent;color:#16161a;font-weight:600}

.ls-color{width:44px;height:26px;padding:0;border:1px solid rgba(255,255,255,.2);border-radius:8px;
  background:transparent;cursor:pointer}
.ls-note{font-size:10.5px;color:rgba(255,255,255,.35);line-height:1.5;padding:2px 0 8px}
.ls-input{height:28px;border-radius:8px;border:1px solid rgba(255,255,255,.26);
  background:rgba(0,0,0,.42);color:var(--ls-t);padding:0 9px;font-size:12px;outline:none;min-width:0}
.ls-input::placeholder{color:rgba(255,255,255,.34)}
.ls-input:focus{border-color:var(--ls-a);box-shadow:0 0 0 3px color-mix(in srgb,var(--ls-a) 20%,transparent)}
.ls-preset-head{display:flex;align-items:baseline;gap:5px;font-size:11px;
  color:rgba(255,255,255,.42);padding:9px 0 0}
.ls-preset-head b{font-size:13px;font-weight:600;color:var(--ls-t)}
.ls-pill{border-radius:999px;padding:4px 11px;font-size:11.5px;cursor:pointer;border:1px solid rgba(255,255,255,.16);
  background:rgba(255,255,255,.05);color:rgba(255,255,255,.72);white-space:nowrap;transition:background .14s,color .14s}
.ls-pill:hover{background:rgba(255,255,255,.11)}
.ls-pill.on{background:var(--ls-a);border-color:transparent;color:#fff;font-weight:600}
.ls-pill.primary{background:var(--ls-a);border-color:transparent;color:#fff;font-weight:600}
.ls-pill.dash{border-style:dashed}
.ls-pill-x{border-radius:0 999px 999px 0;border-left:none;padding:4px 8px}
.ls-pill-l{border-radius:999px 0 0 999px}
.ls-mini{width:24px;height:24px;border-radius:50%;border:1px solid rgba(255,255,255,.16);
  background:transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;
  font-size:10px;opacity:.6;transition:opacity .14s,border-color .14s,color .14s}
.ls-mini:hover{opacity:1;border-color:var(--ls-a);color:var(--ls-a)}
.ls-preset-line{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:9px 0 10px}
.ls-health{display:grid;gap:5px;font-size:11px;padding:2px 0 10px;line-height:1.5}
.ls-ctl{display:flex;align-items:center;justify-content:flex-end;min-width:0}
.ls-area{width:100%;resize:vertical;padding:8px 10px;border-radius:10px;
  border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.28);color:var(--ls-t);
  font:11px/1.5 ui-monospace,Consolas,monospace;outline:none}
.ls-area:focus{border-color:var(--ls-a)}
.ls-pill-group{display:flex;align-items:center}
.ls-naming{display:flex;align-items:center;gap:5px;flex:1 1 auto;min-width:0}
.ls-naming .ls-input{flex:1 1 auto;min-width:60px;height:26px}
.ls-empty{font-size:11.5px;color:rgba(255,255,255,.4);padding:10px 2px}
.ls-preset-mini{display:flex;flex-direction:column;gap:3px;margin:7px 0 2px;min-width:0}
.ls-mini-row{display:flex;align-items:center;gap:6px;width:100%;border:0;border-radius:8px;
  background:rgba(255,255,255,.06);padding:4px 7px;font-size:11px;cursor:pointer;text-align:left;
  transition:background .14s;min-width:0}
.ls-mini-row:hover{background:rgba(255,255,255,.14)}
.ls-mini-row i{width:8px;height:8px;border-radius:50%;flex:0 0 auto;
  box-shadow:0 0 0 1px rgba(255,255,255,.3)}
.ls-mini-row span{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ls-mini-row em{flex:0 0 auto;font-style:normal;font-size:9.5px;opacity:.75}
.ls-mini-row.on{background:rgba(255,255,255,.16)}
.ls-mini-row.on em{opacity:1}
.ls-layers{display:flex;flex-direction:column;gap:8px;padding:2px 0 4px}
.ls-layer{display:flex;flex-direction:column;gap:4px}
.ls-layer-h{display:flex;align-items:center;gap:7px}
.ls-layer-no{width:14px;font-size:10.5px;color:rgba(255,255,255,.35);font-variant-numeric:tabular-nums}
.ls-layer-nm{flex:1 1 auto;font-size:12px}
.ls-layer-op{display:flex;align-items:center;gap:8px;padding-left:21px;max-width:250px}
.ls-layer-op .ls-range{flex:0 0 118px;width:118px}
.ls-preset-block{display:flex;flex-direction:column;gap:6px;padding:2px 0 6px}
.ls-preset-block .ls-preset-line{padding-bottom:0}
.ls-io{display:flex;flex-direction:column;gap:7px;padding:2px 0 10px}
.ls-io-bar{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
/* 宿主给的是 min(640px,92vw)：窗口一窄（<560）四列格里就只剩 90px，
   「固定行槽 · 居中」这种主值会被截成「固定行…」。窄的时候换三列、字号收一档。
   放最末是必须的 —— @container 不加权重，基础规则在后面就会把它盖掉 */
.ls-panel{container-type:inline-size}
@container (max-width:560px){
  .ls-bento{grid-template-columns:repeat(3,minmax(0,1fr))}
  .ls-tile.is-hero{grid-column:span 3;grid-row:span 1}
  .ls-preset-mini{display:none}
  .ls-tile-big{font-size:13px}
  .ls-tile.is-hero .ls-tile-big{font-size:17px}
  .ls-tile{padding:7px 9px}
  .ls-card{padding:1px 11px}
  .ls-slider{width:130px}
}
@container (max-width:520px){
  /* 标题 + 返回挤一行，按钮整组掉到第二行右对齐：
     详情页最多有 4 颗按钮（还原 / 保存 / 另存 / 重置本组），
     一行塞不下时宁可掉行，也不要把标题压成一条缝、把最后一颗推到面板外 */
  .ls-detail .ls-top{flex-wrap:wrap;row-gap:7px}
  .ls-detail .ls-acts{width:100%;order:9;justify-content:flex-end}
  .ls-detail .ls-top .ls-spacer{display:none}
}
`;

// 分组图标：和宿主一样是 1.7px 线宽的单色 path，颜色跟 currentColor
const GROUP_ICONS = {
  star: 'M12 3l2.2 5.4 5.8.5-4.4 3.8 1.3 5.7L12 15.9 7.1 18.4l1.3-5.7L4 8.9l5.8-.5z',
  window: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 9h16',
  disc: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  align: 'M4 6h16M4 12h10M4 18h13',
  type: 'M5 5h14M9 5v14M15 9h4M17 9v10',
  zap: 'M13 3L5 14h6l-1 7 8-11h-6z',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 3v18M4 7.5l8 4.5 8-4.5',
  wave: 'M3 12h2l2-5 3 10 3-13 3 16 2-8h3',
  panel: 'M4 5h16v14H4zM9 5v14',
  layers: 'M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4',
  play: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 9l5 3-5 3z',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M8 15v4',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11.2v5.4M12 7.7v.1',
  pen: 'M4 20h4L19 9l-4-4L4 16zM14.5 5.5l4 4',
};

const PANEL_STYLE_ID = 'ls-panel-style';
// 样式只留一个 <style>：设置弹窗会被反复开关，每次都塞一个会越积越多。
// 但内容要跟着代码走 —— 插件热重载时旧的那份还挂在 <head> 里，只判断"id 在不在"
// 就直接 return 的话，新加的规则（比如 .ls-save）永远进不来，按钮就退化成一行白字
const ensurePanelStyle = () => {
  try {
    if (typeof document === 'undefined') return;
    let el = document.getElementById(PANEL_STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = PANEL_STYLE_ID;
      document.head.appendChild(el);
    }
    if (el.textContent !== PANEL_CSS) el.textContent = PANEL_CSS;
  } catch (error) {}
};

let playerTimer = 0;

export function activate(ctx) {
  const { defineComponent, h, reactive, ref, onBeforeUnmount } = ctx.vue;

  const SettingsPanel = defineComponent({
    name: 'LyricStageSettings',
    setup() {
      const draft = reactive({ ...DEFAULTS });
      const customPresets = reactive([]);
      const ui = reactive({ activePresetId: null });
      const io = reactive({ mode: '', text: '', msg: '' });
      const search = ref('');
      // 当前看的是哪一块：'home' 是便当总览，其余是分组名。
      // 早先是"13 组全摊开 + 折叠"，十几组叠在一起就是一条望不到底的长条；
      // 现在一次只显示一组，其余靠总览那一屏去点
      const view = ref('home');
      // 弹窗顶部「介绍 / 更新内容」当前看的是哪一页：'intro' 介绍（默认）/ 'update' 更新内容
      const aboutTab = ref('intro');
      // 新建 / 重命名预设时的内联输入框（宿主的 Electron 渲染进程里 window.prompt 是禁用的，
      // 弹不出系统输入框，所以只能自己在面板里给一个）。
      // mode: 'new' 新建一个 / 'rename' 改现有那个的名字
      const naming = reactive({ open: false, mode: 'new', id: '', name: '' });
      // 浮窗把运行异常/逐字检测结果写进 storage，设置面板这边轮询读
      const health = reactive({ tick: null, chars: null, inter: null, frame: null });
      let healthTimer = 0;
      // 面板背景是固定的，不再跟着「正在放的那张封面」走。
      // 旧版会读封面、画到 8×8 画布上取平均色，铺一层虚化封面 + 一角同色光晕 ——
      // 于是换一首歌整个设置面板换一种颜色，深色主题下尤其晃眼；
      // 设置面板是"工具"，不该被正在放的内容牵着变。现在底色只有暗底 + 主题色光晕。
      // （连带删掉的不只是取色那几十行：canvas / Image / 跨域污染那套兜底也一起没了）

      const readHealth = () => {
        try {
          Promise.resolve(ctx.storage.get('tickError'))
            .then(v => { health.tick = v && v.msg ? v : null; })
            .catch(() => {});
        } catch (error) {}
        try {
          Promise.resolve(ctx.storage.get('charProbe'))
            .then(v => { health.chars = v && typeof v.has === 'boolean' ? v : null; })
            .catch(() => {});
        } catch (error) {}
        try {
          Promise.resolve(ctx.storage.get('interludeProbe'))
            .then(v => { health.inter = v && typeof v.gap === 'number' ? v : null; })
            .catch(() => {});
        } catch (error) {}
        try {
          Promise.resolve(ctx.storage.get('frameProbe'))
            .then(v => { health.frame = v && typeof v.fps === 'number' ? v : null; })
            .catch(() => {});
        } catch (error) {}
      };
      readHealth();
      if (typeof setInterval === 'function') healthTimer = setInterval(readHealth, 2500);
      let timer = 0;
      ensurePanelStyle();

      onBeforeUnmount(() => {
        clearTimeout(timer);
        if (healthTimer) clearInterval(healthTimer);
      });

      // 读「选中的是哪套」和「自建预设列表」是两条独立的异步链，谁先落地不一定。
      // 等两条都回来之后必须对一次账：选中 id 指向一套已经不存在的预设（删过、换过
      // storage、导入时没指过去）时，面板会退化成"什么都没选中"——抬头写「偏离预设 N 项」、
      // 保存按钮写「存为新预设」，用户看到的就是"明明在用自己的预设，却说让我存新的"。
      const readStore = key => {
        try {
          const got = ctx.storage.get(key);
          return Promise.resolve(got).catch(() => null);
        } catch (error) {
          return Promise.resolve(null);
        }
      };

      const loadActive = readStore('activePreset').then(id => {
        if (typeof id === 'string' && id) ui.activePresetId = id;
      });

      const loadPresets = readStore('presets').then(raw => {
        let list = raw;
        if (typeof list === 'string') {
          try { list = JSON.parse(list); } catch (error) { list = null; }
        }
        if (list && !Array.isArray(list) && Array.isArray(list.list)) list = list.list;
        if (Array.isArray(list)) {
          list.forEach(item => {
            // 新格式用 data（全量设置），旧格式用 colors（仅配色），两种都要认
            if (item && item.id && (item.data || item.colors)) customPresets.push(item);
          });
        }
      });

      // 悬空的 id 收拾一下：只有一套自建预设时几乎肯定是它，直接接回来；
      // 多于一套就不猜（猜错比不猜更糟），只把 id 清掉 —— 抬头老实写「默认值」
      Promise.all([loadActive, loadPresets])
        .then(() => {
          const id = ui.activePresetId;
          if (!id) return;
          if (BUILTIN_PRESETS.some(item => item.id === id)) return;
          if (customPresets.some(item => item.id === id)) return;
          if (customPresets.length === 1) {
            ui.activePresetId = customPresets[0].id;
            persistPresets();
          } else {
            // 清掉之后顺手写回去：不写的话 storage 里那个死 id 一直在，
            // 每次打开面板都得再对一次账（结果一样，纯浪费）
            ui.activePresetId = null;
            persistPresets();
          }
        })
        .catch(() => {});

      try {
        Promise.resolve(ctx.storage.get('settings'))
          .then(saved => {
            if (saved && typeof saved === 'object') Object.assign(draft, { ...DEFAULTS, ...saved });
            // 已经删掉的选项回落到默认值：老配置里存着 'steps' 的话，
            // 面板上会一个都不高亮、动效又悄悄变回缓出，不如直接改掉。
            if (String(draft.scrollEase) === 'steps') draft.scrollEase = 'out';
            // 间奏：老配置是两个布尔（三点 / 呼吸线），现在合成一个三选一。
            // 不折一下的话，DEFAULTS 里的 'line' 会盖掉"我只要三个点"的老状态，
            // 而且用户一进来点保存就把这个错状态写回去了
            if (saved && !saved.interludeStyle) {
              draft.interludeStyle = (saved.interludeShow === false && saved.interludeLine === false)
                ? 'off'
                : (saved.interludeLine === false ? 'dots' : 'line');
            }
          })
          .catch(() => {});
      } catch (error) {}

      const persistPresets = () => {
        try {
          ctx.storage
            .set('presets', JSON.parse(JSON.stringify(customPresets)))
            .catch(() => {});
          // 删掉当前那套时要把它写成空串。以前只在有值时才写，于是一删就留下一串
          // 指向"已经不存在"的 id；下次打开面板这个 id 谁也匹配不上，面板就退化成
          // "什么都没选中"（抬头「偏离预设 N 项」、按钮「存为新预设」）
          ctx.storage.set('activePreset', ui.activePresetId || '').catch(() => {});
        } catch (error) {}
      };

      // 编辑态开关不进预设，避免应用预设时突然进入拖动模式
      // specDelay 是「这台设备/这副耳机」的延迟，跟着人走不跟着外观走，所以不进预设
      // 套用 / 保存 / 脏检查共用一张表：预设只换外观，不碰窗口类偏好
      const PRESET_SKIP = PRESET_KEEP;
      // 数组 / 对象要复制一份再塞进 draft，否则用户之后调图层顺序会把预设本身改掉
      const cloneVal = v => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);

      // 当前设置的可比较快照（排除编辑态开关）
      const draftJson = () => {
        const obj = {};
        Object.keys(DEFAULTS).forEach(key => {
          if (PRESET_SKIP.indexOf(key) >= 0) return;
          obj[key] = draft[key];
        });
        return JSON.stringify(obj);
      };
      const isDirty = () => draftJson() !== baselineJson();

      // 当前预设「本该长什么样」：选着自建预设就按它自己，选着内置就按内置那套，
      // 一个都没选就按默认值
      const baselineSrc = () => {
        const mine = activeCustomPreset();
        if (mine && mine.data && typeof mine.data === 'object') return mine.data;
        const builtin = BUILTIN_PRESETS.find(item => item.id === ui.activePresetId);
        if (builtin && builtin.data) return builtin.data;
        return DEFAULTS;
      };
      // 抬头那行要把"跟谁比"写出来：只写「偏离预设 1 项」的话，
      // 用户根本不知道这个"预设"是他自己的那套还是代码里的内置套，
      // 一旦选中 id 悬空（见上面 loadActive/loadPresets 的对账），就会显得莫名其妙
      const baseName = () => {
        const mine = activeCustomPreset();
        if (mine) return mine.name;
        const builtin = BUILTIN_PRESETS.find(item => item.id === ui.activePresetId);
        if (builtin) return builtin.name;
        return '默认值';
      };
      // 某个键在预设里的值（预设里没有这个键就退回默认值）
      const baseVal = key => {
        const src = baselineSrc();
        const v = src[key] === undefined ? DEFAULTS[key] : src[key];
        return v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
      };
      // 一批键里，哪些偏离了当前预设 —— 行内那个小圆点、格子的红点、抬头计数都用它。
      // 窗口类偏好本来就不进预设（PRESET_SKIP），不参与，免得这几行永远挂着点
      const changedKeys = keys => (keys || []).filter(key => {
        if (!key || PRESET_SKIP.indexOf(key) >= 0) return false;
        if (!(key in DEFAULTS)) return false;
        return !sameVal(draft[key], baseVal(key));
      });
      const baselineJson = () => {
        const src = baselineSrc();
        const obj = {};
        Object.keys(DEFAULTS).forEach(key => {
          if (PRESET_SKIP.indexOf(key) >= 0) return;
          const v = src[key] === undefined ? DEFAULTS[key] : src[key];
          obj[key] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
        });
        return JSON.stringify(obj);
      };
      // 退回预设：只动那些真偏离了的键，没动的保持原样（反正是同一个值）
      const revertKeys = keys => {
        (keys || []).forEach(key => {
          if (!key || PRESET_SKIP.indexOf(key) >= 0) return;
          if (!(key in DEFAULTS)) return;
          draft[key] = baseVal(key);
        });
        queueSave();
      };
      const revertToPreset = () => revertKeys(Object.keys(DEFAULTS));

      const draftData = () => {
        const data = {};
        Object.keys(DEFAULTS).forEach(key => {
          if (PRESET_SKIP.indexOf(key) >= 0) return;
          const v = draft[key] === undefined ? DEFAULTS[key] : draft[key];
          data[key] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
        });
        return data;
      };

      // —— 预设改名 ——
      // 名字要能自己起：以前固定叫「预设 N」，攒到五六个之后完全分不出谁是谁。
      // 宿主是 Electron 渲染进程，window.prompt 被禁用了，所以输入框只能开在面板里
      const beginNew = () => {
        naming.open = true;
        naming.mode = 'new';
        naming.id = '';
        naming.name = '预设 ' + (customPresets.length + 1);
        // 输入框长在「预设」那一页里。在别的分组点「存为新预设」时要是不过去，
        // 就会变成"点了没反应"—— 面板里根本没有那个框
        view.value = '预设';
      };
      const beginRename = preset => {
        if (!preset) return;
        naming.open = true;
        naming.mode = 'rename';
        naming.id = preset.id;
        naming.name = preset.name;
      };
      const cancelNaming = () => {
        naming.open = false;
        naming.mode = 'new';
        naming.id = '';
        naming.name = '';
      };
      const commitNaming = () => {
        const name = String(naming.name || '').trim().slice(0, 24)
          || '预设 ' + (customPresets.length + 1);
        if (naming.mode === 'rename') {
          const hit = customPresets.find(item => item.id === naming.id);
          if (hit) hit.name = name;
          persistPresets();
        } else {
          const preset = { id: 'p' + Date.now(), name, data: draftData() };
          customPresets.push(preset);
          ui.activePresetId = preset.id;
          persistPresets();
        }
        cancelNaming();
      };

      // 保存到当前选中的预设；内置预设或未选中时另存为新预设（这时才问名字）
      const saveToActive = () => {
        const existing = customPresets.find(item => item.id === ui.activePresetId);
        if (existing) {
          existing.data = draftData();
          persistPresets();
          return;
        }
        beginNew();
      };

      const savePreset = () => beginNew();

      const removePreset = id => {
        const i = customPresets.findIndex(item => item.id === id);
        if (i >= 0) customPresets.splice(i, 1);
        if (ui.activePresetId === id) ui.activePresetId = null;
        persistPresets();
      };

      const isActivePreset = preset => !!preset && ui.activePresetId === preset.id;
      // 当前选中的是不是一套「能改的」预设。内置四套是代码里的底子，只能另存新份
      const activeCustomPreset = () => customPresets.find(item => item.id === ui.activePresetId) || null;

      const queueSave = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          try {
            Promise.resolve(ctx.storage.set('settings', { ...draft })).catch(error =>
              console.warn('[lyric-stage] 保存设置失败', error),
            );
          } catch (error) {
            console.warn('[lyric-stage] 保存设置失败', error);
          }
        }, 300);
      };

      // 套用预设：只换外观，窗口类偏好（PRESET_SKIP）保持原样。
      // 内置预设在 presetData() 里已经删掉了这些键，自建预设是 draftData() 出来的，
      // 两边都齐，所以这里不用再补默认值；preset 里认不出的键（换版本删掉的）直接跳过
      const applyPreset = preset => {
        if (!preset) return;
        const data = preset.data || null;
        if (!data || typeof data !== 'object') return;
        Object.keys(data).forEach(key => {
          if (PRESET_SKIP.indexOf(key) >= 0) return;
          if (!(key in DEFAULTS)) return;
          draft[key] = cloneVal(data[key]);
        });
        ui.activePresetId = preset.id;
        persistPresets();
        // 脏标记不用管：它现在是「跟当前预设现算」，activePresetId 一换就自然变干净
        queueSave();
      };

      // 值和默认值比：对象/数组（图层顺序、每层不透明度）不能只比引用
      const sameVal = (a, b) => {
        if (a === b) return true;
        if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
        try { return JSON.stringify(a) === JSON.stringify(b); } catch (error) { return false; }
      };
      // 恢复默认时要给一份拷贝：bgOrder / layerOpacity 是对象，直接指回 DEFAULTS
      // 之后用户一动就把默认值本身改掉了
      const cloneDefault = key => {
        const v = DEFAULTS[key];
        return v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
      };

      const label = text => h('div', { class: 'ls-t' }, text);
      // 提示里要显示"预设里原来是几"：布尔写成开关，对象（图层顺序那种）不硬塞文字
      const showVal = v => {
        if (typeof v === 'boolean') return v ? '开' : '关';
        if (v === null || v === undefined || v === '') return '';
        if (typeof v === 'object') return '';
        return String(v);
      };
      // 说明文字压小、压淡、两行截断：有些说明能折到四行（「空档高度」那种），
      // 一行就顶掉两个控件的高度。超出的收进 title，鼠标停上去还能看全
      const sub = text => h('div', {
        class: 'ls-d',
        title: typeof text === 'string' ? text : '',
      }, text);

      // 单项恢复默认：只有当前值和 DEFAULTS 不一样时才出现，免得每行都挂个按钮。
      // 调乱了又能单项回退，是这套面板最缺的一样东西（之前只能整组/整份重置）
      const resetDot = keys => {
        const list = (keys || []).filter(Boolean);
        if (!list.length) return null;
        if (!list.some(key => !sameVal(draft[key], DEFAULTS[key]))) return null;
        return h('button', {
          type: 'button',
          class: 'ls-reset-dot',
          title: '恢复默认',
          onClick: () => {
            list.forEach(key => { draft[key] = cloneDefault(key); });
            queueSave();
          },
        }, '↺');
      };

      // 已过段的百分比：轨道用一根 linear-gradient 画（见 .ls-range 的 --ls-p），
      // 不能用 accent-color —— 那个颜色跟不了宿主的主题色
      const pctOf = (key, min, max) => {
        const lo = Number(min);
        const hi = Number(max);
        const span = hi - lo || 1;
        const raw = Number(draft[key]);
        const cur = Math.max(lo, Math.min(hi, Number.isFinite(raw) ? raw : lo));
        return Math.round(((cur - lo) / span) * 100) + '%';
      };

      const slider = (key, min, max, step, fmt) => {
        // 兜一道：draft 里没有这个键、或者存的是个坏值，就按 min 显示。
        // 之前直接把 undefined 传进去 —— value 属性消失（浏览器自己挑个中间值），
        // 旁边的数字变成 "undefined%"。不静默改 draft，只是显示上不炸。
        const rawV = Number(draft[key]);
        const showV = Number.isFinite(rawV) ? rawV : Number(min);
        const node = h('div', { class: 'ls-slider' }, [
          h('input', {
            type: 'range',
            min,
            max,
            step,
            value: showV,
            class: 'ls-range',
            style: { '--ls-p': pctOf(key, min, max) },
            onInput: event => {
              draft[key] = Number(event.target.value);
              queueSave();
            },
          }),
          h('span', { class: 'ls-val' }, fmt(showV)),
        ]);
        node.__lsKeys = [key];
        // 把格式化函数挂上去：行内「预设 62%」要跟当前值同一个单位
        node.__lsFmt = fmt;
        return node;
      };

      const tag = (node, text) => {
        if (node) node.__lsText = String(text || '').toLowerCase();
        return node;
      };

      // 开关本身只有那颗胶囊（38×22，见 .ls-sw），文字交给 field 去排 ——
      // 这样「标签在左、控件在右」这条对齐规则对开关和滑块是同一套
      const toggle = (key, text, hint) => {
        const box = h('label', { class: 'ls-sw' }, [
          h('input', {
            type: 'checkbox',
            checked: draft[key],
            onChange: event => {
              draft[key] = event.target.checked;
              queueSave();
            },
          }),
          h('i'),
        ]);
        box.__lsKeys = [key];
        return field(text, box, hint);
      };

      // 选项一律占满整行、做成胶囊：8 个选项的「滚动缓动」挤在 208px 的控件列里
      // 会折成三行、每行长度都不一样，看着像撒了一地
      const segment = (key, options, cur) => {
        // cur：可选，用来指定"哪个选项算选中"。默认就是 draft[key]，
        // 但「层顺序」这项在 2 层/3 层下共用同一个键，值得把当前值先归一化再比 ——
        // 否则切回 2 层时 '012' 和 '01' 对不上，整排按钮会没有一个亮的。
        const active = cur === undefined ? draft[key] : cur;
        const node = h('div', { class: 'ls-seg' }, options.map(option =>
          h('button', {
            type: 'button',
            class: 'ls-seg-b' + (active === option.value ? ' on' : ''),
            onClick: () => {
              draft[key] = option.value;
              queueSave();
            },
          }, option.label)));
        node.__lsKeys = [key];
        node.__lsBlock = true;
        // 预设里存的是枚举值（'beam'），直接写出来是「预设 beam」—— 没人知道那是什么。
        // 挂个格式化函数把它翻回胶囊上的字（「边缘光」），和当前值用的是同一套说法。
        // 兜底给 showVal：值不在选项里（老配置里留着的废弃枚举）时不至于变成空。
        node.__lsFmt = value => {
          const hit = options.find(option => String(option.value) === String(value));
          return hit ? hit.label : showVal(value);
        };
        return node;
      };

      // 曲线预览：横轴 = 时间，纵轴 = 进度。那条 y=1 的虚线就是"到位"，
      // 曲线冲到它上面去就是回弹，掉到它下面就是还没到 —— 不管手里是贝塞尔还是弹簧，
      // 只要能给出 t→进度 的采样函数就能画，所以这里接的是一个 sampler 而不是四个滑块值。
      const curveBox = sample => {
        const X = x => 6 + x * 108;
        // 纵向把整个可调范围（−0.5 ~ 2.0）都画进去，调到极限也不会被裁掉
        const Y = y => 58 - ((y + 0.5) / 2.5) * 52;
        let path = '';
        for (let i = 0; i <= 40; i += 1) {
          const t = i / 40;
          path += (i ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(sample(t)).toFixed(1);
        }
        return h('svg', {
          width: '120',
          height: '64',
          viewBox: '0 0 120 64',
          style: { display: 'block', flex: '0 0 auto' },
        }, [
          h('line', { x1: 6, y1: Y(0), x2: 114, y2: Y(0), stroke: 'rgba(128,128,128,.35)', 'stroke-width': '1' }),
          h('line', { x1: 6, y1: Y(1), x2: 114, y2: Y(1), stroke: 'rgba(128,128,128,.3)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }),
          h('path', { d: path, fill: 'none', stroke: ACCENT, 'stroke-width': '2', 'stroke-linecap': 'round' }),
        ]);
      };
      const easeCurve = () => {
        const g = (v, d) => Math.max(0, Math.min(100, Number.isFinite(Number(v)) ? Number(v) : d)) / 100;
        const gy = (v, d) => Math.max(-50, Math.min(200, Number.isFinite(Number(v)) ? Number(v) : d)) / 100;
        const x1 = g(draft.easeX1, 22);
        const y1 = gy(draft.easeY1, 61);
        const x2 = g(draft.easeX2, 36);
        const y2 = gy(draft.easeY2, 100);
        return curveBox(t => {
          const u = 1 - t;
          return 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t;
        });
      };

      // 弹簧预览：和 window.js 里同一套闭式解（公式与理由写在那儿），这里只负责画。
      // 时间轴同样按"自然收敛时间"归一化，所以曲线右端一定落在 1，和真的 CSS 曲线一致。
      const springPrev = (() => {
        const k = Math.max(40, Math.min(400, Number(draft.springK) || 180));
        const z = Math.max(0.35, Math.min(1.6, (Number(draft.springZ) || 80) / 100));
        const w0 = Math.sqrt(k);
        const x = t => {
          if (z < 0.999) {
            const wd = w0 * Math.sqrt(1 - z * z);
            return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
          }
          if (z <= 1.001) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
          const r = Math.sqrt(z * z - 1);
          const a = -w0 * (z - r);
          const b = -w0 * (z + r);
          return 1 + (-(z + r) / (2 * r)) * Math.exp(a * t) + ((z - r) / (2 * r)) * Math.exp(b * t);
        };
        let T = 0.12;
        {
          // 和 window.js 同一套：包络衰减到 0.4% 的时间，闭式；过阻尼走慢的那个实根
          const lam = z < 1 ? z * w0 : w0 * (z - Math.sqrt(z * z - 1));
          T = 5.5 / Math.max(0.5, lam);
        }
        return {
          sample: t => x(t * T),
          ms: Math.max(160, Math.min(1150, Math.round(T * 1000))),
        };
      })();

      // 一行两项：标签在左、控件在右。控件列是 auto 宽（滑块自己定 170px、
      // 开关 38px），所以右边那条边永远齐着卡片内边距，不会像以前那样跟着标签长短跳
      const field = (text, control, hint) => {
        const keys = (control && control.__lsKeys) || [];
        const block = !!(control && control.__lsBlock);
        // 这一行偏离了当前预设就在标题前面点一个小圆点，鼠标停上去能看预设里的原值
        const chg = changedKeys(keys);
        const fmt = (control && control.__lsFmt) || null;
        const was = chg
          .map(key => {
            const v = baseVal(key);
            if (fmt) {
              try { return String(fmt(v)); } catch (error) {}
            }
            return showVal(v);
          })
          .filter(Boolean)
          .join(' / ');
        const node = h('div', { class: 'ls-row' + (block ? ' is-block' : '') }, [
          h('div', { class: 'ls-row-txt' }, [
            h('div', { class: 'ls-tline' }, [
              chg.length
                ? h('i', {
                  class: 'ls-chg',
                  title: was ? '预设里是 ' + was : '这一项和预设不一样',
                })
                : null,
              label(text),
              // 光有个点还是看不出「原来是多少」，索性把预设里的值写出来；
              // 它本身也是个按钮 —— 点一下就把这一项退回预设值
              chg.length && was
                ? h('button', {
                  type: 'button',
                  class: 'ls-was',
                  title: '还原成预设里的 ' + was + '（点这里）',
                  onClick: event => {
                    if (event && event.stopPropagation) event.stopPropagation();
                    revertKeys(chg);
                  },
                }, '预设 ' + was)
                : null,
              resetDot(keys),
            ]),
            hint ? sub(hint) : null,
          ]),
          block ? control : h('div', { class: 'ls-ctl' }, [control]),
        ]);
        node.__lsText = (text + ' ' + (hint || '')).toLowerCase();
        node.__lsKeys = keys;
        return node;
      };

      // 从属项：左侧一条细线 + 缩进，让人一眼看出它属于上面那个开关
      const indent = node => {
        if (!node) return node;
        const wrap = h('div', { class: 'ls-indent' }, [node]);
        if (node.__lsText) wrap.__lsText = node.__lsText;
        if (node.__lsKeys) wrap.__lsKeys = node.__lsKeys;
        return wrap;
      };
      const subField = (text, control, hint) => indent(field(text, control, hint));

      // 层分布：一个槽位一行（最底层 / 中间层 / 最上层）。存进 waveSlot 的仍然是
      // 老格式 ——「从最底到最上的频段排列」字符串，所以存档不用迁移。
      // 位置 = 槽位，数字 = 频段；槽位决定这一层的幅度/不透明/模糊与绘制先后
      //（window.js 里按槽位读 LAYER_STYLE 和 waveOpa*/waveBlur*），频段只决定
      // 这一层画哪条曲线、彩虹模式下是什么颜色。
      //
      // 每行给出的是"把这一格换成某频段之后的完整排列"：
      // 如果那个频段已经占着别的槽，两边就对调。
      // 这样槽位永远是一个完整排列，不会出现"两个槽都是低频、高频不见了"。
      const waveSlotRows = on => {
        if (!on) return [];
        const n = Number(draft.layers) >= 3 ? 3 : 2;
        const BAND = ['低', '中', '高'];
        // 归一化：去重、补齐、截断。老存档里可能是 '012' 而现在是 2 层，
        // 也可能是个被手改坏的字符串 —— 一律先压成一个合法的排列。
        let cur = String(draft.waveSlot || '012')
          .split('')
          .map(Number)
          .filter(v => Number.isInteger(v) && v >= 0 && v < n);
        cur = cur.filter((v, i) => cur.indexOf(v) === i);
        for (let i = 0; i < n; i += 1) if (cur.indexOf(i) < 0) cur.push(i);
        cur = cur.slice(0, n);
        const curStr = cur.join('');
        const names = n >= 3 ? ['最底层', '中间层', '最上层'] : ['最底层', '最上层'];
        return names.map((label, slot) => {
          const seg = segment('waveSlot',
            Array.from({ length: n }, (_, band) => {
              const arr = cur.slice();
              const at = arr.indexOf(band);
              if (at >= 0 && at !== slot) arr[at] = arr[slot];
              arr[slot] = band;
              return { label: BAND[band], value: arr.join('') };
            }),
            curStr);
          // 行内「预设 X」按这一行的槽位翻译：预设值可能是别的排列，直接拿整串去
          // 匹配选项会匹配不到，界面上就冒出「预设 012」这种看不懂的字
          seg.__lsFmt = value => {
            const str = String(value == null ? '' : value);
            const v = Number(str[slot]);
            return Number.isInteger(v) && BAND[v] ? BAND[v] : showVal(value);
          };
          // 提示只挂在最后一行，几行都挂同一条太吵
          return subField(label, seg,
            slot === n - 1
              ? '选的是这一层画哪个频段：最底层垫在后面、默认最虚，最上层压在最前、默认最实；不透明和模糊跟着层走，彩虹色仍按频段'
              : '');
        });
      };

      // 组内小标题：和 view 里的分组不是一回事 —— 分组是总览里的一格，
      // 这里只是把一组里的控件再分一小段（3D 那组按 X/Y/Z 轴分）
      const subTitle = text => {
        const node = h('div', { class: 'ls-subtitle' }, text);
        node.__lsText = String(text).toLowerCase();
        return node;
      };

      // —— 背景叠层顺序 ——
      // 数组越靠后 = 画得越晚 = 越在上层。和 window.js 里的 BG_KEYS 保持一致。
      const BG_KEYS = ['cover', 'glow', 'side', 'grain'];
      const BG_LABELS = { cover: '背景封面', glow: '频谱光晕', side: '侧光', grain: '颗粒噪点' };
      const bgOrderList = () => {
        const raw = draft.bgOrder;
        const arr = (Array.isArray(raw) ? raw : []).filter(k => BG_KEYS.indexOf(k) >= 0);
        BG_KEYS.forEach(k => { if (arr.indexOf(k) < 0) arr.push(k); });
        return arr;
      };
      // 对应开关没打开就不在列表里出现，省得对着一个根本不存在的东西调顺序
      const layerOn = key => {
        if (key === 'cover') return !!draft.bgCover;
        if (key === 'glow') return !!draft.bgGlow;
        if (key === 'side') return !!draft.sideBars;
        if (key === 'grain') return (!!draft.bgGlow || !!draft.sideBars) && draft.grain !== false;
        return false;
      };
      const visibleOrder = () => bgOrderList().filter(layerOn);
      const opOf = key => {
        const o = draft.layerOpacity;
        const v = o && typeof o === 'object' ? Number(o[key]) : 100;
        return Math.max(0, Math.min(100, Number.isFinite(v) ? v : 100));
      };
      const setOp = (key, v) => {
        draft.layerOpacity = { ...(draft.layerOpacity || {}), [key]: v };
        queueSave();
      };
      // 只和"下一个可见层"换位：中间那些没打开的层位置不变，视觉上就是上移/下移一格
      const moveLayer = (key, dir) => {
        const vis = visibleOrder();
        const i = vis.indexOf(key);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= vis.length) return;
        const arr = bgOrderList().slice();
        const a = arr.indexOf(key);
        const b = arr.indexOf(vis[j]);
        if (a < 0 || b < 0) return;
        arr[a] = vis[j];
        arr[b] = key;
        draft.bgOrder = arr;
        queueSave();
      };
      const orderBlock = () => {
        const list = visibleOrder();
        if (!list.length) {
          return tag(h('div', { class: 'ls-empty' }, '（上面几个开关都关着，没有可排序的图层）'), '图层顺序 空');
        }
        const arrow = (glyph, disabled, onClick) =>
          h('button', {
            type: 'button',
            class: 'ls-mini',
            disabled,
            onClick,
            style: { opacity: disabled ? '.22' : '', cursor: disabled ? 'default' : 'pointer' },
          }, glyph);
        const node = tag(h('div', { class: 'ls-layers' },
          list.map((key, i) =>
            h('div', { key, class: 'ls-layer' }, [
              h('div', { class: 'ls-layer-h' }, [
                h('span', { class: 'ls-layer-no' }, String(i + 1)),
                h('span', { class: 'ls-layer-nm' }, BG_LABELS[key] || key),
                arrow('↑', i === 0, () => moveLayer(key, -1)),
                arrow('↓', i === list.length - 1, () => moveLayer(key, 1)),
              ]),
              // 每层自己的不透明度：封面是实图，压在光晕上面就只能靠这个透出来
              h('div', { class: 'ls-layer-op' }, [
                h('input', {
                  type: 'range',
                  min: 0,
                  max: 100,
                  step: 5,
                  value: opOf(key),
                  class: 'ls-range',
                  style: { '--ls-p': opOf(key) + '%' },
                  onInput: event => setOp(key, Number(event.target.value)),
                }),
                h('span', { class: 'ls-val', style: { minWidth: '34px' } }, opOf(key) + '%'),
              ]),
            ]),
          )), '图层顺序 背景封面 频谱光晕 侧光 颗粒噪点 不透明度');
        node.__lsKeys = ['bgOrder', 'layerOpacity'];
        return node;
      };

      // 内联输入框：回车确认、Esc 取消，挂上去就聚焦并全选（默认名是「预设 N」，
      // 直接打字就能盖掉）。用 onVnodeMounted 而不是函数式 ref —— 函数 ref 每次
      // 重渲染都会换一个新箭头，Vue 会先解绑再绑一次，等于每敲一个字就重选一遍
      const nameInput = (onDone, onCancel) =>
        h('div', { class: 'ls-naming' }, [
          h('input', {
            class: 'ls-input',
            value: naming.name,
            placeholder: '给它起个名字',
            maxlength: 24,
            onInput: event => { naming.name = event.target.value; },
            onKeydown: event => {
              if (event.key === 'Enter') { event.preventDefault(); onDone(); }
              if (event.key === 'Escape') { event.preventDefault(); onCancel(); }
            },
            onVnodeMounted: el => { try { el.focus(); el.select(); } catch (error) {} },
          }),
          h('button', { type: 'button', class: 'ls-pill primary', onClick: onDone }, '确定'),
          h('button', { type: 'button', class: 'ls-pill', onClick: onCancel }, '取消'),
        ]);

      const presetRow = () => {
        const pill = (preset, removable) => {
          const active = isActivePreset(preset);
          if (naming.open && naming.mode === 'rename' && naming.id === preset.id) {
            return h('div', { key: preset.id, class: 'ls-naming' }, [nameInput(commitNaming, cancelNaming)]);
          }
          return h('div', { key: preset.id, class: 'ls-pill-group' }, [
            h('button', {
              type: 'button',
              class: 'ls-pill' + (active ? ' on' : '') + (removable ? ' ls-pill-l' : ''),
              title: active ? '当前预设：' + preset.name : '套用「' + preset.name + '」',
              onClick: () => applyPreset(preset),
            }, preset.name),
            // 内置预设不给改名/删：它们是代码里的四套底子，改了下次更新就没了
            removable
              ? h('button', {
                type: 'button',
                class: 'ls-pill ls-pill-x',
                title: '重命名',
                onClick: () => beginRename(preset),
              }, '✎')
              : null,
            removable
              ? h('button', {
                type: 'button',
                class: 'ls-pill ls-pill-x',
                title: '删除这个预设',
                onClick: () => removePreset(preset.id),
              }, '×')
              : null,
          ]);
        };

        const cur = activePreset();
        const head = h('div', { class: 'ls-preset-head' }, [
          '当前 ',
          h('b', null, cur ? cur.name : '未保存'),
          isDirty() ? '· 有改动未保存' : '· 与预设一致',
        ]);

        const line = h('div', { class: 'ls-preset-line' }, [
          ...BUILTIN_PRESETS.map(preset => pill(preset, false)),
          ...customPresets.map(preset => pill(preset, true)),
          // 有未保存的改动时出现
          isDirty()
            ? h('button', {
              type: 'button',
              class: 'ls-pill primary',
              title: '把当前设置保存到选中的预设（内置预设会另存为新预设）',
              onClick: saveToActive,
            }, '保存')
            : null,
          h('button', {
            type: 'button',
            class: 'ls-pill dash',
            title: '把当前设置存为新预设',
            onClick: savePreset,
          }, '+ 新建'),
        ]);

        // 新建时的输入框另起一行：挤在胶囊堆里只剩 100px 宽，名字一长就被截成省略号
        return tag(h('div', { class: 'ls-preset-block' }, [
          head,
          line,
          naming.open && naming.mode === 'new' ? nameInput(commitNaming, cancelNaming) : null,
        ]), '预设 新建 保存 删除 内置 自定义 命名');
      };

      // —— 预设导入 / 导出 ——
      // 导出的是一份可读 JSON，粘贴就能给别人；导入时把 settings 里认识的键挑出来，
      // 新增的键、旧格式（只有 colors）都会被安全忽略。
      const ioBtn = (text, onClick, primary) =>
        h('button', {
          type: 'button',
          class: 'ls-pill' + (primary ? ' primary' : ''),
          onClick,
        }, text);

      const copyText = async text => {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch (error) {}
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          const ok = document.execCommand('copy');
          document.body.removeChild(ta);
          return ok;
        } catch (error) {
          return false;
        }
      };

      const openExport = () => {
        // 优先只导出"当前选中的自建预设"，没选中才导出全部
        const active = customPresets.find(item => item.id === ui.activePresetId) || null;
        const list = active ? [active] : customPresets.slice();
        if (!list.length) {
          io.mode = 'export';
          io.text = '';
          io.msg = '还没有自己新建的预设，先点「保存」或「+」建一个';
          return;
        }
        io.mode = 'export';
        io.msg = active
          ? '已生成「' + active.name + '」'
          : '未选中自建预设，已导出全部 ' + list.length + ' 个';
        io.text = JSON.stringify({
          app: 'echomusic-lyric-stage',
          v: 1,
          exportedAt: new Date().toISOString(),
          presets: list.map(item => ({ name: item.name, data: item.data })),
        }, null, 2);
      };

      const doImport = () => {
        let raw = String(io.text || '').trim();
        if (!raw) {
          io.msg = '先粘贴 JSON 再导入';
          return;
        }
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch (error) {
          io.msg = 'JSON 解析失败：' + (error && error.message ? error.message : '格式不对');
          return;
        }
        const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.presets) ? parsed.presets : null);
        if (!list) {
          io.msg = '没找到 presets 数组';
          return;
        }
        let added = 0;
        let firstId = '';
        list.forEach(item => {
          if (!item || typeof item !== 'object') return;
          const src = item.data && typeof item.data === 'object' ? item.data : null;
          if (!src) return;
          const data = {};
          Object.keys(DEFAULTS).forEach(key => {
            if (PRESET_SKIP.indexOf(key) >= 0) return;
            if (src[key] !== undefined) data[key] = src[key];
          });
          if (!Object.keys(data).length) return;
          let name = String(item.name || '导入预设').slice(0, 24);
          if (customPresets.some(p => p.name === name)) {
            let n = 2;
            while (customPresets.some(p => p.name === name + ' ' + n)) n += 1;
            name = name + ' ' + n;
          }
          const id = 'p' + Date.now() + '_' + added;
          customPresets.push({ id, name, data });
          if (!firstId) firstId = id;
          added += 1;
        });
        if (!added) {
          io.msg = '里面没有可用的预设';
          return;
        }
        // 导入完直接把这套设成当前预设：以前不设，落库的 activePreset 还是旧值
        // （甚至指向已经删掉的那套），面板就认为"什么都没选中"——
        // 抬头写「偏离预设 N 项」、保存按钮写「存为新预设」，等于白导一遍
        ui.activePresetId = firstId;
        persistPresets();
        io.mode = '';
        io.text = '';
        io.msg = '已导入 ' + added + ' 个预设';
      };

      const presetIo = () => tag(h('div', { class: 'ls-io' }, [
        h('div', { class: 'ls-io-bar' }, [
          ioBtn('导出 JSON', openExport),
          ioBtn('导入 JSON', () => {
            io.mode = io.mode === 'import' ? '' : 'import';
            io.msg = '';
            if (io.mode === 'import') io.text = '';
          }),
          io.msg ? h('span', { class: 'ls-note', style: { padding: '0' } }, io.msg) : null,
        ]),
        io.mode
          ? h('textarea', {
            class: 'ls-area',
            value: io.text,
            readOnly: io.mode === 'export',
            rows: 6,
            spellcheck: false,
            onInput: event => { io.text = event.target.value; },
            onClick: event => { if (io.mode === 'export') event.target.select(); },
          })
          : null,
        io.mode === 'export'
          ? h('div', { class: 'ls-io-bar' }, [
            ioBtn('复制全部', async () => {
              const ok = await copyText(io.text);
              io.msg = ok ? '已复制，直接粘贴给别人就行' : '复制被拒绝，请点文本框手动 Ctrl+C';
            }, true),
            ioBtn('收起', () => { io.mode = ''; }),
          ])
          : null,
        io.mode === 'import'
          ? h('div', { class: 'ls-io-bar' }, [
            ioBtn('导入', doImport, true),
            ioBtn('取消', () => { io.mode = ''; io.msg = ''; }),
          ])
          : null,
      ]), '预设 导入 导出 json 分享 备份');

      // 分组标题只作为一个"标记"参与后面的分组/折叠/搜索，不当 VNode 直接渲染
      const groupTitle = text => ({ __lsTitle: text });

      const ago = ts => {
        const d = Date.now() - Number(ts || 0);
        if (!isFinite(d) || d < 0) return '';
        if (d < 60000) return '刚刚';
        const m = Math.round(d / 60000);
        if (m < 60) return m + ' 分钟前';
        return Math.round(m / 60) + ' 小时前';
      };

      const healthBlock = () =>
        tag(h('div', { class: 'ls-health' }, [
          h('div', null, [
            '浮窗运行状态 ',
            health.tick
              ? h('b', { style: { color: '#ff7b7b' } }, '渲染异常')
              : h('b', { style: { color: '#3ddc8a' } }, '正常'),
          ]),
          health.tick
            ? h('div', { style: { color: '#ff9b9b', wordBreak: 'break-word' } },
              health.tick.msg + (health.tick.at ? '（' + ago(health.tick.at) + '）' : ''))
            : null,
          health.tick
            ? h('button', {
              type: 'button',
              class: 'ls-pill',
              style: { justifySelf: 'start', marginTop: '2px' },
              onClick: () => {
                health.tick = null;
                try { ctx.storage.set('tickError', null).catch(() => {}); } catch (error) {}
              },
            }, '清除提示')
            : null,
          health.chars
            ? h('div', null, health.chars.has
              ? '当前歌曲：有逐字时间轴'
              : (draft.charMode === 'always'
                ? '当前歌曲：没有逐字时间轴 — 已按「始终」模式均分模拟逐字'
                : '当前歌曲：没有逐字时间轴 — 逐字样式（渐变/描边/跳字）不会生效'))
            : h('div', { style: { color: 'rgba(255,255,255,.4)' } }, '逐字检测：等待播放'),
        ]), '运行状态 异常 自检 逐字 时间轴');

// 把扁平的 items 拆成「分组 → 条目」。分组是总览里的一格，也是详情页的一屏；
      // 键要递归收集（有些项包了一层：弹簧参数、缓动曲线、图层顺序），
      // 只看顶层节点会漏掉里面那几项，「重置本组」就只重置一半
      const collectKeys = (node, out) => {
        if (!node || typeof node !== 'object') return out;
        if (Array.isArray(node)) {
          node.forEach(child => collectKeys(child, out));
          return out;
        }
        if (node.__lsKeys) node.__lsKeys.forEach(key => out.push(key));
        const kids = node.children;
        if (Array.isArray(kids)) collectKeys(kids, out);
        return out;
      };

      const splitGroups = nodes => {
        const groups = [];
        let cur = { title: null, items: [] };
        nodes.forEach(node => {
          if (!node) return;
          if (node.__lsTitle !== undefined) {
            if (cur.title || cur.items.length) groups.push(cur);
            cur = { title: node.__lsTitle, items: [] };
            return;
          }
          cur.items.push(node);
        });
        if (cur.title || cur.items.length) groups.push(cur);
        return groups.map(group => {
          const keys = collectKeys(group.items, []);
          // 去重：field() 把 control 的键挂到了自己身上，control 又是它的子节点
          return { ...group, keys: keys.filter((key, i) => keys.indexOf(key) === i) };
        });
      };

      const icon = name => h('svg', {
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.7',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      }, [h('path', { d: GROUP_ICONS[name] || GROUP_ICONS.info })]);

      // —— 总览格子里那句摘要 ——
      // 一格只放得下一句「主值」加一句「细节」，所以这里的活是"挑最该看的那个数"：
      // 窗口看背景不透明度、频谱看形态、3D 看开关、其他看运行状态。
      // 全部按 draft 现算，不写死文案 —— 格子里显示什么，点进去就是什么
      const FONT_NAME = { system: '默认', yahei: '黑体', song: '宋体', kai: '楷体', round: '圆体' };
      const ALIGN_NAME = { center: '居中', left: '左对齐' };
      const LAYOUT_NAME = { continuous: '连续', fixed: '固定行槽' };
      const EASE_NAME = { spring: '弹簧', out: '缓出', linear: '线性', in: '缓入', inout: '双缓', sharp: '急停', elastic: '弹性', custom: '自定义' };
      const SPEC_NAME = { wave: '波浪', bars: '柱形', ring: '圆环', off: '关闭' };
      const INTER_NAME = { dots: '三个点', line: '一条线', off: '不显示' };
      const TRANS_NAME = { off: '不显示', cur: '当前行', all: '全部' };
      const CHAR_NAME = { fill: '渐变', stroke: '描边', jump: '跳字' };
      const COLOR_NAME = { accent: '封面色', gray: '灰阶', custom: '自定义' };
      const SIDE_NAME = { ticks: '刻度', beam: '边缘光', wing: '星翼' };
      const SIDE_COLOR_NAME = { spec: '频谱色', cover: '封面色', custom: '自定义' };
      const GLOW_NAME = { line: '整句辉光', char: '逐字辉光', off: '无辉光' };
      const pick = (map, key) => (map[key] !== undefined ? map[key] : String(key || '—'));
      const onOff = v => (v ? '开' : '关');
      const degOf = v => {
        const n = Number(v) || 0;
        return (n > 0 ? '+' : '') + n + '°';
      };
      const ICON_OF = {
        '预设': 'star', '窗口': 'window', '封面': 'disc', '排版': 'align', '内容': 'type',
        '动效': 'zap', '文字样式': 'sliders', '3D 歌词': 'cube', '频谱': 'wave', '侧边': 'panel',
        '图层顺序': 'layers', '播放控制条': 'play', '其他': 'info',
      };

      const activePreset = () => {
        const id = ui.activePresetId;
        return BUILTIN_PRESETS.find(item => item.id === id)
          || customPresets.find(item => item.id === id)
          || null;
      };

      const TILE_INFO = {
        '预设': () => {
          const cur = activePreset();
          return {
            // 一套都没套过时，draft 就是 DEFAULTS，写「未保存」会让人以为丢了东西
            big: cur ? cur.name : (isDirty() ? '未保存' : '默认外观'),
            sub: '内置 ' + BUILTIN_PRESETS.length + ' 套 · 自建 ' + customPresets.length + ' 套',
          };
        },
        '窗口': () => ({
          big: draft.bgOpacity + '%',
          sub: '不透明 · 标题' + (draft.metaShow === false ? '关' : ' ' + draft.metaSize + 'px'),
        }),
        '封面': () => ({
          big: '背景' + onOff(draft.bgCover),
          sub: '角标 ' + (draft.cornerCover ? draft.cornerCoverSize + 'px' : '关')
            + ' · 主图 ' + (draft.coverStage ? draft.coverStageCol + '%' : '关'),
        }),
        '排版': () => ({
          big: pick(LAYOUT_NAME, draft.layoutMode) + ' · ' + pick(ALIGN_NAME, draft.lyricAlign),
          sub: (Number(draft.lineGap) / 100).toFixed(2) + '× 行距 · ' + pick(FONT_NAME, draft.fontFamily),
        }),
        '内容': () => ({
          big: '间奏 ' + pick(INTER_NAME, draft.interludeStyle),
          sub: '翻译 ' + pick(TRANS_NAME, draft.transMode) + ' · 逐字 ' + pick(CHAR_NAME, draft.charStyle),
        }),
        '动效': () => {
          const on = [
            draft.lineEnter ? '入场' : '',
            draft.breath ? '呼吸' : '',
            draft.floatOn ? '浮动' : '',
            draft.fanOn ? '扇形' : '',
            draft.pulseOn ? '脉冲' : '',
          ].filter(Boolean);
          return { big: pick(EASE_NAME, draft.scrollEase), sub: on.length ? on.join(' · ') : '全部关闭' };
        },
        '文字样式': () => ({
          big: pick(GLOW_NAME, draft.lineGlow),
          sub: '已唱 ' + pick(COLOR_NAME, draft.playedColorMode) + ' · 模糊 ' + (Number(draft.rowBlur) || 0) + '%',
        }),
        '3D 歌词': () => ({
          big: draft.d3On ? '开启' : '关闭',
          sub: 'X ' + degOf(draft.d3Xb) + ' · Y ' + degOf(draft.d3Yb) + ' · Z ' + degOf(draft.d3Zb),
        }),
        '频谱': () => ({
          big: pick(SPEC_NAME, draft.spectrumStyle),
          sub: pick(COLOR_NAME, draft.specColorMode)
            + (draft.spectrumStyle === 'wave' && draft.waveStyle === 'ripple' ? ' · 浪尖回声' : '')
            + ' · 高 ' + draft.spectrumHeight + '%',
        }),
        '侧边': () => ({
          big: draft.sideBars ? pick(SIDE_NAME, draft.sideMode) : '关闭',
          sub: draft.sideBars
            ? (draft.sideMode === 'ticks'
                ? draft.tickCount + ' 条 · '
                : draft.sideMode === 'wing'
                  ? '翼展 ' + (Number(draft.wingSpan) || 76) + 'px · '
                  : '厚 ' + draft.sideWidth + 'px · ')
              + pick(SIDE_COLOR_NAME, draft.sideColorMode)
            : '不显示律动',
        }),
        '图层顺序': () => ({
          big: visibleOrder().length + ' 层',
          sub: visibleOrder().map(key => BG_LABELS[key]).join(' › '),
        }),
        '播放控制条': () => ({
          big: draft.ctrlShow ? '显示' : '隐藏',
          sub: '位置 ' + Math.round(draft.ctrlX) + ', ' + Math.round(draft.ctrlY) + ' · ' + draft.ctrlScale + '%',
        }),
        '其他': () => ({
          big: health.tick ? '异常' : '正常',
          sub: '进度条 ' + onOff(draft.progress) + ' · 穿透 ' + onOff(draft.clickThrough),
        }),
      };

      // 「改过没有」有两套口径，别混用：
      //   · segDirty  —— 跟默认值比，管「重置本组」出不出现（那个按钮推的正是默认值）
      //   · baseDirty —— 跟当前预设比，管行内小圆点、格子红点、抬头那句「偏离预设 N 项」
      //     （用户想看的其实是"我这次改了什么"，默认值是另一回事）
      const segDirty = group => group.keys.filter(key => !sameVal(draft[key], DEFAULTS[key]));
      const baseDirty = group => changedKeys(group.keys);

      const searchInput = () =>
        h('input', {
          type: 'text',
          class: 'ls-search',
          placeholder: '搜索设置…',
          value: search.value,
          onInput: event => { search.value = event.target.value; },
        });

      // 便当总览：13 组各占一格，先把「现在是什么样」摊在明面上，
      // 想改哪一组再点进去 —— 比把几十行控件摞成一根长条好找
      const bentoNode = groups => h('div', { class: 'ls-bento' },
        groups.map(group => {
          const info = TILE_INFO[group.title] ? TILE_INFO[group.title]() : { big: '', sub: '' };
          const dirty = baseDirty(group);
          const hero = group.title === '预设';
          const open = () => { search.value = ''; view.value = group.title; };
          return h('div', {
            key: group.title,
            class: 'ls-tile' + (hero ? ' is-hero' : ''),
            role: 'button',
            tabindex: '0',
            title: group.title + ' · ' + group.keys.length + ' 项',
            onClick: open,
            onKeydown: event => {
              if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
            },
          }, [
            h('div', { class: 'ls-tile-h' }, [icon(ICON_OF[group.title] || 'info'), h('span', null, group.title)]),
            dirty.length ? h('span', { class: 'ls-tile-dot' }) : null,
            h('div', {
              class: 'ls-tile-big',
              style: group.title === '其他' ? { color: health.tick ? '#ff7b7b' : '#3ddc8a' } : null,
            }, info.big),
            // 四套内置预设直接在总览里能套：这一格空着也是空着，
            // 而「换一套观感」是进来之后最常做的第一件事
            hero
              ? h('div', { class: 'ls-preset-mini' }, BUILTIN_PRESETS.map(preset => {
                const on = isActivePreset(preset);
                return h('button', {
                  key: preset.id,
                  type: 'button',
                  class: 'ls-mini-row' + (on ? ' on' : ''),
                  title: '套用「' + preset.name + '」',
                  onClick: event => { event.stopPropagation(); applyPreset(preset); },
                }, [
                  h('i', { style: { background: preset.data && preset.data.lyricColor ? preset.data.lyricColor : '#888' } }),
                  h('span', null, preset.name),
                  on ? h('em', null, '当前') : null,
                ]);
              }))
              : null,
            h('div', { class: 'ls-tile-sm', title: info.sub }, info.sub),
          ]);
        }));

      const homeNode = groups => {
        const q = String(search.value || '').trim().toLowerCase();
        const changed = groups.reduce((n, group) => n + baseDirty(group).length, 0);
        return h('div', { class: 'ls-home' }, [
          h('div', { class: 'ls-top' }, [
            h('div', { class: 'ls-head-txt' }, [
              h('div', { class: 'ls-title' }, '词幕设置'),
              h('div', { class: 'ls-sub' }, changed
                // 不写「自动保存」：设置是即时生效的，但那是「存进插件」，
                // 不等于「存进预设」。这两件事混在一起，用户会以为关掉面板就等于存盘了
                ? '偏离预设 ' + changed + ' 项 · 还没保存'
                : groups.length + ' 组 · 点一下进去调'),
            ]),
            h('div', { class: 'ls-spacer' }),
            searchInput(),
          ]),
          q ? resultsNode(groups) : bentoNode(groups),
        ]);
      };

      // 搜索结果沿用旧的「按分组分段」，但只在总览里出现：
      // 详情页里再放一个搜索框，会把「只看这一组」的边界搞糊
      const resultsNode = groups => {
        const q = String(search.value || '').trim().toLowerCase();
        const out = [];
        let total = 0;
        groups.forEach(group => {
          const list = group.items.filter(node => node.__lsText && node.__lsText.indexOf(q) >= 0);
          if (!list.length) return;
          total += list.length;
          out.push(h('div', { class: 'ls-group-label' }, group.title + ' · ' + list.length));
          out.push(h('div', { class: 'ls-card' }, list));
        });
        if (!total) out.push(h('div', { class: 'ls-empty' }, '没有匹配的设置项，换个关键词试试'));
        return h('div', { class: 'ls-scroll' }, out);
      };

      const detailNode = groups => {
        const group = groups.find(item => item.title === view.value) || groups[0];
        // 抬头写「偏离预设」（跟行内小圆点同一口径），按钮管的是"能不能整组推回默认"
        const dirty = baseDirty(group);
        const resettable = segDirty(group).length;
        // 这三种按钮只在"有改动 / 有可重置项"时出现，「预设」页一颗都没有。
        // 「预设」页不留空容器：窄窗下 .ls-acts 会占满第二行，空着也占一条 7px 的缝
        const acts = [
              // 改坏了想退回去：把偏离预设的项一次性还原成预设里的值（不是默认值）
              group.title !== '预设' && isDirty()
                ? h('button', {
                  type: 'button',
                  class: 'ls-ghost',
                  title: '把所有改动退回到当前预设里的值',
                  onClick: () => revertToPreset(),
                }, '还原')
                : null,
              // 有改动就在这儿落一次：存进当前那套自建预设；内置预设改不了，改存一份新的。
              // 「预设」这一页自己就有「保存」胶囊，不用再叠一个
              group.title !== '预设' && isDirty()
                ? (() => {
                  const cur = activeCustomPreset();
                  return h('button', {
                    type: 'button',
                    class: 'ls-save',
                    title: cur
                      ? '把现在的整份外观存进「' + cur.name + '」'
                      : '当前是内置预设，存一份新的（会先问你名字）',
                    onClick: saveToActive,
                  }, cur ? '保存到当前预设' : '存为新预设');
                })()
                : null,
              // 「存为新预设」独立成一颗：以前它和上面那颗共用一个位置 —— 选着自建预设时
              // 那颗只剩「保存到当前预设」，于是想"以这套为底改一版另存"就得先去「预设」页
              // 点「+ 新建」。现在两件事各占一颗：实心的是「覆盖当前那套」，
              // 虚线的是「另存一份，别动当前」。
              group.title !== '预设' && isDirty() && activeCustomPreset()
                ? h('button', {
                  type: 'button',
                  class: 'ls-ghost',
                  title: '把现在的整份外观另存为新预设，「' + baseName() + '」保持不变',
                  onClick: savePreset,
                }, '存为新预设')
                : null,
              // 本组跟默认值不一样才出现：一键把这组推回默认，不用一项一项点
              resettable
                ? h('button', {
                  type: 'button',
                  class: 'ls-ghost',
                  title: '把这一组的 ' + group.keys.length + ' 项全部恢复默认',
                  onClick: () => {
                    group.keys.forEach(key => { draft[key] = cloneDefault(key); });
                    queueSave();
                  },
                }, '重置本组')
                : null,
        ].filter(Boolean);
        return h('div', { class: 'ls-detail' }, [
          h('div', { class: 'ls-top' }, [
            h('button', {
              type: 'button',
              class: 'ls-back',
              onClick: () => { view.value = 'home'; },
            }, '← 返回'),
            h('div', { class: 'ls-head-txt' }, [
              h('div', { class: 'ls-title' }, group.title),
              h('div', { class: 'ls-sub' }, group.title === '预设'
                ? '内置 ' + BUILTIN_PRESETS.length + ' 套 · 自建 ' + customPresets.length + ' 套'
                : group.keys.length + ' 项'
                  + (dirty.length ? ' · 偏离「' + baseName() + '」' + dirty.length + ' 项' : ' · 与「' + baseName() + '」一致')),
            ]),
            h('div', { class: 'ls-spacer' }),
            acts.length ? h('div', { class: 'ls-acts' }, acts) : null,
          ]),
          h('div', { class: 'ls-scroll' }, [h('div', { class: 'ls-card' }, group.items)]),
        ]);
      };

      const colorPicker = key => {
        const node = h('input', {
          type: 'color',
          class: 'ls-color',
          value: draft[key],
          onInput: event => {
            draft[key] = String(event.target.value || '');
            queueSave();
          },
        });
        node.__lsKeys = [key];
        return node;
      };

      return () => {
        const style = String(draft.spectrumStyle || 'wave');
        const sideStyle = String(draft.sideMode || 'ticks');
        const custom = draft.playedColorMode === 'custom';
        const showSpectrum = style !== 'off';
        const showSide = !!draft.sideBars;

        // 3D 三个轴都有正负，显示成 +15° / −15°，比单纯的 15° 更容易看出方向
        const degFmt = v => (v > 0 ? '+' : '') + v + '°';

        const items = [
          groupTitle('预设'),
          presetRow(),
          presetIo(),
          tag(h('div', { class: 'ls-note' },
            '一套预设 = 一整份外观快照（排版、歌词、频谱、背景光）。'
            + '窗口类偏好 —— 字号、行距、字体、对齐、控制条位置 —— 不进预设，'
            + '换一套不会把你的习惯也换掉。内置四套不能改名或删除，自建的可以。'),
          '预设 说明 快照 内置 自建'),

          groupTitle('窗口'),
          toggle('windowEdit', '编辑窗口', '开启后顶部出现拖拽条、右下出现缩放手柄；关闭时窗口锁定'),
          toggle('bgGlow', '频谱光晕', '把频谱的形状投到背景：低频在左、高频在右，能量越强那一段光越高'),
          draft.bgGlow
            ? subField('光晕形式', segment('glowStyle', [
              { label: '投影', value: 'field' },
              { label: '极光', value: 'aurora' },
              { label: '对撞', value: 'collide' },
            ]), '投影=频谱形状铺到背景；极光=色块缓慢游动；对撞=两侧色块向中间漫延')
            : null,
          draft.bgGlow ? subField('光晕强度', slider('bgGlowStrength', 10, 100, 5, v => v + '%')) : null,
          draft.bgGlow || draft.sideBars
            ? toggle('grain', '颗粒抖动', '给大面积光晕叠一层极细噪点，消除色阶断层导致的"一圈一圈"')
            : null,
          (draft.bgGlow || draft.sideBars) && draft.grain !== false
            ? subField('颗粒强度', slider('grainAmount', 0, 100, 5, v => v + '%'))
            : null,
          toggle('bootFade', '启动淡入', '插件加载时窗口从透明放大浮现'),
          field('背景不透明度', slider('bgOpacity', 0, 100, 2, v => v + '%'), '100% 完全不透；0 = 只剩字'),
          toggle('metaShow', '显示标题', '左上角常驻歌名 · 歌手，右侧播放状态；关掉后歌词可以用满整个高度'),
          draft.metaShow === false ? null : subField('标题字号', slider('metaSize', 8, 22, 1, v => v + 'px'), '歌名与底部时间的字号'),

          groupTitle('封面'),
          toggle('cornerCover', '角标封面', '左上角显示一张常驻专辑封面'),
          draft.cornerCover ? subField('角标尺寸', slider('cornerCoverSize', 28, 96, 2, v => v + 'px')) : null,
          toggle('coverStage', '主界面专辑图', '开启时主界面显示一张专辑图'),
          draft.coverStage
            ? subField('封面栏宽', slider('coverStageCol', 28, 62, 2, v => v + '%'), '占窗口宽度的比例，歌词用剩下的那部分')
            : null,
          draft.coverStage
            ? subField('圆的大小', slider('coverStageSize', 40, 100, 2, v => v + '%'), '取「栏宽」和「可用高度」里较小的那个的百分比')
            : null,
          draft.coverStage
            ? toggle('coverStageSpin', '播放时旋转', '暂停时停在当前角度，继续播放是从那里接着转，不跳回起点')
            : null,
          draft.coverStage && draft.coverStageSpin !== false
            ? subField('转一圈', slider('coverStageSpinMs', 6000, 60000, 1000, v => (v / 1000).toFixed(0) + ' s'))
            : null,
          toggle('bgCover', '背景显示专辑封面', '自动模糊并压暗，保证歌词可读'),
          draft.bgCover ? subField('封面模糊', slider('bgCoverBlur', 0, 40, 2, v => v + 'px')) : null,
          draft.bgCover ? subField('封面暗度', slider('bgCoverDim', 0, 90, 2, v => v + '%'), '越高文字越清楚') : null,

          // 排版单独成组：这一组回答「字摆在哪、多大、怎么走」，
          // 和「唱什么、翻不翻译」拆开之后，找东西时不用在同一份长列表里来回扫
          groupTitle('排版'),
          field('对齐', segment('lyricAlign', [
            { label: '居中', value: 'center' },
            { label: '左对齐', value: 'left' },
          ])),
          field('行距', slider('lineGap', 85, 135, 5, v => (v / 100).toFixed(2) + '×'), '相对字号的行间距，字体不同可以微调'),
          field('歌词字号', slider('fontSizeRatio', 12, 24, 1, v => '1/' + v), '数值越大字越小，按窗口宽度换算'),
          field('布局', segment('layoutMode', [
            { label: '连续', value: 'continuous' },
            { label: '固定行槽', value: 'fixed' },
          ]), '连续=随播放滚动；固定=播放行钉在槽位上，视线更稳'),
          field('方向', segment('lyricDir', [
            { label: '下往上', value: 'up' },
            { label: '上往下', value: 'down' },
          ]), '下一句从哪边来：下往上 = 新的一句从下面推上来（常见）；上往下 = 从上面落下来。3D / 扇形 / 逐行位移会跟着一起镜像'),
          draft.layoutMode === 'fixed' ? subField('行槽数', slider('fixedRows', 3, 9, 2, v => v + ' 行')) : null,
          draft.layoutMode === 'fixed'
            ? subField('播放行位置', slider('fixedRowPos', 1, 9, 1, v => '第 ' + v + ' 行'), '超出槽位范围会按边界处理')
            : null,
          field('字体', segment('fontFamily', [
            { label: '默认', value: 'system' },
            { label: '黑体', value: 'yahei' },
            { label: '宋体', value: 'song' },
            { label: '楷体', value: 'kai' },
            { label: '圆体', value: 'round' },
          ]), '字体不同、同一行的字宽差很多，换完可以回来微调行距'),

          groupTitle('内容'),
          toggle('idleCover', '暂停时显示封面', '暂停超过设定时间后，歌词淡出、中央显示专辑封面'),
          draft.idleCover ? subField('等待时间', slider('idleDelay', 2, 60, 1, v => v + ' 秒')) : null,
          // 间奏的三种表现做成一档三选一，而不是两个独立开关：
          // 线和点同时画出来就是"线上压了三颗珠子"，读起来像污渍；
          // 拆成两个勾的话，面板上会出现"两个都勾着、只有一个生效"的状态，
          // 用户还没法表达"我要三个点"（只能靠记住哪个优先级高）
          field('间奏', segment('interludeStyle', [
            { label: '三个点', value: 'dots' },
            { label: '一条线', value: 'line' },
            { label: '不显示', value: 'off' },
          ]), '两句之间隔了很久时的等待表现：三个点是"还在数"，一条线是"整块词幕收拢起来安静地等"'),
          draft.interludeStyle !== 'off'
            ? subField('间隔阈值', slider('interludeGap', 3, 20, 1, v => '≥ ' + v + ' 秒'), '间隔超过这个时长才算间奏')
            : null,
          draft.interludeStyle === 'dots'
            ? subField('点大小', slider('interludeSize', 8, 40, 2, v => v + '%'), '按当前行字号的百分比。太小会和背景混在一起，20–28 之间最稳')
            : null,
          draft.interludeStyle !== 'off'
            ? subField('空档高度', slider('interludeHold', 0, 120, 5, v => (v ? v + '% 行高' : '最窄')), '间奏空出来的那一行有多高：它把下一句往下推开，顺便躲开当前句的译文；0 = 最窄')
            : null,
          draft.interludeStyle === 'line'
            ? subField('线长', slider('interludeLineLen', 20, 90, 5, v => v + '%'), '间奏线的长度，占歌词可用宽度的比例')
            : null,
          draft.interludeStyle === 'line'
            ? subField('线粗', slider('interludeLineThick', 1, 6, 1, v => v + 'px'), '静止时的粗细；有低频时会在它上面再加起伏')
            : null,
          draft.interludeStyle === 'line'
            ? subField('起伏幅度', slider('interludeLineAmp', 0, 16, 1, v => (v ? v + 'px' : '平直')), '低频越强线越厚、并且上下浮。0 = 一条平直的线，只靠亮段走进度')
            : null,
          field('翻译', segment('transMode', [
            { label: '不显示', value: 'off' },
            { label: '仅当前行', value: 'cur' },
            { label: '全部', value: 'all' },
          ])),
          draft.transMode !== 'off'
            ? subField('翻译字号', slider('transScale', 20, 80, 2, v => v + '%'), '相对原文行字号的比例')
            : null,
          draft.transMode !== 'off'
            ? subField('翻译透明度', slider('transOpacity', 10, 100, 5, v => v + '%'))
            : null,
          draft.transMode !== 'off' || draft.romaMode !== 'off'
            ? subField('副行留白', slider('subGap', 0, 80, 2, v => (v ? v + '%' : '无')), '带翻译/罗马音的行下方额外留出的空隙（按字号百分比）。觉得译文贴着下一句太近就调大')
            : null,
          field('罗马音', segment('romaMode', [
            { label: '不显示', value: 'off' },
            { label: '仅当前行', value: 'cur' },
            { label: '全部', value: 'all' },
          ])),
          draft.romaMode !== 'off'
            ? subField('罗马音字号', slider('romaScale', 20, 80, 2, v => v + '%'), '相对原文行字号的比例')
            : null,
          draft.romaMode !== 'off'
            ? subField('罗马音透明度', slider('romaOpacity', 10, 100, 5, v => v + '%'))
            : null,
          field('逐字模式', segment('charMode', [
            { label: '自动', value: 'auto' },
            { label: '始终', value: 'always' },
            { label: '关闭', value: 'never' },
          ]), '自动=这首歌有逐字时间轴才逐字；始终=没有也按整句时长均分切开；关闭=整句一起推进'),
          draft.charMode === 'never' ? null : subField('逐字样式', segment('charStyle', [
            { label: '渐变', value: 'fill' },
            { label: '描边', value: 'stroke' },
            { label: '跳字', value: 'jump' },
          ]), '当前唱到的字：渐变填充 / 描边扫过 / 上浮'),
          draft.charMode !== 'never' && draft.charStyle === 'jump' ? subField('上浮幅度', slider('charJump', 1, 24, 1, v => v + 'px')) : null,

          // 动效只放「让画面动起来」的开关：入场、呼吸、浮动、扇形、滚动曲线、错峰、换行脉冲。
          // 这些项彼此耦合（弹簧参数只在滚动缓动=弹簧时出现），所以放在一起按依赖顺序排
          groupTitle('动效'),
          toggle('lineEnter', '换行入场', '新的一句从下方浮起并聚焦，可关掉对比效果'),
          draft.lineEnter ? subField('入场幅度', slider('lineEnterAmt', 8, 60, 2, v => v + 'px')) : null,
          toggle('breath', '节拍呼吸', '当前行随低频轻微缩放，整屏更"活"'),
          draft.breath ? subField('呼吸幅度', slider('breathAmt', 5, 40, 1, v => (v / 10).toFixed(1) + '%')) : null,
          draft.breath ? indent(toggle('breathBg', '背景图同步缩放', '专辑封面背景也跟着起伏，幅度约为文字的 1.8 倍') ) : null,
          toggle('floatOn', '浮动动画', '整句轻轻上下漂浮，像水面上的字；每行相位错开，不会整屏一起动'),
          draft.floatOn
            ? subField('浮动幅度', slider('floatAmt', 1, 16, 1, v => v + 'px'))
            : null,
          draft.floatOn
            ? subField('浮动周期', slider('floatMs', 800, 8000, 100, v => (v / 1000).toFixed(1) + ' s'), '一次完整的上下往返要多久')
            : null,
          toggle('fanOn', '扇形歌词', '整块歌词像一把打开的折扇：当前行是中线，越远的行倾角越大，同一侧收拢、另一侧散开'),
          draft.fanOn
            ? subField('扇形角度', slider('fanAngle', 5, 45, 1, v => v + '°'), '最远那一行的倾角，按离当前行的距离线性递增，当前行永远是平的。角度调大时行距会自动撑开，不会叠字')
            : null,
          draft.fanOn
            ? subField('圆弧强度', slider('fanArc', 0, 200, 5, v => v + '%'), '滚动时整块沿圆弧横向摆动的幅度。0% 是纯倾斜（轨迹为直线），越大越像一整个圆在转；超过 120% 会摆得比较夸张')
            : null,
          draft.fanOn && !draft.d3On
            ? subField('3D 纵深', slider('fanTilt', 0, 100, 5, v => (v ? v + '%' : '关')), '把整块当成一根横躺的圆筒：越远的行微微向后倒，产生近大远小的立体感。和扇形叠加使用，0% 为关闭（开了「3D 歌词」后这个轴由那边接管）')
            : null,
          field('滚动缓动', segment('scrollEase', [
            { label: '弹簧', value: 'spring' },
            { label: '缓出', value: 'out' },
            { label: '线性', value: 'linear' },
            { label: '缓入', value: 'in' },
            { label: '双缓', value: 'inout' },
            { label: '急停', value: 'sharp' },
            { label: '弹性', value: 'elastic' },
            { label: '自定义', value: 'custom' },
          ]), '换行时整排移动的曲线。弹簧是物理解：刚度管软硬、阻尼管会不会过冲，两个数调完就不用管了；其余几条是手调曲线'),
          draft.scrollEase === 'spring'
            ? indent(h('div', { style: { display: 'flex', gap: '14px', alignItems: 'flex-start', flexWrap: 'wrap' } }, [
              h('div', { style: { flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '190px' } }, [
                field('刚度', slider('springK', 60, 400, 10, v => String(v)), '越大越硬也越快：' + springPrev.ms + ' ms 收干净。120 偏软糯，180 是默认，280 偏利落'),
                field('阻尼', slider('springZ', 50, 160, 5, v => (v / 100).toFixed(2)), '1.00 不过冲、收得最干净；小于 1 会冲过头再荡回来（0.80 约过冲 1.5%，0.55 约 12%）'),
              ]),
              curveBox(springPrev.sample),
            ]))
            : null,
          draft.scrollEase === 'spring'
            ? indent(h('div', { style: { fontSize: '12px', opacity: '.6', padding: '2px 0 6px' } },
              '弹簧接管时长：' + springPrev.ms + ' ms（刚度决定）。前进和回退共用这一个，因为曲线归一化之后刚度就是时间尺度'))
            : null,
          draft.scrollEase === 'spring'
            ? null
            : subField('前进时长', slider('scrollDurUp', 120, 1200, 20, v => v + ' ms'),
              draft.lyricDir === 'down' ? '唱到下一句、整排往下走的时间' : '唱到下一句、整排往上走的时间'),
          draft.scrollEase === 'spring'
            ? null
            : subField('回退时长', slider('scrollDurDown', 120, 1200, 20, v => v + ' ms'), '往回退（或滚轮往回拨）的时间，一般给长一点更稳'),
          draft.scrollEase === 'custom'
            ? indent(h('div', { style: { display: 'flex', gap: '14px', alignItems: 'flex-start', flexWrap: 'wrap' } }, [
              h('div', { style: { flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '190px' } }, [
                field('点 1 · X', slider('easeX1', 0, 100, 1, v => (v / 100).toFixed(2))),
                field('点 1 · Y', slider('easeY1', -50, 200, 5, v => (v / 100).toFixed(2))),
                field('点 2 · X', slider('easeX2', 0, 100, 1, v => (v / 100).toFixed(2))),
                field('点 2 · Y', slider('easeY2', -50, 200, 5, v => (v / 100).toFixed(2))),
              ]),
              easeCurve(),
            ]))
            : null,
          // ④ 触发层：控制"什么时候开始走"。默认是"下一句开唱那一刻才开始滑"，
          // 所以边唱边滑；下面两个开关把发车点往前挪。
          toggle('scrollDepartLast', '唱完最后一个字才走', '发车点从"下一句开唱"提前到"这一句最后一个字收尾"：用逐字时间轴的最后时刻，没有逐字数据就按字数估。唱完就动，留白期间画面已经稳了'),
          toggle('scrollSync', '自适应落位', '按"离下一句开唱还剩多少毫秒"反推起点，保证整排最后一格正好压在开唱那一刻。不同 BPM、不同曲风都不用手动调时长'),
          draft.scrollSync
            ? indent(h('div', { style: { fontSize: '12px', opacity: '.6', padding: '2px 0 6px' } },
              '自适应落位已接管发车时刻：滚动延迟并进了提前量，这里不再单独生效'))
            : subField('滚动延迟', slider('scrollDelay', 0, 400, 10, v => (v ? v + ' ms' : '无')),
              draft.scrollDepartLast
                ? '最后一个字唱完后再等这么久才动。设 0 就是字一收尾立刻起步'
                : '换行后再等一会儿才动，配合逐字高亮会有"唱完才走"的呼吸感'),
          // 错峰：整排同时动 = 一块铁板平移；按行给延迟之后，中间那句先走、
          // 上下两侧顺着跟上，就有了"波浪推进"的层次。步长按行给，换字号不用重调。
          field('错峰', slider('scrollStagger', 0, 160, 5, v => (v ? v + ' ms/行' : '同时动')), '每远一行晚多少毫秒起步。0 = 整排刚性平移；30–60 之间最像波浪，再往上就一行一行掉下来了'),
          draft.scrollStagger > 0
            ? indent(toggle('scrollStaggerRev', '远端先动', '反过来：最边上那行先起步，当前行最后一格落位。适合配「上往下」做逐层落下的感觉'))
            : null,
          // 换行脉冲：这不是「从 A 过渡到 B」，而是一次「去而复返」的包络 ——
          // CSS transition 只能表达两端之间的插值，回不到原点，所以由时间戳驱动、
          // 每帧按 env 曲线求值（32% 处冲到峰值，再平滑落回 0）。
          toggle('pulseOn', '换行脉冲', '换行那一下整块做一次呼吸：往前推一点、微微放大、带一点速度模糊，再顺着换行方向侧摆一下'),
          draft.pulseOn
            ? indent(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
              field('脉冲时长', slider('pulseMs', 120, 1200, 20, v => v + ' ms'), '从起步到彻底归零要多久。160–240 是「轻轻一颤」，400 以上能看清推拉全过程'),
              field('缩放', slider('pulseScale', 0, 8, 1, v => (v ? '+' + (v / 100).toFixed(2) + '×' : '关')), '峰值时整体放大多少。1.5% 已经能感觉到镜头轻微推进，超过 4% 会晕'),
              field('速度模糊', slider('pulseBlur', 0, 8, 1, v => (v ? v + ' px' : '关')), '只模糊换行那一瞬，静止时永远清晰。快节奏的歌给 2–3 px 很明显'),
              field('前后推进', slider('pulseZ', -120, 160, 10, v => (v ? v + ' px' : '关')), '正值往前推（变大变近），负值往后缩。要靠「3D 歌词」或本项自身撑起透视才看得出纵深'),
              field('横向弧摆', slider('pulseSway', -80, 80, 5, v => (v ? v + ' px' : '关')), '换行时整排左右荡一下的距离。换行方向会自动决定往哪边荡，不用手动调正负'),
            ]))
            : null,
          // 文字样式单独成组：这一组只回答「字长什么样」——发光、描边、投影、景深、配色。
          // 它和「唱什么」「摆在哪」是三件事，混在一起时最常被翻来翻去
          groupTitle('文字样式'),
          field('当前行辉光', segment('lineGlow', [
            { label: '整句', value: 'line' },
            { label: '逐字', value: 'char' },
            { label: '关闭', value: 'off' },
          ]), '整句=当前句背后铺一层模糊光；逐字=只有正在唱的字发光'),
          field('发光范围', segment('glowScope', [
            { label: '仅当前字', value: 'note' },
            { label: '行首到当前字', value: 'sweep' },
          ]), '拖尾=从行首一路亮过来，唱过的字按时间渐暗，像一条彗尾'),
          draft.glowScope === 'sweep'
            ? toggle('glowKeep', '唱完保持常亮', '勾上后唱过的字不再变暗，整行一路亮着；「拖尾长度」就不起作用了')
            : null,
          draft.glowScope === 'sweep' && draft.glowKeep !== true
            ? subField('拖尾长度', slider('glowTail', 200, 4000, 100, v => (v / 1000).toFixed(1) + ' s'),
              '一个字唱完后，光从最亮退到基本看不见要多久。调大 = 尾巴更长')
            : null,
          toggle('glowAuto', '发光自动调节', '字数多的句子自动收敛（整行一起亮容易糊），低频强的时候略微加亮'),
          toggle('longGlow', '长音发光', '唱到较长的字时发光并轻微放大，跟着字一起"拖"出去'),
          draft.longGlow !== false
            ? subField('触发时长', slider('longGlowMin', 300, 1500, 50, v => v + ' ms'), '这个字本身的时长超过它才发光')
            : null,
          draft.longGlow !== false
            ? subField('发光强度', slider('longGlowAmt', 10, 100, 5, v => v + '%'))
            : null,
          draft.longGlow !== false
            ? subField('放大强度', slider('longScale', 0, 20, 1, v => v + '%'), '0 = 只发光不放大')
            : null,
          field('文字描边', slider('charOutline', 0, 100, 5, v => v + '%'), '亮封面、亮背景下把字压清楚'),
          field('文字投影', slider('charShadow', 0, 100, 5, v => v + '%'), '字后加一层暗影，跟背景拉开距离'),
          field('当前行底条', slider('curPlate', 0, 100, 5, v => v + '%'), '只给正在唱的那一句加一条暗底'),
          field('非当前行模糊', slider('rowBlur', 0, 100, 5, v => (v ? v + '%' : '关闭')), '按距离给当前句以外的歌词做景深，鼠标在不在窗口里都生效'),
          toggle('focusBlur', '失去焦点时模糊', '鼠标移出窗口后，在景深基础上再加一层虚化'),
          draft.focusBlur !== false
            ? subField('模糊程度', slider('focusBlurAmt', 0, 100, 5, v => v + '%'), '0 基本不虚，100 最虚')
            : null,
          field('已唱颜色', segment('playedColorMode', [
            { label: '封面色', value: 'accent' },
            { label: '灰阶', value: 'gray' },
            { label: '自定义', value: 'custom' },
          ]), '封面色=跟专辑封面主色；灰阶=白/黑自适应'),
          draft.playedColorMode === 'custom' ? subField('已唱色值', colorPicker('lyricColor')) : null,
          draft.playedColorMode === 'custom' ? subField('逐字高光', colorPicker('tipColor'), '扫过字间那道亮边') : null,
          draft.playedColorMode === 'custom' ? subField('渐变顶色', colorPicker('sheenColor'), '已唱文字上沿的颜色') : null,
          field('未唱颜色', segment('ghostColorMode', [
            { label: '封面色', value: 'accent' },
            { label: '灰阶', value: 'gray' },
            { label: '自定义', value: 'custom' },
          ])),
          draft.ghostColorMode === 'custom' ? subField('未唱色值', colorPicker('ghostColor')) : null,
          field('描边颜色', segment('strokeColorMode', [
            { label: '深色', value: 'dark' },
            { label: '浅色', value: 'light' },
            { label: '自定义', value: 'custom' },
          ]), '文字描边用的颜色，亮/暗背景各取所需'),
          draft.strokeColorMode === 'custom' ? subField('描边色值', colorPicker('strokeColor')) : null,

          groupTitle('3D 歌词'),
          toggle('d3On', '3D 歌词', '把歌词放进三维空间里看'),
          subTitle('X 轴 · 俯仰 / 圆筒'),
          draft.d3On
            ? subField('X 基准', slider('d3Xb', -60, 60, 1, degFmt), '所有行一起俯仰：正值后仰、负值前倾')
            : null,
          draft.d3On
            ? subField('X 远近差', slider('d3Xg', -45, 45, 1, degFmt), '每远一行再增减俯仰角：负值鼓向你，正值凹进去')
            : null,
          // 只跟 X 轴有关（算的就是「这一行俯仰 θ 之后该退多深」），所以跟着 X 住
          draft.d3On
            ? subField('圆柱进深', slider('d3Depth', 0, 200, 5, v => (v ? v + '%' : '只转不进')), '转过去之后同时往屏幕里退多少，100% = 精确贴合圆筒')
            : null,
          subTitle('Y 轴 · 侧转'),
          draft.d3On
            ? subField('Y 基准', slider('d3Yb', -90, 90, 1, degFmt), '所有行一起朝侧面转')
            : null,
          draft.d3On
            ? subField('Y 远近差', slider('d3Yg', -45, 45, 1, degFmt), '每远一行再侧转多少，配小透视距离更明显')
            : null,
          subTitle('Z 轴 · 平面旋转'),
          draft.d3On
            ? subField('Z 基准', slider('d3Zb', -60, 60, 1, degFmt), '所有行一起在画面内倾斜')
            : null,
          draft.d3On
            ? subField('Z 远近差', slider('d3Zg', -45, 45, 1, degFmt), '每远一行再歪多少，行距会自动让开')
            : null,
          subTitle('透视与动效'),
          draft.d3On
            ? subField('当前行跟随', slider('d3Cur', 0, 100, 5, v => (v ? v + '%' : '关')), '当前行吃多少基准角，0 = 永远正面朝你')
            : null,
          draft.d3On
            ? subField('透视距离', slider('d3Persp', 300, 4000, 50, v => v + 'px'), '近大远小的强度：越小越夸张，越大越平')
            : null,
          draft.d3On
            ? subField('视角左右', slider('d3CamX', 0, 100, 1, v => (v === 50 ? '正对' : v + '%')), '绕到左边 / 右边看整块：近端变大、远端缩进去')
            : null,
          draft.d3On
            ? subField('视角上下', slider('d3CamY', 0, 100, 1, v => (v === 50 ? '正对' : v + '%')), '绕到上面 / 下面看整块（俯视 / 仰视）')
            : null,
          // ——— 地基：逐行参数化 ———
          // 上面三轴的「远近差」其实已经在做「每行按距离变」，但只能变角度，而且
          // 距离系数是写死的线性。这里把距离单独抽出来：先按曲线重分布，再同时喂给
          // 位移 / 进深 / 缩放。于是「转多少、挪多少、退多深、缩多大」是一套可搭的参数，
          // 弧面只是其中一种用法（螺旋、漏斗、阶梯都是同一组换数值）。
          subTitle('每行分布'),
          draft.d3On
            ? field('远近分布', segment('d3Decay', [
              { label: '线性', value: 'lin' },
              { label: '越远越快', value: 'fast' },
              { label: '越远越慢', value: 'slow' },
            ]), '中间那几行怎么分份额：三种曲线的两个端点完全一样，只改中间')
            : null,
          draft.d3On
            ? subField('每行位移 X', slider('d3RowX', -60, 60, 2, v => (v ? (v > 0 ? '+' : '') + v + 'px' : '不位移')), '每远一行往右挪多少，负值往左')
            : null,
          draft.d3On
            ? subField('每行位移 Y', slider('d3RowY', -60, 60, 2, v => (v ? (v > 0 ? '+' : '') + v + 'px' : '不位移')), '每远一行往下挪多少，负值往上')
            : null,
          draft.d3On
            ? subField('每行进深', slider('d3RowZ', -200, 200, 5, v => (v ? (v > 0 ? '+' : '') + v + 'px' : '不进退')), '每远一行沿视线挪多少：负值往屏幕里退')
            : null,
          draft.d3On
            ? subField('每行缩放', slider('d3RowScale', -20, 20, 1, v => (v ? (v > 0 ? '+' : '') + v + '%' : '不缩放')), '每远一行大小变化：负值越远越小')
            : null,
          subTitle('光照'),
          // 光照只靠「相对明暗」起效：正对观众的行保持原样，转开的行压暗。
          // 所以 X/Y 角度全是 0 时拉它没有任何变化 —— 它是放大几何效果，不是独立滤镜。
          draft.d3On
            ? subField('光照强度', slider('d3Light', 0, 100, 5, v => (v ? v + '%' : '关')), '按每行朝向给明暗：转向光的亮、转开的暗')
            : null,
          draft.d3On && draft.d3Light > 0
            ? subField('光源方向', slider('d3LightAng', -180, 180, 5, v => v + '°'), '光从哪个方位来，0 = 正上方')
            : null,
          // 光色只落在「转向光源的那一侧」的带色光晕上：暗侧一律只压亮度，
          // 给暗侧染色会变成"变脏"，不是"背光"。
          draft.d3On && draft.d3Light > 0
            ? subField('光照颜色', colorPicker('d3LightColor'), '亮侧染上的颜色，白色 = 只分明暗')
            : null,
          draft.d3On
            ? subField('自动摆动', slider('d3Auto', 0, 100, 5, v => (v ? v + '%' : '关')), '整块周期性左右扭动')
            : null,
          draft.d3On && draft.d3Auto > 0
            ? subField('点头幅度', slider('d3Nod', 0, 100, 5, v => (v ? v + '%' : '无')), '叠加的上下俯仰幅度')
            : null,
          draft.d3On && draft.d3Auto > 0
            ? subField('摆动周期', slider('d3AutoMs', 3000, 16000, 500, v => (v / 1000).toFixed(1) + ' s'), '一次左右往返要多久')
            : null,
          subTitle('整块偏移'),
          // 三项全是纯平移：往右就是往右、往后就是往后，互不牵连。
          // 上一版把「左右」做成挪旋转轴 —— 绕一根偏心的轴转，z 必然跟着变（z = −x·sinθ），
          // 所以"往左挪"的同时文字会朝观众扑过来，看着很奇怪。
          draft.d3On
            ? subField('左右', slider('d3OffX', -400, 400, 2, v => (v ? (v > 0 ? '+' : '') + v + 'px' : '不偏移')), '整块左右平移，用来把歪到一边的歌词推回正中')
            : null,
          draft.d3On
            ? subField('上下', slider('d3OffY', -300, 300, 2, v => (v ? (v > 0 ? '+' : '') + v + 'px' : '不偏移')), '整块上下平移')
            : null,
          draft.d3On
            ? subField('前后', slider('d3OffZ', -400, 400, 2, v => (v ? (v > 0 ? '+' : '') + v + 'px' : '不偏移')), '整块沿视线远近：负值推远、正值拉近')
            : null,

          groupTitle('频谱'),
          field('样式', segment('spectrumStyle', [
            { label: '波浪', value: 'wave' },
            { label: '柱形', value: 'bars' },
            // 圆环是绕着主界面那个圆画的，没开专辑图就没地方画。
            // 已经选中时也照样留着，否则关掉专辑图这一项会从选项里消失、
            // 变成「没有一项被选中」的空控件
            ...(draft.coverStage === true || style === 'ring'
              ? [{ label: '圆环', value: 'ring' }]
              : []),
            { label: '关闭', value: 'off' },
          ])),
          // 波浪样式：放在频谱颜色上面，只有波浪形态才出现。
          // 默认值固定在 DEFAULTS/LOOK_BASE/CFG_DEFAULTS 里（'default'），
          // 老存档没有这个键 → 走默认；新加的「浪尖回声」来自 spectrum-strip.html。
          showSpectrum && style === 'wave'
            ? field('波浪样式', segment('waveStyle', [
              { label: '默认', value: 'default' },
              { label: '浪尖回声', value: 'ripple' },
            ]), '默认 = 多层渐变叠浪；浪尖回声 = 每层主浪 + 最上层独有的回声线、浪峰线和浪尖白光；单色时封面色自动三段渐变，自定义单色可开「单色渐变」')
            : null,
          // 浪尖回声的两条附属细线（都只在最上层画），各自可关
          showSpectrum && style === 'wave' && String(draft.waveStyle || 'default') === 'ripple'
            ? indent(toggle('waveEchoLine', '回声线', '慢半拍跟出来的旧浪轮廓，比主浪低一截；关 = 不画这条线'))
            : null,
          showSpectrum && style === 'wave' && String(draft.waveStyle || 'default') === 'ripple'
            ? indent(toggle('waveCrestLine', '浪峰线', '把浪峰留住片刻再缓慢落下的线；关 = 不画这条线'))
            : null,
          showSpectrum
            ? field('频谱颜色', segment('specColorMode', [
              { label: '封面色', value: 'accent' },
              { label: '自定义', value: 'custom' },
            ]))
            : null,
          showSpectrum && draft.specColorMode === 'custom'
            ? subField('频谱色值', colorPicker('spectrumColor'))
            : null,
          showSpectrum ? field('配色', segment('spectrumColorMode', [
            { label: '单色', value: 'solid' },
            { label: '按频率渐变', value: 'rainbow' },
          ]), style === 'ring' ? '圆环按绕圈的角度取色，正下方起笔偏低频、正上方偏高频' : '柱形按横向位置取色，波浪按各层频段取色') : null,
          // 自定义单色的渐变开关：只在 浪尖回声 + 单色 + 自定义 时出现。
          // 封面色没有这个开关 —— 浪尖回声的封面色单色本身就是自动三段渐变。
          showSpectrum && style === 'wave' && draft.waveStyle === 'ripple' && draft.spectrumColorMode === 'solid' && draft.specColorMode === 'custom'
            ? indent(toggle('waveSolidGrad', '单色渐变', '关 = 纯单色；开 = 用这个颜色推出三段相近色，沿整条波浪从左到右渐变'))
            : null,
          showSpectrum && draft.spectrumColorMode === 'rainbow' ? subField('低频颜色', colorPicker('specLowColor')) : null,
          showSpectrum && draft.spectrumColorMode === 'rainbow' ? subField('中频颜色', colorPicker('specMidColor')) : null,
          showSpectrum && draft.spectrumColorMode === 'rainbow' ? subField('高频颜色', colorPicker('specHighColor')) : null,
          showSpectrum && (style === 'bars' || style === 'ring') ? subField(style === 'ring' ? '圆环粗细' : '柱形粗细', slider('barWidth', 1, 10, 1, v => v + 'px')) : null,
          showSpectrum && (style === 'bars' || style === 'ring') ? subField(style === 'ring' ? '圆环间距' : '柱间距', slider('barGap', 1, 16, 1, v => v + 'px'), '柱宽+间距越小，柱子越多') : null,
          showSpectrum && style === 'bars' ? indent(toggle('peakCap', '峰值帽', '柱顶留一条白线缓慢下落，VU 表的经典细节') ) : null,
          showSpectrum && style === 'wave' ? subField('波浪层数', segment('layers', [{ label: '2 层', value: 2 }, { label: '3 层', value: 3 }])) : null,
          // ---- 层顺序：三个槽位，一格一格填 ----
          // 之前是 6 个排列按钮。两个问题：想找「中低高」得在一排里扫一遍；
          // 切到 2 层时整排按钮会换掉，读起来跳。
          // 改成按槽位填 —— 最底 / 中间 / 最上 各一格，直接对着"我要谁在最前面"选。
          ...waveSlotRows(showSpectrum && style === 'wave'),
          // ---- 每层的实虚：下标是槽位（底 / 中 / 顶），跟着层走，不跟着频段走 ----
          showSpectrum && style === 'wave'
            ? subField('最底层不透明', slider('waveOpa0', 0, 100, 1, v => v + '%'))
            : null,
          showSpectrum && style === 'wave'
            ? subField('最底层模糊', slider('waveBlur0', 0, 20, 1, v => (v ? v + 'px' : '关')))
            : null,
          showSpectrum && style === 'wave'
            ? subField((Number(draft.layers) >= 3 ? '中间层' : '最上层') + '不透明', slider('waveOpa1', 0, 100, 1, v => v + '%'))
            : null,
          showSpectrum && style === 'wave'
            ? subField((Number(draft.layers) >= 3 ? '中间层' : '最上层') + '模糊', slider('waveBlur1', 0, 20, 1, v => (v ? v + 'px' : '关')))
            : null,
          showSpectrum && style === 'wave' && Number(draft.layers) >= 3
            ? subField('最上层不透明', slider('waveOpa2', 0, 100, 1, v => v + '%'))
            : null,
          showSpectrum && style === 'wave' && Number(draft.layers) >= 3
            ? subField('最上层模糊', slider('waveBlur2', 0, 20, 1, v => (v ? v + 'px' : '关')))
            : null,
          showSpectrum && style === 'wave'
            ? subField('波浪平滑', slider('waveSmooth', 0, 8, 1, v => (v ? String(v) : '关闭')),
              '把相邻几档频谱先平均一下再画。单位是「几档频谱」不是像素：3 约等于把 7 档揉成一段，中/高频层每档在屏上约 15px，正好抹掉那些一两个像素的小坑。它只削碎砾、不动大浪 —— 想连起伏一起压平去调上面的「频谱起伏」')
            : null,
          showSpectrum
            ? field(style === 'ring' ? '圆环长度' : '频谱高度', slider('spectrumHeight', 6, 22, 1, v => v + '%'),
              style === 'ring' ? '柱子从圆边上往外伸多长（受栏宽和窗口高度限制，伸不出去就自动收短）' : '')
            : null,
          showSpectrum && style !== 'ring' ? toggle('specMirror', '频谱镜像', '把频谱上下翻转一层贴到窗口最上面，像天花板下的一片水。中间整块留给歌词，不挡字') : null,
          showSpectrum && draft.specMirror
            ? subField('镜像浓度', slider('specMirrorAmt', 10, 100, 5, v => v + '%'))
            : null,
          showSpectrum ? toggle('chorusFx', '副歌增强', '副歌段落背景光更亮、频谱略微抬高，整首歌更有起伏') : null,
          showSpectrum ? field('频谱起伏', slider('gain', 10, 200, 5, v => (v / 100).toFixed(2) + '×'), '越大峰越尖、谷越深；越小越平。调的是高低差，整排不会跟着塌下去（1.00× = 原样）') : null,
          showSpectrum ? field('延迟补偿', slider('specDelay', 0, 600, 10, v => (v ? v + ' ms' : '关闭')), '频谱与侧光整体滞后多少毫秒。蓝牙耳机常有 150–250ms 延迟、画面比声音早，调大就能对上（歌词不受影响）') : null,

          groupTitle('侧边'),
          toggle('sideBars', '显示侧边', '在左右两侧显示律动'),
          showSide ? subField('样式', segment('sideMode', [
            { label: '刻度', value: 'ticks' },
            { label: '边缘光', value: 'beam' },
            { label: '星翼', value: 'wing' },
          ])) : null,
          showSide && sideStyle === 'ticks' ? subField('刻度数量', slider('tickCount', 8, 56, 2, v => v + ' 条')) : null,
          showSide && sideStyle === 'ticks' ? subField('刻度长度', slider('tickLen', 6, 48, 2, v => v + 'px')) : null,
          showSide && sideStyle === 'ticks' ? subField('刻度粗细', slider('barWidth', 1, 10, 1, v => v + 'px')) : null,
          showSide && sideStyle === 'wing' ? subField('翼展', slider('wingSpan', 24, 180, 2, v => v + 'px'), '星翼从窗口边缘往内伸出的宽度；原图左右两翼只取贴着窗边的一侧，右侧镜像贴合。中心光核会随低频重拍亮灭') : null,
          showSide ? subField('颜色', segment('sideColorMode', [
            { label: '频谱色', value: 'spec' },
            { label: '封面色', value: 'cover' },
            { label: '自定义', value: 'custom' },
          ]), '刻度、边缘光与星翼共用；封面色=从专辑封面取色') : null,
          showSide && draft.sideColorMode === 'custom' ? subField('色值', colorPicker('sideTint')) : null,
          showSide && sideStyle === 'beam' ? subField('边缘厚度', slider('sideWidth', 1, 12, 1, v => v + 'px'), '鼓点冲击时会自动变粗') : null,
          showSide && sideStyle === 'beam' ? subField('亮区长度', slider('sideLength', 60, 600, 20, v => v + 'px'), '静息时中间亮区的长度，能量满时扩展到全高') : null,
          // 这一项驱动的是「拍点加多少亮」，落在边缘光/呼吸/对撞/间奏线上，
          // 跟频谱怎么画没关系；侧光关掉但开着节拍呼吸时也留着，否则找不到入口。
          (showSide && sideStyle === 'beam') || draft.breath
            ? subField('律动强度', slider('punch', 0, 250, 5, v => (v / 100).toFixed(2) + '×'), '鼓点跳多狠。0 = 只看响度、拍点不再额外加亮；越大越跳。边缘光、节拍呼吸、背景对撞、间奏线都跟着它走')
            : null,
          showSide && sideStyle === 'beam' ? subField('律动灵敏度', slider('beamSpeed', 0, 100, 5, v => String(v)), '越大越容易吃到鼓点、收放也越快；越小越绵长（只跟大拍）') : null,
          showSide && sideStyle === 'beam' && draft.sideColorMode !== 'custom' && draft.sideColorMode !== 'cover' ? subField('变色速度', slider('sideHue', 0, 180, 5, v => (v === 0 ? '不变色' : String(v))), '色相滚动的快慢，越响转得越快') : null,
          showSide && sideStyle === 'beam' ? subField('辉光扩散', slider('sideGlow', 0, 40, 2, v => v + 'px'), '光向外散开的范围，越大越像氛围灯') : null,

          groupTitle('图层顺序'),
          tag(h('div', { class: 'ls-note' },
            '从上到下 = 从底到顶，下面的压住上面的。↑ ↓ 调顺序，滑块是这一层的不透明度。'), '图层顺序 说明'),
          orderBlock(),

          groupTitle('播放控制条'),
          toggle('ctrlShow', '显示控制条', '上一首 / 播放暂停 / 下一首'),
          draft.ctrlShow ? subField('无焦点透明度', slider('ctrlIdleOpacity', 0, 100, 5, v => v + '%'), '鼠标不在窗口时的不透明度') : null,
          draft.ctrlShow ? subField('控制条大小', slider('ctrlScale', 60, 200, 5, v => v + '%')) : null,
          draft.ctrlShow ? indent(toggle('ctrlEdit', '编辑位置', '开启后窗口里出现十字辅助线，拖动控制条对准中心后点保存') ) : null,
          draft.ctrlShow
            ? tag(h('div', { style: { display: 'flex', justifyContent: 'flex-end', padding: '2px 0 10px' } }, [
              h('button', {
                type: 'button',
                class: 'ls-pill',
                title: '把控制条放回正下方（50%, 93%）',
                onClick: () => {
                  draft.ctrlX = 50;
                  draft.ctrlY = 93;
                  queueSave();
                },
              }, '重置位置'),
            ]), '重置位置 控制条 归位')
            : null,

          groupTitle('其他'),
          toggle('progress', '显示进度条与时间'),
          toggle('clickThrough', '鼠标穿透', '开启后窗口不再接收鼠标，无法拖动；要关掉请回到这里。'),
          healthBlock(),
          sub('改动即时生效（浮窗 1~2 秒内跟着变），但只改了"现在这套"；要留成一套可复用的，回「预设」页保存。'),
        ];

        const groups = splitGroups(items);
        const inDetail = view.value !== 'home' && groups.some(group => group.title === view.value);

        // 顶部两个页签：介绍（原 manifest 简介）/ 更新内容
        const aboutBlock = h('div', { class: 'ls-about' }, [
          h('div', { class: 'ls-about-tabs', role: 'tablist', 'aria-label': '插件说明' }, [
            ...[['intro', '介绍'], ['update', '更新内容']].map(([key, label]) =>
              h('button', {
                type: 'button',
                role: 'tab',
                class: 'ls-about-tab' + (aboutTab.value === key ? ' on' : ''),
                'aria-selected': aboutTab.value === key ? 'true' : 'false',
                onClick: () => { aboutTab.value = key; },
              }, label)),
          ]),
          h('div', { class: 'ls-about-txt', role: 'tabpanel' }, aboutTab.value === 'update' ? UPDATE_TEXT : ABOUT_TEXT),
        ]);

        return h('div', { class: 'ls-wrap' }, [
          aboutBlock,
          h('div', { class: 'ls-panel' }, [
            // 固定底色：暗底 + 两团主题色的光（左上暖、右下冷），跟正在放什么都不相干。
            // 光晕颜色走 CSS 变量，宿主换主题时跟着变，但换歌不会。
            h('div', { class: 'ls-bg' }, [
              h('div', { class: 'ls-bg-a' }),
              h('div', { class: 'ls-bg-b' }),
              h('div', { class: 'ls-veil' }),
            ]),
            inDetail ? detailNode(groups) : homeNode(groups),
          ]),
        ]);
      };
    },
  });

  try {
    ctx.ui.settings.define({ title: '桌面词幕设置', description: ' ', component: SettingsPanel });
  } catch (error) {
    console.warn('[lyric-stage] 注册设置面板失败', error);
  }

  try {
    ctx.windows.show('stage');
  } catch (error) {
    console.warn('[lyric-stage] 显示浮窗失败', error);
  }

  // 浮窗上下文读不到音量与播放模式，这里定时把状态同步到存储
  let lastPlayerJson = '';
  const readVal = node => (node && typeof node === 'object' && 'value' in node ? node.value : node);
  const publishPlayer = () => {
    try {
      const volume = Number(readVal(ctx.player && ctx.player.volume));
      const mode = String(readVal(ctx.player && ctx.player.playMode) || '');
      const payload = {
        volume: Number.isFinite(volume) ? Math.round(volume) : 0,
        mode,
      };
      const json = JSON.stringify(payload);
      if (json === lastPlayerJson) return;
      lastPlayerJson = json;
      Promise.resolve(ctx.storage.set('playerState', payload)).catch(() => {});
    } catch (error) {}
  };
  publishPlayer();
  playerTimer = setInterval(publishPlayer, 500);
}

export function deactivate(ctx) {
  if (playerTimer) {
    clearInterval(playerTimer);
    playerTimer = 0;
  }
  try {
    ctx.windows.close('stage');
  } catch (error) {}
}
