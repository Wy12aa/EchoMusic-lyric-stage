const ACCENT = '#8b7cf6';

// 宿主的全局样式把 input 的 appearance 清掉了，轨道和勾选框都没了。
// 这里补一套自带样式，作用域限定在 .ls-panel 内。
const PANEL_CSS = `
.ls-panel input[type="range"] {
  -webkit-appearance: none !important;
  appearance: none !important;
  width: 100% !important;
  min-width: 120px !important;
  height: 4px !important;
  border: none !important;
  border-radius: 999px !important;
  background: rgba(140, 140, 160, 0.35) !important;
  outline: none !important;
  cursor: pointer !important;
}
.ls-panel input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none !important;
  appearance: none !important;
  width: 14px !important;
  height: 14px !important;
  border: none !important;
  border-radius: 50% !important;
  background: ${ACCENT} !important;
  box-shadow: 0 0 0 3px rgba(139, 124, 246, 0.18) !important;
  cursor: pointer !important;
}
.ls-panel input[type="checkbox"] {
  -webkit-appearance: none !important;
  appearance: none !important;
  width: 16px !important;
  height: 16px !important;
  border-radius: 4px !important;
  border: 1.5px solid rgba(140, 140, 160, 0.55) !important;
  background: transparent !important;
  position: relative !important;
  cursor: pointer !important;
  flex: 0 0 auto !important;
}
.ls-panel input[type="checkbox"]:checked {
  background: ${ACCENT} !important;
  border-color: ${ACCENT} !important;
}
.ls-panel input[type="checkbox"]:checked::after {
  content: '';
  position: absolute;
  left: 4.5px;
  top: 1px;
  width: 4px;
  height: 8px;
  border: solid #fff;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
`;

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
  sideBars: true,
  sideMode: 'ticks',
  sideWidth: 3,
  sideLength: 220,
  sideGlow: 10,
  sideHue: 60,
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
  // 3. 圆形封面 + 圆环频谱：左侧一栏圆盘，柱子绕着它向外辐射；
  //    固定行槽，视线钉在中间那一行，不会被封面的转动带跑。
  {
    id: 'warm-gold',
    name: '暖金',
    data: presetData({
      lyricColor: '#f2b544',
      ghostColor: '#8f8877',
      tipColor: '#ffe9bd',
      sheenColor: '#ffcf7a',
      spectrumColor: '#f2b544',
      sideTint: '#f2b544',
      coverStage: true,
      coverStageCol: 42,
      coverStageSize: 78,
      coverStageSpin: true,
      coverStageSpinMs: 28000,
      spectrumStyle: 'ring',
      barWidth: 2,
      barGap: 4,
      spectrumHeight: 16,
      spectrumColorMode: 'rainbow',
      specLowColor: '#ff8a00',
      specMidColor: '#ffc44d',
      specHighColor: '#ffe9b0',
      // 圆环已经绕满一圈，两侧再挂光会跟它打架
      sideBars: false,
      layoutMode: 'fixed',
      fixedRows: 5,
      fixedRowPos: 3,
      bgGlow: true,
      glowStyle: 'collide',
      bgGlowStrength: 48,
      bgCover: true,
      bgCoverBlur: 28,
      bgCoverDim: 60,
      scrollEase: 'out',
      scrollDurUp: 400,
      scrollDurDown: 400,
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

let playerTimer = 0;

export function activate(ctx) {
  const { defineComponent, h, reactive, ref, onBeforeUnmount } = ctx.vue;

  const SettingsPanel = defineComponent({
    name: 'LyricStageSettings',
    setup() {
      const draft = reactive({ ...DEFAULTS });
      const customPresets = reactive([]);
      const ui = reactive({ activePresetId: null, savedJson: '' });
      const io = reactive({ mode: '', text: '', msg: '' });
      const search = ref('');
      const collapsed = reactive({});
      // 首次打开只留「预设」展开：十几组全摊开是一屏望不到底的长条，
      // 这才是"乱"的另一半来源（前一半是控件列对不齐）。后面再点开就按用户手动状态走
      let collapsedInit = false;
      // 浮窗把运行异常/逐字检测结果写进 storage，设置面板这边轮询读
      const health = reactive({ tick: null, chars: null, inter: null, frame: null });
      let healthTimer = 0;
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
      let styleEl = null;

      if (typeof document !== 'undefined' && !document.querySelector('style[data-lyric-stage]')) {
        styleEl = document.createElement('style');
        styleEl.setAttribute('data-lyric-stage', '');
        styleEl.textContent = PANEL_CSS;
        document.head.appendChild(styleEl);
      }

      onBeforeUnmount(() => {
        clearTimeout(timer);
        if (healthTimer) clearInterval(healthTimer);
        if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        styleEl = null;
      });

      try {
        Promise.resolve(ctx.storage.get('activePreset'))
          .then(id => {
            if (typeof id === 'string' && id) ui.activePresetId = id;
          })
          .catch(() => {});
      } catch (error) {}

      try {
        Promise.resolve(ctx.storage.get('presets'))
          .then(raw => {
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
          })
          .catch(() => {});
      } catch (error) {}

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
            ui.savedJson = draftJson();
          })
          .catch(() => {});
      } catch (error) {}

      const persistPresets = () => {
        try {
          ctx.storage
            .set('presets', JSON.parse(JSON.stringify(customPresets)))
            .catch(() => {});
          if (ui.activePresetId) ctx.storage.set('activePreset', ui.activePresetId).catch(() => {});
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
      const isDirty = () => draftJson() !== ui.savedJson;

      // 保存到当前选中的预设；内置预设或未选中时另存为新预设
      const saveToActive = () => {
        const data = JSON.parse(draftJson());
        const existing = customPresets.find(item => item.id === ui.activePresetId);
        if (existing) {
          existing.data = data;
          persistPresets();
        } else {
          const preset = {
            id: 'p' + Date.now(),
            name: '预设 ' + (customPresets.length + 1),
            data,
          };
          customPresets.push(preset);
          ui.activePresetId = preset.id;
          persistPresets();
        }
        ui.savedJson = draftJson();
      };

      const applyPreset = preset => {
        if (!preset) return;
        if (preset.data) {
          // 自定义预设：全量套用
          Object.keys(DEFAULTS).forEach(key => {
            if (PRESET_SKIP.indexOf(key) >= 0) return;
            if (preset.data[key] !== undefined) draft[key] = cloneVal(preset.data[key]);
          });
        } else if (preset.colors) {
          // 内置预设：只换配色
          PRESET_KEYS.forEach(key => {
            if (preset.colors[key] !== undefined) draft[key] = preset.colors[key];
          });
        }
        ui.activePresetId = preset.id;
        try { ctx.storage.set('activePreset', preset.id).catch(() => {}); } catch (error) {}
        queueSave();
        ui.savedJson = draftJson();
      };

      const savePreset = () => {
        const data = {};
        Object.keys(DEFAULTS).forEach(key => {
          if (PRESET_SKIP.indexOf(key) >= 0) return;
          data[key] = draft[key];
        });
        const preset = {
          id: 'p' + Date.now(),
          name: '预设 ' + (customPresets.length + 1),
          data,
        };
        customPresets.push(preset);
        ui.activePresetId = preset.id;
        persistPresets();
        ui.savedJson = draftJson();
      };

      const removePreset = id => {
        const i = customPresets.findIndex(item => item.id === id);
        if (i >= 0) customPresets.splice(i, 1);
        if (ui.activePresetId === id) ui.activePresetId = null;
        persistPresets();
      };

      const isActivePreset = preset => !!preset && ui.activePresetId === preset.id;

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

      const label = text => h('div', { style: { fontSize: '13px', lineHeight: '1.35' } }, text);
      // 说明文字压小、压淡、行高收紧：之前每条 11px/1.5 的说明连成一片，
      // 十几行小字在 420px 的弹窗里像一整块灰雾，把真正的控件淹掉了。
      // 再给一个两行上限：有些说明能折到四行（「空档高度」那种），
      // 一行就顶掉两个控件的高度。超出的收进 title，鼠标停上去还能看全
      const sub = text => h('div', {
        title: typeof text === 'string' ? text : '',
        style: {
          fontSize: '11px',
          lineHeight: '1.45',
          opacity: '.42',
          marginTop: '2px',
          display: '-webkit-box',
          WebkitLineClamp: '2',
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          overflowWrap: 'anywhere',
        },
      }, text);

      // 单项恢复默认：只有当前值和 DEFAULTS 不一样时才出现，免得每行都挂个按钮。
      // 调乱了又能单项回退，是这套面板最缺的一样东西（之前只能整组/整份重置）
      const resetDot = keys => {
        const list = (keys || []).filter(Boolean);
        if (!list.length) return null;
        const dirty = list.some(key => draft[key] !== DEFAULTS[key]);
        if (!dirty) return null;
        return h('button', {
          type: 'button',
          title: '恢复默认',
          onClick: () => {
            list.forEach(key => { draft[key] = DEFAULTS[key]; });
            queueSave();
          },
          style: {
            flex: '0 0 auto',
            width: '18px',
            height: '18px',
            padding: '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '50%',
            border: '1px solid rgba(128,128,128,.32)',
            background: 'transparent',
            color: 'inherit',
            font: 'inherit',
            fontSize: '11px',
            lineHeight: '1',
            opacity: '.55',
            cursor: 'pointer',
          },
        }, '↺');
      };

      const slider = (key, min, max, step, fmt) => {
        const node = h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minWidth: '0' } }, [
          h('input', {
            type: 'range',
            min,
            max,
            step,
            value: draft[key],
            style: { flex: '1 1 auto', accentColor: ACCENT },
            onInput: event => {
              draft[key] = Number(event.target.value);
              queueSave();
            },
          }),
          h(
            'span',
            {
              style: {
                flex: '0 0 auto',
                minWidth: '52px',
                textAlign: 'right',
                fontSize: '12px',
                opacity: '.65',
                fontVariantNumeric: 'tabular-nums',
                // 「50% 行高」这种带单位的数值以前会折成两行，把行高撑歪
                whiteSpace: 'nowrap',
              },
            },
            fmt(draft[key]),
          ),
        ]);
        node.__lsKeys = [key];
        return node;
      };

      const tag = (node, text) => {
        if (node) node.__lsText = String(text || '').toLowerCase();
        return node;
      };

      const toggle = (key, text, hint) => {
        const node = h('label', { style: { display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer' } }, [
          h('input', {
            type: 'checkbox',
            checked: draft[key],
            style: { marginTop: '3px', accentColor: ACCENT, flex: '0 0 auto' },
            onChange: event => {
              draft[key] = event.target.checked;
              queueSave();
            },
          }),
          h('div', { style: { minWidth: '0' } }, [label(text), hint ? sub(hint) : null]),
        ]);
        // 键要挂在节点上：分组标题的「本组恢复默认」靠它汇总本组有哪些键
        node.__lsText = (text + ' ' + (hint || '')).toLowerCase();
        node.__lsKeys = [key];
        return node;
      };

      const segment = (key, options) => {
        const node = h(
          'div',
          {
            // 选项排成等宽网格而不是自由换行：8 个选项的「滚动缓动」以前会挤成
            // 3 行、每行长度都不一样，看着像撒了一地。
            // 用 auto-fill 而不是 auto-fit：auto-fit 会把空轨道折掉，
            // 末行只有 3 个时它们会被拉到整宽 —— 5 个一行、3 个一行，两行宽度还是不一样
            style: {
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))',
              gap: '6px',
              width: '100%',
            },
          },
          options.map(option =>
            h(
              'button',
              {
                type: 'button',
                onClick: () => {
                  draft[key] = option.value;
                  queueSave();
                },
                style: {
                  padding: '4px 8px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  font: 'inherit',
                  fontSize: '12px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  border: '1px solid ' + (draft[key] === option.value ? ACCENT : 'rgba(128,128,128,.35)'),
                  background: draft[key] === option.value ? ACCENT : 'transparent',
                  color: draft[key] === option.value ? '#fff' : 'inherit',
                },
              },
              option.label,
            ),
          ),
        );
        node.__lsKeys = [key];
        // 选项组要占满一行：和滑块挤在同一列 216px 里会被压成两三行
        node.__lsBlock = true;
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

      // 一行两项：标签在左、控件在右，**控件列的宽度固定**。
      // 以前控件是紧跟在标签后面的，标签长短不同 → 每个滑块的起点都在跳，
      // 十几行下来右边那条滑块列像锯齿，这是"看着乱"最主要的一条。
      // 选项组（segment）这类宽控件改成上下两行、占满整宽。
      const CONTROL_COL = '208px';
      const field = (text, control, hint) => {
        const keys = (control && control.__lsKeys) || [];
        const block = !!(control && control.__lsBlock);
        const labelRow = h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', minWidth: '0' } }, [
          label(text),
          resetDot(keys),
        ]);
        // 说明压在整行下面，而不是挤在标签那一列里：
        // 标签列只有 160px 宽（控件列固定 208px），一句「唱到下一句、整排往上走的时间」
        // 就会在末尾掉出一个「间」字。整行宽有 370px，同样一句只占一行，也不会再断字
        const node = block
          ? h('div', { style: { display: 'grid', rowGap: '6px' } }, [
            h('div', { style: { minWidth: '0' } }, [labelRow, hint ? sub(hint) : null]),
            control,
          ])
          : h('div', { style: { display: 'grid', rowGap: '2px' } }, [
            h('div', {
              style: {
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) ' + CONTROL_COL,
                alignItems: 'center',
                columnGap: '12px',
              },
            }, [labelRow, control]),
            hint ? sub(hint) : null,
          ]);
        node.__lsText = (text + ' ' + (hint || '')).toLowerCase();
        node.__lsKeys = keys;
        return node;
      };

      // 从属项：左侧一条细线 + 缩进，让人一眼看出它属于上面那个开关
      const indent = node => {
        if (!node) return node;
        const wrap = h('div', {
          style: {
            paddingLeft: '14px',
            marginLeft: '2px',
            borderLeft: '2px solid rgba(128,128,128,.22)',
          },
        }, [node]);
        if (node.__lsText) wrap.__lsText = node.__lsText;
        if (node.__lsKeys) wrap.__lsKeys = node.__lsKeys;
        return wrap;
      };
      const subField = (text, control, hint) => indent(field(text, control, hint));

      // 组内小标题：和 groupTitle 不是一回事 —— groupTitle 会开一个**新的折叠分组**
      // （自带右上角三角、和「窗口」「歌词」平级），组内想再分一小段只能用这个。
      // 缩进 + 左侧细线和 subField 对齐，看起来才属于上面的开关。
      const subTitle = text => {
        const node = h('div', {
          style: {
            paddingLeft: '14px',
            marginLeft: '2px',
            borderLeft: '2px solid rgba(128,128,128,.22)',
            fontSize: '12px',
            fontWeight: '600',
            opacity: '.75',
            letterSpacing: '.02em',
          },
        }, text);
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
          return tag(h('div', { style: { fontSize: '11px', opacity: '.5' } },
            '（上面几个开关都关着，没有可排序的图层）'), '图层顺序 空');
        }
        const arrow = (glyph, disabled, onClick) =>
          h('button', {
            type: 'button',
            disabled,
            onClick,
            style: {
              width: '26px',
              height: '22px',
              borderRadius: '6px',
              cursor: disabled ? 'default' : 'pointer',
              font: 'inherit',
              fontSize: '11px',
              lineHeight: '1',
              border: '1px solid ' + (disabled ? 'rgba(128,128,128,.18)' : 'rgba(128,128,128,.4)'),
              background: 'transparent',
              color: disabled ? 'rgba(128,128,128,.35)' : 'inherit',
            },
          }, glyph);
        return tag(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '9px' } },
          list.map((key, i) =>
            h('div', { key, style: { display: 'flex', flexDirection: 'column', gap: '5px' } }, [
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
                h('span', {
                  style: { width: '16px', fontSize: '11px', opacity: '.4', fontVariantNumeric: 'tabular-nums' },
                }, String(i + 1)),
                h('span', { style: { flex: '1 1 auto', fontSize: '12.5px' } }, BG_LABELS[key] || key),
                arrow('↑', i === 0, () => moveLayer(key, -1)),
                arrow('↓', i === list.length - 1, () => moveLayer(key, 1)),
              ]),
              // 每层自己的不透明度：封面是实图，压在光晕上面就只能靠这个透出来
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '24px' } }, [
                h('input', {
                  type: 'range',
                  min: 0,
                  max: 100,
                  step: 5,
                  value: opOf(key),
                  style: { width: '112px', accentColor: ACCENT },
                  onInput: event => setOp(key, Number(event.target.value)),
                }),
                h('span', {
                  style: {
                    minWidth: '36px',
                    textAlign: 'right',
                    fontSize: '11px',
                    opacity: '.6',
                    fontVariantNumeric: 'tabular-nums',
                  },
                }, opOf(key) + '%'),
              ]),
            ]),
          )), '图层顺序 背景封面 频谱光晕 侧光 颗粒噪点 不透明度');
      };

      const divider = () => h('div', { style: { height: '1px', background: 'rgba(128,128,128,.2)' } });

      const presetRow = () => {
        const pill = (preset, removable) => {
          const active = isActivePreset(preset);
          return h('div', { key: preset.id, style: { display: 'flex', alignItems: 'center' } }, [
            h('button', {
              type: 'button',
              onClick: () => applyPreset(preset),
              style: {
                padding: '5px 11px',
                borderRadius: removable ? '999px 0 0 999px' : '999px',
                border: '1px solid ' + (active ? ACCENT : 'rgba(128,128,128,.35)'),
                background: active ? ACCENT : 'transparent',
                color: active ? '#fff' : 'inherit',
                font: 'inherit',
                fontSize: '12px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              },
            }, preset.name),
            removable
              ? h('button', {
                type: 'button',
                title: '删除这个预设',
                onClick: () => removePreset(preset.id),
                style: {
                  padding: '5px 9px',
                  borderRadius: '0 999px 999px 0',
                  border: '1px solid rgba(128,128,128,.35)',
                  borderLeft: 'none',
                  background: 'transparent',
                  color: 'inherit',
                  font: 'inherit',
                  fontSize: '12px',
                  cursor: 'pointer',
                  opacity: '.6',
                },
              }, '×')
              : null,
          ]);
        };

        return tag(h('div', {
          style: { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' },
        }, [
          ...BUILTIN_PRESETS.map(preset => pill(preset, false)),
          ...customPresets.map(preset => pill(preset, true)),
          // 有未保存的改动时出现
          isDirty()
            ? h('button', {
              type: 'button',
              title: '把当前设置保存到选中的预设（内置预设会另存为新预设）',
              onClick: saveToActive,
              style: {
                padding: '5px 13px',
                borderRadius: '999px',
                border: 'none',
                background: ACCENT,
                color: '#fff',
                font: 'inherit',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              },
            }, '保存')
            : null,
          h('button', {
            type: 'button',
            title: '把当前设置存为新预设',
            onClick: savePreset,
            style: {
              width: '30px',
              height: '26px',
              borderRadius: '999px',
              border: '1px dashed rgba(128,128,128,.5)',
              background: 'transparent',
              color: 'inherit',
              font: 'inherit',
              fontSize: '15px',
              lineHeight: '1',
              cursor: 'pointer',
              opacity: '.8',
            },
          }, '+'),
        ]), '预设 新建 保存 删除 内置 自定义');
      };

      // —— 预设导入 / 导出 ——
      // 导出的是一份可读 JSON，粘贴就能给别人；导入时把 settings 里认识的键挑出来，
      // 新增的键、旧格式（只有 colors）都会被安全忽略。
      const ioBtn = (text, onClick, primary) =>
        h('button', {
          type: 'button',
          onClick,
          style: {
            padding: '5px 12px',
            borderRadius: '999px',
            border: primary ? 'none' : '1px solid rgba(128,128,128,.35)',
            background: primary ? ACCENT : 'transparent',
            color: primary ? '#fff' : 'inherit',
            font: 'inherit',
            fontSize: '12px',
            cursor: 'pointer',
            opacity: primary ? '1' : '.85',
          },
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
          customPresets.push({ id: 'p' + Date.now() + '_' + added, name, data });
          added += 1;
        });
        if (!added) {
          io.msg = '里面没有可用的预设';
          return;
        }
        persistPresets();
        io.mode = '';
        io.text = '';
        io.msg = '已导入 ' + added + ' 个预设';
      };

      const presetIo = () => tag(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '2px' } }, [
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [
          ioBtn('导出 JSON', openExport),
          ioBtn('导入 JSON', () => {
            io.mode = io.mode === 'import' ? '' : 'import';
            io.msg = '';
            if (io.mode === 'import') io.text = '';
          }),
          io.msg ? h('span', { style: { fontSize: '11px', opacity: '.6' } }, io.msg) : null,
        ]),
        io.mode
          ? h('textarea', {
            value: io.text,
            readOnly: io.mode === 'export',
            rows: 7,
            spellcheck: false,
            onInput: event => { io.text = event.target.value; },
            onClick: event => { if (io.mode === 'export') event.target.select(); },
            style: {
              width: '100%',
              boxSizing: 'border-box',
              resize: 'vertical',
              padding: '8px 10px',
              borderRadius: '10px',
              border: '1px solid rgba(128,128,128,.35)',
              background: 'rgba(128,128,128,.08)',
              color: 'inherit',
              font: '11px/1.5 ui-monospace,Consolas,monospace',
              outline: 'none',
            },
          })
          : null,
        io.mode === 'export'
          ? h('div', { style: { display: 'flex', gap: '8px' } }, [
            ioBtn('复制全部', async () => {
              const ok = await copyText(io.text);
              io.msg = ok ? '已复制，直接粘贴给别人就行' : '复制被拒绝，请点文本框手动 Ctrl+C';
            }, true),
            ioBtn('收起', () => { io.mode = ''; }),
          ])
          : null,
        io.mode === 'import'
          ? h('div', { style: { display: 'flex', gap: '8px' } }, [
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
        tag(h('div', { style: { display: 'grid', gap: '5px', fontSize: '11px', marginTop: '2px' } }, [
          h('div', { style: { opacity: '.7' } }, [
            '浮窗运行状态：',
            health.tick
              ? h('span', { style: { color: '#ff6b6b', fontWeight: '600' } }, '渲染异常')
              : h('span', { style: { color: '#39d98a', fontWeight: '600' } }, '正常'),
          ]),
          health.tick
            ? h('div', { style: { color: '#ff9b9b', lineHeight: '1.5', wordBreak: 'break-word' } },
              health.tick.msg + (health.tick.at ? '（' + ago(health.tick.at) + '）' : ''))
            : null,
          health.tick
            ? h('button', {
              type: 'button',
              onClick: () => {
                health.tick = null;
                try { ctx.storage.set('tickError', null).catch(() => {}); } catch (error) {}
              },
              style: {
                justifySelf: 'start',
                padding: '3px 10px',
                borderRadius: '999px',
                border: '1px solid rgba(128,128,128,.35)',
                background: 'transparent',
                color: 'inherit',
                font: 'inherit',
                fontSize: '11px',
                cursor: 'pointer',
              },
            }, '清除提示')
            : null,
          health.chars
            ? h('div', {
              style: { opacity: '.7', lineHeight: '1.5' },
            }, health.chars.has
              ? '当前歌曲：有逐字时间轴'
              : (draft.charMode === 'always'
                ? '当前歌曲：没有逐字时间轴 — 已按「始终」模式均分模拟逐字'
                : '当前歌曲：没有逐字时间轴 — 逐字样式（渐变/描边/跳字）不会生效'))
            : h('div', { style: { opacity: '.45' } }, '逐字检测：等待播放'),
        ]), '运行状态 异常 自检 逐字 时间轴');

      const groupHeaderNode = (text, open, onToggle, keys) => {
        const list = keys || [];
        const dirty = list.some(key => draft[key] !== DEFAULTS[key]);
        return h('div', {
          onClick: onToggle,
          'data-ls-group': text,
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            margin: '10px 0 -2px',
            cursor: 'pointer',
            userSelect: 'none',
          },
        }, [
          h('span', {
            style: {
              fontSize: '11px',
              fontWeight: '600',
              letterSpacing: '.08em',
              color: 'rgba(150,150,170,.95)',
              whiteSpace: 'nowrap',
            },
          }, text),
          h('div', { style: { flex: '1', height: '1px', background: 'rgba(128,128,128,.18)' } }),
          // 本组改过才出现：一键把这组推回默认，不用一项一项点
          dirty
            ? h('button', {
              type: 'button',
              title: '本组恢复默认',
              onClick: event => {
                event.stopPropagation();
                list.forEach(key => { draft[key] = DEFAULTS[key]; });
                queueSave();
              },
              style: {
                padding: '0 7px',
                height: '17px',
                borderRadius: '999px',
                border: '1px solid rgba(128,128,128,.32)',
                background: 'transparent',
                color: 'inherit',
                font: 'inherit',
                fontSize: '10px',
                lineHeight: '15px',
                opacity: '.6',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              },
            }, '重置')
            : null,
          h('span', {
            style: {
              fontSize: '10px',
              opacity: '.5',
              display: 'inline-block',
              transform: open ? 'rotate(90deg)' : 'none',
              transition: 'transform .16s ease',
            },
          }, '▶'),
        ]);
      };

      const searchBar = titles =>
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [
          h('input', {
            type: 'text',
            placeholder: '搜索设置，例如「模糊」「颜色」',
            value: search.value,
            onInput: event => { search.value = event.target.value; },
            style: {
              flex: '1',
              boxSizing: 'border-box',
              padding: '6px 10px',
              borderRadius: '9px',
              border: '1px solid rgba(128,128,128,.3)',
              background: 'rgba(128,128,128,.08)',
              color: 'inherit',
              font: 'inherit',
              fontSize: '12px',
              outline: 'none',
            },
          }),
          search.value
            ? h('button', {
              type: 'button',
              onClick: () => { search.value = ''; },
              style: {
                padding: '5px 11px',
                borderRadius: '999px',
                border: '1px solid rgba(128,128,128,.35)',
                background: 'transparent',
                color: 'inherit',
                font: 'inherit',
                fontSize: '12px',
                cursor: 'pointer',
              },
            }, '清除')
            : h('button', {
              type: 'button',
              title: '全部展开 / 收起',
              onClick: () => {
                const anyOpen = Object.keys(collapsed).some(key => collapsed[key] !== true);
                Object.keys(collapsed).forEach(key => { collapsed[key] = anyOpen; });
                if (!Object.keys(collapsed).length) {
                  titles.forEach(key => { collapsed[key] = true; });
                }
              },
              style: {
                padding: '5px 11px',
                borderRadius: '999px',
                border: '1px solid rgba(128,128,128,.35)',
                background: 'transparent',
                color: 'inherit',
                font: 'inherit',
                fontSize: '12px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              },
            }, '全收起'),
        ]);

      // 把扁平的 items 拆成「分组 → 条目」，顺便做折叠与搜索
      // 分组的键要递归收集：有些项是包了一层的块（弹簧、缓动曲线、图层顺序），
      // 只看顶层节点会漏掉里面那几项，组重置就只重置一半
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

      const renderGroups = nodes => {
        const q = String(search.value || '').trim().toLowerCase();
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

        const out = [];
        groups.forEach(group => {
          const key = group.title || '_';
          let list = group.items;
          if (q) {
            list = list.filter(node => node.__lsText && node.__lsText.indexOf(q) >= 0);
            if (!list.length) return;
          }
          const open = q ? true : collapsed[key] !== true;
          const keys = collectKeys(group.items, []);
          if (group.title) {
            out.push(groupHeaderNode(group.title, open, () => {
              // 注意：之前写成 !(collapsed[key] !== true)，展开态 undefined → 结果恒为 false，
              // 等于永远只写"展开"，所以点了没反应。这里直接显式判断。
              collapsed[key] = collapsed[key] === true ? false : true;
            }, keys));
          }
          if (open) out.push(h('div', { style: { display: 'grid', gap: '10px' } }, list));
        });
        if (!out.length) out.push(sub('没有匹配的设置项，换个关键词试试'));
        return out;
      };

      // 分组目录：十几组折叠起来之后，光看标题找东西太累。
      // 点一下 = 只展开这一组，并滚到它的位置
      const groupJump = titles => {
        if (!titles.length) return null;
        return h('div', {
          style: {
            display: 'flex',
            gap: '6px',
            overflowX: 'auto',
            paddingBottom: '2px',
            scrollbarWidth: 'none',
            // 右边淡出：13 个分组在 420px 里放不下，硬切一个半截的胶囊
            // 看起来像画坏了。渐变一蒙，就知道"还能往右滑"
            maskImage: 'linear-gradient(to right, #000 88%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to right, #000 88%, transparent 100%)',
          },
        }, titles.map(title =>
          h('button', {
            type: 'button',
            onClick: () => {
              if (search.value) search.value = '';
              titles.forEach(item => { collapsed[item] = item !== title; });
              setTimeout(() => {
                const el = document.querySelector('[data-ls-group="' + title + '"]');
                if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
              }, 40);
            },
            style: {
              flex: '0 0 auto',
              padding: '3px 10px',
              borderRadius: '999px',
              border: '1px solid rgba(128,128,128,.28)',
              background: 'transparent',
              color: 'inherit',
              font: 'inherit',
              fontSize: '11px',
              opacity: '.7',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            },
          }, title)));
      };

      const colorPicker = key => {
        const node = h('input', {
          type: 'color',
          value: draft[key],
          style: {
            width: '40px',
            height: '26px',
            padding: '0',
            border: '1px solid rgba(140,140,160,.45)',
            borderRadius: '7px',
            background: 'transparent',
            cursor: 'pointer',
          },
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
          showSpectrum && draft.spectrumColorMode === 'rainbow' ? subField('低频颜色', colorPicker('specLowColor')) : null,
          showSpectrum && draft.spectrumColorMode === 'rainbow' ? subField('中频颜色', colorPicker('specMidColor')) : null,
          showSpectrum && draft.spectrumColorMode === 'rainbow' ? subField('高频颜色', colorPicker('specHighColor')) : null,
          showSpectrum && (style === 'bars' || style === 'ring') ? subField(style === 'ring' ? '圆环粗细' : '柱形粗细', slider('barWidth', 1, 10, 1, v => v + 'px')) : null,
          showSpectrum && (style === 'bars' || style === 'ring') ? subField(style === 'ring' ? '圆环间距' : '柱间距', slider('barGap', 1, 16, 1, v => v + 'px'), '柱宽+间距越小，柱子越多') : null,
          showSpectrum && style === 'bars' ? indent(toggle('peakCap', '峰值帽', '柱顶留一条白线缓慢下落，VU 表的经典细节') ) : null,
          showSpectrum && style === 'wave' ? subField('波浪层数', segment('layers', [{ label: '2 层', value: 2 }, { label: '3 层', value: 3 }])) : null,
          showSpectrum
            ? field(style === 'ring' ? '圆环长度' : '频谱高度', slider('spectrumHeight', 6, 22, 1, v => v + '%'),
              style === 'ring' ? '柱子从圆边上往外伸多长（受栏宽和窗口高度限制，伸不出去就自动收短）' : '')
            : null,
          showSpectrum && style !== 'ring' ? toggle('specMirror', '频谱倒影', '把频谱镜像一层翻到上方，像放在玻璃台面上') : null,
          showSpectrum && draft.specMirror
            ? subField('倒影浓度', slider('specMirrorAmt', 10, 100, 5, v => v + '%'))
            : null,
          showSpectrum ? toggle('chorusFx', '副歌增强', '副歌段落背景光更亮、频谱略微抬高，整首歌更有起伏') : null,
          showSpectrum ? field('频谱起伏', slider('gain', 10, 200, 5, v => (v / 100).toFixed(2) + '×'), '越大对比越强（峰更尖、谷更深），越小越平越矮') : null,
          showSpectrum ? field('律动强度', slider('punch', 0, 250, 5, v => (v / 100).toFixed(2) + '×'), '0 = 只看响度；1.0 以上强化鼓点') : null,
          showSpectrum ? field('延迟补偿', slider('specDelay', 0, 600, 10, v => (v ? v + ' ms' : '关闭')), '频谱与侧光整体滞后多少毫秒。蓝牙耳机常有 150–250ms 延迟、画面比声音早，调大就能对上（歌词不受影响）') : null,

          groupTitle('侧边'),
          toggle('sideBars', '显示侧边', '在左右两侧显示律动'),
          showSide ? subField('样式', segment('sideMode', [
            { label: '刻度', value: 'ticks' },
            { label: '边缘光', value: 'beam' },
          ])) : null,
          showSide && sideStyle === 'ticks' ? subField('刻度数量', slider('tickCount', 8, 56, 2, v => v + ' 条')) : null,
          showSide && sideStyle === 'ticks' ? subField('刻度长度', slider('tickLen', 6, 48, 2, v => v + 'px')) : null,
          showSide && sideStyle === 'ticks' ? subField('刻度粗细', slider('barWidth', 1, 10, 1, v => v + 'px')) : null,
          showSide ? subField('颜色', segment('sideColorMode', [
            { label: '频谱色', value: 'spec' },
            { label: '封面色', value: 'cover' },
            { label: '自定义', value: 'custom' },
          ]), '刻度与边缘光共用；封面色=从专辑封面取色') : null,
          showSide && draft.sideColorMode === 'custom' ? subField('色值', colorPicker('sideTint')) : null,
          showSide && sideStyle === 'beam' ? subField('边缘厚度', slider('sideWidth', 1, 12, 1, v => v + 'px'), '鼓点冲击时会自动变粗') : null,
          showSide && sideStyle === 'beam' ? subField('亮区长度', slider('sideLength', 60, 600, 20, v => v + 'px'), '静息时中间亮区的长度，能量满时扩展到全高') : null,
          showSide && sideStyle === 'beam' ? subField('律动灵敏度', slider('beamSpeed', 0, 100, 5, v => String(v)), '越大收放越快；越小越绵长') : null,
          showSide && sideStyle === 'beam' && draft.sideColorMode !== 'custom' && draft.sideColorMode !== 'cover' ? subField('变色速度', slider('sideHue', 0, 180, 5, v => (v === 0 ? '不变色' : String(v))), '色相滚动的快慢，越响转得越快') : null,
          showSide && sideStyle === 'beam' ? subField('辉光扩散', slider('sideGlow', 0, 40, 2, v => v + 'px'), '光向外散开的范围，越大越像氛围灯') : null,

          groupTitle('图层顺序'),
          tag(h('div', { style: { fontSize: '11px', opacity: '.5', marginBottom: '2px' } },
            '从上到下 = 从底到顶，下面的压住上面的。↑ ↓ 调顺序，滑块是这一层的不透明度。'), '图层顺序 说明'),
          orderBlock(),

          groupTitle('播放控制条'),
          toggle('ctrlShow', '显示控制条', '上一首 / 播放暂停 / 下一首'),
          draft.ctrlShow ? subField('无焦点透明度', slider('ctrlIdleOpacity', 0, 100, 5, v => v + '%'), '鼠标不在窗口时的不透明度') : null,
          draft.ctrlShow ? subField('控制条大小', slider('ctrlScale', 60, 200, 5, v => v + '%')) : null,
          draft.ctrlShow ? indent(toggle('ctrlEdit', '编辑位置', '开启后窗口里出现十字辅助线，拖动控制条对准中心后点保存') ) : null,
          draft.ctrlShow
            ? h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, [
              h('button', {
                type: 'button',
                onClick: () => {
                  draft.ctrlX = 50;
                  draft.ctrlY = 93;
                  queueSave();
                },
                style: {
                  padding: '4px 12px',
                  borderRadius: '999px',
                  border: '1px solid rgba(128,128,128,.35)',
                  background: 'transparent',
                  color: 'inherit',
                  font: 'inherit',
                  fontSize: '12px',
                  cursor: 'pointer',
                },
              }, '重置位置'),
            ])
            : null,

          groupTitle('其他'),
          toggle('progress', '显示进度条与时间'),
          toggle('clickThrough', '鼠标穿透', '开启后窗口不再接收鼠标，无法拖动；要关掉请回到这里。'),
          healthBlock(),
          sub('修改后自动保存，浮窗 1~2 秒内生效。'),
        ];

        const titles = items.filter(node => node && node.__lsTitle !== undefined).map(node => node.__lsTitle);

        // 首次进面板：只展开「预设」，其余折叠。之后再进来沿用用户上一次的手动状态
        if (!collapsedInit && titles.length) {
          collapsedInit = true;
          titles.forEach(title => { if (title !== '预设') collapsed[title] = true; });
        }

        return h('div', {
          class: 'ls-panel',
          style: { display: 'grid', gap: '12px', padding: '4px 2px' },
        }, [searchBar(titles), groupJump(titles), ...renderGroups(items)]);
      };
    },
  });

  try {
    ctx.ui.settings.define({ title: '桌面词幕设置', component: SettingsPanel });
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
