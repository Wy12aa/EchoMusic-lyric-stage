// 桌面词幕 —— 浮窗入口
// 排版：词幕式（无封面，歌词占满）+ 山脉曲线压在进度条上
//
// 数据来源（已在验证插件里确认）：
//   ctx.nowPlaying  → playback{currentTime,updatedAt,playbackRate,duration,isPlaying}
//                     lyric{lines[{time,text,translated,...}], timeOffset, currentIndex}
//   ctx.audio.spectrum → frame.bins 是 0~1 的浮点数组（实测 64 个）

const BIN_REQUEST = 128; // 频点越多，单个频点分到的能量越小，dB 下限必须跟着调，先固定在 128

// 三层按频率从低到高排列，element 顺序 = 数据顺序；
// 绘制时反序（高频先画垫底，低频最后画压在最前）。
//   低频：最实、最低  —— 鼓点一踩就跳，压在最前面
//   中频：半透明      —— 人声
//   高频：最虚、最高  —— 铺成一层淡淡的光晕
//   lo/hi   取频谱的哪一段（0~1，映射到 64 个 bin）
//   n       控制点数（越少坡越宽）
//   smooth  空间平滑遍数
//   gamma   小信号提亮（<1 让弱频段也看得见）
//   fall    峰值回落速度（越大落得越快）
const LAYERS = [
  // 1 低频：底鼓、贝斯
  { n: 24, lo: 0.0, hi: 0.22, smooth: 1, gamma: 1.0, fall: 0.05, base: 0.09, amp: 0.9, opacity: '.13', blur: '9px' },
  // 2 中频：人声、主旋律
  { n: 34, lo: 0.14, hi: 0.62, smooth: 1, gamma: 0.95, fall: 0.055, base: 0.05, amp: 0.8, opacity: '.26', blur: '0' },
  // 3 高频：镲片、齿音、细节
  { n: 46, lo: 0.5, hi: 1.0, smooth: 0, gamma: 0.8, fall: 0.08, base: 0.02, amp: 0.66, opacity: '1', blur: '0' },
];

const SPECTRUM_OPTIONS = {
  fps: 30,
  binCount: BIN_REQUEST,
  fftSize: 2048,
  smoothing: 0.3,
  minFrequency: 20,
  maxFrequency: 20000,
  scale: 1,
  includeWaveform: false,
};

const makeTracker = n => ({
  hi: new Array(n).fill(0),
  lo: new Array(n).fill(0),
  hold: new Array(n).fill(0),
  init: new Array(n).fill(false),
});

const CFG_DEFAULTS = {
  bgOpacity: 62,
  metaShow: true,
  metaSize: 12,
  // 背景叠层顺序（数组越靠后越在上层）
  bgOrder: ['cover', 'glow', 'side', 'grain'],
  // 滚动缓动：out 缓出 / spring 弹簧（轻微回弹）/ linear 线性；上下滚可以给不同时长
  // 逐字模式：auto 有逐字时间轴才逐字 / always 没有也按整句时长均分 / never 一律整句推进
  charMode: 'auto',
  // 间奏省略号：两句之间隔太久了，在下一句上方点三个点
  // 发光作用范围：note 只当前字 / sweep 行首到当前字（拖尾）
  glowScope: 'note',
  glowTail: 1500,
  glowKeep: false,
  glowAuto: true,
  // 老键保留：只在 interludeStyle 缺省（老配置）时用来反推，新配置一律写 interludeStyle
  interludeShow: true,
  interludeGap: 6,
  // 间奏省略号：点的直径（按当前行字号的百分比）和它独占那条空档的高度（按行高的百分比）
  interludeSize: 24,
  interludeHold: 50,
  // 间奏时整块词幕收成一条线：len = 占歌词可用宽度 %，thick = 静止线粗 px，amp = 跟低频起伏的幅度 px
  interludeLine: true,
  // 间奏表现方式：dots 三个点 / line 一条呼吸线 / off 不画（也不留那条空档）
  interludeStyle: 'line',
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
  // 每层自己的不透明度（%）：封面本身是实图，压住下面时只能靠这个透出来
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
  // 主界面专辑图：封面从标题栏「飞」到左半边变成圆形，播放时缓慢自转，歌词让到右半边
  coverStage: false,
  coverStageCol: 46,       // 封面那一栏占窗口宽度的百分比
  coverStageSize: 74,      // 圆直径（取「栏宽」与「可用高度」较小者的百分比）
  coverStageSpin: true,    // 播放时自转
  coverStageSpinMs: 24000, // 转一圈要多久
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
  // 逐行参数化：先把「距离」这件事抽成一个数，再让各种量各自按它分布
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
  // 常驻景深：不管鼠标在不在窗口里，非当前行都按距离虚化（0 = 关闭）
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
  specDelay: 0,
  layers: 2,
  sideBars: true,
  sideMode: 'ticks',
  sideWidth: 3,
  sideLength: 220,
  sideHue: 60,
  sideGlow: 10,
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

// 左右两端渐隐，让波浪自然融进背景
const EDGE_FADE = 'linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 8%, #000 92%, rgba(0,0,0,0) 100%)';

export function activateWindow(ctx) {
  const { h, createApp, ref, onMounted, onBeforeUnmount, watch, nextTick } = ctx.vue;

  const App = {
    setup() {
      const snapshot = ref(null);
      const waves = ref(LAYERS.map(l => new Array(l.n).fill(0)));
      const bars = ref(new Array(BIN_REQUEST).fill(0));
      const barTrack = makeTracker(BIN_REQUEST);
      const waveTracks = LAYERS.map(l => makeTracker(l.n));
      const cfg = ref({ ...CFG_DEFAULTS });
      const beatValue = ref(0);
      const beamEnergy = ref(0);
      const beamPunch = ref(0);
      const hueValue = ref(0);
      const nowMs = ref(0);
      const size = ref({ w: 900, h: 320 });
      // 当前行入场：从模糊淡入到清晰（用 filter/opacity，避开 transform 以免覆盖滚动定位）
      if (typeof document !== 'undefined' && !document.querySelector('style[data-lyric-stage-anim]')) {
        const animEl = document.createElement('style');
        animEl.setAttribute('data-lyric-stage-anim', '');
        animEl.textContent =
          '@keyframes lyricEnter{' +
            '0%{opacity:0;transform:translateY(18px) scale(.95);filter:blur(7px)}' +
            '55%{opacity:1;transform:translateY(-3px) scale(1.008);filter:blur(0)}' +
            '100%{opacity:1;transform:translateY(0) scale(1);filter:blur(0)}}' +
          // 间奏省略号那一条空档淡进来。只动 opacity/filter，不碰 transform ——
          // 它的 transform 留着做定位（top:50% + translateY 偏移），一撞就飞到别处去。
          '@keyframes gapRowIn{' +
            '0%{opacity:0;filter:blur(5px)}' +
            '100%{opacity:1;filter:blur(0)}}' +
          // 主界面专辑图：匀速自转。暂停时用 animation-play-state 停住 ——
          // 停住会保留当前角度，不会跳回 0°，再播是从原来那个角度接着转。
          '@keyframes coverSpin{' +
            '0%{transform:rotate(0deg)}' +
            '100%{transform:rotate(360deg)}}';
        document.head.appendChild(animEl);
      }

      const rootEl = ref(null);
      const topBarEl = ref(null);
      const resizeEl = ref(null);
      // 主界面专辑图的两个端点：小的是标题栏那张，大的是左侧那个圆
      const bigCoverEl = ref(null);
      const cornerCoverEl = ref(null);
      let coverFlyAnim = null;
      // 关了主界面专辑图之后，大圆还要挂一会儿把「飞回去」播完，播完再卸载
      const coverKeep = ref(false);
      // 角标小图隐身。只藏不摘：占位还在，getBoundingClientRect() 一直有效，
      // 窗口缩放过之后飞回也落在正确位置；摘掉就得缓存坐标，一改窗口就错。
      const cornerMasked = ref(false);
      let disposeDrag = null;
      let disposeResize = null;

      // 进度条拖动：拖动时只改本地预览，松手才 seek
      const dragRatio = ref(null);
      const progressHover = ref(false);
      const barPeaks = ref([]);
      const idleCover = ref(false);
      const trackFading = ref(false);
      const enterProgress = ref(1);
      const bootProgress = ref(1);
      const clickFx = ref(null);
      const volume = ref(70);
      const playMode = ref('sequential');
      const muted = ref(false);
      const volOpen = ref(false);
      const glowColor = ref('rgb(120,120,140)');
      const glowLevel = ref(0);
      const glowBands = ref([0, 0, 0]);
      let modeLockUntil = 0;
      let volLockUntil = 0;
      let idleSince = 0;
      let pendingSnapshot = null;
      let trackFadeTimer = 0;
      let lastCurIdx = -2;
      let enterStart = 0;
      let bootStart = 0;
      let glowPeak = 0.2;
      let glowRGB = null;
      // 频谱投影：把频谱形状画进一张低分辨率画布，再靠 CSS 放大成柔和光场。
      // 低分辨率是关键——放大时的双线性插值天然就是模糊，不用 filter:blur（那会每帧重算）。
      const GLOW_COLS = 160;
      const GLOW_ROWS = 72;
      let glowW = GLOW_COLS;
      let glowH = GLOW_ROWS;
      let glowCanvas = null;
      let glowCtx = null;
      let glowHost = null;
      const chorusLevel = ref(0);
      let chorusAvg = 0;
      let lastProbe = 0;
      let probeHas = null;
      let tickErrAt = 0;
      let tickErrShown = '';
      let glowCols = null;
      let glowVals = null;
      let glowTmp = null;
      const hoverRatio = ref(null);
      // 按时间找对应歌词行（hover 预览用）
      const lineAtTime = sec => {
        const ls = lines();
        if (!ls.length) return null;
        const ms = sec * 1000;
        let found = null;
        for (let i = 0; i < ls.length; i++) {
          if (lineTime(ls[i]) <= ms) found = ls[i];
          else break;
        }
        return found;
      };
      let dragReleaseTimer = 0;
      const startProgressDrag = event => {
        if (!cfg.value.progress) return;
        const dur = Number((playback() && playback().duration) || 0);
        if (!dur) return;
        event.preventDefault();
        event.stopPropagation();
        const el = event.currentTarget;
        const calc = e => {
          const rect = el.getBoundingClientRect();
          return Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        };
        dragRatio.value = calc(event);
        const onMove = e => {
          dragRatio.value = calc(e);
        };
        const onUp = e => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          const r = calc(e);
          dragRatio.value = r;
          hoverRatio.value = null;
          try {
            ctx.nowPlaying.command({ type: 'seek', value: r * dur });
          } catch (error) {}
          // 等快照追上再撤掉预览，避免先闪回旧位置
          if (dragReleaseTimer) clearTimeout(dragReleaseTimer);
          dragReleaseTimer = setTimeout(() => { dragRatio.value = null; }, 500);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      };

      // 手动缩放：右下角手柄拖动 → 改窗口宽高
      const startResize = async event => {
        if (!cfg.value.windowEdit) return;
        event.preventDefault();
        event.stopPropagation();
        let base = null;
        try {
          base = await ctx.window.getBounds();
        } catch (error) {
          return;
        }
        if (!base) return;
        const sx = event.screenX;
        const sy = event.screenY;
        const onMove = e => {
          const width = Math.max(240, Math.round(base.width + (e.screenX - sx)));
          const height = Math.max(160, Math.round(base.height + (e.screenY - sy)));
          try {
            ctx.window.move({ x: base.x, y: base.y, width, height });
          } catch (error) {}
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      };

      // 只有勾选「编辑窗口」时才允许拖动/缩放，且拖动只绑在顶部条上
      const bindWindowEdit = () => {
        if (disposeDrag) {
          disposeDrag();
          disposeDrag = null;
        }
        if (disposeResize) {
          disposeResize();
          disposeResize = null;
        }
        if (!cfg.value.windowEdit) return;
        try {
          if (topBarEl.value && ctx.window.drag && ctx.window.drag.bind) {
            disposeDrag = ctx.window.drag.bind(topBarEl.value);
          }
          // 原生缩放在 manifest 里关掉了，这里手动算尺寸并 move
          if (resizeEl.value) {
            const el = resizeEl.value;
            const onDown = startResize;
            el.addEventListener('mousedown', onDown);
            disposeResize = () => el.removeEventListener('mousedown', onDown);
          }
        } catch (error) {
          console.warn('[lyric-stage] 窗口编辑绑定失败', error);
        }
      };

      let disposeSnapshot = null;
      let disposeSpectrum = null;
      let rafId = 0;
      let lastPaint = 0;
      let cfgTimer = 0;
      let barPeak = 0.25;
      let barMap = null;
      let energyPeak = 0.3;
      let energy = 0;
      let punchEnv = 0;
      let prevEnergy = 0;
      const wavePeaks = LAYERS.map(() => 0.26);
      let rawBins = null;
      let rawRms = 0;
      let frameMin = 20;
      let frameMax = 20000;
      // 延迟补偿：频谱是从音频输出链路抓的，比耳朵听到的早一截（蓝牙耳机最明显，
      // 常有一两百毫秒）。这里把最近收到的一小段帧按时间戳留在缓冲里，
      // 渲染时取「delay 毫秒之前」那一帧，画面整体往后挪，和听感对齐。
      const specHist = [];
      const SPEC_HIST_MS = 1600;

      const isDark = () => {
        const a = snapshot.value && snapshot.value.appearance;
        return !a || a.isDark !== false;
      };
      const accentRaw = () => {
        const a = snapshot.value && snapshot.value.appearance;
        return (a && a.accentColor) || '#8b7cf6';
      };

      // —— 封面色：直接从专辑封面图采样，而不是用宿主主题色 ——
      // 主题色是用户/主题引擎定的，跟当前这张封面没关系，所以单独算。
      const coverColor = ref('');
      let coverColorFor = '';
      const sampleCoverColor = url => {
        if (!url || url === coverColorFor) return;
        coverColorFor = url;
        coverColor.value = '';

        // 从画好的小图里算一个"够醒目"的主色：跳过黑白灰，加权平均后拉饱和、提亮
        const commit = img => {
          try {
            const n = 20;
            const cv = document.createElement('canvas');
            cv.width = n;
            cv.height = n;
            const g = cv.getContext('2d', { willReadFrequently: true });
            g.drawImage(img, 0, 0, n, n);
            const d = g.getImageData(0, 0, n, n).data;
            let sr = 0;
            let sg = 0;
            let sb = 0;
            let sw = 0;
            for (let i = 0; i < d.length; i += 4) {
              const r = d[i];
              const gg = d[i + 1];
              const b = d[i + 2];
              if (d[i + 3] < 200) continue;
              const mx = Math.max(r, gg, b);
              const mn = Math.min(r, gg, b);
              const l = (mx + mn) / 510;
              const sat = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
              if (l < 0.1 || l > 0.92 || sat < 0.16) continue;
              const w = sat * (1 - Math.abs(l - 0.55));
              sr += r * w;
              sg += gg * w;
              sb += b * w;
              sw += w;
            }
            if (sw < 0.4) return;
            let R = sr / sw;
            let G = sg / sw;
            let B = sb / sw;
            const mx = Math.max(R, G, B);
            const mn = Math.min(R, G, B);
            const l0 = (mx + mn) / 510;
            const d0 = mx - mn;
            if (d0 > 1) {
              const k = Math.min(1.6, Math.max(0.9, 0.62 / Math.max(0.01, d0 / 255)));
              const mid = (mx + mn) / 2;
              R = Math.min(255, mid + (R - mid) * k);
              G = Math.min(255, mid + (G - mid) * k);
              B = Math.min(255, mid + (B - mid) * k);
            }
            if (l0 < 0.5) {
              const add = (0.58 - l0) * 255 * 0.9;
              R = Math.min(255, R + add);
              G = Math.min(255, G + add);
              B = Math.min(255, B + add);
            }
            coverColor.value = 'rgb(' + Math.round(R) + ',' + Math.round(G) + ',' + Math.round(B) + ')';
          } catch (error) {
            // 跨域图会污染 canvas，getImageData 抛错 → 保持空，回落主题色
          }
        };

        const load = (useCors, onFail) => {
          try {
            const img = new Image();
            if (useCors) img.crossOrigin = 'anonymous';
            img.onload = () => commit(img);
            img.onerror = onFail;
            img.src = url;
          } catch (error) {
            onFail();
          }
        };
        // 先试 CORS（跨域也能读像素），失败再退回普通加载（同源/本地图）
        load(true, () => load(false, () => {}));
      };
      // 封面色拿不到（跨域/加载失败）时退回主题色，至少不是黑的
      const coverInk = () => coverColor.value || accentRaw();
      // 频谱用色：跟随封面主色，或用户指定
      // 配色三态：封面色 / 灰阶 / 自定义。老配置没有这些键时按 followAccent 推断
      const legacyCustom = () => cfg.value.followAccent === false;
      const specMode = () => String(cfg.value.specColorMode || (legacyCustom() ? 'custom' : 'accent'));
      const playedMode = () => String(cfg.value.playedColorMode || (legacyCustom() ? 'custom' : 'accent'));
      const ghostMode = () => String(cfg.value.ghostColorMode || (legacyCustom() ? 'custom' : 'gray'));
      const strokeMode = () => String(cfg.value.strokeColorMode || 'dark');
      const accent = () => (specMode() === 'custom' ? (cfg.value.spectrumColor || coverInk()) : coverInk());
      // 歌词用色：跟随封面主色，或用户指定
      const lyricInk = () => {
        const m = playedMode();
        if (m === 'gray') return isDark() ? '#ffffff' : '#141318';
        if (m === 'custom') return cfg.value.lyricColor || coverInk();
        return coverInk();
      };
      // 边缘光基色：自定义时用 sideTint，否则跟随频谱色
      // 侧边配色三态：频谱色 / 封面色 / 自定义（刻度与边缘光共用）
      const sideModeCfg = () => String(cfg.value.sideColorMode || (cfg.value.sideCustom ? 'custom' : 'spec'));
      const sideInk = () => {
        const m = sideModeCfg();
        if (m === 'custom') return cfg.value.sideTint || '#8b7cf6';
        if (m === 'cover') return coverInk();
        return accent();
      };

      // —— 背景叠层顺序 ——
      // cover 背景封面 / glow 频谱光晕 / side 侧光 / grain 颗粒噪点
      // 这几层都是同层的绝对定位元素，"谁在上面"本来就只由 DOM 顺序决定；
      // 于是把它们包进一个 isolation 容器，排序 = 给每层算一个组内 z，互不干扰外部。
      const BG_KEYS = ['cover', 'glow', 'side', 'grain'];
      const bgOrderList = () => {
        const raw = cfg.value.bgOrder;
        const arr = (Array.isArray(raw) ? raw : []).filter(k => BG_KEYS.indexOf(k) >= 0);
        // 老存档 / 手改坏了的配置：缺的层按默认顺序补回来，免得整层消失
        BG_KEYS.forEach(k => { if (arr.indexOf(k) < 0) arr.push(k); });
        return arr;
      };
      const bgZ = key => (bgOrderList().indexOf(key) + 1) * 10;
      // —— 滚动缓动 ——
      // 往上滚（唱到下一句）和往下滚（倒回去 / 滚轮往回）时长可以不同：
      // 人眼对"上滚"更敏感，一般给短一点、干净一点；往回滚可以慢一点。
      let scrollIdxTrack = -1;
      let scrollDir = 'up';
      // —— 视觉锚点（④ 触发层）——
      // 平时它就是 idx：唱到哪句，哪句在正中。开了「唱完最后一个字才走 / 自适应落位」
      // 之后它会提前一格 —— 整排先走完，下一句正好在开唱那一刻落位。
      // 高亮/逐字/余晖仍然看 idx，只有"整块停在哪"看它。
      let visIdx = -1;
      let visPrev = -1;
      // 这次提前推进是为哪一句做的。用来区分「正常换句」和「用户拖进度条」：
      // 只有 visAhead === idx-1 才说明这次 idx 变化正是我们预排等着的那一下。
      let visAhead = -1;
      // 换句时的"余晖"：上一句的拖尾光不立刻抹掉，用 760ms 退干净
      let releaseIdx = -1;
      let releaseAt = 0;
      const RELEASE_MS = 1100;
      // cubic-bezier 的取值规矩：两个控制点的 x 必须在 0..1，y 不限 ——
      // 所以「回弹」全靠 y 冲出 1 再收回来，x 给过 1 会直接被浏览器判无效。
      const easeRng = (v, dflt, lo, hi) => {
        const n = Number(v);
        return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : dflt)) / 100;
      };
      const customBezier = () => 'cubic-bezier(' + [
        easeRng(cfg.value.easeX1, 22, 0, 100),
        easeRng(cfg.value.easeY1, 61, -50, 200),
        easeRng(cfg.value.easeX2, 36, 0, 100),
        easeRng(cfg.value.easeY2, 100, -50, 200),
      ].map(v => v.toFixed(3)).join(',') + ')';
      // 弹性没法用一个三次贝塞尔表达（它要来回抖好几次），靠 CSS 的 linear() 采样：
      // 阻尼余弦取 24 个点，浏览器在点之间线性插值，观感已经是连续的回弹。
      // 老内核（Chromium 113 以前）不认 linear()，那就退回一条普通回弹曲线，
      // 不然整条 transition 会被判无效 —— 那会变成"瞬间跳过去"，比不生效更糟。
      let easeElastic = '';
      const elasticCss = () => {
        if (easeElastic) return easeElastic;
        const ok = typeof CSS !== 'undefined' && CSS.supports
          && CSS.supports('transition-timing-function', 'linear(0,1)');
        if (!ok) return (easeElastic = 'cubic-bezier(.34,1.56,.64,1)');
        const N = 24;
        const pts = [];
        for (let i = 0; i <= N; i += 1) {
          const t = i / N;
          // 1 − e^(−5t)·cos(4πt)：起点 0、终点 1，中间冲过头 31%、回落到 91%、
          // 再冲一点点才停 —— 这才是"弹性"，只冲一下那叫"回弹"。
          const v = i === N ? 1 : 1 - Math.exp(-5 * t) * Math.cos(4 * Math.PI * t);
          pts.push(v.toFixed(3));
        }
        return (easeElastic = 'linear(' + pts.join(',') + ')');
      };
      // —— 物理弹簧 ——
      // 一块质量挂在弹簧上、带阻尼，从 0 走到 1 的位移-时间曲线就是它的解析解：
      //   ẍ + 2ζω₀·ẋ + ω₀²·x = ω₀²     (k = ω₀², 阻尼系数 = 2ζ√k, 质量取 1)
      // 欠阻尼（ζ<1）过冲再回落，临界（ζ=1）最快收敛且不过冲，过阻尼（ζ>1）拖一条长尾。
      // 三条分支都是闭式解，不需要每帧积分 —— 也正因为如此，可以整条采样进 CSS 的
      // linear()，交给合成器按 60/120fps 插值。不自己跑 rAF 是有意的：这个插件本来
      // 33ms 一拍（换行余晖时才提到 16ms），拿它驱动弹簧会直接把动画降到 30fps，
      // 那比曲线选什么难看得多。
      const springX = (k, z, t) => {
        const w0 = Math.sqrt(k);
        if (z < 0.999) {
          const wd = w0 * Math.sqrt(1 - z * z);
          return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
        }
        if (z <= 1.001) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
        // 过阻尼拆成两个实指数：1 + A·e^(at) + B·e^(bt)，
        // 由 x(0)=0、ẋ(0)=0 解出 A = −(ζ+r)/2r、B = (ζ−r)/2r
        const r = Math.sqrt(z * z - 1);
        const a = -w0 * (z - r);
        const b = -w0 * (z + r);
        return 1 + (-(z + r) / (2 * r)) * Math.exp(a * t) + ((z - r) / (2 * r)) * Math.exp(b * t);
      };
      // 收敛时刻：看包络衰减到 0.4%（e^-5.5）用多久，闭式给，不扫描。
      // 欠阻尼用 ζω₀（衰减率），过阻尼用较慢的那个实根 ω₀(ζ−√(ζ²−1)) —— 后者比 ζω₀ 小，
      // 直接拿 ζω₀ 估会把尾巴截掉一截，曲线末端就会"跳"一下到 1。
      // 注意 ζ>1 之后越加阻尼越慢，这是真实现象（过阻尼），不是算错。
      const springSettle = (k, z) => {
        const w0 = Math.sqrt(k);
        const lam = z < 1 ? z * w0 : w0 * (z - Math.sqrt(z * z - 1));
        return 5.5 / Math.max(0.5, lam);
      };
      let easeSpring = '';
      let easeSpringKey = '';
      const springK = () => Math.max(40, Math.min(400, Number(cfg.value.springK) || 180));
      const springZ = () => Math.max(0.35, Math.min(1.6, (Number(cfg.value.springZ) || 80) / 100));
      // 弹簧自己决定时长，所以「前进/回退时长」在弹簧模式下就让位了。
      // 这不是偷懒，是数学上的必然：把曲线按收敛时间归一化以后，刚度只剩一个时间尺度，
      // 形状全由阻尼决定 —— 留着两个滑块，其中一个必然是死的。
      // 上限 1150：阻尼拉到 1.6、刚度又给到 60 时，物理上确实要两秒才停，
      // 但歌词换行等两秒是灾难；这里宁可把曲线压快一点（形状不变，只是压缩）。
      const springDurMs = () => Math.max(160, Math.min(1150,
        Math.round(springSettle(springK(), springZ()) * 1000)));
      const springCss = () => {
        const k = springK();
        const z = springZ();
        const key = k + ':' + z;
        if (easeSpring && easeSpringKey === key) return easeSpring;
        easeSpringKey = key;
        const ok = typeof CSS !== 'undefined' && CSS.supports
          && CSS.supports('transition-timing-function', 'linear(0,1)');
        // 老内核不认 linear()：退回一条带过冲的贝塞尔，总比整条 transition 被判无效强
        if (!ok) return (easeSpring = 'cubic-bezier(.34,1.4,.64,1)');
        // 按时间等分采样（不是按位移等分）：弹簧尾巴速度慢，按位移采会在尾部挤成一堆
        const N = 32;
        const T = springSettle(k, z);
        const pts = [];
        for (let i = 0; i <= N; i += 1) {
          const t = i / N;
          const v = i === N ? 1 : springX(k, z, t * T);
          pts.push(v.toFixed(3) + ' ' + (t * 100).toFixed(1) + '%');
        }
        return (easeSpring = 'linear(' + pts.join(',') + ')');
      };
      const scrollEaseCss = () => {
        const m = String(cfg.value.scrollEase || 'out');
        if (m === 'linear') return 'linear';
        if (m === 'in') return 'cubic-bezier(.42,0,1,1)';            // 缓入：起步慢、越来越快
        if (m === 'inout') return 'cubic-bezier(.42,0,.58,1)';       // 两头都缓
        if (m === 'sharp') return 'cubic-bezier(.12,.9,.18,1)';      // 急停：一下冲到位，尾巴极短
        if (m === 'spring') return springCss();                      // 物理弹簧：刚度 + 阻尼算出来的
        if (m === 'elastic') return elasticCss();                    // 弹性：来回抖几下
        // 分段（steps）删了：6 格跳在歌词上就是"卡住不动然后猛跳一下"，
        // 观感是掉帧不是风格。老配置里如果存着 'steps'，落到最后的默认缓出。
        if (m === 'custom') return customBezier();
        return 'cubic-bezier(.22,.61,.36,1)';                        // 缓出（默认）
      };
      const msOr = (v, d) => {
        const n = Number(v);
        return Math.max(0, Math.min(1500, Number.isFinite(n) ? n : d));
      };
      const scrollMoveMs = () => {
        // 弹簧模式下时长由刚度/阻尼算（120 → 680ms，180 → 556ms，280 → 446ms）。
        // 走这里而不是让每个调用点各自判断，是因为 ④「自适应落位」反过来要用它推提前量，
        // 两处必须拿到同一个数，否则"刚好在开唱时落位"会差出一个弹簧尾。
        if (String(cfg.value.scrollEase || 'out') === 'spring') return springDurMs();
        return scrollDir === 'down'
          ? msOr(cfg.value.scrollDurDown, 440)
          : msOr(cfg.value.scrollDurUp, 440);
      };
      const forwardMoveMs = () => (String(cfg.value.scrollEase || 'out') === 'spring'
        ? springDurMs()
        : msOr(cfg.value.scrollDurUp, 440));
      const scrollDelayMs = () => msOr(cfg.value.scrollDelay, 0);
      // ④ 触发层开着的时候，「什么时候开始动」已经由提前量精确算出来了，
      // 就不能再让 transition-delay 在里面垫一层 —— 那会把落位时刻整体往后推
      // delay 那么多毫秒，「刚好在开唱时落位」当场失效。
      // 延迟的语义改成"最后一个字唱完后再等多久"，并进了提前量的计算里。
      const leadModeOn = () => cfg.value.scrollSync === true || cfg.value.scrollDepartLast === true;

      // —— 换行脉冲 ——
      // 换行的那一下，整块做一次「呼吸」：向前推一点、微微放大、带一点速度模糊、
      // 顺带横向荡一下 —— 过去就归零。它不是持续状态，是一次包络，所以用一个
      // 起始时刻 + 一条曲线算出来，不挂 CSS transition（transition 没法表达
      // "去而复返"：它只会从旧值平滑到新值）。
      //
      // 用普通对象不用 ref：nowMs 每帧都在变，渲染本来每帧都跑，
      // 在渲染里写 ref 反而会触发一次多余的更新。
      const pulse = { at: -1e9, dir: 1 };
      const pulseMsLen = () => msOr(cfg.value.pulseMs, 520) || 520;
      // 包络形状：32% 处到顶，前面急、后面缓，像"推一下"而不是"鼓一下"
      const pulseEnv = t => {
        if (!(t >= 0 && t < 1)) return 0;
        const a = 0.32;
        const sm = x => x * x * (3 - 2 * x);
        return t < a ? sm(t / a) : 1 - sm((t - a) / (1 - a));
      };
      const pulseRng = (v, dflt, lo, hi) => {
        const n = Number(v);
        return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : dflt));
      };
      // 当前这一帧的包络值 0~1（关着的时候恒为 0，整条链都不会被触发）
      const pulseK = () => {
        if (cfg.value.pulseOn !== true) return 0;
        return pulseEnv((Date.now() - pulse.at) / pulseMsLen());
      };
      // 脉冲播放期间临时把出帧提到 60fps：默认 30fps 意味着 520ms 只有 15 帧，
      // 缩放+推进这种"一瞬"的变化会被切成台阶，观感上像卡了一下。
      // 和余晖那套共用一个开关语义：只在需要时多画，闲下来立刻省电。
      const pulseBusy = () => cfg.value.pulseOn === true && Date.now() - pulse.at < pulseMsLen();

      // —— 换行错峰 ——
      // 整排同时动 = 一块铁板平移；让离当前行越远的行晚一点起步，就变成"波浪推进"：
      // 中间那句先走，上下两侧顺着把后面的句子带上来。步长按「行」给，不是按像素 ——
      // 换窗口、换字号、换行距都不用重调。
      const scrollStaggerMs = () => msOr(cfg.value.scrollStagger, 0);
      const stagFor = (dist, side) => {
        const step = scrollStaggerMs();
        if (step <= 0) return 0;
        // 远端先动：反过来让最边上那行先起步，当前行最后一格落位
        const d = cfg.value.scrollStaggerRev === true
          ? Math.max(0, (side || 0) - dist)
          : dist;
        // 上限 400ms：错峰是"质感"不是"拖沓"，再长就变成一行一行地掉下来了
        return Math.min(400, d * step);
      };
      const rowTransition = (slowMs, stagMs, wheeling) => {
        const e = scrollEaseCss();
        // 滚轮拖动（看前后句子）时不吃任何延迟，而且要跟手：
        // 那种状态下目标位置每滚一格就变一次，带着 delay 的行永远在追一个已经变过的目标 ——
        // 远处那几行一层层落在后面，看起来就是「挤成一堆慢慢往下掉」。
        // 错峰是"换行"的质感，不是"翻看"的；翻看要的是即时响应。
        const dl = wheeling
          ? 0
          : (leadModeOn() ? 0 : scrollDelayMs()) + Math.max(0, Number(stagMs) || 0);
        const t = (wheeling ? 180 : scrollMoveMs()) + 'ms '
          + (wheeling ? 'cubic-bezier(.22,.61,.36,1)' : e)
          + (dl > 0 ? ' ' + dl + 'ms' : '');
        // top 与 transform 用同一套缓动；字号/透明度/滤镜保持原来的短过渡。
        // slowMs：余晖行专用 —— 行透明度原本 0.35s 就从 1 砍到 0.55，
        // 光是这一下就掉近一半亮度，和辉光淡出叠在一起就成了「开头一记重跌」。
        // 让它跟辉光同一个时长，两者一起慢慢退。
        const opT = slowMs > 0 ? slowMs + 'ms cubic-bezier(.42,0,.72,.28)' : '.35s ease';
        const fiT = slowMs > 0 ? slowMs + 'ms cubic-bezier(.42,0,.72,.28)' : '.35s ease';
        // 字号不做过渡。原因：字号一变，这行的折行位置就跟着变，
        // 0.38s 的插值会让长句在动画中途从「两行」突然塌成「一行」，
        // 看起来就是"从长变短"那一下。字号瞬时切换，折行只发生一次，
        // 又有 opacity / filter 同时淡出模糊兜着，反而看不出硬切。
        return 'top ' + t + ', transform ' + t +
          ', opacity ' + opT + ', filter ' + fiT;
      };

      // 每层的不透明度乘数；缺键/坏数据都按 100%（不能用 || 0，0 是合法值）
      const layerK = key => {
        const o = cfg.value.layerOpacity;
        const v = o && typeof o === 'object' ? Number(o[key]) : 100;
        return Math.max(0, Math.min(100, Number.isFinite(v) ? v : 100)) / 100;
      };
      const sideBase = () => sideInk();
      const ink = () => (isDark() ? '#ffffff' : '#141318');
      const inkSoft = () => (isDark() ? 'rgba(255,255,255,.55)' : 'rgba(20,19,24,.55)');

      const playback = () => (snapshot.value && snapshot.value.playback) || null;

      // —— 主界面专辑图（左侧圆形封面）——
      // 「封面列宽」被三处共用：歌词舞台的左边距、歌词的可用宽度、圆的大小。
      // 收在一处算，否则改了设置会出现一边动了另一边没动。
      const coverUrlOf = () => {
        const pb = playback();
        return (pb && pb.coverUrl) || '';
      };
      const coverStageOn = () => cfg.value.coverStage === true && !!coverUrlOf();
      // 纯几何：跟开关无关。飞回动画播到一半时开关已经关了，
      // 但大圆得留在原地，所以定位不能跟着开关归零。
      const coverColPxRaw = () => {
        const k = Math.max(0.28, Math.min(0.62, (Number(cfg.value.coverStageCol) || 46) / 100));
        return Math.round(size.value.w * k);
      };
      // 布局用的那一份：关掉就立刻还给歌词全宽
      const coverColPx = () => (coverStageOn() ? coverColPxRaw() : 0);
      // 圆的直径也单独抽出来：圆环频谱要按同一个直径去排半径，
      // 两处各算一遍迟早会算出不一样的结果
      const coverDiaPx = () => {
        const colPx = coverColPxRaw();
        if (!colPx) return 0;
        const sizeK = Math.max(0.4, Math.min(1, (Number(cfg.value.coverStageSize) || 74) / 100));
        // 直径取「栏宽」和「可用高度」里小的那个：窗口拉扁时圆跟着缩，
        // 不会顶到标题行和底部进度条上
        return Math.round(Math.max(64,
          Math.min(colPx - 28, Math.max(120, size.value.h - 150)) * sizeK));
      };

      // 封面从标题栏那张小图「飞」到左侧的圆：把出发点换算成相对大圆的
      // 位移 + 缩放，用 WAAPI 一次性播完 —— 不放进渲染状态里，
      // 免得每帧都要维护一个「动画进行到哪」的值。
      // 旋转在外层之外的另一层上，两个动画互不干扰。
      //
      // 飞行途中角标小图还得露着（不然像凭空冒出来的），落地那一刻才让它消失。
      // 用 opacity 而不是 visibility：visibility 是瞬时的，淡不出去；
      // 而且两者都不改布局，飞回时量出来的坐标一直是对的。
      let flyToken = 0;
      // 收尾一律走定时器，不赌 WAAPI 的 onfinish：
      // 元素被重挂、动画被顶掉、缺 fill 之类都可能让事件不投递，
      // 而「角标该不该隐身」这种状态一旦漏掉就一直错下去（实测就漏了）。
      // 定时器和动画同长，用 token 保证被新一轮顶掉之后不再改状态。
      let coverTimer = 0;
      const later = (fn, ms, token) => {
        clearTimeout(coverTimer);
        coverTimer = setTimeout(() => {
          if (token === flyToken) fn();
        }, ms);
      };
      // 正在飞的动画必须先撤掉再量坐标：getBoundingClientRect() 是含 transform 的，
      // 飞到一半反转（开着的时候立刻关掉）会量到一个被推歪的位置，
      // cancel 之后元素弹回原地，动画就会从错的地方起飞。
      const cancelFly = () => {
        try {
          if (coverFlyAnim && coverFlyAnim.cancel) coverFlyAnim.cancel();
        } catch (error) {
          // 已经结束的动画 cancel 一下无所谓
        }
      };
      const flyCover = () => {
        flyToken += 1;   // 作废还在排队的飞回收尾
        cancelFly();
        // 角标在起飞这一刻就让位，不等落地。
        // 起飞第一帧的圆正好压在它上面、同尺寸，所以这一下是「小图变成圆」，
        // 看不出有东西消失；等 780ms 落地再收，就会一直觉得标题栏那张赖着不走。
        cornerMasked.value = true;
        const big = bigCoverEl.value;
        const b = big ? big.getBoundingClientRect() : null;
        // 量不到（还没挂上 / 尺寸为 0）就别飞了，圆直接就位（角标上面已经藏好）
        if (!b || !b.width) return;
        const small = cornerCoverEl.value;
        const a = small ? small.getBoundingClientRect() : null;
        // 没开角标封面就从窗口左上角飞进来，落点仍然是那个圆
        const from = a && a.width
          ? a
          : { left: 26, top: 20, width: 44, height: 44 };
        const dx = (from.left + from.width / 2) - (b.left + b.width / 2);
        const dy = (from.top + from.height / 2) - (b.top + b.height / 2);
        const sc = Math.max(0.02, Math.min(1, from.width / b.width));
        try {
          coverFlyAnim = big.animate([
            {
              transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sc.toFixed(4) + ')',
              opacity: '0.45',
              filter: 'blur(2px)',
            },
            {
              transform: 'translate(0px,0px) scale(1)',
              opacity: '1',
              filter: 'blur(0px)',
            },
          ], {
            duration: 780,
            // 和弹簧一个味道：先冲出去一点再收住，比 ease-out 更像「飞过去落定」
            easing: 'cubic-bezier(.22,.95,.24,1)',
            fill: 'none',
          });
        } catch (error) {
          // 老内核不支持 WAAPI：圆直接就位，角标已经藏好了
        }
      };

      // 反向：关闭选项时圆飞回标题栏。
      // 角标全程不露，等圆真的落到那个位置才现身 —— 否则「圆还在半路、
      // 标题栏那张已经回来了」，看着像凭空多出来一份。落地那一帧同时
      // 卸载圆、显示角标，两者尺寸位置重合，看起来就是圆缩回了标题栏。
      const flyCoverBack = () => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          // 同一帧里做完：圆卸掉、角标现身
          coverKeep.value = false;
          cornerMasked.value = false;
        };
        const token = ++flyToken;
        cancelFly();
        const big = bigCoverEl.value;
        if (!big) { finish(); return; }
        const b = big.getBoundingClientRect();
        if (!b.width) { finish(); return; }
        const small = cornerCoverEl.value;
        const a = small ? small.getBoundingClientRect() : null;
        const to = a && a.width
          ? a
          : { left: 26, top: 20, width: 44, height: 44 };
        const dx = (to.left + to.width / 2) - (b.left + b.width / 2);
        const dy = (to.top + to.height / 2) - (b.top + b.height / 2);
        const sc = Math.max(0.02, Math.min(1, to.width / b.width));
        try {
          coverFlyAnim = big.animate([
            {
              transform: 'translate(0px,0px) scale(1)',
              opacity: '1',
              filter: 'blur(0px)',
            },
            {
              transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sc.toFixed(4) + ')',
              opacity: '0.5',
              filter: 'blur(2px)',
            },
          ], {
            duration: 700,
            // 走的时候干脆、落进去的时候收一下，像被吸回槽位
            easing: 'cubic-bezier(.5,.02,.22,1)',
            fill: 'none',
          });
          coverFlyAnim.onfinish = () => { if (token === flyToken) finish(); };
          coverFlyAnim.oncancel = () => { if (token === flyToken) finish(); };
          // 和飞入一样用定时器兜底：漏了 onfinish 就会一直挂着一个飞不回去的圆
          later(finish, 700, token);
        } catch (error) {
          finish();
        }
      };

      const lines = () => {
        const l = snapshot.value && snapshot.value.lyric;
        return l && Array.isArray(l.lines) ? l.lines : [];
      };

      // 本地推算播放进度：快照里的 currentTime 是离散样本
      // 用 nowMs（rAF 每帧刷新）而不是 Date.now()，让渲染依赖它，
      // 这样即使频谱拿不到数据，进度条也会继续走。
      const estMs = () => {
        const pb = playback();
        if (!pb) return 0;
        const base = Math.max(0, Number(pb.currentTime || 0) * 1000);
        if (!pb.isPlaying) return base;
        const now = nowMs.value || Date.now();
        const rate = Math.max(0.1, Number(pb.playbackRate || 1));
        const elapsed = Math.max(0, now - Number(pb.updatedAt || now)) * rate;
        const dur = Math.max(0, Number(pb.duration || 0) * 1000);
        const total = base + elapsed;
        return dur > 0 ? Math.min(total, dur) : total;
      };

      const seekMs = () => {
        const l = snapshot.value && snapshot.value.lyric;
        return estMs() + Number((l && l.timeOffset) || 0);
      };

      // 行时间单位自适应。
      // 宿主内部 lyric.line.time 是「秒」（其源码用 e.time * 1e3 转毫秒），
      // characters[].startTime / endTime 才是毫秒。之前按毫秒处理，
      // 于是 0:15 就已经越过全部行时间，永远停在最后一句。
      let unitCache = { arr: null, factor: 1000 };
      const timeFactor = () => {
        const ls = lines();
        if (!ls.length) return 1000;
        if (unitCache.arr === ls) return unitCache.factor;
        const pb = playback();
        const dur = Number((pb && pb.duration) || 0);
        const lastLine = ls[ls.length - 1] || {};
        const lastRaw = Number(lastLine.time ?? lastLine.startTime ?? 0) || 0;
        let factor = 1000;
        // 最后一行时间远超总时长 → 本身已经是毫秒
        if (dur > 0 && lastRaw > dur * 3) factor = 1;
        else if (dur <= 0 && lastRaw > 100000) factor = 1;
        unitCache = { arr: ls, factor };
        return factor;
      };

      const lineTime = line => {
        if (!line) return 0;
        if (line.time === undefined && line.startTime !== undefined) return Number(line.startTime) || 0;
        const raw = Number(line.time ?? line.startTime ?? 0) || 0;
        return raw * timeFactor();
      };

      // 不 break，兼容时间轴偶发乱序
      // 每帧至少被问三次（入场、主块、进度），而 seekMs 在一帧内是同一个值 ——
      // 按「行数组引用 + 毫秒」双键记忆，一帧只扫一遍。
      let ciCache = { arr: null, ms: -1, idx: -1 };
      const currentIndex = () => {
        const ls = lines();
        if (!ls.length) return -1;
        const ms = seekMs();
        if (ciCache.arr === ls && ciCache.ms === ms) return ciCache.idx;
        let idx = -1;
        let best = -Infinity;
        for (let i = 0; i < ls.length; i++) {
          const t = lineTime(ls[i]);
          if (t <= ms && t >= best) {
            best = t;
            idx = i;
          }
        }
        ciCache = { arr: ls, ms, idx };
        return idx;
      };

      // 「这一句真正唱完的时刻」：优先用逐字时间轴的最后一个字，
      // 没有逐字数据就按字数估一个（中文 ~200ms/字），夹在 0.9–6 秒之间。
      // 不能直接用 endTime —— 见间奏省略号那里的注释。
      const sungEndOf = line => {
        if (!line) return 0;
        const cs = Array.isArray(line.characters) ? line.characters : [];
        const e = Number((cs[cs.length - 1] || {}).endTime);
        const s0 = lineTime(line);
        if (isFinite(e) && e > s0) return e;
        const chars = String(line.text || '').length;
        return s0 + Math.max(900, Math.min(6000, chars * 200));
      };

      let interludeInfo = null;
      // 间奏的起止时刻单独存一份：渲染那一段要拿它算"走到第几个点了"，
      // 只靠 interludeInfo 的话，配置改成关闭时它不刷新，会拿上一帧的旧值画进度
      let interludeFrom = NaN;
      let interludeEnd = NaN;
      let lastInterludeProbe = 0;
      // 收线的"让位"系数：滚轮一介入就朝 0 走（当帧开始散开），松手静置后又朝 1 走回去。
      // 存在这里而不是渲染函数里，是因为渲染每帧都会重跑，局部变量存不住这个缓动
      let interHold = 1;
      // 间奏的表现方式：'dots' 三个点 / 'line' 一条呼吸线 / 'off' 什么都不画。
      // 早先是两个独立开关，两个都开着时线会把点顶掉 —— 于是面板上会出现
      // "两个勾都打着、只有一个生效"，用户没法表达"我要三个点"。
      // 现在合成一个三选一；老配置没有 interludeStyle，就从那两个布尔反推
      const interStyle = () => {
        const v = String(cfg.value.interludeStyle || '');
        if (v === 'dots' || v === 'line' || v === 'off') return v;
        if (cfg.value.interludeShow === false && cfg.value.interludeLine === false) return 'off';
        if (cfg.value.interludeLine === false) return 'dots';
        return 'line';
      };
      // 帧率自检：数一下浮窗真正画了多少帧。
      // 余晖那层光的 opacity 过渡是被歌词区的 mask 压在一个绘制层里的，
      // 能画多快，淡出就有多少级台阶 —— 所以这个数直接决定它顺不顺。
      let frameCnt = 0;
      let frameWinAt = 0;

      const lineEnd = idx => {
        const ls = lines();
        const cur = ls[idx];
        if (!cur) return 0;
        const next = ls[idx + 1];
        if (next) return lineTime(next);
        const cs = Array.isArray(cur.characters) ? cur.characters : [];
        const lastChar = cs[cs.length - 1];
        const lastEnd = Number(lastChar && lastChar.endTime);
        if (isFinite(lastEnd) && lastEnd > lineTime(cur)) return lastEnd;
        return lineTime(cur) + 2400;
      };

      // idx 可由调用方传入 —— 传了就别再扫一遍
      const lineRatio = idxArg => {
        const idx = idxArg === undefined ? currentIndex() : idxArg;
        if (idx < 0) return 0;
        const start = lineTime(lines()[idx]);
        const end = lineEnd(idx);
        if (end <= start) return 0;
        return Math.min(1, Math.max(0, (seekMs() - start) / (end - start)));
      };

      const progressRatio = () => {
        const pb = playback();
        if (!pb) return 0;
        const dur = Number(pb.duration || 0) * 1000;
        if (dur <= 0) return 0;
        return Math.min(1, Math.max(0, estMs() / dur));
      };

      const fmt = seconds => {
        const s = Math.max(0, Math.round(Number(seconds) || 0));
        const m = Math.floor(s / 60);
        return m + ':' + String(s % 60).padStart(2, '0');
      };

      // 每一层取频谱的不同频段、用不同的点数/平滑/峰值曲线重采样，
      // 所以三条曲线的峰不会重合，看起来才是"多层"而不是"同一条缩放"。
      // —— 参照官方 OpenRGB 插件的做法 ——
      // 位置 = log(hz/min) / log(max/min)，说明宿主的 bins 确实是对数分布
      const posNorm = hz => {
        const mn = Math.max(1, frameMin);
        const mx = Math.max(mn + 1, frameMax);
        return Math.log(Math.max(mn, Math.min(mx, hz)) / mn) / Math.log(mx / mn);
      };
      const sampleAt = (bins, x) => {
        if (!bins || !bins.length) return 0;
        const p = Math.max(0, Math.min(1, x)) * (bins.length - 1);
        const i0 = Math.floor(p);
        const f = p - i0;
        const a = Number(bins[i0]) || 0;
        const b = Number(bins[Math.min(i0 + 1, bins.length - 1)]) || 0;
        return a * (1 - f) + b * f;
      };
      // 30~250Hz 取 8 个对数点求平均 —— 底鼓 + 贝斯的范围
      const bassPulse = bins => {
        let sum = 0;
        for (let i = 0; i < 8; i++) sum += sampleAt(bins, posNorm(30 * Math.pow(250 / 30, i / 7)));
        return sum / 8;
      };
      // 指数时间常数包络：帧率无关，上升快下降慢
      const FRAME_MS = 34;
      const follow = (prev, target, tauUp, tauDown) => {
        const tau = target > prev ? tauUp : tauDown;
        return prev + (target - prev) * (1 - Math.exp(-FRAME_MS / tau));
      };

      // 把当前频谱画成一条"光墙"：横轴频率、纵轴能量
      const drawGlowField = (bins, level) => {
        if (typeof document === 'undefined') return;
        const hostW = Math.max(1, size.value.w - 52);
        const hostH = Math.max(180, Math.min(1100, size.value.h * 0.8));
        // 1:1 物理像素（跟随 DPR）：之前按 1/3 分辨率画再放大 3 倍，
        // 每根柱子的顶边都被放大成 3px 的台阶 —— 那就是"锯齿"的来源
        const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
        const wantW = Math.max(160, Math.min(1600, Math.round(hostW * dpr)));
        const wantH = Math.max(90, Math.min(1400, Math.round(hostH * dpr)));
        if (!glowCanvas) {
          glowCanvas = document.createElement('canvas');
          glowCanvas.style.width = '100%';
          glowCanvas.style.height = '100%';
          glowCanvas.style.display = 'block';
          glowCtx = glowCanvas.getContext('2d');
        }
        if (glowCanvas.width !== wantW || glowCanvas.height !== wantH) {
          glowCanvas.width = wantW;
          glowCanvas.height = wantH;
          glowW = wantW;
          glowH = wantH;
          glowVals = null;
          glowTmp = null;
          glowCols = null;
        }
        if (glowHost && glowCanvas.parentNode !== glowHost) glowHost.appendChild(glowCanvas);
        if (!glowCtx) return;

        const binN = bins.length;
        const span = Math.max(1, binN - 1);
        const ctx = glowCtx;
        if (!glowVals || glowVals.length !== glowW) {
          glowVals = new Float32Array(glowW);
          glowTmp = new Float32Array(glowW);
          glowCols = new Float32Array(glowW);
        }
        const vals = glowVals;
        // 采样 + 横向两遍平滑：投影是背景光，不该看出"一根根柱子"
        for (let i = 0; i < glowW; i++) {
          const pos = (i / Math.max(1, glowW - 1)) * span;
          const i0 = Math.floor(pos);
          const i1 = Math.min(span, i0 + 1);
          const f = pos - i0;
          const raw = (bins[i0] || 0) * (1 - f) + (bins[i1] || 0) * f;
          vals[i] = Math.pow(Math.max(0, Math.min(1, raw)), 0.8);
        }
        const tmp = glowTmp;
        for (let pass = 0; pass < 2; pass++) {
          tmp.set(vals);
          for (let i = 0; i < glowW; i++) {
            const a = tmp[Math.max(0, i - 1)];
            const b = tmp[i];
            const c = tmp[Math.min(glowW - 1, i + 1)];
            vals[i] = a * 0.3 + b * 0.4 + c * 0.3;
          }
        }
        ctx.clearRect(0, 0, glowW, glowH);
        // 先用纯白把轮廓画出来（只有一个 fillStyle，几千根柱子也不掉帧），
        // 再用 source-in 一次性上"低→中→高"的横向渐变
        ctx.fillStyle = '#fff';
        for (let i = 0; i < glowW; i++) {
          // 攻击快、回落慢：鼓点扎下去时光墙瞬间顶起来，然后慢慢退
          glowCols[i] = follow(glowCols[i], vals[i], 55, 260);
          const hgt = Math.max(0, glowCols[i]) * glowH;
          if (hgt < 0.4) continue;
          ctx.fillRect(i, glowH - hgt, 1, hgt + 0.5);
        }
        const grad = ctx.createLinearGradient(0, 0, glowW, 0);
        grad.addColorStop(0, cfg.value.specLowColor || '#ff5f4d');
        grad.addColorStop(0.5, cfg.value.specMidColor || '#ffc14d');
        grad.addColorStop(1, cfg.value.specHighColor || '#43e0c0');
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, glowW, glowH);
        ctx.globalCompositeOperation = 'source-over';
        // 亮度也吃一点整体能量，静音时自然暗下去
        glowCanvas.style.opacity = (0.32 + 0.68 * Math.min(1, level)).toFixed(3);
      };

      // 注意：buildLayer 的形参也叫 cfg（层配置），会遮蔽设置 ref。
      // 副歌系数必须走这个闭包函数取，否则 cfg.value 是 undefined，每帧抛错、tick 直接停摆。
      const chorusGain = () => 1 + chorusLevel.value * (cfg.value.chorusFx === false ? 0 : 0.14);

      const buildLayer = (arr, cfg, li, globalPeak, gain) => {
        const n = cfg.n;
        const span = arr.length - 1;
        const out = new Array(n).fill(0);
        for (let i = 0; i < n; i++) {
          const pos = Math.max(0, Math.min(span, (cfg.lo + (i / (n - 1)) * (cfg.hi - cfg.lo)) * span));
          const i0 = Math.floor(pos);
          const i1 = Math.min(span, i0 + 1);
          const f = pos - i0;
          out[i] = arr[i0] * (1 - f) + arr[i1] * f;
        }
        for (let pass = 0; pass < cfg.smooth; pass++) {
          const prev = out.slice();
          for (let i = 0; i < n; i++) {
            const a = prev[Math.max(0, i - 1)];
            const b = prev[i];
            const c = prev[Math.min(n - 1, i + 1)];
            out[i] = a * 0.28 + b * 0.44 + c * 0.28;
          }
        }
        let mx = 0;
        for (const v of out) if (v > mx) mx = v;
        wavePeaks[li] = Math.max(0.16, wavePeaks[li] * 0.995, mx);
        // 归一化基准掺入全局峰值：某段本来就没什么能量时不会被放大成噪声
        // 只用本层峰值：掺全局峰值会让弱频段整层被压到很低，画出来几乎贴底
        const ref = Math.max(wavePeaks[li] * 1.1, 0.02);
        // 「频谱起伏」= 对比度，不是整体高度：
        // 乘 1 以上的幅度会让所有点撞到天花板 → 反而被削成一整条平的。
        // 所以 >1 时用幂曲线压中间值（波峰不变、谷更深），<1 时才同时降高度。
        const gs = Math.max(0.06, Math.min(2, (Number(gain) || 100) / 100));
        const amp = Math.min(1, Math.pow(gs, 0.65));
        const kcurve = Math.min(2.2, Math.max(0.45, 1 + (gs - 1) * 0.9));
        // 副歌时整层幅度略微抬高，配合背景光晕一起"涨"起来
        const chorusBoost = chorusGain();
        return out.map((raw, i) => {
          // 起伏 = 幂曲线：>1 把中间值压下去，波峰更尖、对比更强
          const v = toDb(Math.min(1, raw / ref), 0.45) * cfg.gamma;
          return Math.min(1, Math.pow(trackWave(waveTracks[li], i, v), kcurve) * amp * chorusBoost);
        });
      };

      // —— 律动提取 ——
      // 只按响度画，一直是满格；鼓点的信息其实在"相对近期动态范围的位置"里。
      // 每根柱子各自维护 hi / lo：hi 缓慢衰减、lo 缓慢上抬，
      // 把 (v - lo) / (hi - lo) 映射到 0~1，稳态信号也能看出跳动。
      // 直接按全局电平画，只叠一层"快起慢落"的峰值保持。
      // 之前每根柱子用各自的 hi/lo 做归一化，等于给每根单独拉满自动增益：
      // 密集段落里所有柱子都长期贴着自己的峰值 → 整排顶到天花板，形状全丢。
      // 柱形：每根柱子按自己的近期最高/最低做归一化，再留 15% 顶部余量。
      // 全局归一化会让整排挤成一片（dB 曲线尤其明显）；每根独立归一化才有起伏，
      // 但上限压在 0.85，不会像之前那样一排全贴顶。
      const trackBar = (st, i, v, fall) => {
        if (!st.init[i]) {
          st.init[i] = true;
          st.hi[i] = v;
          st.lo[i] = v;
          st.hold[i] = 0;
        }
        st.hi[i] = Math.max(v, st.hi[i] * 0.9985);
        st.lo[i] = v < st.lo[i] ? v : st.lo[i] + (v - st.lo[i]) * 0.0025;
        const span = Math.max(0.05, st.hi[i] - st.lo[i]);
        const rel = Math.max(0, Math.min(1, (v - st.lo[i]) / span));

        const p = Math.max(0, Math.min(2.5, Number(cfg.value.punch ?? 100) / 100));
        const target = rel * 0.85;                       // ← 天花板留 15%
        st.hold[i] = follow(st.hold[i] || 0, target, 34, 90 - p * 25);
        return st.hold[i];
      };

      // 宿主的低频段常有多个 bin 落在同一个 FFT 频点上（对数映射的必然结果），
      // 值是重复的，直接画就是一排一模一样的柱子。这里把连续重复的值合并成一柱。
      const ensureBarMap = bins => {
        if (barMap && barMap.srcLen === bins.length) return barMap.map;
        let mx = 0;
        for (const v of bins) if (v > mx) mx = v;
        if (mx < 0.05) return bins.map((_, i) => i); // 静音帧不建表，避免全塌成一柱
        const map = [];
        let i = 0;
        while (i < bins.length) {
          map.push(i);
          let j = i + 1;
          while (j < bins.length && Math.abs(bins[j] - bins[i]) < 5e-4) j += 1;
          i = j;
        }
        barMap = { srcLen: bins.length, map };
        return map;
      };

      // 波浪：每个控制点各自维护近期最高/最低，映射到自己的动态范围再画。
      // 之前全层共用一个基准，所有点同步涨落 → 曲线长期是一条近乎平移的线，
      // 所以"太平"。改成逐点归一化后，相邻点高低差就是真实的频谱起伏。
      const trackWave = (st, i, v) => {
        if (!st.init[i]) {
          st.init[i] = true;
          st.hi[i] = v;
          st.lo[i] = v;
          st.hold[i] = 0;
        }
        st.hi[i] = Math.max(v, st.hi[i] * 0.9975);
        st.lo[i] = v < st.lo[i] ? v : st.lo[i] + (v - st.lo[i]) * 0.004;
        const span = Math.max(0.035, st.hi[i] - st.lo[i]);
        const rel = Math.max(0, Math.min(1, (v - st.lo[i]) / span));
        const p = Math.max(0, Math.min(2.5, Number(cfg.value.punch ?? 100) / 100));
        // 快起慢落：起音跟得紧，回落像潮水
        st.hold[i] = follow(st.hold[i] || 0, rel * 0.95, 45, 145 - p * 45);
        return st.hold[i];
      };

      // 延迟补偿取帧：返回「delay 毫秒之前」收到的帧；0 = 直接用最新帧
      const pickBins = () => {
        const d = Math.max(0, Math.min(600, Number(cfg.value.specDelay) || 0));
        if (!d || specHist.length < 2) return rawBins;
        const newest = specHist[specHist.length - 1];
        // 暂停/切歌时不会有新帧，直接停在最后收到的那帧，别让它倒回旧画面
        if (performance.now() - newest.t > 220) return newest.bins;
        const target = performance.now() - d;
        for (let i = specHist.length - 1; i >= 0; i--) {
          if (specHist[i].t <= target) return specHist[i].bins;
        }
        return specHist[0].bins;
      };

      const tickFrame = time => {
        // 出帧分两档，按「有没有连续量在变」切：
        //   播放中 / 余晖 / 脉冲 → 60fps。这时候浮动、呼吸、3D 自转、进度条都是
        //     每帧现算的连续函数，30fps 就是 30 级台阶，看得出「一格一格」。
        //   静止（暂停且没有动画在跑）→ 30fps。此时画面本来就不动，多画是纯浪费。
        // 歌词区的 mask 把整棵子树压进同一个绘制层，光的 opacity 过渡只能跟这个层
        // 的重绘节奏走 —— 这也是必须给到 60 的原因：30 次重绘只有 30 级台阶。
        const pbLive = playback();
        const live = !!(pbLive && pbLive.isPlaying) ||
          Date.now() - releaseAt < RELEASE_MS || pulseBusy() ||
          Date.now() - wheelBusy < 240;   // 正在滚轮：目标每帧都在变，30fps 会明显顿
        const cap = live ? 16 : 33;
        if (time - lastPaint < cap) return;
        lastPaint = time;
        // 统计真实出帧：累计一万毫秒内的帧数，换算成 fps
        frameCnt += 1;
        if (!frameWinAt) frameWinAt = time;
        if (time - frameWinAt >= 1000) {
          try {
            ctx.storage.set('frameProbe', {
              fps: Math.round((frameCnt * 1000) / (time - frameWinAt)),
              slow: Date.now() - releaseAt < RELEASE_MS,
              at: Date.now(),
            }).catch(() => {});
          } catch (error) {}
          frameCnt = 0;
          frameWinAt = time;
        }
        // 滚轮意图落地：一帧最多一次 —— 事件只累加，这里统一钳位、统一写 ref。
        // 写 ref 会触发重渲染，所以「每帧至多一次」就是滚轮时的开销上限。
        if (wheelPending) {
          const all = lines();
          const ci = currentIndex();
          const up = Math.max(0, ci);
          const down = Math.max(0, all.length - 1 - ci);
          const next = Math.max(-up, Math.min(down, scrollOffset.value + wheelPending));
          wheelPending = 0;
          if (next !== scrollOffset.value) scrollOffset.value = next;
        }

        nowMs.value = Date.now();

        // 点击涟漪：超过 460ms 自动清除
        if (clickFx.value && Date.now() - clickFx.value.at > 460) clickFx.value = null;

        // 启动淡入：整窗从透明放大淡入
        if (bootStart) {
          const bp = Math.min(1, (Date.now() - bootStart) / 520);
          bootProgress.value = bp;
          if (bp >= 1) bootStart = 0;
        }

        // 换行入场：直接在 tick 里逐帧插值，不依赖 CSS 动画/过渡
        if (cfg.value.lineEnter) {
          const ci = currentIndex();
          if (ci !== lastCurIdx) {
            lastCurIdx = ci;
            enterStart = time;
            enterProgress.value = 0;
          } else if (enterStart) {
            const p = Math.min(1, (time - enterStart) / 760);
            enterProgress.value = p;
            if (p >= 1) enterStart = 0;
          }
        } else {
          enterProgress.value = 1;
          enterStart = 0;
        }

        // 暂停超过设定秒数 → 进入封面屏保态
        if (cfg.value.idleCover) {
          const playing = !!(playback() && playback().isPlaying);
          if (playing) {
            idleSince = 0;
            if (idleCover.value) idleCover.value = false;
          } else if (!idleSince) {
            idleSince = time;
          } else {
            const wait = Math.max(2, Math.min(120, Number(cfg.value.idleDelay) || 5)) * 1000;
            if (!idleCover.value && time - idleSince > wait) idleCover.value = true;
          }
        } else if (idleCover.value) {
          idleCover.value = false;
        }
        const sb = pickBins();
        if (sb) {
          // 背景光晕：按低/中/高能量加权混出当前主色（与频谱样式无关）
          const binN = sb.length;
          const segAvg = (a, b) => {
            const from = Math.floor(binN * a);
            const to = Math.max(from + 1, Math.floor(binN * b));
            let sum = 0;
            let cnt = 0;
            for (let i = from; i < to && i < binN; i++) {
              sum += sb[i];
              cnt += 1;
            }
            return cnt ? sum / cnt : 0;
          };
          const eLow = segAvg(0, 0.33);
          const eMid = segAvg(0.33, 0.66);
          const eHigh = segAvg(0.66, 1);
          // 低/中/高各自的包络：极光用低频推尺度、高频推位置
          const prevBands = glowBands.value;
          glowBands.value = [
            follow(prevBands[0], Math.min(1, eLow * 1.25), 90, 320),
            follow(prevBands[1], Math.min(1, eMid * 1.15), 120, 380),
            follow(prevBands[2], Math.min(1, eHigh * 1.1), 70, 260),
          ];
          const total = (eLow + eMid * 0.85 + eHigh * 0.7) / 2.55;
          // 副歌增强：拿当前能量和"整首歌的长时均值"比，超得越多越像副歌。
          // 长时均值用 9 秒的双向跟随，所以主歌会把它慢慢拉低、副歌一进来立刻显形。
          chorusAvg = follow(chorusAvg, total, 9000, 9000);
          const chorusRatio = total / Math.max(0.05, chorusAvg);
          const chorusTarget = Math.max(0, Math.min(1, (chorusRatio - 1.06) * 1.7));
          chorusLevel.value = follow(chorusLevel.value, chorusTarget, 900, 2600);
          glowPeak = Math.max(0.12, glowPeak * 0.997, total * 1.15);
          // 环境光只做很慢的"呼吸"：直接吃逐帧能量会在同一个位置一闪一闪
          glowLevel.value = follow(
            glowLevel.value,
            Math.min(1, Math.max(0, total / glowPeak)),
            520,
            1400
          );
          // 主色同样慢跟随，避免低/中/高频能量此消彼长时整块颜色来回跳
          const gTarget = parseColor(mixWeighted([
            [cfg.value.specLowColor || '#ff5f4d', eLow],
            [cfg.value.specMidColor || '#ffc14d', eMid],
            [cfg.value.specHighColor || '#43e0c0', eHigh],
          ])) || [140, 140, 160];
          glowRGB = glowRGB
            ? glowRGB.map((v, i) => v + (gTarget[i] - v) * 0.05)
            : gTarget.slice();
          glowColor.value = 'rgb(' + glowRGB.map(v => Math.round(v)).join(',') + ')';
          if (cfg.value.bgGlow && String(cfg.value.glowStyle || 'field') === 'field') {
            drawGlowField(sb, glowLevel.value);
          }

          let gp = 0;
          for (const v of sb) if (v > gp) gp = v;
          const gain = cfg.value.gain;
          waves.value = LAYERS.map((layer, li) => buildLayer(sb, layer, li, gp, gain));

          // 侧边光条：低频能量决定亮段高度，拍点决定色相步进
          const lowBand = waves.value[0] || [];
          let lowMax = 0;
          for (const v of lowBand) if (v > lowMax) lowMax = v;
          beatValue.value = lowMax;

          // —— 律动 —— 
          // 不检测"鼓点"，改成取整首歌的能量包络：
          // 低频均值 → 慢速跟随的峰值归一化 → 指数平滑（起音快、回落慢）。
          // 这样两条光带是平滑地跟着音乐起伏，而不是被一个个鼓点"惊"一下。
          // 底鼓/贝斯能量：30~250Hz 取 8 点平均（官方插件的 bass 效果）
          const bass = bassPulse(sb);
          energyPeak = Math.max(0.2, energyPeak * 0.997, bass * 1.12);
          const target = Math.max(0, Math.min(1, (bass / energyPeak) * 1.05));

          // 灵敏度映射到包络时间常数：越大跟得越紧
          const sens = Math.max(0, Math.min(100, Number(cfg.value.beamSpeed) || 40)) / 100;
          energy = follow(energy, target, 26 - sens * 10, 120 - sens * 75);
          beamEnergy.value = energy;

          // 冲击包络：能量的上升速率。鼓点砸下来时能量陡升 → punch 冲顶，
          // 之后按 0.86/帧落回。这是"重"的来源：亮度瞬间打满，再慢慢退。
          const rise = energy - prevEnergy;
          prevEnergy = energy;
          punchEnv = Math.max(punchEnv * 0.9, Math.min(1, rise * 14));
          beamPunch.value = punchEnv;

          // 色相缓慢滚动，越响转得越快
          const hueRate = Math.max(0, Math.min(180, Number(cfg.value.sideHue) || 60)) / 180;
          hueValue.value = (hueValue.value + (0.2 + energy * 0.9) * hueRate) % 360;

          // 柱形：每根柱子独立包络，动态范围大
          // 圆环也走这一路 —— 它读的就是 bars.value，走波浪那支 bars 会一直是 0
          if (cfg.value.spectrumStyle === 'bars' || cfg.value.spectrumStyle === 'ring') {
            // 乘 1.16 留出余量：否则最响的那根永远顶在上限，一片削平
            barPeak = Math.max(0.22, barPeak * 0.998, gp * 1.15);
            // 同波浪：>1 用幂曲线拉开对比，避免整体乘到天花板被削平
            const gs = Math.max(0.06, Math.min(2, (Number(gain) || 100) / 100));
            const amp = Math.min(1, Math.pow(gs, 0.65));
            const kcurve = Math.min(2.2, Math.max(0.45, 1 + (gs - 1) * 0.9));
            const avg3 = i => {
              const a = sb[i - 1] === undefined ? sb[i] : sb[i - 1];
              const c = sb[i + 1] === undefined ? sb[i] : sb[i + 1];
              return (a + sb[i] * 2 + c) / 4;
            };
            const idxs = ensureBarMap(sb);
            const rawVals = idxs.map(src => toDb(Math.min(1, avg3(src) / barPeak), 0.72));

            bars.value = rawVals.map((v, i) =>
              Math.min(1, Math.pow(trackBar(barTrack, i, v, 0.22), kcurve) * amp));
            // 峰值帽：立刻跟上新高度，之后每帧固定下落
            const prevPeaks = barPeaks.value;
            barPeaks.value = bars.value.map((v, i) => {
              const prev = (prevPeaks[i] || 0) - 0.011;
              return Math.max(v, prev, 0);
            });
          }
        }

        // 自检：当前行有没有逐字时间轴。没有的话逐字样式不会生效，
        // 看不出原因，所以在设置面板里把状态写出来。
        if (time - lastInterludeProbe > 1200) {
          lastInterludeProbe = time;
          try {
            ctx.storage.set('interludeProbe', interludeInfo).catch(() => {});
          } catch (error) {}
        }

        if (time - lastProbe > 400) {
          lastProbe = time;
          let has = false;
          try {
            has = !!timedChars(lines()[currentIndex()] || null);
          } catch (error) {
            has = false;
          }
          if (has !== probeHas) {
            probeHas = has;
            try {
              ctx.storage.set('charProbe', { has, at: Date.now() }).catch(() => {});
            } catch (error) {}
          }
        }
      };

      // tick 外面套一层兜底：以前 tick 里抛异常会静默中断整帧，
      // 画面直接停在上一帧甚至整窗透明，而且完全没有提示。
      const tick = time => {
        rafId = requestAnimationFrame(tick);
        try {
          tickFrame(time);
          if (tickErrShown) {
            tickErrShown = '';
            try { ctx.storage.set('tickError', null).catch(() => {}); } catch (error) {}
          }
        } catch (error) {
          reportTickError(error);
        }
      };

      const reportTickError = error => {
        const msg = String((error && error.message) || error || '未知错误');
        const now = Date.now();
        if (now - tickErrAt > 5000) {
          console.error('[lyric-stage] tick 异常（已保留上一帧）', error);
          tickErrAt = now;
        }
        if (msg !== tickErrShown) {
          tickErrShown = msg;
          try { ctx.storage.set('tickError', { msg, at: now }).catch(() => {}); } catch (e) {}
        }
      };

      // 用 canvas 量真实字宽：粗体 + 字距下按字数估算会低估，导致换行数算少
      let measureCtx = null;
      // 字体可选：字体变了，测宽也要跟着变，否则换行估算会失准
      const FONT_STACK = {
        system: 'system-ui, "Microsoft YaHei", sans-serif',
        yahei: '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif',
        song: '"Source Han Serif SC", "Noto Serif SC", "Songti SC", SimSun, serif',
        kai: 'KaiTi, "STKaiti", "Kaiti SC", serif',
        round: '"YouYuan", "Yuanti SC", "Microsoft YaHei", sans-serif',
      };
      const fontStack = () => FONT_STACK[cfg.value.fontFamily] || FONT_STACK.system;

      // 文字宽度：返回值已经带 2% 折行安全边距，调用点**不要再乘 1.02**。
      // 缓存是必须的 —— 折行预排每帧、每行都要问一次，而量一次要换 font 串 +
      // 走一遍字形整形，是这一层最贵的一步。key 里必须带字体族：切字体后
      // 同一段文字的宽度会变，只按 fs 缓存会返回上一个字体的旧值。
      const textWidthCache = new Map();
      let measureFontKey = '';
      const textWidth = (text, fs) => {
        if (!text) return 0;
        const key = fs + '|' + fontStack() + '|' + text;
        const hit = textWidthCache.get(key);
        if (hit !== undefined) return hit;
        let w;
        try {
          if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
          // 只有 font 真的变了才赋值：给 ctx.font 赋同一个串也会触发解析
          const fstr = '600 ' + fs + 'px ' + fontStack();
          if (fstr !== measureFontKey) {
            measureCtx.font = fstr;
            measureFontKey = fstr;
          }
          w = measureCtx.measureText(text).width * 1.02;
        } catch (error) {
          w = text.length * fs;
        }
        // 上限防长曲：一张专辑几百句 × 十几种字号，不清会一直涨
        if (textWidthCache.size > 1200) textWidthCache.clear();
        textWidthCache.set(key, w);
        return w;
      };

      const measure = () => {
        if (!rootEl.value) return;
        const rect = rootEl.value.getBoundingClientRect();
        size.value = { w: Math.max(1, rect.width), h: Math.max(1, rect.height) };
      };

      const applyClickThrough = () => {
        try {
          if (ctx.window && typeof ctx.window.setIgnoreMouseEvents === 'function') {
            ctx.window.setIgnoreMouseEvents(!!cfg.value.clickThrough);
          }
        } catch (error) {
          console.warn('[lyric-stage] 设置鼠标穿透失败', error);
        }
      };

      // 窗口上下文没有 storage 变更事件，靠轮询同步主入口保存的设置
      const loadPlayerState = async () => {
        try {
          const st = await ctx.storage.get('playerState');
          if (!st || typeof st !== 'object') return;
          const now = Date.now();
          // 用户刚点过/拖过的字段先别被轮询覆盖，否则图标会跳回去
          if (now >= volLockUntil && Number.isFinite(Number(st.volume))) {
            const v = Math.max(0, Math.min(100, Math.round(Number(st.volume))));
            volume.value = v;
            muted.value = v === 0;
          }
          if (now >= modeLockUntil && typeof st.mode === 'string' && st.mode) {
            playMode.value = st.mode;
          }
        } catch (error) {}
      };

      const loadCfg = async () => {
        loadPlayerState();
        try {
          const saved = await ctx.storage.get('settings');
          if (!saved || typeof saved !== 'object') return;
          const next = { ...CFG_DEFAULTS, ...saved };
          // 老配置迁移：以前间奏是两个布尔（interludeShow / interludeLine），
          // 两个都开着时线会把点顶掉。现在合成一个三选一，这里把老状态折过去 ——
          // 不折的话，默认值 'line' 会盖掉用户"只想要三个点"的选择
          if (!saved.interludeStyle) {
            next.interludeStyle = (saved.interludeShow === false && saved.interludeLine === false)
              ? 'off'
              : (saved.interludeLine === false ? 'dots' : 'line');
          }
          // 有未保存的拖动结果时保留本地坐标，其余设置照常同步
          if (ctrlDragging) {
            next.ctrlX = cfg.value.ctrlX;
            next.ctrlY = cfg.value.ctrlY;
          } else if (!next.ctrlEdit) {
            // 外部关掉编辑模式，本地也退出
            ctrlDragging = false;
          }
          if (JSON.stringify(next) === JSON.stringify(cfg.value)) return;
          cfg.value = next;
          applyClickThrough();
        } catch (error) {
          // 存储不可用时保持默认值，不影响渲染
        }
      };

      onMounted(async () => {
        measure();
        window.addEventListener('resize', measure);
        if (cfg.value.bootFade !== false) {
          bootProgress.value = 0;
          bootStart = performance.now();
        }

        await loadCfg();
        nextTick(bindWindowEdit);
        cfgTimer = setInterval(loadCfg, 1500);
        watch(() => cfg.value.windowEdit, () => nextTick(bindWindowEdit));

        // 封面飞入/飞回的唯一触发点：盯「圆是否真的在显示」（设置打开 **且** 有封面）。
        // 不能分别盯 cfg 和 coverUrl：
        //   · 盯 coverUrl 的话，封面地址里带缓存参数时每个快照都会变，
        //     于是每次快照都重飞一遍、把上一个动画 cancel 掉 —— 永远飞不完，
        //     收尾也就永远不执行（实测就是圆出来了、标题栏那张一直没消失）。
        //   · 盯 cfg 的话，先开功能后出封面（或是无封面曲目）就飞不起来。
        // 盯这个布尔值，只在「真的从无到有 / 从有到无」时动一次。
        watch(coverStageOn, on => {
          if (on) {
            coverKeep.value = false;
            cornerMasked.value = false;   // 从一个真实可见的角标起飞
            nextTick(flyCover);
            return;
          }
          // 关掉（或封面没了）：大圆留在原地飞回去，角标全程不露，落地那一帧才现身
          if (cornerMasked.value && coverUrlOf()) {
            coverKeep.value = true;
            nextTick(flyCoverBack);
            return;
          }
          coverKeep.value = false;
          cornerMasked.value = false;
        });

        try {
          snapshot.value = await ctx.nowPlaying.getSnapshot();
          disposeSnapshot = ctx.nowPlaying.onSnapshot(next => {
            const prevId = snapshot.value && snapshot.value.playback && snapshot.value.playback.trackId;
            const nextId = next && next.playback && next.playback.trackId;
            if (prevId && nextId && prevId !== nextId) {
              // 换歌：先让旧歌词淡出，再换内容淡入
              pendingSnapshot = next;
              trackFading.value = true;
              if (trackFadeTimer) clearTimeout(trackFadeTimer);
              trackFadeTimer = setTimeout(() => {
                if (pendingSnapshot) {
                  snapshot.value = pendingSnapshot;
                  pendingSnapshot = null;
                }
                trackFading.value = false;
              }, 190);
            } else if (pendingSnapshot) {
              // 淡出过程中持续更新待显示的快照
              pendingSnapshot = next;
            } else {
              snapshot.value = next;
            }
          });
        } catch (error) {
          console.warn('[lyric-stage] nowPlaying 订阅失败', error);
        }

        try {
          disposeSpectrum = ctx.audio.spectrum.subscribe(SPECTRUM_OPTIONS, frame => {
            const bins = frame && (frame.bins || (frame.state && frame.state.bins));
            if (Array.isArray(bins) || ArrayBuffer.isView(bins)) {
              rawBins = Array.from(bins);
              // 存一帧快照给延迟补偿用；只留最近 1.6 秒，够覆盖任何喇叭延迟
              const now = performance.now();
              specHist.push({ t: now, bins: rawBins });
              while (specHist.length > 2 && now - specHist[0].t > SPEC_HIST_MS) specHist.shift();
            }
            if (frame) {
              if (Number.isFinite(frame.minFrequency)) frameMin = frame.minFrequency;
              if (Number.isFinite(frame.maxFrequency)) frameMax = frame.maxFrequency;
              if (typeof frame.rms === 'number' && frame.rms > 0) rawRms = frame.rms;
            }
          });
        } catch (error) {
          console.warn('[lyric-stage] 频谱订阅失败', error);
        }

        // 启动时把上一次运行留下的异常记录清掉：
        // 恢复逻辑只在运行期内生效，重启后内存标记是空的，旧记录会一直挂在设置面板上
        try {
          ctx.storage.set('tickError', null).catch(() => {});
        } catch (error) {}

        rafId = requestAnimationFrame(tick);
      });

      onBeforeUnmount(() => {
        if (disposeDrag) disposeDrag();
        if (disposeResize) disposeResize();
        if (scrollTimer) clearTimeout(scrollTimer);
        if (trackFadeTimer) clearTimeout(trackFadeTimer);
        cancelAnimationFrame(rafId);
        if (cfgTimer) clearInterval(cfgTimer);
        window.removeEventListener('resize', measure);
        if (disposeSnapshot) disposeSnapshot();
        if (disposeSpectrum) disposeSpectrum();
      });

      // Catmull-Rom 转三次贝塞尔：折线 → 缓坡
      const wavePath = (values, w, h, base, amp) => {
        const n = values.length;
        if (n < 2) return 'M0,' + h + ' L' + w + ',' + h + ' Z';
        const yAt = v => h - (base + Math.max(0, Math.min(1, v)) * amp) * h;
        const pts = [];
        for (let i = 0; i < n; i++) {
          pts.push({ x: (i / (n - 1)) * w, y: yAt(values[i]) });
        }
        let d = 'M0,' + h + ' L' + pts[0].x.toFixed(1) + ',' + pts[0].y.toFixed(1);
        for (let i = 0; i < n - 1; i++) {
          const p0 = pts[i - 1] || pts[i];
          const p1 = pts[i];
          const p2 = pts[i + 1];
          const p3 = pts[i + 2] || p2;
          const c1x = p1.x + (p2.x - p0.x) / 6;
          const c1y = p1.y + (p2.y - p0.y) / 6;
          const c2x = p2.x - (p3.x - p1.x) / 6;
          const c2y = p2.y - (p3.y - p1.y) / 6;
          d += ' C' + c1x.toFixed(1) + ',' + c1y.toFixed(1) +
            ' ' + c2x.toFixed(1) + ',' + c2y.toFixed(1) +
            ' ' + p2.x.toFixed(1) + ',' + p2.y.toFixed(1);
        }
        d += ' L' + w + ',' + h + ' Z';
        return d;
      };

      // 感知映射：线性振幅 → 近似 dB 刻度，再与线性值混合。
      // 依据 audioMotion-analyzer 的默认做法（-85 ~ -25 dB 量程）：
      // 线性振幅下中低电平会全挤在底部，换 dB 才能拉开层次。
      const DB_FLOOR = 0.0006; // 约 -64 dB（线幅 0.01 的安静频点也能看到）
      const toDb = (x, mix) => {
        const t = Math.max(0, Math.min(1, x));
        if (t <= DB_FLOOR) return 0;
        const db = Math.log(t / DB_FLOOR) / Math.log(1 / DB_FLOOR);
        const m = mix === undefined ? 0.72 : mix;
        return Math.min(1, db * m + t * (1 - m));
      };

      // 逐字时间轴：characters[].startTime / endTime 是毫秒
      // 没有逐字时间轴时，按整句时长把字均分切开，用来支持「逐字模式 = 始终」。
      // Array.from 会按码点切，不会把 emoji / 生僻字拆成两半。
      //
      // 起止**必须**由外面传进来（lineTime / lineEnd），不能拿 line.startTime / endTime 自己减。
      // 这两种数据形状都在真机上出现过：
      //   ① 普通 LRC 行只有 time（秒），startTime/endTime 一个都没有 → 相减得 NaN →
      //      返回 null → 「始终」静默退化成整句裁切，用户看到的就是"始终没有用"；
      //   ② 有的行 startTime/endTime 是秒、播放头是毫秒 → 相减得 10（毫秒）→
      //      整句在开局 10ms 内全部点亮，拖尾的 age 变成几十年前，辉光瞬间退成 0。
      // lineTime() 已经处理过秒/毫秒的判定，lineEnd() 还会在没有 endTime 时
      // 退到「下一句的开始」，和整句裁切那条路用的是同一个区间 —— 两种模式节奏才一致。
      const synthChars = (cur, s, e) => {
        const text = String((cur && cur.text) || '');
        const chars = Array.from(text);
        if (chars.length < 2) return null;
        if (!(e > s)) return null;
        const step = (e - s) / chars.length;
        return chars.map((ch, i) => ({
          text: ch,
          startTime: s + step * i,
          endTime: s + step * (i + 1),
        }));
      };

      const timedChars = cur => {
        const cs = cur && Array.isArray(cur.characters) ? cur.characters : null;
        if (!cs || cs.length < 2) return null;
        const s0 = Number(cs[0] && cs[0].startTime);
        const last = cs[cs.length - 1];
        const e1 = Number(last && last.endTime);
        if (!isFinite(s0) || !isFinite(e1) || !(e1 > s0)) return null;
        return cs;
      };

      // —— 颜色工具：解析强调色，和白色混合做出高光/厚度 ——
      const parseColor = input => {
        if (typeof input !== 'string') return null;
        const s = input.trim();
        let m = /^#([0-9a-f]{3})$/i.exec(s);
        if (m) {
          const h = m[1];
          return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
        }
        m = /^#([0-9a-f]{6})$/i.exec(s);
        if (m) {
          const h = m[1];
          return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
        }
        m = /^rgba?\(([^)]+)\)$/i.exec(s);
        if (m) {
          const parts = m[1].split(',').map(v => parseFloat(v));
          if (parts.length >= 3 && parts.slice(0, 3).every(v => isFinite(v))) return parts.slice(0, 3);
        }
        return null;
      };

      const mixColor = (c1, c2, t) => {
        const a = parseColor(c1) || [255, 255, 255];
        const b = parseColor(c2) || [255, 255, 255];
        const k = Math.max(0, Math.min(1, t));
        return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',') + ')';
      };
      const mixWeighted = pairs => {
        let r = 0;
        let g = 0;
        let b = 0;
        let tw = 0;
        pairs.forEach(pair => {
          const rgb = parseColor(pair[0]);
          const w = Math.max(0, Number(pair[1]) || 0);
          if (!rgb || w <= 0) return;
          r += rgb[0] * w;
          g += rgb[1] * w;
          b += rgb[2] * w;
          tw += w;
        });
        if (!tw) return 'rgb(140,140,160)';
        return 'rgb(' + [r, g, b].map(v => Math.round(v / tw)).join(',') + ')';
      };
      const mixWhite = (color, amount) => {
        const rgb = parseColor(color);
        if (!rgb) return color;
        const out = rgb.map(v => Math.round(v + (255 - v) * amount));
        return 'rgb(' + out.join(',') + ')';
      };

      const tipColor = () => (playedMode() === 'custom' ? (cfg.value.tipColor || '#ffffff') : mixWhite(lyricInk(), 0.74));
      const sheenTop = () => (playedMode() === 'custom' ? (cfg.value.sheenColor || '#ff8a80') : mixWhite(lyricInk(), 0.3));
      // 描边颜色：深色 / 浅色 / 自定义（alpha 随描边强度走）
      const strokeInk = k =>
        (strokeMode() === 'custom' ? withAlpha(cfg.value.strokeColor || '#000000', (0.18 + k * 0.45).toFixed(2))
          : strokeMode() === 'light' ? 'rgba(255,255,255,' + (0.18 + k * 0.45).toFixed(2) + ')'
            : 'rgba(0,0,0,' + (0.18 + k * 0.45).toFixed(2) + ')');

      const withAlpha = (color, alpha) => {
        const rgb = parseColor(color);
        if (!rgb) return color;
        return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + alpha + ')';
      };

      const rgbToHsl = (r, g, b) => {
        const rr = r / 255;
        const gg = g / 255;
        const bb = b / 255;
        const mx = Math.max(rr, gg, bb);
        const mn = Math.min(rr, gg, bb);
        const l = (mx + mn) / 2;
        if (mx === mn) return [0, 0, l];
        const d = mx - mn;
        const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
        let h;
        if (mx === rr) h = ((gg - bb) / d + (gg < bb ? 6 : 0)) / 6;
        else if (mx === gg) h = ((bb - rr) / d + 2) / 6;
        else h = ((rr - gg) / d + 4) / 6;
        return [h * 360, s, l];
      };

      // 以主题强调色为基准，按度数偏移色相
      const hueShift = (base, dh, alpha, lift) => {
        const rgb = parseColor(base) || parseColor('#8b7cf6');
        if (!rgb) return base;
        const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
        const h = (((hsl[0] + dh) % 360) + 360) % 360;
        const s = Math.round(Math.max(0.55, Math.min(1, hsl[1])) * 100);
        // lift 用来做"光核"：同一色相往上提亮度，视觉上就是芯更白
        const l = Math.round(Math.max(0.45, Math.min(0.94, hsl[2] + 0.1 + (Number(lift) || 0))) * 100);
        return 'hsla(' + h.toFixed(0) + ',' + s + '%,' + l + '%,' + alpha + ')';
      };
      const hueColor = (dh, alpha, lift) => hueShift(accent(), dh, alpha, lift);

      const ghostAt = alpha => (isDark()
        ? 'rgba(255,255,255,' + alpha.toFixed(3) + ')'
        : 'rgba(20,19,24,' + alpha.toFixed(3) + ')');
      const ghostInk = alpha =>
        (ghostMode() === 'custom'
          ? withAlpha(cfg.value.ghostColor || '#8a8a94', alpha)
          : (ghostMode() === 'accent' ? withAlpha(coverInk(), alpha) : ghostAt(alpha)));

      // 逐字上色：
      //   已唱 → 竖向渐变（上亮下实，做出厚度）
      //   正在唱 → 边界处一道近白高光，向两侧羽化
      //   未唱 → 越靠右越淡（整行横向衰减）
      const charLine = (cs, ms) => {
        const cn = cs.length;
        // 当前正在唱到第几个字：用于「作用范围 = 行首到当前字」的拖尾发光。
        // 找不到精确区间时退化成"最靠后的已开始的那一个字"。
        let curC = -1;
        for (let k = 0; k < cn; k++) {
          const s0 = Number(cs[k] && cs[k].startTime);
          if (!isFinite(s0)) continue;
          if (ms >= s0) curC = k;
          const e0 = Number(cs[k] && cs[k].endTime);
          if (ms >= s0 && (!isFinite(e0) || ms < e0)) { curC = k; break; }
        }
        const tipAll = tipColor();
        const sweepOn = String(cfg.value.glowScope || 'note') === 'sweep';
        const glowAmtAll = Math.max(0, Math.min(100, Number(cfg.value.longGlowAmt) || 0)) / 100;
        // 自动调节：唱得字越多，拖尾整体越收着点 —— 不然一句长歌词后面会糊成一条光带。
        // 关掉就是恒定强度（长句会明显过曝，这是留给人自己选的）。
        // 用「已唱字数」的连续值（每个字的进度求和），不能用整数个数：
        // 整数一换字就跳一格，整条光会跟着闪一下。
        let sungSum = 0;
        for (let k = 0; k < cn; k++) {
          const s0 = Number(cs[k] && cs[k].startTime);
          const e0 = Number(cs[k] && cs[k].endTime);
          if (!isFinite(s0) || ms < s0) continue;
          if (isFinite(e0) && e0 > s0) sungSum += Math.min(1, (ms - s0) / (e0 - s0));
          else sungSum += 1;
        }
        const autoK = cfg.value.glowAuto === false ? 1 : 1 / (1 + 0.1 * Math.max(0, sungSum - 1));
        // 拖尾衰减的时间常数（可调：设置里「拖尾长度」）
        const tailMs = Math.max(200, Math.min(4000, Number(cfg.value.glowTail) || 1500));
        // 常亮模式：唱过的字不衰减，整行一直亮着
        const keepLit = cfg.value.glowKeep === true;
        // 光的强度系数要能一路淡到 0：原来 alpha 有 +0.2 的底，k 很小时断开 filter
        // 会「啪」地少掉一圈 0.2 的雾。改成纯比例，k→0 时模糊和 alpha 一起归零。
        const glowCss = k => 'drop-shadow(0 0 ' + (6 + 24 * k).toFixed(1) + 'px ' +
          withAlpha(tipAll, Math.min(0.85, 2.4 * k).toFixed(3)) + ')';
        return cs.map((c, i) => {
        const text = (c && c.text) || '';
        if (!text) return h('span', { key: 'k' + i }, text);
        const n = cs.length;
        const start = Number(c.startTime);
        const end = Number(c.endTime);
        let p;
        if (isFinite(start) && isFinite(end) && end > start) {
          p = Math.min(1, Math.max(0, (ms - start) / (end - start)));
        } else {
          p = isFinite(start) && ms >= start ? 1 : 0;
        }

        // 「行首→当前字」拖尾，强度按「这个字唱完之后过了多久」连续衰减。
        // 之前是按隔了几个字（curC - i，整数）算的：每唱下一个字，前面所有字的光
        // 一起往下跳一级，肉眼就是一次一次的「咯噔」。时间衰减才是平滑的彗尾。
        let trailK = 0;
        if (sweepOn && curC >= 0 && i <= curC) {
          const base = Math.max(0.42, glowAmtAll);
          if (keepLit) {
            // 常亮模式：唱过就亮着，不衰减。整行铺满，像一个"已唱"的高亮条。
            // 系数比拖尾低一档（0.72 而不是 0.9）：一行几十个字全部点亮，
            // 用峰值强度会直接糊成一片白。
            trailK = 0.72 * base * autoK;
          } else {
            const doneAt = isFinite(end) ? end : (isFinite(start) ? start + 220 : ms);
            const age = Math.max(0, ms - doneAt);
            const f = 0.9 * Math.exp(-age / tailMs);
            trailK = f * base * autoK;
          }
        }

        // 已唱完的字：竖向渐变 + 自己的残光（残光由上面的 trailK 决定，随时间连续衰减）
        if (p >= 1) {
          return h('span', {
            key: 'k' + i,
            style: {
              backgroundImage: 'linear-gradient(180deg,' + sheenTop() + ' 0%,' + lyricInk() + ' 76%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              ...(trailK > 0.001 ? { filter: glowCss(trailK) } : {}),
            },
          }, text);
        }

        const tail = n > 1 ? i / (n - 1) : 0;
        const ghost = ghostInk(Math.max(0.12, 0.36 - 0.2 * tail));

        if (p <= 0) {
          return h('span', { key: 'k' + i, style: { color: ghost } }, text);
        }

        const b = Math.max(0, Math.min(100, p * 100));
        const g0 = Math.max(0, b - 26);
        const g1 = Math.max(g0, b - 7);
        const g2 = Math.min(100, b + 12);
        const tip = tipColor();
        const styleMode = String(cfg.value.charStyle || 'fill');

        // 长音发光：这个字本身的时长超过阈值时，唱的过程中发光 + 轻微放大。
        // 用 sin(π·p) 做包络：起唱时不亮，拖到中间最亮，收尾再退掉。
        const durMs = (isFinite(start) && isFinite(end) && end > start) ? (end - start) : 0;
        const longThr = Math.max(200, Math.min(2000, Number(cfg.value.longGlowMin) || 700));
        const longAmt = Math.max(0, Math.min(100, Number(cfg.value.longGlowAmt) || 0)) / 100;
        // 描边模式同样要吃发光：之前这里排除了 stroke，导致描边时既没有逐字辉光也没有长音发光
        const longOn = cfg.value.longGlow !== false && durMs >= longThr;
        // 「当前行辉光 = 逐字」时，正在唱的字一律带一层光，不再看时长
        const charOn = String(cfg.value.lineGlow || 'line') === 'char';
        // env 只跟进度有关（0→1→0），发光和放大各自乘自己的强度
        const env = (longOn || charOn) ? Math.sin(Math.PI * p) : 0;
        let glowK = Math.max(longOn ? env * longAmt : 0, charOn ? env * 0.55 : 0);
        if (trailK > glowK) glowK = trailK;
        const scalePct = Math.max(0, Math.min(20, Number(cfg.value.longScale) || 0)) / 100;
        const scaleK = 1 + scalePct * env;

        // 描边扫过：底层是未唱的淡色字，上面叠一层"描边发光"，
        // 用 clip-path 从左往右揭开 —— 像手写一样一个字一个字描出来
        if (styleMode === 'stroke') {
          const clip = 'inset(0 ' + (100 - b).toFixed(1) + '% 0 0)';
          const glowFilter = glowK > 0.001
            ? 'drop-shadow(0 0 ' + (4 + 28 * glowK).toFixed(1) + 'px ' +
              withAlpha(tip, Math.min(0.85, 1.7 * glowK).toFixed(3)) + ')'
            : 'none';
          // 两层描边：外层负责 clip（clip-path 会把 filter 的结果一起裁掉，所以不能同层），
          // 内层负责描边本身——发光只挂在最亮的那层上，否则两层叠起来会糊成一片
          const strokeLayer = (width, color, blur, withGlow) => h('span', {
            style: {
              position: 'absolute',
              left: '0',
              top: '0',
              filter: withGlow ? glowFilter : 'none',
              pointerEvents: 'none',
            },
          }, [h('span', {
            style: {
              color: 'transparent',
              WebkitTextStroke: width + 'px ' + color,
              filter: blur ? 'blur(' + blur + 'px)' : 'none',
              clipPath: clip,
              WebkitClipPath: clip,
            },
          }, text)]);
          return h('span', {
            key: 'k' + i,
            style: {
              position: 'relative',
              display: 'inline-block',
              color: ghost,
              ...(scaleK > 1.0005
                ? { transform: 'scale(' + scaleK.toFixed(3) + ')', transformOrigin: 'center bottom', willChange: 'transform' }
                : {}),
            },
          }, [
            h('span', { key: 'ghost' }, text),
            strokeLayer(2.6, withAlpha(accent(), 0.45), 3, false),
            strokeLayer(1.1, tip, 0, true),
          ]);
        }

        // 跳字：整字上浮一个正弦弧，唱完自然落回
        const jumpOn = styleMode === 'jump';
        const jumpY = jumpOn
          ? -Math.max(0, Math.min(24, Number(cfg.value.charJump) || 2)) * Math.sin(Math.PI * p)
          : 0;

        return h('span', {
          key: 'k' + i,
          style: {
            ...(jumpOn || glowK > 0.001 || scaleK > 1.0005
              ? {
                display: 'inline-block',
                transform: 'translateY(' + jumpY.toFixed(2) + 'px)' +
                  (scaleK > 1.0005 ? ' scale(' + scaleK.toFixed(3) + ')' : ''),
                willChange: 'transform',
              }
              : {}),
            ...(glowK > 0.001
              ? {
                filter: 'drop-shadow(0 0 ' + (4 + 28 * glowK).toFixed(1) + 'px ' +
                  withAlpha(tip, Math.min(0.85, 1.7 * glowK).toFixed(3)) + ')',
              }
              : {}),
            backgroundImage: 'linear-gradient(90deg,' +
              lyricInk() + ' 0%,' +
              lyricInk() + ' ' + g0.toFixed(1) + '%,' +
              tip + ' ' + g1.toFixed(1) + '%,' +
              tip + ' ' + b.toFixed(1) + '%,' +
              ghost + ' ' + g2.toFixed(1) + '%,' +
              ghost + ' 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          },
        }, text);
        });
      };

      // 控制条拖动：编辑模式下按住即可移动，坐标按窗口百分比存
      let ctrlSaveTimer = 0;
      let ctrlDragging = false;
      const startCtrlDrag = event => {
        if (!cfg.value.ctrlEdit) return;
        event.preventDefault();
        event.stopPropagation();
        const box = rootEl.value;
        if (!box) return;
        ctrlDragging = true;
        // 记录按下点相对控制条中心的偏移，拖动时保持它，否则第一次移动会跳一下
        const barEl = event.currentTarget && event.currentTarget.parentElement;
        const barRect = barEl ? barEl.getBoundingClientRect() : null;
        const grabX = barRect ? event.clientX - (barRect.left + barRect.width / 2) : 0;
        const grabY = barRect ? event.clientY - (barRect.top + barRect.height / 2) : 0;
        const move = e => {
          // 每次都重新取 rect：拖动期间窗口本身也可能被挪动
          const rect = box.getBoundingClientRect();
          const cx = e.clientX - grabX;
          const cy = e.clientY - grabY;
          const x = ((cx - rect.left) / Math.max(1, rect.width)) * 100;
          const y = ((cy - rect.top) / Math.max(1, rect.height)) * 100;
          cfg.value.ctrlX = Math.round(Math.max(2, Math.min(98, x)));
          cfg.value.ctrlY = Math.round(Math.max(2, Math.min(98, y)));
        };
        const up = () => {
          window.removeEventListener('mousemove', move);
          window.removeEventListener('mouseup', up);
          // 松手不落盘：保持 ctrlDragging，等用户点「保存」
        };
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
      };

      // 保存控制条位置并退出编辑模式
      const saveCtrlPos = () => {
        const x = cfg.value.ctrlX;
        const y = cfg.value.ctrlY;
        try {
          ctx.storage.get('settings').then(saved => {
            const next = Object.assign({}, saved || {}, { ctrlX: x, ctrlY: y, ctrlEdit: false });
            return ctx.storage.set('settings', next);
          }).then(() => {
            cfg.value.ctrlEdit = false;
            ctrlDragging = false;
          }).catch(() => {
            cfg.value.ctrlEdit = false;
            ctrlDragging = false;
          });
        } catch (error) {
          cfg.value.ctrlEdit = false;
          ctrlDragging = false;
        }
      };

      // 控制条上的「编辑窗口」：等价于设置里的 windowEdit，省得每次进设置
      const toggleWindowEdit = () => {
        const next = !cfg.value.windowEdit;
        cfg.value.windowEdit = next;
        // 必须落盘：窗口每 1.5s 轮询一次 settings，不写回会被立刻覆盖
        try {
          Promise.resolve(ctx.storage.get('settings'))
            .then(saved => ctx.storage.set('settings', Object.assign({}, saved || {}, { windowEdit: next })))
            .catch(() => {});
        } catch (error) {}
      };

      // 播放控制图标
      const CTRL_ICON = {
        prev: 'M6 6h2v12H6zm3.5 6L18 6v12z',
        play: 'M8 5v14l11-7z',
        pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
        next: 'M16 6h2v12h-2zM6 6l8.5 6L6 18z',
        mode: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
        mute: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.06A4.47 4.47 0 0 0 16.5 12zm0-8.5v2.06a7 7 0 0 1 0 12.88v2.06a9 9 0 0 0 0-17z',
        volMute: 'M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zM19 12c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12a8.99 8.99 0 0 0-7-8.77v2.06A6.99 6.99 0 0 1 19 12zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73 12 10.73 4.27 3zM12 4L9.91 6.09 12 8.18V4z',
        volLow: 'M18.5 12A4.5 4.5 0 0 0 16 7.97v8.05A4.47 4.47 0 0 0 18.5 12zM5 9v6h4l5 5V4L9 9H5z',
        volHigh: 'M3 9v6h4l5 5V4L9 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.06A4.47 4.47 0 0 0 16.5 12zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54z',
        modeSeq: 'M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z',
        modeList: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
        modeRandom: 'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
        modeSingle: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.5v4H13z',
        // 编辑窗口：四角括号（调整区域），比锁更贴近「可拖动/可缩放」
        layout: 'M3 5v4h2V5h4V3H5c-1.1 0-2 .9-2 2zm2 10H3v4c0 1.1.9 2 2 2h4v-2H5v-4zm14 4h-4v2h4c1.1 0 2-.9 2-2v-4h-2v4zm0-16h-4v2h4v4h2V5c0-1.1-.9-2-2-2z',
      };
      const ctrlBtn = (icon, onClick, title) =>
        h('button', {
          type: 'button',
          title,
          onClick: event => {
            event.stopPropagation();
            onClick();
          },
          onPointerdown: stopEvt,
          onMousedown: stopEvt,
          style: {
            width: '30px',
            height: '30px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0',
            border: 'none',
            borderRadius: '50%',
            background: 'transparent',
            color: ink(),
            cursor: 'pointer',
            opacity: '.85',
          },
        }, [
          h('svg', {
            width: '16',
            height: '16',
            viewBox: '0 0 24 24',
            fill: 'currentColor',
            style: { display: 'block' },
          }, [h('path', { d: CTRL_ICON[icon] || icon })]),
        ]);

      // 交互状态：悬停行、鼠标是否在窗口内、手动滚动偏移
      const hoverIdx = ref(-1);
      const pointerInside = ref(false);
      const scrollOffset = ref(0);
      let scrollTimer = 0;
      // —— 滚轮事件的合并 ——
      // 滚轮一秒能来几十到上百个事件（触控板更多）。原来每个事件都直接写
      // scrollOffset.value，等于每次事件都触发一整棵树重建（频谱那块一千多个节点），
      // 于是「一划滚轮 CPU 就从 13% 翻到 25%」。
      // 现在事件里只累加意图 + 记个时间戳，真正落地由 tick 统一做，一帧最多落一次。
      let wheelPending = 0;
      let wheelBusy = 0;   // 最近一次滚轮的时刻，用来把出帧提到 60fps

      const volumeIcon = () => {
        const v = muted.value ? 0 : volume.value;
        if (v <= 0) return CTRL_ICON.volMute;
        if (v < 50) return CTRL_ICON.volLow;
        return CTRL_ICON.volHigh;
      };
      const playModeIcon = () => {
        const m = String(playMode.value || 'sequential');
        if (m === 'random') return CTRL_ICON.modeRandom;
        if (m === 'single') return CTRL_ICON.modeSingle;
        if (m === 'list') return CTRL_ICON.modeList;
        return CTRL_ICON.modeSeq;
      };
      const playModeLabel = () => {
        const m = String(playMode.value || 'sequential');
        if (m === 'random') return '随机播放';
        if (m === 'single') return '单曲循环';
        if (m === 'list') return '列表循环';
        return '顺序播放';
      };

      // 音量条：按住拖动 → setVolume
      const startVolumeDrag = event => {
        event.preventDefault();
        event.stopPropagation();
        const el = event.currentTarget;
        const rect = el.getBoundingClientRect();
        const apply = e => {
          const v = Math.max(0, Math.min(100, Math.round(
            ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
          volume.value = v;
          muted.value = v === 0;
          volLockUntil = Date.now() + 2200;
          try {
            ctx.nowPlaying.command({ type: 'setVolume', value: v });
          } catch (error) {}
        };
        apply(event);
        const onMove = e => apply(e);
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      };

      // 点击某一行 → seek 到那一句
      // 窗口上下文没有 ctx.player，播放控制要走 nowPlaying.command
      const seekToLine = line => {
        const sec = lineTime(line) / 1000;
        if (!isFinite(sec) || sec < 0) return;
        scrollOffset.value = 0;
        wheelPending = 0;
        const pb0 = playback();
        const wasPlaying = !!(pb0 && pb0.isPlaying);
        try {
          if (ctx.nowPlaying && typeof ctx.nowPlaying.command === 'function') {
            ctx.nowPlaying.command({ type: 'seek', value: sec });
            // 暂停状态下点了歌词，跳过去之后应该直接唱
            if (!wasPlaying) {
              setTimeout(() => {
                try { ctx.nowPlaying.command('togglePlayback'); } catch (error) {}
              }, 220);
            }
          } else if (ctx.player && typeof ctx.player.seek === 'function') {
            ctx.player.seek(sec);
            if (!wasPlaying && typeof ctx.player.play === 'function') ctx.player.play();
          } else {
            console.warn('[lyric-stage] 当前上下文没有可用的 seek 通道');
          }
        } catch (error) {
          console.warn('[lyric-stage] 跳转失败', error);
        }
      };

      // —— 行上的事件处理器必须跨帧保持同一个引用 ——
      // 原来这五处都是写在 h() 里的行内箭头函数，每帧重建 → 函数身份变了，
      // Vue 每帧都要把旧监听摘掉再挂新的（patchEvent 只比较引用）。
      // 13 行 × 5 个事件 × 30fps ≈ 每秒四千次 add/removeEventListener。
      // 解决：处理器提成常量，行的下标走 data-row，行对象走 WeakMap —— 快照里的
      // 行对象是同一份，所以拿到的闭包每次都相同。
      const stopEvt = event => event.stopPropagation();
      const rowAttrIdx = event => {
        const n = Number(event.currentTarget.getAttribute('data-row'));
        return Number.isFinite(n) ? n : -1;
      };
      const rowHoverIn = event => {
        const n = rowAttrIdx(event);
        if (n >= 0) hoverIdx.value = n;
      };
      const rowHoverOut = event => {
        const n = rowAttrIdx(event);
        if (n >= 0 && hoverIdx.value === n) hoverIdx.value = -1;
      };
      const rowClickMap = new WeakMap();
      const rowClickOf = line => {
        let fn = rowClickMap.get(line);
        if (fn) return fn;
        fn = event => {
          seekToLine(line);
          const root = rootEl.value;
          if (!root) return;
          // 记窗口坐标，涟漪固定在这里，不跟着歌词滚动
          const rr = root.getBoundingClientRect();
          clickFx.value = {
            x: Number(event.clientX || 0) - rr.left,
            y: Number(event.clientY || 0) - rr.top,
            at: Date.now(),
          };
        };
        rowClickMap.set(line, fn);
        return fn;
      };

      const lyricBlock = () => {
        const ls = lines();
        const idx = currentIndex();
        // 换行只做「余晖交接」这一件事。方向和脉冲挪到下面「视觉锚点」那里了 ——
        // 开了 ④ 之后整排是在 idx 变化**之前**走的，脉冲得跟着那一下，
        // 不然会出现"画面已经推完、光才闪一下"的错位。
        if (idx !== scrollIdxTrack) {
          if (scrollIdxTrack >= 0) {
            // 上一句留个余晖，别让拖尾光"啪"一下没了
            releaseIdx = scrollIdxTrack;
            releaseAt = Date.now();
          }
          scrollIdxTrack = idx;
        }
        const pb = playback();
        const fontRatio = cfg.value.fontSizeRatio || 16;
        // 开了主界面专辑图之后，歌词只剩右半边 —— 字号必须按「歌词那一栏」的宽度算，
        // 否则窄窗口下字还是按整窗宽度给，一行只能放下四五个字。
        const coverCol = coverColPx();
        const lyricW = Math.max(140, size.value.w - coverCol);
        const fs = Math.max(16, Math.min(80, Math.round(lyricW / fontRatio)));

        if (idx < 0 || !ls[idx]) {
          return h('div', {
            style: {
              position: 'relative',
              flex: '1 1 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: Math.round(fs * 0.6) + 'px',
              color: inkSoft(),
              textAlign: 'center',
              padding: '0 4px',
            },
          }, (pb && pb.title) || '未在播放');
        }

        const ms = seekMs();
        const ratio = lineRatio(idx);
        const alignMode = cfg.value.lyricAlign === 'left' ? 'left' : 'center';
        const lhScale = Math.max(0.85, Math.min(1.35, (Number(cfg.value.lineGap) || 100) / 100));
        // 节拍呼吸：低频能量 + 冲击共同驱动，最大约 1.5%
        const breathAmp = cfg.value.breath
          ? Math.max(0, Math.min(40, Number(cfg.value.breathAmt) || 0)) / 1000
          : 0;
        const breathScale = 1 + (beamEnergy.value * 0.55 + beamPunch.value * 0.45) * breathAmp;
        // 浮动动画：整句上下轻漂。用 nowMs 驱动（rAF 每帧刷新），
        // 相位按行号错开，否则整屏同频上下动，看起来像窗口在抖。
        const floatOn = cfg.value.floatOn === true;
        const floatAmt = Math.max(0, Math.min(16, Number(cfg.value.floatAmt) || 0));
        const floatMs = Math.max(600, Math.min(12000, Number(cfg.value.floatMs) || 3200));
        // 扇形：绕「行自己的中心」转 + 沿一段圆弧做横向摆动（见下方几何注释）。
        // 角度决定"扇"的张开程度，圆弧强度决定"圆"的半径，3D 倾斜决定远近的纵深感。
        const fanOn = cfg.value.fanOn === true;
        const fanAngle = Math.max(0, Math.min(45, Number(cfg.value.fanAngle) || 15));
        // 注意：这几项 0 是合法值（圆弧强度 0 = 关掉横向摆动），所以不能用 `|| 默认值`，
        // 否则用户把滑块拉到 0 会被悄悄拽回默认。
        const fanArcRaw = Number(cfg.value.fanArc);
        const fanArcK = Math.max(0, Math.min(2, (Number.isFinite(fanArcRaw) ? fanArcRaw : 100) / 100));
        const fanTiltRaw = Number(cfg.value.fanTilt);
        const fanTiltK = Math.max(0, Math.min(1, (Number.isFinite(fanTiltRaw) ? fanTiltRaw : 0) / 100));
        const subGapRaw = Number(cfg.value.subGap);
        const subGapK = Math.max(0, Math.min(1, (Number.isFinite(subGapRaw) ? subGapRaw : 32) / 100));
        // 3D 歌词：每个轴拆成「基准角 + 远近差」两个量。
        //   基准 = 所有行（含当前行）一起朝这个角度转 —— 想「全都往后躺」就把 X 基准给负值；
        //   远近差 = 每远一行再增减多少度，正负号决定上下两边是收拢还是散开；
        //   两个都是 0 就是平的。
        // 之前只有一个「大小」，符号写死在 -sign(d) 里，等于把结构锁成了"上翻下摆"，
        // 用户没法让整块同向倾斜 —— 这就是「怎么调都还是那个格式」的原因。
        const d3On = cfg.value.d3On === true;
        const d3Num = (key, dflt) => {
          const raw = Number(cfg.value[key]);
          return Number.isFinite(raw) ? raw : dflt;
        };
        const d3Clamp = (v, lim) => Math.max(-lim, Math.min(lim, v));
        const d3Xb = d3Clamp(d3Num('d3Xb', 0), 60);
        const d3Yb = d3Clamp(d3Num('d3Yb', 0), 90);
        const d3Zb = d3Clamp(d3Num('d3Zb', 0), 60);
        const d3Xg = d3Clamp(d3Num('d3Xg', 0), 45);
        const d3Yg = d3Clamp(d3Num('d3Yg', 0), 45);
        const d3Zg = d3Clamp(d3Num('d3Zg', 0), 45);
        const d3CurRaw = Number(cfg.value.d3Cur);
        const d3CurK = Math.max(0, Math.min(1, (Number.isFinite(d3CurRaw) ? d3CurRaw : 0) / 100));
        // 圆柱进深：行被转过去之后要不要同时往屏幕里退。
        //   0   = 只转不进 —— 看起来就是一堆各自原地旋转的卡片（这也是之前"没有圆筒感"的原因）；
        //   100 = 按 z = y·tan(θ/2) 精确落在一根圆筒面上（这个式子是圆周的弦长关系，
        //         不是凑出来的近似），此时整块真的是一段圆筒。
        const d3DepthRaw = Number(cfg.value.d3Depth);
        // 允许到 200%：100 是几何上精确的圆筒，再往上就是刻意夸张（进深比倾角"应该"的更狠，
        // 看着更鼓 —— 想要强烈圆筒感就往上给）。0 才是"只转不进"。
        const d3DepthK = Math.max(0, Math.min(2, (Number.isFinite(d3DepthRaw) ? d3DepthRaw : 100) / 100));
        // 整块偏移：三项都是**纯平移**（translate），彼此不牵连。
        // 上一版「左右」是靠挪 transform-origin 做的 —— 那等于真的把旋转轴搬走，
        // 而绕一根偏心的轴做 rotateY，z 必然跟着变（z = −x·sinθ），
        // 所以"往左挪"的同时文字会朝观众扑过来。这里改成 translateX：
        // 往右就是往右，前后一点不动。
        const d3Px = (v, dflt, lim) => {
          const n = Number.isFinite(v) ? v : dflt;
          return Math.max(-lim, Math.min(lim, n));
        };
        const d3OX = d3Px(Number(cfg.value.d3OffX), 0, 600);
        const d3OY = d3Px(Number(cfg.value.d3OffY), 0, 600);
        const d3OZ = d3Px(Number(cfg.value.d3OffZ), 0, 600);
        // 光照：真正的「体积感」大半来自明暗，不是几何。
        // 行转开之后法线离开观众，就该暗一点；正对观众的最亮。
        // 幅度压得很克制（最多压 32% 亮度、最多提 10%），因为歌词首先得看得清。
        const d3LightK = Math.max(0, Math.min(1, (Number.isFinite(Number(cfg.value.d3Light))
          ? Number(cfg.value.d3Light) : 0) / 100));
        const d3LightAng = d3Px(Number(cfg.value.d3LightAng), -35, 180);
        // 光照色：落在"转向光的那一侧"的带色光晕上（暗侧是压亮度，不带色）。
        // 白 = 只用亮度差、不着色；给个暖黄/冷蓝，整块立刻像被一盏灯打着。
        const d3LightColor = String(cfg.value.d3LightColor || '#ffffff');
        // 相机：透视原点 = 观众站的位置。默认 50/50 正对中心，
        // 挪开就变成斜看 / 仰视 / 俯视 —— 这是成本最低、观感差别最大的一项。
        const d3CamX = Math.max(0, Math.min(100, Number.isFinite(Number(cfg.value.d3CamX))
          ? Number(cfg.value.d3CamX) : 50));
        const d3CamY = Math.max(0, Math.min(100, Number.isFinite(Number(cfg.value.d3CamY))
          ? Number(cfg.value.d3CamY) : 50));
        // 相机 = 把整块搬到一条以它为圆心的弧上看（转场景），不是只挪消失点。
        // 早先用 perspective-origin 实现，几何上没错，但它只对"有厚度"的行生效：
        // 行全都躺在 z=0 平面上时，挪眼睛只是让画面整体平移，看着像什么都没发生
        // —— 而 Z 轴那几项正好都是平面内旋转，行确实一点厚度都没有，
        // 所以"视角设了没反应"其实是真的没反应，不是没生效。
        // 改成转整层之后，每一行都一起获得厚度：近端放大、远端缩进去，
        // 整叠卡片被拉开层次 —— 这才是"从侧面看"该有的样子，也和 X/Y 轴基准区分开了
        // （基准是每行绕自己的中心转，不产生厚度差；相机是整块绕公共圆心转）。
        const d3CamKx = (d3CamX - 50) / 50;
        const d3CamKy = (d3CamY - 50) / 50;
        // 符号：rotateY 正值让右边向后、左边向前，所以"眼睛往右站"要取负号；
        // 抬到俯视时顶边向后，rotateX 取正号。
        const d3CamYaw = d3On ? -d3CamKx * 26 : 0;
        const d3CamPitch = d3On ? d3CamKy * 17 : 0;
        // —— 逐行参数化：一个「距离」，多种分布 ——
        // 3D 那几组滑块（X/Y/Z 基准 + 远近差）已经给到「每行按距离转多少」，
        // 但距离系数是写死的线性、而且只能用在旋转上。这里把它抽成一层地基：
        //   · 距离系数 k 先按衰减曲线重分布一次（线性 / 越远越快 / 越远越慢）
        //   · 这个 k 同时喂给「每行额外位移 X/Y、进深、缩放」，一项一条滑块
        // 于是「旋转 + 位移 + 缩放 + 分布」全套可调，同一组参数能拼出很多种排法：
        // 螺旋（Y/行 8° + 位移 X/行 20px）、漏斗（缩放/行 −6%）、阶梯（位移 Y/行 +12px）……
        // 都是同一组参数换数值，不是各自的专用开关。
        const d3DecayMode = String(cfg.value.d3Decay || 'lin');
        const d3DecayOf = k => {
          const t = Math.max(0, Math.min(1, k));
          if (d3DecayMode === 'fast') return t * t;                 // 越远越快
          if (d3DecayMode === 'slow') return 1 - (1 - t) * (1 - t); // 越远越慢
          return t;                                                 // 线性
        };
// 数字取值 + 夹范围（2020 行已经有一个 d3Num(key, dflt)，这里换个名字，
        // 别在同一个函数体里重复声明 —— 那种错 node --check 查不出来，只有真正跑模块才炸）
        const d3Rng = (v, lo, hi, dflt) => {
          const n = Number(v);
          return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : dflt));
        };
        const d3RowXStep = d3Rng(cfg.value.d3RowX, -60, 60, 0);
        const d3RowYStep = d3Rng(cfg.value.d3RowY, -60, 60, 0);
        const d3RowZStep = d3Rng(cfg.value.d3RowZ, -200, 200, 0);
        // 缩放按百分比给：-12 = 每远一行小 12%，正数就是越远越大（倒锥）
        const d3RowScaleStep = d3Rng(cfg.value.d3RowScale, -20, 20, 0);
        // 单行角度拆成两段，返回 { b: 基准段, g: 远近差段, t: 两者之和 }
        //   b = 整块当成一个平面一起转（刚性），作用在所有行上
        //   g = 每行各自再转，弯成圆筒
        // mul 是「当前行跟随」：乘的是整条式子，所以拉到 0 时当前行连基准都不吃。
        // 两段都夹在 ±80° —— rotateX/Y 过了 90° 会翻出**背面**（字是反的），
        // 用户把基准和远近差一起拉满很容易撞上，这里直接兜住，不会再"越滚越翻"。
        const D3_LIMIT = 80;
        const d3Parts = (base, grad, k, sign, mul) => {
          if (!d3On) return { b: 0, g: 0, t: 0 };
          const b = Math.max(-D3_LIMIT, Math.min(D3_LIMIT, base * mul));
          const g = Math.max(-D3_LIMIT, Math.min(D3_LIMIT, grad * k * sign * mul));
          const t = Math.max(-D3_LIMIT, Math.min(D3_LIMIT, b + g));
          return { b, g, t };
        };
        const d3AutoRaw = Number(cfg.value.d3Auto);
        const d3AutoK = Math.max(0, Math.min(1, (Number.isFinite(d3AutoRaw) ? d3AutoRaw : 0) / 100));
        const d3NodRaw = Number(cfg.value.d3Nod);
        const d3NodK = Math.max(0, Math.min(1, (Number.isFinite(d3NodRaw) ? d3NodRaw : 30) / 100));
        const d3AutoMs = Math.max(3000, Math.min(16000, Number(cfg.value.d3AutoMs) || 6000));
        // 3D 用的透视距离，直接交给用户调：这是「立体感有多强」的总闸。
        // 数值越小近大远小越夸张（立体感强、边缘变形也大），越大越接近平面。
        // 之前写死 1600+ 就是为了不糊脸，结果 3D 几乎看不出来 —— 交给滑块自己权衡。
        const d3PerspRaw = Number(cfg.value.d3Persp);
        const d3Persp = Math.max(300, Math.min(4000, Number.isFinite(d3PerspRaw) ? d3PerspRaw : 900));
        const perspPx = d3On ? d3Persp : Math.max(420, Math.round(size.value.h * 1.6));

        // 当前行换行后会变高，行距必须跟着长，否则翻译会压到下一行上
        const curLine = ls[idx] || {};
        const curText = curLine.text || '';
        // —— 间奏省略号 ——
        // 这句唱完之后要空很久才轮到下一句时，在下一句上方点三个点：
        // 让人知道"不是卡住了，是在等"。只在间奏中段显示，下一句快进来的
        // 0.9 秒里收掉，免得和入场动画抢镜头。
        const interlude = (() => {
          // 两个开关都关掉才彻底不算间奏；只关三点、开着呼吸线时，线还是要出来的
          if (interStyle() === 'off') {
            interludeFrom = NaN; interludeEnd = NaN; return null;
          }
          const nxt = ls[idx + 1];
          if (!nxt || !nxt.text) { interludeFrom = NaN; interludeEnd = NaN; return null; }
          const nxtStart = lineTime(nxt);
          if (!isFinite(nxtStart) || nxtStart <= 0) { interludeFrom = NaN; interludeEnd = NaN; return null; }
          // 注意：不能拿 line.endTime 当"唱完的时刻"。这份数据里 lineEnd() 本身就是
          // 用「下一句的开始」充当上一句的结束，endTime 要么不存在、要么等于下一句的开头，
          // 用它算间隔永远是 0，间奏省略号永远不会出现（第一版就是这么挂的）。
          const from = sungEndOf(curLine);
          const gap = nxtStart - from;
          interludeInfo = { gap: Math.round(gap), from: Math.round(from), next: Math.round(nxtStart), ms: Math.round(ms) };
          const need = Math.max(3, Math.min(30, Number(cfg.value.interludeGap) || 6)) * 1000;
          if (gap < need) { interludeFrom = NaN; interludeEnd = NaN; return null; }
          if (ms < from + 300 || ms > nxtStart - 900) { interludeFrom = NaN; interludeEnd = NaN; return null; }
          // 三个点收掉的那一刻就是"该亮完了"的终点：把进度铺在
          // [唱完, 下一句进来前 900ms] 这一段上，最后一个点点亮正好接上入场
          interludeFrom = from + 300;
          interludeEnd = nxtStart - 900;
          return idx + 1;
        })();
        // 点的直径按「当前行字号」的百分比给，换字号/换窗口不用重调；
        // 空档高度按「行高」的百分比给，行距调大时它跟着长，比例才不变。
        const interludeSizeK = (() => {
          const v = Number(cfg.value.interludeSize);
          return Math.max(0.08, Math.min(0.4, (Number.isFinite(v) && v > 0 ? v : 24) / 100));
        })();
        const interludeHoldK = (() => {
          const v = Number(cfg.value.interludeHold);
          return Math.max(0, Math.min(1.2, (Number.isFinite(v) ? v : 50) / 100));
        })();
        const padX = cfg.value.sideBars && cfg.value.sideMode !== 'beam' ? 46 : 26;
        const availW = Math.max(1, size.value.w - coverCol - padX * 2 - 12);
        const transMode = String(cfg.value.transMode || 'cur');
        const romaMode = String(cfg.value.romaMode || 'off');
        const showSubAll = transMode === 'all' || romaMode === 'all';
        // 译文/罗马音的字号比例与透明度可独立调，先取出来，高度估算也要跟着用
        const romaK = Math.max(0.2, Math.min(0.8, (Number(cfg.value.romaScale) || 36) / 100));
        const transK = Math.max(0.2, Math.min(0.8, (Number(cfg.value.transScale) || 42) / 100));
        const romaA = Math.max(0.05, Math.min(1, (Number(cfg.value.romaOpacity) || 68) / 100));
        const transA = Math.max(0.05, Math.min(1, (Number(cfg.value.transOpacity) || 80) / 100));

        // 可用高度必须先算出来：字号的高度上限要依赖它
        const c0 = cfg.value;
        // 圆环画在左边的圆上，不占底部，别给它留出一条空的高度
        const specOn = !!c0.spectrum && c0.spectrumStyle !== 'off' && c0.spectrumStyle !== 'ring';
        const specH = specOn ? Math.max(0, Math.min(240, Math.round(size.value.h * (Number(c0.spectrumHeight) || 12) / 100))) : 0;
        const metaFs0 = Math.max(8, Math.min(22, Number(c0.metaSize) || 12));
        const bottomH = specH + (c0.progress ? Math.round(metaFs0 * 2.4) : 0);
        const metaRowH = c0.metaShow === false ? 0 : metaFs0 * 2;
        const availH = Math.max(fs * 2, size.value.h - 40 - metaRowH - bottomH - 24);

        // 固定行槽：播放行钉在第 N 个槽位，槽位按可用高度均分，滚动不影响布局
        const fixed = String(cfg.value.layoutMode || 'continuous') === 'fixed';
        const wantSlots = Math.max(3, Math.min(9, Number(cfg.value.fixedRows) || 5));
        // 行数严格按设置来，不再因为"开了罗马音"就少放一行（那会让整排位置整体偏移）。
        // 放不下时只压字号：解 fs*1.32 + fs*subK + 18 <= 槽高，保证相邻行不重叠。
        const slotCount = wantSlots;
        const slotHpx = availH / slotCount;
        const subK =
          (romaMode !== 'off' ? romaK * 1.4 : 0) +
          (transMode !== 'off' ? transK * 1.4 : 0) +
          (romaMode !== 'off' || transMode !== 'off' ? 0.2 : 0);
        const fsCap = fixed ? Math.max(9, (slotHpx - 18) / (1.32 + subK)) : Infinity;
        // 固定行槽的定位是百分比（top: 位置/槽数*100%），posMap 里存的也是「第几格」，
        // 所以把「离顶多少格」换算成像素时，乘的是**整列的高度**，不是一格的槽高。
        // 这个名字很容易和循环里那个 boxH（一行文字盒有多高，只管避让预留）混掉 ——
        // 早先两处引用就写进了循环外面，直接吃到 TDZ：
        // ReferenceError: Cannot access 'boxH' before initialization（改布局到固定行槽就炸）。
        // 所以单独起名、单独放这里，别再用 boxH 去指代它。
        const colHpx = availH;

        // 连续模式此前完全不限字号：字号只跟窗口宽度挂钩。窗口一矮，三行内容
        // （当前行还可能折成两行、每行都带译文/罗马音）能顶到可用高度的 1.4–3.5 倍，
        // 边缘两行被上下渐隐吃掉、行与行只剩 6px 的最小间距硬撑 —— 就是"挤到一起"。
        // 关键：行是按「标称行高 rowH」这个间距排开的，不是按内容高度紧贴，
        // 所以三行实际占 2×rowH + 一行内容 ≈ 2.9×rowH。用它反解字号：
        //   (availH / 2.9 - rowB) / rowA ≈ 能放下的字号
        // rowH 的两个分支都是字号的一次函数，所以这个闭式解足够准。
        // 下限放在宽度字号的 62%：再小不如让上下渐隐去裁边缘。
        const rowA = 1.85 * lhScale + (showSubAll ? subK : 0);
        const rowB = showSubAll ? 8 : 0;
        const fsCapH = fixed
          ? Infinity
          : Math.max(fs * 0.62, (availH / 2.9 - rowB) / Math.max(0.6, rowA));
        const baseFs = Math.min(fs, fsCap, fsCapH);

        // textWidth 的返回值已含 2% 安全边距，这里不再乘一次（乘了会虚高一行）
        const wrapLines = Math.max(1, Math.min(3, Math.ceil(textWidth(curText, baseFs) / availW)));
        const curH = wrapLines * baseFs * 1.3;
        const subH =
          (romaMode !== 'off' ? Math.round(baseFs * romaK * 1.4) : 0) +
          (transMode !== 'off' ? Math.round(baseFs * transK * 1.4) : 0) +
          (romaMode !== 'off' || transMode !== 'off' ? 8 : 0);
        const rowH = Math.max(
          Math.round(baseFs * 1.85 * lhScale + (showSubAll ? subH : 0)),
          Math.round(curH / 2 + subH + baseFs * 0.58),
        );

        // 行数按可用高度算：窗口拉高就多显示几行，不要固定 ±2
        const fitRows = Math.max(1, Math.floor(availH / rowH));
        const perSide = Math.max(1, Math.min(6, Math.floor((fitRows - 1) / 2)));

        // 扇形的高度预算：斜着的行两端会上下扫 (行宽/2)·sinθ，
        // 15° 配一行 1000px 的长句，上下各要 130px 的余量 —— 矮窗口里塞不下，
        // 硬按设定角度画，就只能让上下行压在一起。
        // 所以按「排完这几行还剩多少高度」把角度收下来（拿剩余高度反解 asin）。
        // 允许溢出 30%：边缘本来就靠上下渐隐吃掉，全按 100% 算会把扇形压得几乎看不见。
        // 再留 50% 的下限，哪怕窗口极矮也保留一点扇形，不至于静悄悄变回直板。
        const blockBase = (2 * perSide + 0.8) * rowH; // 上下各 perSide 行按 rowH 排开 + 一行内容
        const sweepHalfWidth = Math.min(availW, textWidth(curText, baseFs)) / 2;
        const roomForSweep = Math.max(0, availH * 1.3 - blockBase) / 2;
        const fanAngleFit = sweepHalfWidth > 1
          ? (Math.asin(Math.max(0, Math.min(1, roomForSweep / sweepHalfWidth))) * 180) / Math.PI
          : 0;
        const fanAngleEff = fanOn
          ? Math.max(fanAngle * 0.5, Math.min(fanAngle, fanAngleFit))
          : 0;
        const slotPos = Math.max(1, Math.min(slotCount, Number(cfg.value.fixedRowPos) || Math.ceil(slotCount / 2)));
        // —— ④ 触发层：什么时候开始走 ——
        // 三种时机统一折成一个「提前量 lead」：整排要在「下一句开始 − lead」那一刻起步。
        //   立即（默认）    lead = 0            → 下一句开唱那一刻才动（老行为，会边唱边滑）
        //   唱完最后一个字  lead = 间隔 − 延迟  → 上一句最后一个字收尾后就走
        //   自适应落位      lead ≥ 时长 + 错峰  → 反推起点，最后一格正好压在开唱那一刻
        // 两个开关同时开取较大者：既等最后一个字，也保证不迟到 ——
        // 间隔太短（< 时长+错峰）时让位给"落位"，宁可早走一点也不能唱了还没到位。
        let visLead = 0;
        {
          const nxt = ls[idx + 1];
          if (idx >= 0 && nxt) {
            const nxtStart = lineTime(nxt);
            if (isFinite(nxtStart) && nxtStart > 0) {
              // 错峰最迟那一行的迟到量：整排"全部落位"要算上它，不然边上的行还在路上
              const stagMax = Math.min(400, perSide * scrollStaggerMs());
              if (cfg.value.scrollDepartLast === true) {
                visLead = Math.max(0, nxtStart - sungEndOf(ls[idx]) - scrollDelayMs());
              }
              if (cfg.value.scrollSync === true) {
                // 前进方向永远用「前进时长」：提前推进只发生在 idx → idx+1。
                // 这里不能直接调 scrollMoveMs()，它看的是当次的 scrollDir（往回拖时会是 down）；
                // 弹簧模式下两个方向本来就是同一个收敛时间，所以只有这一处需要分开写。
                visLead = Math.max(visLead, forwardMoveMs() + stagMax);
              }
              // 兜底：不能早到"这一句还没开始唱"就推进 —— 时间轴乱序时会出现
              const curStart = lineTime(ls[idx]);
              if (isFinite(curStart) && curStart > 0) visLead = Math.min(visLead, nxtStart - curStart);
              visLead = Math.max(0, visLead);
            }
          }
        }
        if (idx >= 0) {
          if (visIdx < 0) {
            visIdx = idx;
          } else if (visIdx !== idx) {
            // visAhead 记着"这次预排是为哪一句做的"。只有「预排刚做完、锚点正好在 idx+1」
            // 这一种情况要留着；其余都是拖进度条/切歌，必须立刻对齐。
            // （只看 idx !== visAhead+1 是不够的：预排之后 idx 一直没变，
            //  那个条件恒为真，于是每帧都把锚点拉回来又推出去，来回打摆。）
            const preAhead = visAhead === idx && visIdx === idx + 1;
            if (!preAhead) {
              visIdx = idx;
              visAhead = -1;
            }
          }
          if (idx === visAhead + 1) visAhead = -1; // 预排已兑现，清账
          // 到点就把锚点推到下一句：此刻 idx 还没变，所以这一句仍然亮着、仍然在唱，
          // 但整排已经开始往下一句走了 —— 这就是"提前"的全部实现。
          if (visLead > 0 && visIdx === idx && ls[idx + 1]) {
            const nxtStart = lineTime(ls[idx + 1]);
            if (isFinite(nxtStart) && seekMs() >= nxtStart - visLead) {
              visIdx = Math.min(ls.length - 1, idx + 1);
              visAhead = idx;
            }
          }
          // 反向撤回：在同一句里往回拖（idx 没变，上面那套对齐根本不会触发），
          // 锚点会一直卡在提前一格上，这一句就永远歪着。不再处于预排窗口就收回去。
          if (visAhead === idx && visIdx === idx + 1 && ls[idx + 1]) {
            const ns = lineTime(ls[idx + 1]);
            if (!(isFinite(ns) && seekMs() >= ns - visLead)) {
              visIdx = idx;
              visAhead = -1;
            }
          }
        }
        // 方向和脉冲跟着「整排真的动起来」那一刻，而不是 idx 变化那一刻
        if (visIdx !== visPrev) {
          if (visPrev >= 0 && visIdx !== visPrev) scrollDir = visIdx > visPrev ? 'up' : 'down';
          if (visPrev >= 0 && Math.abs(visIdx - visPrev) === 1) {
            // 只给"相邻两句"打脉冲：拖进度条一下跨七八句时连打几发会很乱
            pulse.at = Date.now();
            pulse.dir = visIdx > visPrev ? 1 : -1;
          }
          visPrev = visIdx;
        }
        // 滚轮滚动时以偏移后的行为中心；当前行仍按真实进度高亮
        // 两种模式都允许滚轮：固定模式只是把「哪一行占第几个槽位」换成 center，
        // 槽位本身仍然固定，滚完 3 秒回到当前行
        // 锚点用 visIdx 不用 idx：开了 ④ 之后整排会提前一格，高亮仍在 idx 上。
        const center = Math.max(0, Math.min(ls.length - 1,
          (visIdx >= 0 ? visIdx : idx) + scrollOffset.value));
        // —— 歌词进行方向 ——
        // up（默认）= 下一句在下方，唱到它就整排往上走；
        // down = 下一句在上方，整排往下走（像从上面落下来的字幕）。
        // 做法只有一条：把「这一行离当前行多远」的符号翻过来（d = (i−center)·dirK），
        // 于是所有按距离算的东西 —— 固定槽位、连续模式的行高、扇形倾角、3D 三轴、
        // 圆柱进深、逐行位移、进深、缩放 —— 会一起镜像，不用各写一遍反向分支。
        // 唯独「避让预排」是按竖直位置从下往上推的，得先按位置排一次序（见下面 ordered）。
        const dirK = String(cfg.value.lyricDir || 'up') === 'down' ? -1 : 1;
        const rows = [];
        // 间奏那一行要不要画：三个点、呼吸线两个开关都关掉时，空档行也不该出现 ——
        // 它是为这两样东西腾地方的，什么都不画还留着它，等于凭空在两句之间留一条空洞
        const gapVisible = interStyle() !== 'off';
        // 间奏那一层单独存：它不跟 rows 一起进 3D 变换链（原因见它自己的注释）
        let gapEl = null;
        const span = fixed ? Math.max(perSide, slotCount) : perSide;
        const from = Math.max(0, center - span);
        const to = Math.min(ls.length - 1, center + span);

        // 固定行槽的"避让"预排：长句折成多行时，按真实行高把上下邻居推开，
        // 否则折行的句子会直接压到相邻行的译文上（槽位是均分的，不会自己变高）。
        // 单位统一用"槽高"，这样不用去量容器实际高度。
        const posMap = new Map();
        // 间奏省略号在 posMap 里的键。用字符串而不是数字，
        // 这样它不会和任何真实行号撞上（行号是连续整数）。
        const GAP_KEY = '__gap__';
        {
          // 单位：固定行槽用"槽高"，连续模式用像素
          const unit = fixed ? Math.max(1, slotHpx) : 1;
          const gap = fixed ? 0.03 * unit : Math.max(6, Math.round(baseFs * 0.16));
          const seq = [];
          for (let i = from; i <= to; i++) {
            const d = (i - center) * dirK;
            const si = slotPos - 1 + d;
            if (fixed && (si < 0 || si >= slotCount)) continue;
            const line = ls[i] || {};
            const text = line.text || '';
            const isCur = i === idx;
            const dist = Math.abs(d);
            const near = fixed
              ? Math.max(0.52, 0.78 - Math.max(0, dist - 1) * 0.08)
              : Math.max(0.36, 0.62 - Math.max(0, dist - 1) * 0.06);
            const rFs = isCur ? Math.round(baseFs) : Math.round(baseFs * near);
            const rRoma = !!line.romanized && (romaMode === 'all' || (romaMode === 'cur' && isCur));
            const rTrans = !!line.translated && (transMode === 'all' || (transMode === 'cur' && isCur));
            const rSub = (rRoma ? rFs * romaK * 1.35 : 0) +
              (rTrans ? rFs * transK * 1.35 : 0) + ((rRoma || rTrans) ? 6 : 0);
            const wl = Math.max(1, Math.min(4, Math.ceil(textWidth(text, rFs) / availW)));
            // 关键：译文/罗马音是 position:absolute + top:100%，挂在行盒**外面**，
            // 完全不参与行高。所以一行占的竖向空间是上下不对称的：
            //   上沿 = 原文半高
            //   下沿 = 原文半高 + 整块副行 + 5px marginTop + 用户设的副行留白
            // 之前按「居中对称」估（上下各一半），等于把副行的一半记到了上面、
            // 下沿少算了另一半 —— 当前句折成两行时欠得最多，正好压在下一句上。
            const boxH = wl * rFs * 1.3;
            const subHang = rSub > 0 ? rSub + 5 + rFs * subGapK : 0;
            // 扇形 / 3D 的 Z 轴旋转都会让行两端上下扫 (文字宽/2)·sinθ，上下两侧都要算进去。
            // 两个都开时角度是叠加的，所以先加起来再算一次 sin，别分开加（会重复预留）。
            let fanSweep = 0;
            {
              const dk = Math.min(1, Math.abs(d) * rowH / Math.max(1, availH / 2));
              const isCurRow = Math.abs(d) === 0;
              const fanDeg2 = fanOn ? fanAngleEff * (isCurRow ? 0 : dk) : 0;
              // 3D 的 Z 轴：基准作用于所有行，远近差按距离叠加，当前行整体再受「跟随」缩放。
              // 这笔竖向扫动量必须算进避让，否则当前行一转身就压到邻行上。
              // 当前行在圆筒正中央（d=0），远近差在它身上必须是 0 —— 给个 sign=1 会把它
              // 当成"下面那一行"，整根圆筒的顶点就歪一格，看着像折了一下。
              const zDeg = d3Parts(d3Zb, d3Zg, isCurRow ? 1 : dk,
                isCurRow ? 0 : (Math.sign(d) || 1), isCurRow ? d3CurK : 1).t;
              // 两者转的是同一个平面内的角度，所以先加起来再算一次 sin（分开加会重复预留）。
              if (Math.abs(fanDeg2 + zDeg) > 0.01) {
                const tw = Math.min(availW, textWidth(text, rFs));
                const raw = Math.abs(Math.sin(((fanDeg2 + zDeg) * Math.PI) / 180)) * tw / 2;
                // 扇形那一路的角度在上面被 fanAngleFit 反解过（按剩余高度收过），
                // 预留多少都装得下，原样保留。
                // 3D 的 Z 轴没有这道闸：拉到 60–80° 时半行宽就是 300–400px，
                // 照几何精确预留的话，一行光"上下角"就要占掉半屏 —— 邻行被推出视野，
                // 滚动时看着就是「行距越滚越大、迟迟不换行」。这里给 3D 这一路单独限高：
                // 最多再多占一个行高，超出的部分靠渐隐和模糊糊过去（Z 轴大角度时
                // 相邻行本来就该是一片斜线扫过去，不是一行一个方框）。
                const fanPart = Math.abs(Math.sin((fanDeg2 * Math.PI) / 180)) * tw / 2;
                const d3Cap = Math.max(rowH * 0.85, boxH * 0.6);
                fanSweep = Math.min(raw, fanPart + d3Cap);
              }
            }
            // 圆柱进深会让这一行整体放大 / 缩小（透视的 P/(P−z)），
            // 它的竖向占位也得跟着缩放，否则边缘行看着变小的同时行距还是按原尺寸留的，
            // 进深拉大以后上下会显得空一块（凹形时反过来挤在一起）。
            // 这里和行渲染里用的是同一套 d3Parts / tan 公式，只是不吃光照和透明度。
            let zScale = 1;
            if (d3On && d3DepthK > 0) {
              const dk2 = Math.min(1, Math.abs(d) * rowH / Math.max(1, availH / 2));
              const isCurRow2 = Math.abs(d) === 0;
              const tTilt = d3Parts(d3Xb, d3Xg, isCurRow2 ? 1 : dk2,
                isCurRow2 ? 0 : (Math.sign(d) || 1), isCurRow2 ? d3CurK : 1).t;
              if (Math.abs(tTilt) > 0.3) {
                const dyPx = Math.abs(d) * (fixed ? slotHpx : rowH);
                const zz = Math.max(-900, Math.min(900,
                  (Math.sign(d) || 0) * dyPx * Math.tan((tTilt * Math.PI) / 360) * d3DepthK + d3OZ));
                // 0.6–1.6 倍夹一下：透视距离压到 300 时这比值能到 3.7 倍，
                // 一行就吃掉三四行的高度，同样是"行距爆炸"的来源。
                zScale = Math.max(0.6, Math.min(1.6, perspPx / Math.max(80, perspPx - zz)));
              }
            }
            seq.push({
              i,
              base: fixed ? si + 0.5 : d * rowH,
              isCur,
              up: ((boxH / 2 + fanSweep + 4) / unit) * zScale,
              down: ((boxH / 2 + fanSweep + subHang + 4) / unit) * zScale,
            });
          }
          // —— 间奏省略号自己占一行 ——
          // 原来它是「贴在下一句上方 -1.15em」的一个绝对定位小点。问题是译文
          // 挂在行盒**外面**（top:100% + 5px），那句的译文正好伸进这个位置，
          // 于是三个点被译文的字压住，字号越小越看不出来。
          // 解法不是在 -1.15em 上加偏移（译文高度随内容变，加多少都可能撞），
          // 而是把它当成一个「影子行」插进排版序列：它有真的 up/down，
          // 避让推排会把下一句往外推开，两行之间凭空多出一条空档，
          // 三个点落在空档正中 —— 和被压住的那条带子彻底分开了。
          // 两点都关掉时这一行不必出现（见 gapVisible）
          if (interlude != null && gapVisible && interlude >= from && interlude <= to) {
            const dotPx = Math.max(2, Math.round(baseFs * interludeSizeK));
            const lane = Math.max(dotPx + 4, Math.round(rowH * interludeHoldK));
            const half = (lane / 2 + 2) / unit;
            // base 必须排在「下一句之前」，而且只差一丁点 —— 排序是按 base 来的。
            // 早先拿「避让后的目标位置」当 base，那个值（当前行下沿 + 空隙 + 半条空档）
            // 常常比下一句的 base 还大，于是它被排到了下一句**后面**，
            // 三个点直接跑到下一句的译文底下（实测 gapY 从 67 变成 105）。
            // 现在只伸进下一句一格的一丁点，真正的落点交给推排去定。
            const dGap = (interlude - center) * dirK - dirK * 0.001;
            seq.push({
              i: GAP_KEY,
              base: fixed ? slotPos - 1 + dGap + 0.5 : dGap * rowH,
              isCur: false,
              // 上下一半一半：它是「占位」，不是「内容」，不该把空档全甩到一侧
              up: half,
              down: half,
              // 推排对它的距离上限要放宽，见下面的 capOf
              noCap: true,
            });
          }
          // 推的时候必须「从当前行往上、往下」各走一遍，所以先按真实竖直位置升序排 ——
          // 正向时 i 递增就是往下，反向时刚好相反，排完序两种情况共用同一段逻辑。
          const ordered = seq.slice().sort((a, b) => a.base - b.base);
          const pos = ordered.map(it => it.base);
          const curAt = ordered.findIndex(it => it.isCur);
          if (curAt >= 0) {
            const g = gap / unit;
            // 每行最多把下一行推离 1.6 个行高（固定行槽时 unit 就是槽高）。
            // 没有这道上限，前面算出来的"预留量"会沿序列一路累加：第 3 行拿到的是
            // 3 倍的推距，第 5 行 5 倍……整块被撑成窗口的好几倍高，视野里只剩当前行
            // 和一片空白，滚动就看不出在动。允许 60% 的额外间距足够让 Z 轴大角度
            // 不压字，又不会把谱面撑散。
            const stepCap = 1.6 * (fixed ? 1 : rowH);
            // 空档那一行不受这个上限约束：它需要的距离（当前行下沿 + 空隙 +
            // 半条空档）经常超过 1.6 行高，被夹住就只撑开一半，三个点又贴回译文。
            // 它全场只有一条，放开不会造成"行距一路累加"（那才是 stepCap 要防的）。
            const capOf = it => (it.noCap ? Infinity : stepCap);
            for (let k = curAt - 1; k >= 0; k--) {
              // 上面那行的「下沿」到本行「上沿」之间留 g
              const need = pos[k + 1] - ordered[k + 1].up - g - ordered[k].down;
              const floor = pos[k + 1] - capOf(ordered[k]);
              if (pos[k] > need) pos[k] = Math.max(need, floor);
            }
            for (let k = curAt + 1; k < seq.length; k++) {
              const need = pos[k - 1] + ordered[k - 1].down + g + ordered[k].up;
              const ceil = pos[k - 1] + capOf(ordered[k]);
              if (pos[k] < need) pos[k] = Math.min(need, ceil);
            }
          }
          ordered.forEach((it, k) => posMap.set(it.i, pos[k]));
        }

        // —— 间奏收线：整块词幕朝空档那一点收拢 ——
        // 长间奏里一屏空行太"空"，但直接清空又像卡住了。让所有行朝空档那一点
        // 松过去、同时淡掉，看到的就是"整块词幕被收成一条线"，而那条线还在呼吸。
        // 收得比散得快：进去 380ms 收干净，出来留 700ms，正好接上下一句的入场。
        // 滚轮接管：收线是"安静地等"，但用户想翻歌词时它就是障碍 ——
        // 之前不看滚轮状态，一滚 center 换成别的行，那些行还是 0 透明，等于"滚了也看不见"。
        // 这里每帧朝目标靠近，滚轮一停就自己收回去，不会硬切
        interHold += ((scrollOffset.value === 0 ? 1 : 0) - interHold) * 0.18;
        const collapseK = (() => {
          if (interlude == null || interStyle() !== 'line') return 0;
          if (!posMap.has(GAP_KEY)) return 0;
          const inK = Math.max(0, Math.min(1, (ms - interludeFrom) / 380));
          const outK = Math.max(0, Math.min(1, (interludeEnd - ms) / 700));
          const k = Math.min(inK, outK);
          return k * k * (3 - 2 * k) * Math.max(0, Math.min(1, interHold));
        })();
        // 进度：整段间奏均分，0 = 刚唱完，1 = 下一句要进来
        const interSpan = interludeEnd - interludeFrom;
        const interProg = interlude != null && interSpan > 0
          ? Math.max(0, Math.min(1, (ms - interludeFrom) / interSpan))
          : 0;
        const interReady = interProg > 0.9 ? (interProg - 0.9) / 0.1 : 0;
        // 空档那一点换算成"离窗口中线多少 px"：固定行槽是百分比定位，连续模式本来就是 px 偏移
        const gapPx = posMap.has(GAP_KEY)
          ? (fixed ? ((posMap.get(GAP_KEY) / slotCount) - 0.5) * colHpx : posMap.get(GAP_KEY))
          : 0;

        for (let i = from; i <= to; i++) {
          const d = (i - center) * dirK;
          const dist = Math.abs(d);
          // 只有真正在唱的那句才放大/高亮，滚动不应改变
          const isCur = i === idx;
          const line = ls[i] || {};
          const text = line.text || '';
          const hovered = hoverIdx.value === i;
          const slotIndex = fixed ? slotPos - 1 + d : 0;
          if (fixed && (slotIndex < 0 || slotIndex >= slotCount)) continue;
          // 固定行槽时所有行都在视野里，字号/透明度的衰减要比连续模式温和
          const near = fixed
            ? Math.max(0.52, 0.78 - Math.max(0, dist - 1) * 0.08)
            : Math.max(0.36, 0.62 - Math.max(0, dist - 1) * 0.06);
          const rowFs = isCur ? Math.round(baseFs) : Math.round(baseFs * near);
          // 逐字模式：never 一律整句推进；always 没时间轴就均分模拟；auto 维持原样
          // （挪到几何之前算：随唱转动要拿"现在唱到哪个字"来反解转角）
          const charMode = String(cfg.value.charMode || 'auto');
          let cs = isCur && charMode !== 'never' ? timedChars(line) : null;
          // 「始终」用这一句真正占用的区间（lineTime → lineEnd），而不是行里自带的
          // startTime/endTime —— 后者要么没有、要么单位不对，见 synthChars 的注释
          if (isCur && !cs && charMode === 'always') cs = synthChars(line, lineTime(line), lineEnd(i));
          // 扇形旋转支点：居中时就是行盒中心；左对齐时取「文字块自己的中心」
          // （行盒左边 6px 内边距 + 文字半宽）。这样左右对齐转起来看到的是同一种扇形，
          // 而且实际扫动量与 posMap 里按「文字宽/2」算的预留量能对上。
          const fanArmW = Math.max(40, Math.min(availW, textWidth(text, rowFs)));
          const fanOrigin = alignMode === 'left'
            ? (6 + fanArmW / 2).toFixed(1) + 'px 50%'
            : 'center center';
          // 固定行槽是按"整行盒子"居中的：盒子底部多出译文/罗马音时，
          // 原文会被顶上去。这里把多出来的半高补回来，原文才真正落在槽位中心。
          const rowRoma = !!line.romanized && (romaMode === 'all' || (romaMode === 'cur' && isCur));
          const rowTrans = !!line.translated && (transMode === 'all' || (transMode === 'cur' && isCur));
          const rowSubH = (rowRoma ? rowFs * romaK * 1.35 : 0) +
            (rowTrans ? rowFs * transK * 1.35 : 0) +
            ((rowRoma || rowTrans) ? 6 : 0);
          const anchorShift = fixed ? rowSubH / 2 : 0;
          const opacity = isCur || hovered
            ? 1
            : (fixed
              ? Math.max(0.2, 0.55 - Math.max(0, dist - 1) * 0.13)
              : Math.max(0.1, 0.44 - Math.max(0, dist - 1) * 0.08));
          // 余晖：刚被换下去的那一句，残光接着用「同一个时间衰减」继续退。
          // 不用 CSS 过渡 —— 句内和换句后用同一条曲线，才不会出现两套节奏。
          // 常亮模式只管当前行：整行随唱随亮，换句直接交接，不留余晖
          const sweepOn = String(cfg.value.glowScope || 'note') === 'sweep';
          const keepLit = cfg.value.glowKeep === true;
          const afterCs = sweepOn && !keepLit && !isCur && charMode !== 'never'
            && i === releaseIdx
            ? timedChars(line)
            : null;
          // 整行一圈光，而不是每字一圈：每字一个 text-shadow 是 30 次高斯模糊
          const afterK = (() => {
            if (!afterCs) return 0;
            const last = afterCs[afterCs.length - 1] || {};
            const le = Number(last.endTime);
            const age = Math.max(0, ms - (isFinite(le) ? le : ms));
            const tailMs = Math.max(200, Math.min(4000, Number(cfg.value.glowTail) || 1500));
            const decay = cfg.value.glowKeep === true ? 1 : Math.exp(-age / tailMs);
            const base = Math.max(0.42, Math.max(0, Math.min(100, Number(cfg.value.longGlowAmt) || 0)) / 100);
            const autoK = cfg.value.glowAuto === false ? 1 : 1 / (1 + 0.1 * Math.max(0, afterCs.length - 1));
            // 0.9 是拖尾里「当前字」那一档的系数；一条整行的光摊平后视觉重量更重，
            // 收一点才不会在换句瞬间"闪亮一下"
            return 0.78 * 0.9 * decay * base * autoK;
          })();
          const afterOn = afterK > 0.012;
          const afterShadow = afterOn
            ? '0 0 ' + (6 + 24 * afterK).toFixed(1) + 'px ' +
              withAlpha(tipColor(), Math.min(0.85, 2.4 * afterK).toFixed(3))
            : '';
          // 亮背景可读性：描边压住亮底、投影把字从背景里托起来、当前行加一条暗底
          const outlineK = Math.max(0, Math.min(100, Number(cfg.value.charOutline) || 0)) / 100;
          const shadowK = Math.max(0, Math.min(100, Number(cfg.value.charShadow) || 0)) / 100;
          const plateK = Math.max(0, Math.min(100, Number(cfg.value.curPlate) || 0)) / 100;
          // 投影必须用 drop-shadow，不能用 text-shadow：
          // 逐字渐变是 background-clip:text + color:transparent，
          // text-shadow 会画在这层背景之上、从透明字形里透出来，把整字染黑。
          const filters = [];
          // 两路虚化合成一个 blur()：多写几个 blur 是叠加的，叠起来会过火
          let blurPx = 0;
          // 常驻景深：非当前行按距离虚化，鼠标在不在窗口里都生效
          // 余晖期间先不虚化：父元素一旦有 filter，子元素的 opacity 过渡就上不了合成器，
          // 只能主线程逐帧重绘整行 —— 那才是「一顿一顿」的真正来源。
          if (!isCur && !hovered) {
            const rAmt = Math.max(0, Math.min(100, Number(cfg.value.rowBlur) || 0)) / 100;
            blurPx += dist * rAmt * 1.8;
          }
          // 失去焦点（鼠标移出窗口）时再加一层，比原来更明显
          if (cfg.value.focusBlur !== false && !(isCur || hovered || pointerInside.value)) {
            const bAmt = Math.max(0, Math.min(100, Number(cfg.value.focusBlurAmt) || 0)) / 100;
            blurPx += (0.55 + dist * 0.55) * bAmt * 2;
          }
          if (blurPx > 0.05) filters.push('blur(' + blurPx.toFixed(1) + 'px)');
          if (shadowK > 0) {
            filters.push('drop-shadow(0 1px ' + Math.round(2 + shadowK * 5) + 'px rgba(0,0,0,' + (0.28 + shadowK * 0.4).toFixed(2) + '))');
            filters.push('drop-shadow(0 0 ' + Math.round(4 + shadowK * 14) + 'px rgba(0,0,0,' + (shadowK * 0.5).toFixed(2) + '))');
          }
          if (hovered) {
            filters.push('drop-shadow(0 0 12px ' + withAlpha(lyricInk(), 0.6) + ')');
          }

          // 未唱→已唱那条切线的羽化。3% 是相对**文字块自己**的宽度，
          // 所以长句短句的柔度看起来差不多（几十 px 的短句约 2px，整句约 12px），
          // 不会像固定 px 那样在短句上糊成一团
          const wipeMask = r => {
            const b = Math.max(0, Math.min(100, r * 100));
            const feather = Math.min(b, 3);
            return 'linear-gradient(90deg,#000 0%,#000 ' + (b - feather).toFixed(1) +
              '%,rgba(0,0,0,0) ' + b.toFixed(1) + '%)';
          };

          const body = cs
            ? charLine(cs, ms)
            : isCur
              // 没有逐字时间轴（普通 LRC）时，已唱/未唱只能靠"盖一层 + 裁一刀"：
              // 底下是整句的淡字，上面是同文本的金色字，按进度从左往右揭开。
              //
              // 这两层必须落在**同一个盒子**里。以前已唱层写的是 absolute + left:0 +
              // width:100%，而它的百分比宽度是按外层 padding box 算的 —— 外面那圈
              // padding:3px 14px / margin:-3px -14px 是拿来扩大点击热区的，
              // 于是那层比真正的文字块宽 28px、整体偏了 14px：
              // 屏幕上就是金色字和灰色字错开一截（重影），裁切线的百分比也跟着跑偏，
              // 明明唱到一半，金色只走到三分之一。逐字歌词走的是另一条分支，所以只有
              // 普通 LRC 会这样 —— 用户报的就是这个。
              // 放进同一个 grid 单元，两层的盒子由布局保证完全一致，百分比裁切才落在字上。
              ? h('span', { style: { display: 'inline-grid' } }, [
                h('span', { style: { gridArea: '1 / 1', color: ink(), opacity: '.24' } }, text),
                h('span', {
                  style: {
                    gridArea: '1 / 1',
                    color: lyricInk(),
                    // 切线不是正好落在字与字之间，硬 clip 会把一个字从中间劈成两色，
                    // 看着像"金的和灰的错开了"。给一点羽化，让金色晕过去
                    ...(ratio >= 0.995
                      ? {}
                      : { maskImage: wipeMask(ratio), WebkitMaskImage: wipeMask(ratio) }),
                  },
                }, text),
              ])
              : text;

          // 余晖层：只叠辉光，不叠字。
          // 字形用 color:transparent 打掉，光由 text-shadow 贡献 ——
          // 这样底层那句普通文本永远是唯一被画出来的字，不存在「一个字两份」的重影。
          // 两层放进同一个 grid 单元，位置/宽度/换行由布局保证一致，不靠 padding 硬算。
          const afterLayer = afterOn
            ? h('span', {
              key: 'after',
              'aria-hidden': 'true',
              style: {
                gridArea: '1 / 1',
                pointerEvents: 'none',
                color: 'transparent',
                // 强度每帧由 ms 算出来（连续衰减），不挂 transition ——
                // 有过渡反而会滞后于真实曲线
                textShadow: afterShadow,
                // -webkit-text-stroke 是继承属性：不掐掉的话「描边」设置会给这一层
                // 的透明字形描出可见轮廓，等于又把字画了一遍
                WebkitTextStroke: '0',
              },
            }, text)
            : null;

          // 扇形：绕「行自己的中心」转，倾角按离当前行的距离线性给。
          //
          // 为什么不用参考实现那种「绕窗口外半个窗宽转」：
          // 那种做法半径≈窗宽，位移 = 窗宽 × sinθ。1080 宽的浮窗、20° 就是 370px 的位移，
          // 行高才 60 —— 一行被推走六行，上下的行全糊到当前行上，糊成一片乱码。
          // 而且它的圆心在行外，正负角都往同一边拐，上方行会朝下掉进当前行。
          //
          // 绕行心转则位移为零，只剩倾斜。倾斜本身仍会让行的两端上下扫，
          // 所以行距在排版阶段按「扫动量」撑开（见 posMap 那段的 fanSweep），
          // 角度要多大都行，相邻行不会撞上。
          const fanDy = Math.abs(d) * (fixed ? slotHpx : rowH);
          const fanK = fanOn ? Math.min(1, fanDy / Math.max(1, availH / 2)) : 0;
          const fanDeg = fanK > 0 ? fanAngleEff * fanK * (d > 0 ? 1 : -1) : 0;
          // 圆弧滚动：行不只上下走，还要沿着一个圆挪。
          // 半径取「可见行数 × 行高 / sin(最大角度)」，这样最边上那行正好落在圆周上，
          // 横向位移 = R·(cosθ − 1)（恒为负，所以整块朝圆心一侧微微弯）。
          // 关键在「中间行 x≈0、越远 x 越大」：歌词往上走的同一时刻，
          // 每行会先向右荡出去、再摆回来 —— 这就是"一个圆在转"的来源。
          // 只做 rotate 不做这次横向位移的话，运动轨迹还是直线，看着就是直板在滚。
          const fanSinMax = Math.max(0.12, Math.sin((Math.min(45, fanAngleEff) * Math.PI) / 180));
          const fanRadius = (perSide * rowH) / fanSinMax;
          const fanArcX = fanDeg !== 0 && fanArcK > 0
            ? fanRadius * (Math.cos((fanDeg * Math.PI) / 180) - 1) * fanArcK
            : 0;
          // 3D 纵深感（可选）：把整块看成一根横躺的圆筒，越远的行沿 X 轴往里倒。
          // 上方行的「上沿」向后倒、下方行的「下沿」向后倒 —— 符号必须随 d 翻转，
          // 否则两侧同向倒，看起来不是圆筒而是一张被弯的纸。
          // 靠容器的 perspective 产生近大远小，所以这里只给角度、不做缩放。
          const fanTiltDeg = fanTiltK > 0 && fanK > 0
            ? -Math.sign(d) * 14 * fanTiltK * fanK
            : 0;
          // 3D 歌词：绕竖直轴（Y）扭转。扇形负责「同一平面内的偏转」，
          // 这一项负责「行本身朝侧面转过去」—— 两者叠加才有圆筒感。
          // 距离越远转得越多、上下两侧反向；当前行 k=0，永远正对观众。
          // 实测（900 宽窗、透视 1600、44px 字）：45° 时靠前那端字放大 1.09 倍、
          // 远端缩到 0.93 —— 正负 10% 上下，够看出"转过去"又不至于读不清。
          // 竖向占位只涨 2px 左右（涨的是行盒两侧的空白角，不是字），所以 posMap 不用改。
          const d3K = d3On ? Math.min(1, fanDy / Math.max(1, availH / 2)) : 0;
          // 当前行的距离系数固定拿 1（它两侧的邻居都是 k≈0.3，差得太多会显得它脱队），
          // 真正让它降下来的是下面的「跟随」系数 —— 关键是把基准角也乘进去：
          // 之前只乘了远近差，所以「跟随 = 0」时当前行还在跟着整体倾，正是
          // "关了也会影响当前行" 的原因。
          const d3CurRow = d === 0;
          // 距离系数统一过一遍衰减曲线：线性 / 越远越快 / 越远越慢。
          // 曲线只改「分布」，不改端点 —— k=1 时三种曲线都给 1，所以拉到最远那一行
          // 的最终角度完全一样，换曲线只是把中间的几行往前推或往后拖。
          const d3KEff = d3CurRow ? 1 : d3DecayOf(d3K);
          // 当前行在圆筒正中央，远近差在它身上恒为 0（给它一个方向的话圆顶会歪一格，
          // 看着像圆弧在中间折了一下）。所以「跟随」只缩放基准角：0 = 完全平，100% = 吃满基准。
          // 方向量单独取：Math.sign(0) 是 0，直接拿去转 rotate() 会把这一行抹掉。
          const d3Sign = d3CurRow ? 0 : (Math.sign(d) || 1);
          const d3CurMul = d3CurRow ? d3CurK : 1;
          // 三个轴各自拆成「基准段 + 远近差段」，这里只用总和 .t。
          // X 的总角还要给下面的圆柱进深用，所以单独留一份。
          const d3TiltP = d3Parts(d3Xb, d3Xg, d3KEff, d3Sign, d3CurMul);
          const d3TiltDeg = d3TiltP.t;
          const d3YawDeg = d3Parts(d3Yb, d3Yg, d3KEff, d3Sign, d3CurMul).t;
          const d3ZDeg = d3Parts(d3Zb, d3Zg, d3KEff, d3Sign, d3CurMul).t;
          // —— 逐行参数化：位移 / 进深 / 缩放 ——
          // 和上面三个角共用同一个距离系数，所以「曲线」一换，转、挪、缩一起换分布。
          // 量纲仍是「每行多少」：乘回参考行数（perSide）之后，第 1 行正好拿到 1 份、
          // 第 2 行 2 份…… 曲线只是把中间几行的份额挪走，最远那行还是满份。
          // 当前行恒为 0：它就在筒轴上，动了就不叫「按距离」。
          const d3RowT = d3CurRow ? 0 : d3Sign * d3DecayOf(d3K) * perSide;
          const d3RowDX = d3RowXStep * d3RowT;
          const d3RowDY = d3RowYStep * d3RowT;
          const d3RowDZ = d3RowZStep * d3RowT;
          const d3RowScl = Math.max(0.2, 1 + (d3RowScaleStep * d3RowT) / 100);
          // —— 光照 ——
          // 行是个平面，转开之后法线离开观众，就该暗一点。法线由两次旋转叠加得到：
          //   Rx(θ) 把 (0,0,1) 变成 (0, −sinθ, cosθ)（屏幕 y 向下，所以 −sinθ 是"朝上"）
          //   Ry(φ) 再转成 (cosθ·sinφ, −sinθ, cosθ·cosφ)
          // 光从左上前方斜照（方位由「光源方向」给），lambert = N·L。
          // 关键是拿「正对观众时」的 lam 做基准做归一化，这样光照 = 0 时整个画面不会变，
          // 拉起来只是把"转开的行"压暗、把"转向光的行"提亮 —— 纯粹的相对明暗。
          let d3Lum = 1;
          let d3Lit = 0;
          if (d3LightK > 0.001 && d3On) {
            const th = (d3TiltDeg * Math.PI) / 180;
            const ph = (d3YawDeg * Math.PI) / 180;
            const nx = Math.cos(th) * Math.sin(ph);
            const ny = -Math.sin(th);
            const nz = Math.cos(th) * Math.cos(ph);
            const la = (d3LightAng * Math.PI) / 180;
            const lx = Math.sin(la);
            const ly = -Math.cos(la);
            const lz = 0.75;
            const ll = Math.sqrt(lx * lx + ly * ly + lz * lz);
            const rel = ((nx * lx + ny * ly + nz * lz) / ll) / (lz / ll);
            // 压暗最多 72%、提亮最多 55%。之前只给 32%/10%，而且只乘透明度 ——
            // 透明度一降，字是"变淡"不是"变暗"，拉满也只像淡了一点点，所以"没多强"。
            // 现在改走 filter:brightness，是真正的乘亮度：暗部掉到 0.28 倍（几乎沉进背景），
            // 亮部提到 1.55 倍（字边会微微发光）。上限敢给这么狠，是因为它仍是相对量 ——
            // 光照 0 时 d3Lum 恒为 1，画面一点不动。
            const dim = Math.max(-0.55, Math.min(0.72, 1 - rel)) * d3LightK;
            d3Lum = Math.max(0.28, Math.min(1.55, 1 - dim));
            // 转向光源的那一侧再叠一圈带色的光晕 —— 光照色只落在这里，
            // 暗侧一律只压亮度（往暗处染色会变成"变脏"，不是"背光"）。
            d3Lit = Math.max(0, Math.min(1, (rel - 1) * 2.2)) * d3LightK;
          }
          if (d3Lit > 0.02) {
            filters.push('drop-shadow(0 0 ' + (3 + 12 * d3Lit).toFixed(1) + 'px ' +
              withAlpha(d3LightColor, (0.3 + 0.5 * d3Lit).toFixed(2)) + ')');
          }
          // 亮度放最后：让上面几层投影/光晕一起参与明暗，而不是先被压暗再叠一圈亮边
          if (d3Lum < 0.995 || d3Lum > 1.005) filters.push('brightness(' + d3Lum.toFixed(3) + ')');
          // 圆柱进深：行转过去之后必须同时往屏幕里退，否则只是一张在原地转的纸条。
          // 关系式取自圆周本身：行心在高 y 处、倾斜 θ，正好贴在一根半径 R = |y|/sin|θ|
          // 的圆筒上时，进深必然是 z = y·tan(θ/2)（弦长关系，不是拟合）。
          // 注意 y 是**带符号**的（屏幕坐标向下为正）：
          //   负的远近差 → 上下两端都往屏幕里退，中间最近 = 鼓面朝观众的圆筒（这才是"圆筒感"）；
          //   正的远近差 → 两端往观众这边凸、中间最远 = 凹进去的漏斗，也是自洽的形状。
          // 基准角也会带出进深：整块往后躺时，下半边的行会自然往观众这边靠。
          const d3ZPush = d3DepthK > 0 && Math.abs(d3TiltDeg) > 0.3
            ? Math.max(-900, Math.min(900,
              Math.sign(d) * fanDy * Math.tan((d3TiltDeg * Math.PI) / 360) * d3DepthK))
            : 0;
          // 和扇形自带的 14° 俯仰合并成一条 rotateX（同向叠加，符号规则一致）。
          // 3D 打开时由 X 轴滑块接管这个方向，扇形的「3D 纵深」自动让位（设置里也一并隐藏），
          // 否则两套 X 会互相套娃，同样的角度看不出是谁的效果。
          const rowTiltDeg = (d3On ? 0 : fanTiltDeg) + d3TiltDeg;
          // 左对齐这里不用额外补偿：绕文字中心转时，透视放大 1/(1−hw·sinθ/P) 与
          // cosθ 的水平收缩基本互相抵消，实测 P=1600 时 45° 以内投影后只会变窄，
          // 不会鼓出窗口（P 压到 600 以下才会反过来，所以透视不要调太小）。

          const floatY = floatOn && floatAmt > 0
            ? floatAmt * Math.sin((nowMs.value / floatMs) * Math.PI * 2 + i * 0.9)
            : 0;
          const innerTransform = (() => {
            const parts = [];
            if (Math.abs(floatY) > 0.01) parts.push('translateY(' + floatY.toFixed(2) + 'px)');
            if (isCur) parts.push('scale(' + breathScale.toFixed(4) + ')');
            return parts.length ? parts.join(' ') : 'none';
          })();

          // 收线位移：沿屏幕竖直方向朝空档那一点靠，越靠越淡。
          // 放在 transform 最前面 —— 它是屏幕坐标里的平移，不该被这行自己的旋转带着转
          const rowPx = fixed
            ? ((((posMap.has(i) ? posMap.get(i) : slotIndex + 0.5) / slotCount) - 0.5) * colHpx)
            : (posMap.has(i) ? posMap.get(i) : d * rowH);
          // 只走 55%：全走完意味着所有行同时落到同一个点上，过渡中段会糊成一团黑块。
          // 剩下的距离交给淡出 —— 眼睛看到的是「往中间塌、同时化掉」，不是「叠在一起」
          const collapsePx = collapseK > 0 ? (gapPx - rowPx) * collapseK * 0.55 : 0;

          rows.push(h('div', {
            key: 'r' + i,
            // 数据属性给事件处理器反查行号用（见上面 rowHoverIn 的注释）
            'data-row': String(i),
            onClick: text ? rowClickOf(line) : undefined,
            onMouseenter: rowHoverIn,
            onMouseleave: rowHoverOut,
            // 窗口拖动绑在根元素上，pointerdown / mousedown 都要拦住，否则点击会变成拖窗
            onPointerdown: stopEvt,
            onMousedown: stopEvt,
            style: {
              cursor: 'pointer',
              position: 'absolute',
              left: '6px',
              right: '6px',
              top: fixed
                ? (((posMap.has(i) ? posMap.get(i) : slotIndex + 0.5) / slotCount) * 100).toFixed(3) + '%'
                : '50%',
              borderRadius: '12px',
              // 当前行不铺底；悬停用文字发光代替背景框
              background: 'transparent',
              ...(outlineK > 0
                ? {
                  // 描边是居中描边（会吃掉一点字内空间），所以上限压到 0.9px
                  WebkitTextStroke: (outlineK * 0.9).toFixed(2) + 'px ' + strokeInk(outlineK),
                }
                : {}),
              // 固定行槽是靠 top 百分比定位的，top 不加过渡就会"瞬移"，看起来生硬；
              // 连续模式 top 恒为 50%，加进来也不会有副作用
              // 常亮模式下行透明度不用拖慢：光本来就一直在，行该多快变暗就多快
              transition: rowTransition(
                !keepLit && afterOn ? Math.min(2000, Math.max(200, Number(cfg.value.glowTail) || 1500)) : 0,
                stagFor(dist, perSide),
                scrollOffset.value !== 0),
              border: 'none',
              outline: 'none',
              transform: (Math.abs(collapsePx) > 0.3 ? 'translateY(' + collapsePx.toFixed(1) + 'px) ' : '') +
                (fixed
                ? (anchorShift > 0.5
                  ? 'translateY(calc(-50% + ' + anchorShift.toFixed(1) + 'px))'
                  : 'translateY(-50%)')
                : 'translateY(calc(-50% + ' + (posMap.has(i) ? posMap.get(i) : d * rowH).toFixed(1) + 'px))') +
                // 逐行位移：纯平移，放在最外层，不受这行自己的旋转影响
                (Math.abs(d3RowDY) > 0.5 ? ' translateY(' + d3RowDY.toFixed(1) + 'px)' : '') +
                // 沿圆弧的横向分量为 0，说明这行在圆的正中，不用位移
                (Math.abs(fanArcX + d3RowDX) > 0.5
                  ? ' translateX(' + (fanArcX + d3RowDX).toFixed(1) + 'px)' : '') +
                // 圆柱进深：先退到该在的深度，再原地转，才会有"绕着一个圆"的立体感。
                // 前后偏移叠在同一个 translateZ 上（整块一起前移/后移）。
                // 左右/上下不在这里做 —— 那两项挪的是整层（见下面 stage 的 transform），
                // 行内平移会被透视重新采样：实测偏 120px 时字宽会从 236 缩到 210。
                (Math.abs(d3ZPush + (d3On ? d3OZ : 0) + d3RowDZ) > 0.5
                  ? ' translateZ(' + (d3ZPush + (d3On ? d3OZ : 0) + d3RowDZ).toFixed(1) + 'px)'
                  : '') +
                (fanDeg + d3ZDeg !== 0 ? ' rotate(' + (fanDeg + d3ZDeg).toFixed(2) + 'deg)' : '') +
                (rowTiltDeg !== 0 ? ' rotateX(' + rowTiltDeg.toFixed(2) + 'deg)' : '') +
                (d3YawDeg !== 0 ? ' rotateY(' + d3YawDeg.toFixed(2) + 'deg)' : '') +
                // 逐行缩放：等比，放在最后 —— 它缩放的是这行自己的字，不放大上面的位移
                (Math.abs(d3RowScl - 1) > 0.002 ? ' scale(' + d3RowScl.toFixed(3) + ')' : ''),
              // 支点要落在「文字自己的中心」，不是行盒中心。
              // 居中时两者重合；左对齐时文字全挤在左边、离行盒中心近半个窗宽，
              // 绕行盒中心转会把它甩起来 (半窗宽)·sinθ —— 480×sin12° ≈ 100px，
              // 而避让用的扫动量是按「文字宽/2」算的（只有 40px），
              // 差的这 60px 就是左对齐时上下行压字的原因。
              transformOrigin: fanOrigin,
              // 光照走 filter:brightness（见上面那段），这里只保留行自己的透明度，
              // 混着乘会把"变暗"变成"变透明"，两种效果会互相抵消。
              // 间奏收线时再乘一个三次方淡出：前段几乎不掉、后段断崖，字是「化掉」而不是「变灰」
              opacity: String((opacity * Math.pow(1 - collapseK, 3)).toFixed(3)),
              // 鼠标进入窗口或悬停该行时清晰；离开后恢复景深模糊（和投影合成一条 filter 链）
              filter: filters.length ? filters.join(' ') : 'none',
              textAlign: alignMode,
              padding: '0 6px',
              fontSize: rowFs + 'px',
              fontWeight: isCur ? '600' : '400',
              lineHeight: '1.3',
              letterSpacing: '.01em',
              color: ink(),
              whiteSpace: 'pre-wrap',
            },
          }, [
            // 当前行的暗底：只在开启「当前行底条」时出现，绝对定位不占布局
            isCur && plateK > 0
              ? h('div', {
                key: 'plate',
                'aria-hidden': 'true',
                style: {
                  position: 'absolute',
                  left: '-12px',
                  right: '-12px',
                  top: '-3px',
                  bottom: '-3px',
                  borderRadius: '14px',
                  background: 'rgba(0,0,0,' + (plateK * 0.55).toFixed(3) + ')',
                  pointerEvents: 'none',
                },
              })
              : null,
            h('div', {
              style: {
                transform: innerTransform,
                transformOrigin: 'center center',
                willChange: isCur || floatOn ? 'transform' : 'auto',
              },
            }, [
            h('div', {
              style: (() => {
                const ep = Math.max(0, Math.min(1, enterProgress.value));
                if (!isCur || ep >= 1) {
                  return { opacity: '1', transform: 'translateY(0) scale(1)', filter: 'none' };
                }
                const amt = Math.max(6, Math.min(60, Number(cfg.value.lineEnterAmt) || 26));
                // easeOutQuad：前段慢一些，过程更看得见
                const ease = 1 - Math.pow(1 - ep, 2);
                const rest = 1 - ease;
                return {
                  opacity: String((0.12 + 0.88 * ease).toFixed(3)),
                  transform:
                    'translateY(' + (amt * rest * dirK).toFixed(1) + 'px) scale(' +
                    (1 - (amt / 800) * rest).toFixed(3) + ')',
                  filter: 'blur(' + (amt * 0.42 * rest).toFixed(1) + 'px)',
                };
              })(),
            }, [
            // 当前行辉光：整句（背后铺一层模糊同文本）/ 逐字（交给逐字发光）/ 关闭
            isCur && String(cfg.value.lineGlow || 'line') === 'line'
              ? h('div', {
                'aria-hidden': 'true',
                style: {
                  position: 'absolute',
                  left: '0',
                  right: '0',
                  top: '0',
                  color: lyricInk(),
                  opacity: '.42',
                  filter: 'blur(15px)',
                  willChange: 'filter',
                  pointerEvents: 'none',
                  fontSize: rowFs + 'px',
                  lineHeight: '1.3',
                  // 这一层必须和主字层同一套折行规则，否则两层各自折、同一个字的 x 差一截
                  whiteSpace: 'pre-wrap',
                  textAlign: 'inherit',
                },
              }, text)
              : null,
            h('div', {
              style: {
                position: 'relative',
                display: 'inline-block',
                maxWidth: '100%',
                zIndex: '1',
                // 背景已由整行承担，这里只保留文字本身
                padding: '3px 14px',
                margin: '-3px -14px',
              },
            // 余晖时把「字」和「光」放进同一个 grid 单元，
              // 两层共用完全相同的盒子，字形位置和换行由布局保证
            }, afterLayer
              ? h('div', {
                style: {
                  display: 'grid',
                  gridTemplateColumns: '1fr',
                  alignItems: 'start',
                },
              }, [
                h('span', { key: 'base', style: { gridArea: '1 / 1' } }, body),
                afterLayer,
              ])
              : body),
            (() => {
              const showRoma = !!line.romanized && (romaMode === 'all' || (romaMode === 'cur' && isCur));
              const showTrans = !!line.translated && (transMode === 'all' || (transMode === 'cur' && isCur));
              if (!showRoma && !showTrans) return null;
              return h('div', {
                style: {
                  position: 'absolute',
                  left: '0',
                  right: '0',
                  top: '100%',
                  marginTop: '5px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                },
              }, [
                showRoma
                  ? h('div', {
                    key: 'roma',
                    style: {
                      fontSize: Math.round(rowFs * romaK) + 'px',
                      color: inkSoft(),
                      opacity: (romaA * (isCur ? 1 : 0.76)).toFixed(3),
                      lineHeight: '1.35',
                    },
                  }, line.romanized)
                  : null,
                showTrans
                  ? h('div', {
                    key: 'trans',
                    style: {
                      fontSize: Math.round(rowFs * transK) + 'px',
                      color: inkSoft(),
                      opacity: (transA * (isCur ? 1 : 0.76)).toFixed(3),
                      lineHeight: '1.35',
                    },
                  }, line.translated)
                  : null,
              ]);
            })(),
            ]),
            ]),
          ]));
        }

        // —— 间奏：三个点 / 一条呼吸线（二选一，不是叠加） ——
        // 挂在下一句里面必定和它的译文抢同一条带子（译文就是挂在行盒外面的），
        // 所以挪出来当兄弟节点：位置取排版算出的「影子行」位置，
        // 下一句已经被避让推排推开，这条空档里除了它什么都没有。
        //
        // 但它**不进 rows**，落进 gapEl 单独挂到变换链外（见下面 return 那里）：
        // rows 会被「自动摆动 → 相机 → 透视」一路搬，线跟着一起转，
        // 就是"调一下 xyz 线就歪"。线是"安静地等"，它不该参与 3D ——
        // 这里只让它吃图层偏移（左让封面栏、X/Y 整块偏移）这类刚性平移，
        // 转动、摆动、透视一律不跟，所以它稳在窗口正中的水平线上。
        if (interlude != null && gapVisible && posMap.has(GAP_KEY) && posMap.has(interlude)) {
          const gy = posMap.get(GAP_KEY);
          // 两个开关都开着时以线为准：线自己就是进度，再压三颗珠子
          // 看着像线上的污渍（line_variants.png 里 D 那一格）。
          // 用户的原话是"要么三个点、要么一条线"，所以这里做互斥而不是叠加
          const lineOn = interStyle() === 'line';
          const dotsOn = interStyle() === 'dots';
          const dot = Math.max(2, Math.round(baseFs * interludeSizeK));
          // —— 呼吸线 ——
          // 线长按歌词可用宽度算；粗在"静态线粗"上再叠一点低频，整条随低频上下浮。
          // 起伏幅度拉到 0 就是一条平直的刻度线，进度改由亮度表达（见下面 fill）。
          // 低频取的是侧边光条那套包络（beamEnergy/beamPunch），不另起一份 ——
          // 两处各测一遍会出现"线在跳、侧光没动"的不一致
          const lineLen = Math.max(20, Math.min(90, Number(cfg.value.interludeLineLen) || 62));
          const lineThick = Math.max(1, Math.min(6, Number(cfg.value.interludeLineThick) || 2));
          const lineAmp = Math.max(0, Math.min(16, Number(cfg.value.interludeLineAmp) || 0));
          const lowE = Math.max(0, Math.min(1, beamEnergy.value * 0.62 + beamPunch.value * 0.38));
          const lineBob = lineAmp * (0.3 * Math.sin((Date.now() % 2600) / 2600 * Math.PI * 2) + 0.9 * lowE);
          const lineH = lineThick + lineAmp * 0.45 * lowE;
          // 进度：整段间奏均分，0 = 刚唱完，1 = 下一句要进来（外层已算好，直接用）
          const prog = interProg;
          // 收尾时整体提一点亮：最后 10% 是"马上进来"的信号
          const ready = interReady;
          // 呼吸只作为底色，幅度压到很小 —— 它负责"活着"，不负责"计数"
          const ph = (Date.now() % 1800) / 1800;
          gapEl = h('div', {
            key: 'gapRow',
            // 给调试/测试用的把手：这一层不在 3D 链里，量它的位置就能验"线歪没歪"
            'data-gap': 'interlude',
            'aria-hidden': 'true',
            style: {
              position: 'absolute',
              left: '6px',
              right: '6px',
              top: fixed ? (((gy / slotCount) * 100).toFixed(3) + '%') : '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: alignMode === 'left' && !lineOn ? 'flex-start' : 'center',
              // 和文字行一样留出对齐用的内边距：行是 left:6px + padding 0 6px，
              // 这里跟上同样的 6px，左对齐时三个点才和字头对齐。
              // 开了收线之后一律居中：线是居中的，点在左、线在中会看着像两件东西
              ...(alignMode === 'left' && !lineOn ? { paddingLeft: '6px' } : {}),
              // 位置和文字行走同一套：固定槽位是 top 百分比，连续模式是 translateY
              transform: fixed
                ? 'translateY(-50%)'
                : 'translateY(calc(-50% + ' + gy.toFixed(1) + 'px))',
              // 和行同一套过渡：空档是「撑开」而不是「跳出来」，
              // 下一句滑开的那 440ms 里进度正好淡进来
              transition: rowTransition(0, 0, scrollOffset.value !== 0),
              animation: 'gapRowIn .42s ease both',
              pointerEvents: 'none',
            },
          }, [
            lineOn ? h('div', {
              key: 'gapLine',
              'aria-hidden': 'true',
              style: {
                position: 'absolute',
                left: '50%',
                top: '50%',
                // 线长跟着收拢一起长出来：从 40% 拉到全长，像是被「收」出来的一条边
                width: (lineLen * (0.4 + 0.6 * collapseK)).toFixed(1) + '%',
                height: Math.max(1, lineH).toFixed(1) + 'px',
                transform: 'translate(-50%, calc(-50% + ' + lineBob.toFixed(1) + 'px))',
                borderRadius: '999px',
                // 收线走到 10% 才开始显形：一开始那几帧还是「整块词幕」的样子，
                // 一条线提前亮起来会先跟译文撞在一起
                opacity: (0.95 * Math.max(0, collapseK - 0.1)).toFixed(3),
                pointerEvents: 'none',
              },
            }, [
              // 底轨：整条线的"还剩多远"。压得很暗，只在有低频时抬一点
              h('div', {
                key: 'track',
                style: {
                  position: 'absolute', left: '0', right: '0', top: '0', bottom: '0',
                  borderRadius: '999px',
                  background: withAlpha(inkSoft(), (0.16 + 0.07 * lowE).toFixed(3)),
                  // 幅度为 0 的平直线不给光晕，否则一条直线看着"发毛"
                  boxShadow: lineAmp > 0
                    ? '0 0 ' + Math.round(3 + 12 * lowE) + 'px ' + withAlpha(inkSoft(), (0.08 + 0.22 * lowE).toFixed(3))
                    : 'none',
                },
              }),
              // 走过的一段：从头到尾越走越亮，末端就是"现在唱到这"。
              // 这样进度不用再拿三个点去数 —— 亮的长度本身就是进度，
              // 最后 10% 再叠一层提亮，等于"下一页马上进来"
              h('div', {
                key: 'fill',
                style: {
                  position: 'absolute', left: '0', top: '0', bottom: '0',
                  width: (Math.max(0, Math.min(1, prog)) * 100).toFixed(2) + '%',
                  borderRadius: '999px',
                  background: 'linear-gradient(90deg, ' +
                    withAlpha(ink(), '0.28') + ', ' +
                    withAlpha(ink(), (0.70 + 0.25 * ready).toFixed(2)) + ')',
                  boxShadow: '0 0 ' + Math.round(4 + 10 * lowE + 8 * ready) + 'px ' +
                    withAlpha(inkSoft(), (0.3 + 0.25 * lowE).toFixed(2)),
                },
              }),
            ]) : null,
            dotsOn ? [0, 1, 2].map(k => {
            // 第 k 个点在 pos 走过 k 之后开始亮，一个格子的宽度做软边，
            // 免得点是"啪"地跳亮；唱到第三个点时前两个保持全亮
            const pos = prog * 3;
            const t = Math.max(0, Math.min(1, pos - k));
            const lit = t * t * (3 - 2 * t);
            const breathe = 0.5 + 0.5 * Math.sin((ph - k * 0.17) * Math.PI * 2);
            const op = (0.15 + 0.7 * lit) * (0.9 + 0.1 * breathe) + 0.1 * ready;
            return h('span', {
              key: 'd' + k,
              style: {
                display: 'block',
                width: dot + 'px',
                height: dot + 'px',
                marginRight: k < 2 ? Math.max(4, Math.round(dot * 0.85)) + 'px' : '0',
                borderRadius: '50%',
                background: inkSoft(),
                // 亮封面上「灰点」会被吃掉，给一层同色微光把它托起来；
                // 微光跟着点亮程度走，没亮的点不该发光
                boxShadow: '0 0 ' + Math.round(dot * (1.2 + 0.8 * lit)) + 'px ' +
                  withAlpha(inkSoft(), (0.15 + 0.4 * lit).toFixed(2)),
                // 亮的点略微探出去一点，像被点着的那一格
                transform: 'scale(' + (1 + 0.18 * lit).toFixed(3) + ')',
                opacity: Math.min(1, op).toFixed(3),
              },
            });
            }) : null,
          ]);
        }

        // 幅度上限从 ±12° 放到 ±30°：12° 在 900 宽的窗里几乎看不出「转」，
        // 30° 才明显是「整块被转过去」。要更收敛就把滑块拉小。
        const d3Sway = d3AutoK > 0
          ? Math.sin((nowMs.value / d3AutoMs) * Math.PI * 2) * 30 * d3AutoK
          : 0;
        // 点头（俯仰摆动）单独给幅度，和左右扭的相位错开，看起来才不像绕单轴摆的纸片
        const d3Pitch = d3AutoK > 0 && d3NodK > 0
          ? Math.sin((nowMs.value / d3AutoMs) * Math.PI * 2 * 0.63 + 1.1) * 15 * d3AutoK * d3NodK
          : 0;
        const body = d3AutoK > 0
          ? h('div', {
            style: {
              position: 'absolute',
              left: '0',
              right: '0',
              top: '0',
              bottom: '0',
              transformOrigin: '50% 50%',
              // 保留 3D：不写这一条，行上的 rotateY 会被压进这一层的平面里，
              // 3D 扭转就退化成横向的 cos 压缩（看着只是字变窄，没有近大远小）
              transformStyle: 'preserve-3d',
              transform: 'rotateY(' + d3Sway.toFixed(2) + 'deg) rotateX(' + d3Pitch.toFixed(2) + 'deg)',
              willChange: 'transform',
            },
          }, rows)
          : rows;

        // —— 换行脉冲的四个量 ——
        // 全部由一个包络 pK 缩放：pK 归零时四个值都为 0，整条链不产生任何影响。
        // 侧摆乘了方向：往下换行往一边荡、往回换行往另一边，才像"甩"而不是"抖"。
        const pK = pulseK();
        const pScl = 1 + (pK * pulseRng(cfg.value.pulseScale, 1.5, 0, 8)) / 100;
        const pBlur = pK * pulseRng(cfg.value.pulseBlur, 2, 0, 8);
        const pZ = pK * pulseRng(cfg.value.pulseZ, 40, -120, 160);
        const pSway = pK * pulseRng(cfg.value.pulseSway, 20, -80, 80) * pulse.dir;
        // 侧摆顺带一点点 rotateY：纯平移看着是"整块被人推了一下"，
        // 带一点转角才像沿着圆弧荡出去（透视会把它放大成真的有弧度）。
        const pYaw = pSway * 0.08;
        const pulseTf = pK > 0.002
          ? 'translate3d(' + pSway.toFixed(1) + 'px,0,' + pZ.toFixed(1) + 'px)'
            + ' scale(' + pScl.toFixed(4) + ')'
            + (Math.abs(pYaw) > 0.01 ? ' rotateY(' + pYaw.toFixed(2) + 'deg)' : '')
          : '';
        // 脉冲层只在开着的时候才加：它是结构变化，加/减会让整块重建，
        // 放在配置里（只在改设置时变）就不会在播放中把过渡打断。
        const pulseLayerOn = cfg.value.pulseOn === true;
        // 相机层：挂在透视之内，转的是整个场景（每行的 z 都跟着变，近端放大、远端缩进去）。
        // 这和「X/Y 基准」是两件事：基准让每行绕自己的中心转，厚度各管各的；
        // 相机让整块绕一个公共圆心转，整叠卡的层次被拉开。视角归零时不加这一层。
        const camBody = Math.abs(d3CamYaw) > 0.05 || Math.abs(d3CamPitch) > 0.05
          ? h('div', {
            style: {
              position: 'absolute',
              left: '0',
              right: '0',
              top: '0',
              bottom: '0',
              transformOrigin: '50% 50%',
              transformStyle: 'preserve-3d',
              transform: 'rotateY(' + d3CamYaw.toFixed(2) + 'deg) rotateX(' +
                d3CamPitch.toFixed(2) + 'deg)',
            },
          }, body)
          : body;

        return h('div', {
          style: {
            position: 'relative',
            flex: '1 1 auto',
            minHeight: '0',
            // 歌词让到右半边。裁剪框和文字范围必须分开：
            // 外框（就是这一层，负责 overflow:hidden）铺满整个窗口，
            // 裁剪发生在窗口边缘；真正的右移放在内层（见下面 marginLeft）。
            // 之前把 marginLeft 加在外框上，裁剪框跟着搬走 —— 扇形/3D 转出去的那截
            // 就顶在歌词栏的左边界上被齐齐切掉，看着就是「左边少了一截字」。
            overflow: 'hidden',
            // 速度模糊：换行那一下整块糊一下，恢复时正好落位 —— 快速换行时最有效
            ...(pBlur > 0.02 ? { filter: 'blur(' + pBlur.toFixed(2) + 'px)' } : {}),
            opacity: idleCover.value || trackFading.value ? '0' : '1',
            transition: trackFading.value ? 'opacity .17s ease' : 'opacity .42s ease',
            pointerEvents: idleCover.value ? 'none' : 'auto',
            // 上下渐隐：边缘行淡出，而不是半透明状态下突然消失。
            // 固定行槽时首尾两行就贴在边缘，12% 的渐隐会把它们吃掉，所以只留 3%
            // 渐隐留在外框上（不跟着偏移走），否则歌词一挪，渐隐带就跑到窗口外面去了
            maskImage: String(cfg.value.layoutMode || 'continuous') === 'fixed'
              ? 'linear-gradient(180deg, rgba(0,0,0,.35) 0%, #000 5%, #000 95%, rgba(0,0,0,.35) 100%)'
              : 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 12%, #000 88%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage: String(cfg.value.layoutMode || 'continuous') === 'fixed'
              ? 'linear-gradient(180deg, rgba(0,0,0,.35) 0%, #000 5%, #000 95%, rgba(0,0,0,.35) 100%)'
              : 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 12%, #000 88%, rgba(0,0,0,0) 100%)',
          },
        }, [
          // 外框只管「裁剪 + 渐隐」，内层才管「透视 + 偏移」。
          // 为什么要分两层：overflow:hidden 的裁剪框是跟着元素一起被 transform 搬走的。
          // 上一版把 translate 直接写在外框上，偏移的时候裁剪框也跟着走 ——
          // 被切掉的那截（Y 轴转弯后左边放大的半个字）永远还在框外，
          // 所以"往右推了还是看不见"。现在裁剪框钉死在窗口上，内层搬走就能把那截挪回来。
          h('div', {
            style: {
              position: 'absolute',
              left: '0',
              right: '0',
              top: '0',
              bottom: '0',
              // 歌词让到右半边：行是 left/right 绝对定位的，padding 推不动它们
              // （绝对定位的包含块是 padding box），只能把「内容层」整体右移。
              // 放在这一层而不是外框，是因为外框那个 overflow:hidden 是裁剪框 ——
              // 裁剪框留在窗口上，扇形/3D 转到左边去的那截才有地方待。
              ...(coverCol ? { marginLeft: coverCol + 'px' } : {}),
              // 整块左右 / 上下偏移：平移**这一整层**，不是逐行平移。
              // 层挪动是在透视之外做的，整幅画面刚性搬走，字的投影尺寸一个像素都不变；
              // 逐行平移会被透视重新采样（实测偏 120px、Y 轴 35° 时字宽从 236 缩到 210），
              // 看着就是"往左挪的同时还往前扑了"——那正是更早那版挪 transform-origin 的老毛病。
              ...(d3On && (Math.abs(d3OX) > 0.5 || Math.abs(d3OY) > 0.5)
                ? { transform: 'translate3d(' + d3OX.toFixed(1) + 'px,' + d3OY.toFixed(1) + 'px,0)' }
                : {}),
              // 透视必须挂在这一层（行的父级），行上的 rotateX / rotateY
              // 才会被渲染成「近大远小」；不需要 3D 时完全不加，
              // 避免给普通模式引入额外的层合成开销。
              // 脉冲的「推进」靠 translateZ，没有透视就完全看不出来，
              // 所以只开了脉冲也要把透视挂上（纯平移时行没有 z 变化，不会影响原样）。
              ...(fanTiltK > 0 || d3On
                || (cfg.value.pulseOn === true && Math.abs(pulseRng(cfg.value.pulseZ, 40, -120, 160)) > 0.5)
                ? { perspective: perspPx + 'px' } : {}),
            },
          }, [
            // 相机层与脉冲层的关系：脉冲在外、相机在内 ——
            // 脉冲是"整块被推一下"，相机是"整块绕一个公共圆心转"，
            // 先转再推，推的方向才跟着画面走。脉冲关着时这一层不加，
            // 结构保持和以前一模一样。
            pulseLayerOn
              ? h('div', {
                style: {
                  position: 'absolute',
                  left: '0',
                  right: '0',
                  top: '0',
                  bottom: '0',
                  // 必须在透视之内（它是偏移层的子级），translateZ 才会被投影成"往前推"；
                  // preserve-3d 让行自己的 3D 继续吃到同一条透视，不然会被压平在这一层。
                  transformOrigin: '50% 50%',
                  transformStyle: 'preserve-3d',
                  // willChange 常驻：只在脉冲期间加会在每帧来回切，
                  // 反而让合成层反复重建（那正是我们想避免的抖动来源）。
                  willChange: 'transform',
                  ...(pulseTf ? { transform: pulseTf } : {}),
                },
              }, [camBody])
              : camBody,
            // 间奏那一层放在这些之外：它是这一层的直接子级，只吃到
            // 「左让封面栏 + X/Y 整块偏移」这两条平移，再往里的脉冲、相机、
            // 自动摆动、透视都不经过它 —— 所以调 3D 的任何一项，线都不会跟着歪。
            // 它仍然是裁剪框（外框 overflow:hidden + 上下渐隐）的子级，边缘照样会淡掉
            gapEl,
          ]),
        ]);
      };

      // 主界面专辑图：左半边一个圆形封面，播放时缓慢自转
      const coverStageBlock = () => {
        // 关掉之后 coverKeep 还要让它多挂 700ms，把「飞回去」播完才卸载
        if (cfg.value.coverStage !== true && coverKeep.value !== true) return null;
        const url = coverUrlOf();
        if (!url) return null;
        // 用纯几何的列宽：飞回途中开关已经关了，圆还得留在原来那个位置起飞
        const colPx = coverColPxRaw();
        if (!colPx) return null;
        const dia = coverDiaPx();
        const pb2 = playback();
        const spinning = cfg.value.coverStageSpin !== false;
        const spinMs = Math.max(6000, Math.min(60000, Number(cfg.value.coverStageSpinMs) || 24000));
        // 玻璃边环的线宽：跟直径成比例，64px 的圆上不至于糊成 2px
        const rimPx = Math.max(1, Math.round((dia / 160) * 2) / 2);
        return h('div', {
          style: {
            position: 'absolute',
            left: '0',
            top: '0',
            bottom: '0',
            width: colPx + 'px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: '1',
            // 暂停超时切到「封面屏」时，左边这个圆和绕它的圆环一起淡出：
            // 那一屏本身就是一张大封面，旁边再留一个转着的小圆是重复的。
            // 用 opacity 而不是卸载 —— 卸载会打断「飞回标题栏」那段 WAAPI，
            // 恢复播放时还得重建一遍 DOM。
            opacity: idleCover.value ? '0' : '1',
            transition: 'opacity .42s ease',
          },
        }, [
          // 外层：只承接「从标题栏飞过来」的那一下（WAAPI 改它的 transform）。
          // 旋转必须放在内层，两个动画共用一个 transform 会互相覆盖。
          //
          // 下面这几个覆盖层（高光 / 边环 / 收边）都必须是 bigCoverEl 的**子元素**：
          // 挂在 bigCoverEl 自己身上用 inset box-shadow 的话，
          // 内阴影画在背景之上、子元素之下，会被封面整个盖住 —— 一直是隐形的。
          h('div', {
            ref: bigCoverEl,
            style: {
              position: 'relative',
              width: dia + 'px',
              height: dia + 'px',
              borderRadius: '50%',
              overflow: 'hidden',
              // 只留「落地」的那点暗影。原来那圈 1px 白描边并进下面的双层收边里了：
              // 白封面上一道白线等于没有，压边得靠暗线。
              boxShadow: '0 18px 52px rgba(0,0,0,.52)',
            },
          }, [
            h('div', {
              style: {
                position: 'absolute',
                left: '0',
                top: '0',
                right: '0',
                bottom: '0',
                backgroundImage: 'url("' + url + '")',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                // 暂停时 play-state 一停就定在当前角度，再播从那里接着转，不会跳回 0°
                ...(spinning
                  ? {
                    animation: 'coverSpin ' + spinMs + 'ms linear infinite',
                    animationPlayState: pb2 && pb2.isPlaying ? 'running' : 'paused',
                    willChange: 'transform',
                  }
                  : {}),
              },
            }),
            // 轻高光：左上一点反光、右下一点回光，给「球」的意思。
            // 不做成会转的东西 —— 光源固定，转起来反而像封面在晃。
            h('div', {
              style: {
                position: 'absolute',
                left: '0',
                top: '0',
                right: '0',
                bottom: '0',
                borderRadius: '50%',
                pointerEvents: 'none',
                background:
                  'radial-gradient(60% 50% at 27% 12%, rgba(255,255,255,.20), rgba(255,255,255,.03) 46%, rgba(255,255,255,0) 66%),'
                  + 'radial-gradient(110% 110% at 80% 94%, rgba(255,255,255,.09), rgba(255,255,255,0) 40%)',
              },
            }),
            // 玻璃边环：上左亮、下右暗的一圈，比均匀描边立体。
            // 用 conic-gradient 画满整层，再用 radial mask 只留最外 rimPx 那一环。
            h('div', {
              style: {
                position: 'absolute',
                left: '0',
                top: '0',
                right: '0',
                bottom: '0',
                borderRadius: '50%',
                pointerEvents: 'none',
                background:
                  'conic-gradient(from 316deg, rgba(255,255,255,.78), rgba(255,255,255,.10) 21%,'
                  + ' rgba(255,255,255,.02) 47%, rgba(255,255,255,.34) 73%, rgba(255,255,255,.78))',
                WebkitMaskImage:
                  'radial-gradient(farthest-side, rgba(0,0,0,0) calc(100% - ' + (rimPx + 0.1) + 'px),'
                  + ' #000 calc(100% - ' + rimPx + 'px))',
                maskImage:
                  'radial-gradient(farthest-side, rgba(0,0,0,0) calc(100% - ' + (rimPx + 0.1) + 'px),'
                  + ' #000 calc(100% - ' + rimPx + 'px))',
              },
            }),
            // 双层收边：贴边 1px 压暗（亮封面也能从背景里切出来），
            // 再往里 1px 提亮（装出一点玻璃厚度）。两个 inset 叠在一起，
            // 先写的画在上面，所以暗线在内、亮线在它外侧一圈。
            h('div', {
              style: {
                position: 'absolute',
                left: '0',
                top: '0',
                right: '0',
                bottom: '0',
                borderRadius: '50%',
                pointerEvents: 'none',
                boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.32), inset 0 0 0 2px rgba(255,255,255,.10)',
              },
            }),
          ]),
          // 圆环频谱画在圆**之上**：画在下面的话，圆的落地投影会盖住每根柱子
          // 的根部，近处一层灰，整个环看着是发闷的
          ringSpectrumBlock(),
        ]);
      };

      // 圆环频谱：绕着主界面那个圆排一圈柱子，柱长 = 该角度上的频段能量。
      // 一圈走完 0 → 1：低频从正下方起笔顺时针推进，正上方是最高频，
      // 回到正下方跟起点接上 —— 每个频段只占一段弧，整圈是连续的一张频谱。
      // 头尾在正下方碰面，那里最长（低频）和最短（高频）直接贴着，用几根柱子
      // 把两端往中间折一下，硬接会留下一道断口；接缝也特意放在正下方，
      // 那儿有圆的落地投影挡着，是整圈最不显眼的位置。
      const ringSpectrumBlock = () => {
        const c = cfg.value;
        if (String(c.spectrumStyle) !== 'ring') return null;
        // 圆没在显示（功能关着 / 没封面）就没地方画
        if (!coverStageOn()) return null;
        const dia = coverDiaPx();
        if (!dia) return null;
        const colPx = coverColPxRaw();
        // 能往外长多少：列内左右、窗口上下各留一点，再跟「频谱高度」取小
        const roomX = Math.max(0, (colPx - dia) / 2 - 4);
        const roomY = Math.max(0, (size.value.h - dia) / 2 - 16);
        const want = Math.round((size.value.h * (Number(c.spectrumHeight) || 12)) / 100);
        const maxLen = Math.max(6, Math.min(want, roomX, roomY, 160));
        const barW = Math.max(1, Math.min(10, Number(c.barWidth) || 2));
        const gapPx = Math.max(1, Math.min(20, Number(c.barGap) || 5));
        // 从圆边上 1px 起笔：正好压到边上的话会把那道收边切成虚线
        const r0 = dia / 2 + 1;
        const S = Math.round(dia + (maxLen + 8) * 2);
        const cx = S / 2;
        // 根数由周长定
        let count = Math.round((Math.PI * 2 * (r0 + maxLen / 2)) / (barW + gapPx));
        count = Math.max(24, Math.min(360, count));
        const srcN = Math.max(1, bars.value.length);
        const sample = u => {
          if (srcN <= 1) return bars.value[0] || 0;
          const pos = u * (srcN - 1);
          const i0 = Math.floor(pos);
          const i1 = Math.min(srcN - 1, i0 + 1);
          const f = pos - i0;
          return (bars.value[i0] || 0) * (1 - f) + (bars.value[i1] || 0) * f;
        };
        // 配色跟底部柱形共用同一套字段，不另立一套：
        //  - 单色：柱形是「从下到上」一条渐变（根部 accent 半透明 → 柱顶偏白），
        //    圆环换成沿半径的径向渐变 —— 根部贴着圆、半透明，往外一路提亮
        //  - 按频率渐变：柱形是横向一条 linearGradient，圆环没有角度渐变可用，
        //    只能按角度分段近似。12 段配 138 根柱子看不出台阶
        const rainbow = c.spectrumColorMode === 'rainbow';
        const specLow = c.specLowColor || '#ff5f4d';
        const specMid = c.specMidColor || '#ffc14d';
        const specHigh = c.specHighColor || '#43e0c0';
        // 和波形 layerColor 同一套插值（低→中→高），彩虹下的颜色才是连续的
        const colorAt = t => (t <= 0.5
          ? mixColor(specLow, specMid, t * 2)
          : mixColor(specMid, specHigh, (t - 0.5) * 2));
        const segN = rainbow ? 12 : 1;
        // 接缝的折中高度：两端各取一半，过渡段由它回到真实值。
        // 两端直接硬接的话，最长的一根和最短的一根贴在一起，那道口子很扎眼
        const seamV = (sample(0) + sample(1)) / 2;
        const blendN = Math.max(2, Math.round(count * 0.045));
        // 一条 path 装下整圈：stroke 会沿每个 M…L 子路径各画一根，
        // 比 count 个 <line> 少一个数量级的节点（底部柱形逐柱建节点时就是这样把帧拖垮的）
        const segs = new Array(segN).fill('');
        for (let i = 0; i < count; i += 1) {
          const u = (i + 0.5) / count;                    // 0 = 低频，1 = 高频
          let v = sample(u);
          const d = Math.min(i, count - 1 - i) + 0.5;     // 离接缝几根
          if (d < blendN) {
            const t = d / blendN;
            v = seamV + (v - seamV) * (t * t * (3 - 2 * t));
          }
          v = Math.max(0, Math.min(1, v));
          const len = Math.max(1.5, v * maxLen);
          const ang = Math.PI / 2 + u * Math.PI * 2;      // 正下方起笔，顺时针
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          const r2 = r0 + len;
          segs[Math.min(segN - 1, Math.floor(u * segN))] +=
            'M' + (cx + cos * r0).toFixed(1) + ',' + (cx + sin * r0).toFixed(1) +
            'L' + (cx + cos * r2).toFixed(1) + ',' + (cx + sin * r2).toFixed(1);
        }
        const ink = accent();
        const rMax = r0 + maxLen;
        return h('svg', {
          key: 'ringSpec',
          viewBox: '0 0 ' + S + ' ' + S,
          width: S,
          height: S,
          style: {
            position: 'absolute',
            left: '50%',
            top: '50%',
            marginLeft: (-S / 2) + 'px',
            marginTop: (-S / 2) + 'px',
            pointerEvents: 'none',
            overflow: 'visible',
          },
        }, [
          h('defs', { key: 'ringDefs' }, [
            // 径向渐变从圆心起算，而 r0 前面那段什么都没有：用一个同色停靠点
            // 把 0 → r0 压平，否则那段插值会在边缘前留下一条脏色环
            // 起点透明度给 0.7 而不是柱形的 0.5：柱形是实心矩形、有面积托着，
            // 圆环是 2px 的细线，同样透明度会整圈发灰
            h('radialGradient', {
              id: 'stageRingBar',
              gradientUnits: 'userSpaceOnUse',
              cx: String(cx),
              cy: String(cx),
              r: String(rMax),
            }, [
              h('stop', { offset: '0', 'stop-color': ink, 'stop-opacity': '0.7' }),
              h('stop', { offset: (r0 / rMax).toFixed(4), 'stop-color': ink, 'stop-opacity': '0.7' }),
              h('stop', { offset: '1', 'stop-color': mixWhite(ink, 0.5), 'stop-opacity': '1' }),
            ]),
          ]),
          ...segs.map((d, si) => (d
            ? h('path', {
              key: 'ringSeg' + si,
              d,
              fill: 'none',
              // 彩虹下每段取自己区间中点的颜色；单色下整圈共用那条径向渐变
              stroke: rainbow ? colorAt((si + 0.5) / segN) : 'url(#stageRingBar)',
              'stroke-width': barW,
              'stroke-linecap': 'butt',
            })
            : null)),
        ]);
      };

      // 底部频谱：柱形 / 波浪
      const spectrumBlock = () => {
        const c = cfg.value;
        const mh = Math.max(0, Math.min(260, Math.round((size.value.h * (c.spectrumHeight || 12)) / 100)));
        // 圆环那一路不占底部这条：它绕着左边的圆画，见 ringSpectrumBlock
        if (c.spectrumStyle === 'off' || c.spectrumStyle === 'ring' || mh <= 10) return null;

        const W = Math.round(size.value.w);
        const useBars = c.spectrumStyle === 'bars';
        const layerCount = Math.max(1, Math.min(LAYERS.length, Number(c.layers) || LAYERS.length));
        const activeLayers = LAYERS.slice(0, layerCount);
        // 1/3 层已对调回来：低频回到最高最虚（画在最底），高频回到最低最实（压在最前）
        const paintQueue = activeLayers.map((layer, li) => ({ layer, li }));
        // 柱宽固定 + 间距固定 → 数量由宽度决定：越细柱子越多
        const barW = Math.max(1, Math.min(10, Number(c.barWidth) || 2));
        const gapPx = Math.max(1, Math.min(20, Number(c.barGap) || 5));
        const count = Math.max(12, Math.min(400, Math.floor(W / (barW + gapPx))));
        const slot = W / count;
        const srcN = Math.max(1, bars.value.length);
        const sampleBar = i => {
          if (srcN <= 1) return bars.value[0] || 0;
          const pos = (i / Math.max(1, count - 1)) * (srcN - 1);
          const i0 = Math.floor(pos);
          const i1 = Math.min(srcN - 1, i0 + 1);
          const f = pos - i0;
          return (bars.value[i0] || 0) * (1 - f) + (bars.value[i1] || 0) * f;
        };

        const samplePeak = i => {
          const pk = barPeaks.value;
          if (!pk.length) return 0;
          if (pk.length <= 1) return pk[0] || 0;
          const pos = (i / Math.max(1, count - 1)) * (pk.length - 1);
          const i0 = Math.floor(pos);
          const i1 = Math.min(pk.length - 1, i0 + 1);
          const f = pos - i0;
          return (pk[i0] || 0) * (1 - f) + (pk[i1] || 0) * f;
        };

        const rainbow = c.spectrumColorMode === 'rainbow';
        // 横向色相渐变：低频偏暖，高频偏冷
        // 彩虹两端色由用户设定，中间自动过渡
        const specLow = cfg.value.specLowColor || '#ff5f4d';
        const specMid = cfg.value.specMidColor || '#ffc14d';
        const specHigh = cfg.value.specHighColor || '#43e0c0';
        // 波浪：按层索引在低/中/高三色间取色（2 层时退化为低→高）
        const layerColor = li => {
          const span = Math.max(1, LAYERS.length - 1);
          const t = li / span;
          if (t <= 0.5) return mixColor(specLow, specMid, t * 2);
          return mixColor(specMid, specHigh, (t - 0.5) * 2);
        };
        const rainbowDef = id =>
          h('linearGradient', {
            id,
            gradientUnits: 'userSpaceOnUse',
            x1: '0',
            y1: '0',
            x2: W,
            y2: '0',
          }, [
            h('stop', { offset: '0', 'stop-color': specLow }),
            h('stop', { offset: '0.5', 'stop-color': specMid }),
            h('stop', { offset: '1', 'stop-color': specHigh }),
          ]);

        // —— 柱形合成单条 path ——
        // 原来每根柱子一个 <rect>，倒影还会把整串再建一遍：1080p 全宽有 274 根,
        // 加峰值帽再乘 2，单帧能到 1300 多个节点 —— 实测占了整棵树 80% 的开销。
        // 合成一条 path 之后整块只剩 2 个节点（柱子 + 峰值帽），几何完全等价。
        // 只在柱子细的时候合成：柱宽 ≥5px 时 rx 圆角肉眼可见，那时柱子数也少
        // （W/(5+gap) 通常不到 300），继续用 <rect> 反而更保真。
        const flat = useBars && barW < 5;
        // path 串只算一次，倒影和主图共用（vnode 不能共用，字符串可以）
        let barD = '';
        let peakD = '';
        if (flat) {
          const bwS = barW.toFixed(1);
          const bwN = (-barW).toFixed(1);
          const segs = [];
          const pkSegs = [];
          for (let i = 0; i < count; i += 1) {
            const x = (i * slot + (slot - barW) / 2).toFixed(1);
            const v = Math.max(0, Math.min(1, sampleBar(i)));
            const bh = Math.max(1.5, v * (mh - 3));
            // 先取整再算高：分别 toFixed 会让 y 和 h 各自舍入，底边对不齐 mh，
            // 屏幕上就是一条随帧闪的接缝
            const yTop = Math.round((mh - bh) * 10) / 10;
            const hh = Math.round((mh - yTop) * 10) / 10;
            segs.push('M' + x + ',' + yTop.toFixed(1) +
              'h' + bwS + 'v' + hh.toFixed(1) + 'h' + bwN + 'Z');
            if (cfg.value.peakCap) {
              const pk = Math.max(0, Math.min(1, samplePeak(i)));
              if (pk >= 0.03) {
                const y = Math.max(0, Math.round((mh - pk * (mh - 3) - 2) * 10) / 10);
                pkSegs.push('M' + x + ',' + y.toFixed(1) + 'h' + bwS + 'v1.5h' + bwN + 'Z');
              }
            }
          }
          barD = segs.join('');
          peakD = pkSegs.join('');
        }
        const barFill = rainbow ? 'url(#stageBarX)' : 'url(#stageBar)';
        // vnode 必须每次新建：同一棵树上两个位置共用一个 vnode 实例，
        // patch 时 el 会被前一处占掉，倒影那层就会错位或直接不显示。
        const barNodes = () => (flat
          ? [h('path', { key: 'barsPath', d: barD, fill: barFill })]
          : Array.from({ length: count }, (_, i) => {
            const v = Math.max(0, Math.min(1, sampleBar(i)));
            const bh = Math.max(1.5, v * (mh - 3));
            return h('rect', {
              key: 'b' + i,
              x: (i * slot + (slot - barW) / 2).toFixed(1),
              y: (mh - bh).toFixed(1),
              width: barW.toFixed(1),
              height: bh.toFixed(1),
              rx: Math.min(2, barW / 3).toFixed(1),
              fill: barFill,
            });
          }));
        // 峰值帽：柱顶一条细白线，缓慢下落。合成后逐柱透明度没了，
        // 但「下落」本来主要是位置在动，统一给 0.62 看不出差别。
        const peakNodes = () => {
          if (!cfg.value.peakCap) return [];
          if (flat) {
            return peakD
              ? [h('path', { key: 'peaksPath', d: peakD, fill: '#ffffff', opacity: '0.62' })]
              : [];
          }
          return [h('g', { key: 'peaks' }, Array.from({ length: count }, (_, i) => {
            const pk = Math.max(0, Math.min(1, samplePeak(i)));
            if (pk < 0.03) return null;
            const y = Math.max(0, mh - pk * (mh - 3) - 2);
            return h('rect', {
              key: 'p' + i,
              x: (i * slot + (slot - barW) / 2).toFixed(1),
              y: y.toFixed(1),
              width: barW.toFixed(1),
              height: '1.5',
              fill: '#ffffff',
              opacity: String(Math.min(0.9, 0.3 + pk * 0.6).toFixed(2)),
              rx: '0.75',
            });
          }))];
        };

        const buildChildren = () => (useBars
          ? [
            h('defs', null, [
              h('linearGradient', { id: 'stageBar', x1: '0', y1: '0', x2: '0', y2: '1' }, [
                h('stop', { offset: '0', 'stop-color': mixWhite(accent(), 0.62), 'stop-opacity': '1' }),
                h('stop', { offset: '1', 'stop-color': accent(), 'stop-opacity': '0.5' }),
              ]),
              rainbow ? rainbowDef('stageBarX') : null,
            ]),
            ...barNodes(),
            ...peakNodes(),
          ]
          : [
            h('defs', null, [
              h('linearGradient', { id: 'stageWaveFront', x1: '0', y1: '0', x2: '0', y2: '1' }, [
                h('stop', { offset: '0', 'stop-color': accent(), 'stop-opacity': '0.98' }),
                h('stop', { offset: '1', 'stop-color': accent(), 'stop-opacity': '0.42' }),
              ]),
            ]),
            ...paintQueue.map((item, qi) => h('path', {
              key: 'wave' + item.li,
              d: wavePath(waves.value[item.li], W, mh, item.layer.base, item.layer.amp),
              fill: rainbow
                ? layerColor(item.li)
                : (qi === paintQueue.length - 1 ? 'url(#stageWaveFront)' : accent()),
              style: {
                opacity: item.layer.opacity,
                filter: item.layer.blur === '0' ? 'none' : 'blur(' + item.layer.blur + ')',
              },
            })),
          ]);

        // 倒影：把频谱沿"桌面"镜像一层翻到上方，低透明度 + 双向遮罩
        // 用两个 mask 求交集：横向两端淡出（EDGE_FADE）+ 纵向越远越淡
        const mirrorOn = c.specMirror === true;
        const mirrorK = Math.max(0, Math.min(100, Number(c.specMirrorAmt) || 0)) / 100;
        const vFade = 'linear-gradient(to top, rgba(0,0,0,.9) 0%, rgba(0,0,0,.42) 42%, rgba(0,0,0,0) 94%)';

        return h('div', {
          style: {
            position: 'relative',
            height: mh + 'px',
            // 暂停屏保时底部频谱一起淡出：暂停之后不会再有新帧，柱子会僵在
            // 最后一帧上，跟「封面屏」摆在一起像是没画完。高度照留，布局不跳
            opacity: idleCover.value ? '0' : '1',
            transition: 'opacity .42s ease',
          },
        }, [
          mirrorOn && mirrorK > 0
            ? h('div', {
              key: 'specReflect',
              style: {
                position: 'absolute',
                left: '0',
                right: '0',
                bottom: mh + 'px',
                height: mh + 'px',
                overflow: 'hidden',
                opacity: String((mirrorK * 0.55).toFixed(3)),
                pointerEvents: 'none',
                maskImage: EDGE_FADE + ', ' + vFade,
                WebkitMaskImage: EDGE_FADE + ', ' + vFade,
                maskComposite: 'intersect',
                WebkitMaskComposite: 'source-in',
              },
            }, [
              h('svg', {
                width: '100%',
                height: mh,
                viewBox: '0 0 ' + W + ' ' + mh,
                preserveAspectRatio: 'none',
                style: { display: 'block' },
              }, [
                h('g', { transform: 'translate(0,' + mh + ') scale(1,-1)' }, buildChildren()),
              ]),
            ])
            : null,
          h('div', {
            key: 'specMain',
            style: {
              position: 'absolute',
              left: '0',
              right: '0',
              bottom: '0',
              height: mh + 'px',
              overflow: 'hidden',
              maskImage: EDGE_FADE,
              WebkitMaskImage: EDGE_FADE,
            },
          }, [
            h('svg', {
              width: '100%',
              height: mh,
              viewBox: '0 0 ' + W + ' ' + mh,
              preserveAspectRatio: 'none',
              style: { display: 'block', position: 'absolute', left: '0', bottom: '0' },
            }, buildChildren()),
          ]),
        ]);
      };

      // 侧边刻度：把高频层挪到左右两侧，竖排向内延伸（数量/长度/粗细可调）
      // 极细噪点层：大面积低透明度渐变在 8bit 下必然出现色阶断层（一圈一圈），
      // 叠一层静态噪点做抖动，把断层的边界打碎。
      const grainLayer = opacity => {
        const W = Math.max(1, Math.round(size.value.w));
        const H = Math.max(1, Math.round(size.value.h));
        return h('svg', {
          key: 'grain',
          viewBox: '0 0 ' + W + ' ' + H,
          preserveAspectRatio: 'none',
          style: {
            position: 'absolute',
            left: '0',
            top: '0',
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: String(bgZ('grain')),
            opacity: String(opacity),
            // 单独提层：噪点是静态的，提到合成层后只栅格化一次，
            // 不会跟着每帧频谱重绘而反复重算 filter
            willChange: 'transform',
            transform: 'translateZ(0)',
          },
        }, [
          h('filter', {
            id: 'lsGrain',
            filterUnits: 'userSpaceOnUse',
            x: '0',
            y: '0',
            width: String(W),
            height: String(H),
          }, [
            h('feTurbulence', {
              type: 'fractalNoise',
              baseFrequency: '0.62',
              numOctaves: '2',
              stitchTiles: 'stitch',
            }),
            h('feColorMatrix', { type: 'saturate', values: '0' }),
          ]),
          h('rect', {
            x: '0',
            y: '0',
            width: String(W),
            height: String(H),
            filter: 'url(#lsGrain)',
          }),
        ]);
      };

      // 极光：一团大而软的色斑。低频推尺度、高频推位置，整体只做很慢的游动
      // 只改 transform（位移/缩放），不改 left/top/size —— 渐变不用重新栅格化
      const auroraBlob = idx => {
        const bands = glowBands.value;
        const c = cfg.value;
        const lv = Math.max(0, Math.min(1, bands[0] || 0));
        const mv = Math.max(0, Math.min(1, bands[1] || 0));
        const hv = Math.max(0, Math.min(1, bands[2] || 0));
        const t = Date.now() / 1000;
        const ph = idx * 2.1;
        const color = idx === 0
          ? (c.specLowColor || '#ff5f4d')
          : idx === 1
            ? (c.specMidColor || '#ffc14d')
            : (c.specHighColor || '#43e0c0');
        const drive = idx === 0 ? lv : idx === 1 ? mv : hv;
        const drift = idx === 0 ? hv : idx === 1 ? lv : mv;
        const W = 78;
        const H = 58;
        // 位移先按窗口百分比算，再折成元素自身百分比
        const dx = (Math.sin(t * 0.32 + ph) * (15 + drift * 22) + (idx - 1) * 24) / (W / 100);
        const dy = (Math.cos(t * 0.26 + ph * 1.4) * (6 + hv * 8) - drive * 11) / (H / 100);
        const scale = 0.84 + drive * 0.5;
        return h('div', {
          key: 'aur' + idx,
          style: {
            position: 'absolute',
            left: '50%',
            top: '74%',
            width: W + '%',
            height: H + '%',
            transform: 'translate(-50%,-50%) translate(' + dx.toFixed(2) + '%,' + dy.toFixed(2) + '%) scale(' + scale.toFixed(3) + ')',
            // closest-side：椭圆正好内切元素，四边都衰减到 0，不会露出元素矩形
            backgroundImage: 'radial-gradient(closest-side at 50% 50%,' +
              withAlpha(color, 0.46) + ' 0%,' +
              withAlpha(color, 0.27) + ' 30%,' +
              withAlpha(color, 0.11) + ' 56%,' +
              withAlpha(color, 0.02) + ' 82%, rgba(0,0,0,0) 100%)',
            pointerEvents: 'none',
            zIndex: String(bgZ('glow')),
            willChange: 'transform',
            filter: 'blur(14px)',
          },
        });
      };

      // 双色对撞：左侧低频色、右侧高频色，随能量从两边往中间漫延，鼓点往里推
      const collideGlow = strength => {
        const c = cfg.value;
        const lv = Math.max(0, Math.min(1, beamEnergy.value));
        const hit = Math.max(0, Math.min(1, beamPunch.value));
        const push = 6 + lv * 24 + hit * 13;
        const scale = 1 + hit * 0.18;
        const W = 118;
        const layer = (side, color) => {
          // 元素左边贴 0，宽度 118% → 中心在 59%；目标中心由 push 决定
          const cx = side === 'left' ? push - 22 : 100 - push + 22;
          const tx = ((cx - W / 2) / W) * 100;
          return h('div', {
            key: 'col-' + side,
            style: {
              position: 'absolute',
              left: '0',
              top: '54%',
              width: W + '%',
              height: (W * 1.3) + '%',
              transform: 'translate(' + tx.toFixed(2) + '%,-50%) scale(' + scale.toFixed(3) + ')',
              backgroundImage: 'radial-gradient(closest-side at 50% 50%,' +
                withAlpha(color, (0.34 + hit * 0.18).toFixed(3)) + ' 0%,' +
                withAlpha(color, 0.2) + ' 30%,' +
                withAlpha(color, 0.08) + ' 58%,' +
                withAlpha(color, 0.015) + ' 82%, rgba(0,0,0,0) 100%)',
              pointerEvents: 'none',
              zIndex: String(bgZ('glow')),
              willChange: 'transform',
              filter: 'blur(16px)',
            },
          });
        };
        return h('div', {
          key: 'collide',
          style: {
            position: 'absolute',
            left: '0',
            right: '0',
            top: '0',
            bottom: '0',
            opacity: strength.toFixed(3),
            pointerEvents: 'none',
            zIndex: String(bgZ('glow')),
          },
        }, [
          layer('left', c.specLowColor || '#ff5f4d'),
          layer('right', c.specHighColor || '#43e0c0'),
        ]);
      };

      const sideStrip = side => {
        const vals = waves.value[2] || [];
        const count = Math.max(8, Math.min(64, Number(cfg.value.tickCount) || 26));
        const maxLen = Math.max(6, Math.min(64, Number(cfg.value.tickLen) || 26));
        const thick = Math.max(1, Math.min(12, Number(cfg.value.barWidth) || 2));
        const W2 = maxLen + 8;
        const H2 = Math.max(1, Math.round(size.value.h));
        const step = H2 / count;
        const sample = i => {
          if (vals.length <= 1) return vals[0] || 0;
          const pos = (i / Math.max(1, count - 1)) * (vals.length - 1);
          const i0 = Math.floor(pos);
          const i1 = Math.min(vals.length - 1, i0 + 1);
          const f = pos - i0;
          return (vals[i0] || 0) * (1 - f) + (vals[i1] || 0) * f;
        };
        const ticks = [];
        for (let i = 0; i < count; i++) {
          const v = Math.max(0, Math.min(1, sample(i)));
          const len = Math.max(1.5, v * maxLen);
          ticks.push(h('rect', {
            key: 's' + i,
            x: (side === 'left' ? 4 : W2 - 4 - len).toFixed(1),
            y: (i * step + step * 0.18).toFixed(1),
            width: len.toFixed(1),
            height: Math.min(thick, step * 0.68).toFixed(1),
            rx: '1',
            fill: sideInk(),
            opacity: (0.16 + v * 0.84).toFixed(2),
          }));
        }
        return h('svg', {
          key: 'side-' + side,
          width: W2,
          height: '100%',
          viewBox: '0 0 ' + W2 + ' ' + H2,
          preserveAspectRatio: 'none',
          style: {
            position: 'absolute',
            top: '0',
            [side]: '0',
            width: W2 + 'px',
            height: '100%',
            pointerEvents: 'none',
          },
        }, ticks);
      };

      // 侧边：贴边发光，radial-gradient 从边缘向内衰减
      // 左右两侧用同一个函数、同一套坐标：右侧靠 transform 镜像，
      // 避免 right:0 与绝对定位 containing block 在不同层级下算歪。
      const sideBeam = side => {
        const c = cfg.value;
        const bw = Math.max(1, Math.min(12, Number(c.sideWidth) || 3));
        const baseLen = Math.max(60, Math.min(600, Number(c.sideLength) || 200));
        const glow = Math.max(0, Math.min(40, Number(c.sideGlow) || 0));
        const H = Math.max(1, size.value.h);
        const W = Math.max(1, size.value.w);
        const lv = Math.max(0, Math.min(1, beamEnergy.value));
        const hit = Math.max(0, Math.min(1, beamPunch.value));
        // 自定义颜色时不叠加色相滚动，否则"选好的颜色"会一直转走
        // 只有"跟随频谱色"才做色相滚动；选了封面色/自定义就保持原色
        const hue = sideModeCfg() === 'spec' ? hueValue.value : 0;
        const mirror = side !== 'left';
        // 本侧所有颜色统一从 sideBase 出发，只做色相偏移
        const base = sideBase();
        const hc = (alpha, lift) => hueShift(base, hue, alpha, lift);

        const lum = Math.min(1, 0.3 + lv * 0.5 + hit * 0.45);
        const grow = Math.min(1, Math.max(lv, hit * 1.1));
        const spanH = Math.min(H, baseLen + (H - baseLen) * grow);
        const top = (H - spanH) / 2;
        const rise = 1 + hit * 0.7;

        const coreW = Math.max(1, Math.round(bw * rise));
        const midW = Math.max(2, Math.round(bw * 3 * rise));
        // 光晕范围放大：基础 4 倍线宽 + 辉光参数的 3 倍
        const auraW = Math.max(14, Math.round(bw * 4 + glow * 3 * (0.6 + lv * 0.3 + hit * 0.7)));
        const leftX = mirror ? Math.max(0, Math.round(W - auraW)) : 0;

        // 一层光：圆心贴边，横向衰减快、纵向衰减慢
        const layer = (w, alpha, lift, key) =>
          h('div', {
            key,
            style: {
              position: 'absolute',
              left: '0',
              top: top.toFixed(1) + 'px',
              width: w + 'px',
              height: spanH.toFixed(1) + 'px',
              backgroundImage: 'radial-gradient(ellipse 100% 50% at 0% 50%,' +
                hc(Math.min(1, alpha), lift) + ' 0%,' +
                hc(Math.min(1, alpha * 0.55), Math.max(0, lift - 0.04)) + ' 30%,' +
                hc(Math.min(1, alpha * 0.16), Math.max(0, lift - 0.1)) + ' 66%,' +
                'rgba(0,0,0,0) 100%)',
            },
          });

        return h('div', {
          key: 'beam-' + side,
          style: {
            position: 'absolute',
            top: '0',
            left: leftX + 'px',
            width: auraW + 'px',
            height: '100%',
            pointerEvents: 'none',
            transform: mirror ? 'scaleX(-1)' : 'none',
          },
        }, [
          layer(auraW, (0.24 + lv * 0.1 + hit * 0.22) * lum, 0.06, 'aura'),
          layer(midW, (0.55 + lv * 0.12 + hit * 0.22) * lum, 0.24, 'mid'),
          layer(coreW, 0.95 * lum, 0.44, 'core'),
          hit > 0.02
            ? h('div', {
              key: 'flash',
              style: {
                position: 'absolute',
                left: '0',
                top: '0',
                width: auraW + 'px',
                height: '100%',
                backgroundImage: 'radial-gradient(ellipse 100% 50% at 0% 50%,' +
                  hc(0.38 * hit, 0.34) + ' 0%,' +
                  hc(0.12 * hit, 0.2) + ' 44%,' +
                  'rgba(0,0,0,0) 86%)',
              },
            })
            : null,
        ]);
      };

      const renderInner = () => {
        const c = cfg.value;
        const pb = playback();
        const ratio = progressRatio();
        const coverSrc = (pb && pb.coverUrl) || '';
        // 每首歌换封面时采一次色（内部按 URL 去重）
        if (coverSrc) sampleCoverColor(coverSrc);
        const showCover = !!c.bgCover && !!coverSrc;
        const coverBlur = Math.max(0, Math.min(40, Number(c.bgCoverBlur) || 0));
        const coverDim = Math.max(0, Math.min(90, Number(c.bgCoverDim) || 0));
        const metaFs = Math.max(8, Math.min(22, Number(c.metaSize) || 12));
        // 封面随窗口缩放：宽取 34%、高取 42%，取较小值并限制上下限
        // 背景图呼吸：幅度比文字大一些，才看得出整块在起伏
        const bgBreathAmp = c.breath && c.breathBg
          ? (Math.max(0, Math.min(40, Number(c.breathAmt) || 0)) / 1000) * 1.8
          : 0;
        const bgBreathScale = 1 + (beamEnergy.value * 0.55 + beamPunch.value * 0.45) * bgBreathAmp;
        const cornerSize = Math.max(28, Math.min(96, Number(c.cornerCoverSize) || 46));
        const glowStyle = String(c.glowStyle || 'field');
        const glowStrength = Math.max(0, Math.min(100, Number(c.bgGlowStrength) || 0)) / 100;
        // 副歌时背景光整体再亮 22%
        const chorusK = 1 + (c.chorusFx === false ? 0 : chorusLevel.value * 0.22);
        const cornerCoverOn = !!c.cornerCover && !!coverSrc;
        const coverSize = Math.round(Math.max(90, Math.min(320,
          Math.min(size.value.w * 0.34, size.value.h * 0.42))));

        return h('div', {
          ref: rootEl,
          onMouseenter: () => { pointerInside.value = true; },
          onMouseleave: () => {
            pointerInside.value = false;
            hoverIdx.value = -1;
          },
          onWheel: event => {
            const dir = event.deltaY > 0 ? 1 : -1;
            // 只记意图，不写 ref —— 见 scrollOffset 上面那段注释
            wheelPending += dir;
            wheelBusy = Date.now();
            if (scrollTimer) clearTimeout(scrollTimer);
            // 6 秒没再滚就回到当前行（原来 3 秒，翻到远处还没看完就弹回去了）
            scrollTimer = setTimeout(() => { wheelPending = 0; scrollOffset.value = 0; }, 6000);
          },
          style: {
            position: 'relative',
            height: '100%',
            boxSizing: 'border-box',
            ...(bootProgress.value < 1
              ? (() => {
                const be = 1 - Math.pow(1 - bootProgress.value, 3);
                return {
                  opacity: (0.01 + 0.99 * be).toFixed(3),
                  transform: 'scale(' + (0.982 + 0.018 * be).toFixed(4) + ')',
                  transformOrigin: 'center center',
                };
              })()
              : { opacity: '1' }),
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '20px ' + (c.sideBars && c.sideMode !== 'beam' ? 46 : 26) + 'px 16px',
            borderRadius: '18px',
            background: 'rgba(0,0,0,' + Math.max(0, Math.min(100, Number(c.bgOpacity) || 0)) / 100 + ')',
            color: ink(),
            fontFamily: fontStack(),
            overflow: 'hidden',
            userSelect: 'none',
            cursor: 'default',
          },
        }, [
          // —— 背景叠层容器 ——
          // isolation 出独立层叠上下文：里面各层的 z 只在组内比较，不会跟
          // 歌词(z1)、控制条(z1~6) 打架，所以「排序」只影响这几层彼此的先后。
          h('div', {
            key: 'bgstack',
            style: {
              position: 'absolute',
              left: '0',
              top: '0',
              right: '0',
              bottom: '0',
              pointerEvents: 'none',
              zIndex: '0',
              isolation: 'isolate',
            },
          }, [
          // 背景专辑封面：外扩 10px 再模糊，避免模糊后边缘透出底色
          showCover
            ? h('div', {
              key: 'bgcover',
              style: {
                position: 'absolute',
                left: '-10px',
                top: '-10px',
                right: '-10px',
                bottom: '-10px',
                backgroundImage: 'url("' + coverSrc + '")',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                filter: coverBlur > 0 ? 'blur(' + coverBlur + 'px)' : 'none',
                transform: 'scale(' + bgBreathScale.toFixed(4) + ')',
                transformOrigin: 'center center',
                willChange: bgBreathAmp > 0 ? 'transform' : 'auto',
                opacity: String(layerK('cover')),
                zIndex: String(bgZ('cover')),
              },
            })
            : null,
          showCover
            ? h('div', {
              key: 'bgdim',
              style: {
                position: 'absolute',
                left: '0',
                top: '0',
                right: '0',
                bottom: '0',
                background: 'rgba(0,0,0,' + (coverDim / 100).toFixed(2) + ')',
                opacity: String(layerK('cover')),
                zIndex: String(bgZ('cover') + 1),
              },
            })
            : null,
          // 点击涟漪：固定在点击的窗口坐标上，不随歌词滚动
          clickFx.value
            ? (() => {
              const p = Math.min(1, (Date.now() - clickFx.value.at) / 460);
              const ease = 1 - Math.pow(1 - p, 2);
              const size = 26 + 210 * ease;
              return h('div', {
                style: {
                  position: 'absolute',
                  left: (clickFx.value.x - size / 2).toFixed(1) + 'px',
                  top: (clickFx.value.y - size / 2).toFixed(1) + 'px',
                  width: size.toFixed(1) + 'px',
                  height: size.toFixed(1) + 'px',
                  borderRadius: '50%',
                  background: withAlpha(accent(), (0.3 * (1 - p)).toFixed(3)),
                  pointerEvents: 'none',
                  // 涟漪是交互反馈，永远压在背景各层之上（容器里最高，仍低于歌词）
                  zIndex: '99',
                },
              });
            })()
            : null,
          // 频谱光晕：三种表现形式
          // field  投影 —— 频谱形状直接投到背景（canvas 画的光墙）
          // aurora 极光 —— 三团大而软的色斑缓慢游动，低频推尺度、高频推位置
          // collide 对撞 —— 左侧低频色、右侧高频色从两边向中间漫延，鼓点往里推
          c.bgGlow && glowStyle === 'field'
            ? h('div', {
              key: 'glowamb',
              style: {
                position: 'absolute',
                left: '0',
                right: '0',
                top: '0',
                bottom: '0',
                backgroundImage: (() => {
                  const a = v => withAlpha(glowColor.value, v);
                  return 'radial-gradient(ellipse 150% 86% at 50% 106%,' +
                    a(0.17) + ' 0%,' + a(0.11) + ' 32%,' + a(0.05) + ' 58%, rgba(0,0,0,0) 84%)';
                })(),
                opacity: (glowStrength * (0.45 + 0.55 * glowLevel.value) * chorusK * layerK('glow')).toFixed(3),
                pointerEvents: 'none',
                zIndex: String(bgZ('glow')),
              },
            })
            : null,
          c.bgGlow && glowStyle === 'field'
            ? h('div', {
              key: 'glowfield',
              ref: el => {
                glowHost = el || null;
                if (el && glowCanvas && glowCanvas.parentNode !== el) el.appendChild(glowCanvas);
              },
              style: {
                position: 'absolute',
                left: '0',
                right: '0',
                bottom: '0',
                height: Math.round(Math.max(180, Math.min(1100, size.value.h * 0.8))) + 'px',
                opacity: (glowStrength * 0.8 * chorusK * layerK('glow')).toFixed(3),
                pointerEvents: 'none',
                zIndex: String(bgZ('glow')),
                // 越往上越淡：光从频谱里升起来，而不是一条硬边
                maskImage: 'linear-gradient(to top,rgba(0,0,0,1) 0%,rgba(0,0,0,.88) 42%,rgba(0,0,0,.5) 70%,rgba(0,0,0,0) 100%)',
                WebkitMaskImage: 'linear-gradient(to top,rgba(0,0,0,1) 0%,rgba(0,0,0,.88) 42%,rgba(0,0,0,.5) 70%,rgba(0,0,0,0) 100%)',
                transform: 'translateZ(0)',
              },
            })
            : null,
          c.bgGlow && glowStyle === 'aurora'
            ? h('div', {
              key: 'aurorawrap',
              style: {
                position: 'absolute',
                left: '0',
                right: '0',
                top: '0',
                bottom: '0',
                opacity: (glowStrength * 0.95 * chorusK * layerK('glow')).toFixed(3),
                pointerEvents: 'none',
                zIndex: String(bgZ('glow')),
              },
            }, [auroraBlob(0), auroraBlob(1), auroraBlob(2)])
            : null,
          c.bgGlow && glowStyle === 'collide' ? collideGlow(glowStrength * chorusK * layerK('glow')) : null,
          c.sideBars
            ? h('div', {
              key: 'sidelayer',
              style: {
                position: 'absolute',
                left: '0',
                top: '0',
                right: '0',
                bottom: '0',
                pointerEvents: 'none',
                opacity: String(layerK('side')),
                zIndex: String(bgZ('side')),
              },
            }, [
              c.sideMode !== 'beam' ? sideStrip('left') : sideBeam('left'),
              c.sideMode !== 'beam' ? sideStrip('right') : sideBeam('right'),
            ])
            : null,
          // 抖动层压在光效之上、文字之下
          (c.bgGlow || c.sideBars) && c.grain !== false
            ? grainLayer(
              Math.max(0, Math.min(100, Number(c.grainAmount) || 0)) / 100 * 0.11 * layerK('grain')
            )
            : null,
          ]),
          h('div', {
            style: {
              // 标题行可关：关掉后歌词用满整个窗口高度（display: none 不占位）
              display: c.metaShow === false ? 'none' : 'flex',
              justifyContent: 'space-between',
              alignItems: cornerCoverOn ? 'center' : 'baseline',
              gap: '12px',
              fontSize: metaFs + 'px',
              fontWeight: '500',
              color: ink(),
              opacity: '.86',
              textShadow: '0 1px 6px rgba(0,0,0,.55)',
              lineHeight: '1.35',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
            },
          }, [
            h('div', {
              style: {
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                minWidth: '0',
                flex: '1 1 auto',
              },
            }, [
              cornerCoverOn
                ? h('div', {
                  // 飞入动画的起点就是这张小图
                  ref: cornerCoverEl,
                  style: {
                    flex: '0 0 auto',
                    width: cornerSize + 'px',
                    height: cornerSize + 'px',
                    borderRadius: Math.round(cornerSize * 0.18) + 'px',
                    backgroundImage: 'url("' + coverSrc + '")',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    boxShadow: '0 3px 12px rgba(0,0,0,.45)',
                    border: '1px solid rgba(255,255,255,.14)',
                    // 主界面已经有圆了，这张就别再露一个（下面那个圆会替代它）。
                    // 只改 opacity、不摘元素：盒子还在流里，坐标任何时候都量得到，
                    // 飞入的起点、飞回的终点都靠它；淡出也才有得淡。
                    // 负 margin 只推后面的兄弟节点，不动自己的盒子 ——
                    // 所以标题能顺滑地收回来，而 rect 一直是准的。
                    opacity: cornerMasked.value ? '0' : '1',
                    marginRight: cornerMasked.value ? -(cornerSize + 10) + 'px' : '0px',
                    // 消失那一下带过渡（淡出 + 标题收回来）；
                    // 现身那一下不要过渡 —— 它是飞回的落点，圆在同一帧卸载，
                    // 这里再淡 260ms 就会出现「圆没了、图还没出来」的空档。
                    // 淡出只给 150ms：起飞第一帧的圆就压在它上面，画面里等于
                    // 「小图变成了圆」，淡得慢反而像标题栏那张赖着不走。
                    transition: cornerMasked.value
                      ? 'opacity .15s ease, margin-right .26s ease'
                      : 'none',
                    pointerEvents: cornerMasked.value ? 'none' : 'auto',
                  },
                })
                : null,
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } },
                pb ? (pb.title || '') + (pb.artist ? ' · ' + pb.artist : '') : 'EchoMusic'),
            ]),
            h('span', {
              style: {
                flex: '0 0 auto',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                opacity: '.78',
              },
            }, [
              h('span', {
                style: {
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: pb && pb.isPlaying ? lyricInk() : 'rgba(255,255,255,.4)',
                  boxShadow: pb && pb.isPlaying ? '0 0 7px ' + lyricInk() : 'none',
                },
              }),
              h('span', null, pb && pb.isPlaying ? '播放中' : '暂停'),
            ]),
          ]),

          coverStageBlock(),

          lyricBlock(),

          h('div', { style: { display: 'flex', flexDirection: 'column', gap: '5px' } }, [
            spectrumBlock(),
            c.progress
              ? (() => {
                const dragging = dragRatio.value !== null;
                const hovering = hoverRatio.value !== null && !dragging;
                const active = dragging || hovering || progressHover.value;
                // 实心条只反映真实进度（拖动时才跟手）
                const fillRatio = dragging ? dragRatio.value : ratio;
                // 圆点/气泡跟着鼠标，但不改变实心条
                const markerRatio = dragging ? dragRatio.value : hovering ? hoverRatio.value : null;
                const fillPct = (fillRatio * 100).toFixed(2) + '%';
                const markerPct = markerRatio === null ? fillPct : (markerRatio * 100).toFixed(2) + '%';
                const pctNum = (markerRatio === null ? fillRatio : markerRatio) * 100;
                const barH = active ? 4 : 2;
                const durSec = Number((pb && pb.duration) || 0);
                const secAt = (markerRatio === null ? fillRatio : markerRatio) * durSec;
                const hoverLine = active ? lineAtTime(secAt) : null;
                // 鼠标位置与真实进度之间的虚条
                const ghost = hovering && Math.abs(hoverRatio.value - ratio) > 0.003
                  ? {
                    from: Math.min(ratio, hoverRatio.value),
                    to: Math.max(ratio, hoverRatio.value),
                  }
                  : null;
                // 靠边时气泡不居中，避免被窗口裁掉
                const edgeLeft = pctNum < 16;
                const edgeRight = pctNum > 84;
                return h('div', {
                  onMousedown: startProgressDrag,
                  onPointerdown: stopEvt,
                  onMouseenter: event => {
                    progressHover.value = true;
                    const rect = event.currentTarget.getBoundingClientRect();
                    hoverRatio.value = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
                  },
                  onMousemove: event => {
                    // 拖动中不让 hover 覆盖拖拽位置
                    if (dragRatio.value !== null) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    hoverRatio.value = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
                  },
                  onMouseleave: () => {
                    progressHover.value = false;
                    hoverRatio.value = null;
                  },
                  style: {
                    position: 'relative',
                    height: '14px',
                    margin: '-6px 0',
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                  },
                }, [
                  // 预览卡片：时间 + 该处歌词 + 翻译
                  active && durSec > 0
                    ? h('div', {
                      style: {
                        position: 'absolute',
                        bottom: '100%',
                        marginBottom: '7px',
                        left: edgeRight ? 'auto' : edgeLeft ? '0' : markerPct,
                        right: edgeRight ? '0' : 'auto',
                        transform: edgeLeft || edgeRight ? 'none' : 'translateX(-50%)',
                        minWidth: '120px',
                        maxWidth: '78%',
                        padding: '7px 13px',
                        borderRadius: '10px',
                        background: 'rgba(18,18,20,.88)',
                        boxShadow: '0 4px 16px rgba(0,0,0,.45)',
                        color: '#fff',
                        textAlign: 'center',
                        pointerEvents: 'none',
                        fontVariantNumeric: 'tabular-nums',
                      },
                    }, [
                      h('div', {
                        style: { fontSize: '10px', opacity: '.62', lineHeight: '1.5' },
                      }, fmt(secAt) + ' / ' + fmt(durSec)),
                      hoverLine && hoverLine.text
                        ? h('div', {
                          style: {
                            marginTop: '2px',
                            fontSize: '13px',
                            lineHeight: '1.4',
                            whiteSpace: 'normal',
                          },
                        }, hoverLine.text)
                        : null,
                      hoverLine && hoverLine.translated
                        ? h('div', {
                          style: {
                            marginTop: '1px',
                            fontSize: '11px',
                            opacity: '.68',
                            lineHeight: '1.4',
                            whiteSpace: 'normal',
                          },
                        }, hoverLine.translated)
                        : null,
                    ])
                    : null,
                  h('div', {
                    style: {
                      position: 'relative',
                      width: '100%',
                      height: barH + 'px',
                      borderRadius: (barH / 2) + 'px',
                      background: isDark() ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.14)',
                      overflow: 'hidden',
                      transition: 'height .15s ease',
                    },
                  }, [
                    // 虚条：从真实进度指向鼠标位置，只是预览，不影响播放
                    ghost
                      ? h('div', {
                        style: {
                          position: 'absolute',
                          left: (ghost.from * 100).toFixed(2) + '%',
                          width: ((ghost.to - ghost.from) * 100).toFixed(2) + '%',
                          height: '100%',
                          background: withAlpha(accent(), 0.34),
                          pointerEvents: 'none',
                        },
                      })
                      : null,
                    h('div', {
                      style: {
                        position: 'relative',
                        width: fillPct,
                        height: '100%',
                        background: active ? mixWhite(accent(), 0.2) : accent(),
                        borderRadius: (barH / 2) + 'px',
                        transition: 'background .15s ease',
                      },
                    }),
                  ]),
                  // 圆点：hover 也在，拖动时更大
                  markerRatio !== null
                    ? h('div', {
                      style: {
                        position: 'absolute',
                        left: markerPct,
                        top: '50%',
                        width: (dragging ? 11 : 9) + 'px',
                        height: (dragging ? 11 : 9) + 'px',
                        marginLeft: (dragging ? -5.5 : -4.5) + 'px',
                        marginTop: (dragging ? -5.5 : -4.5) + 'px',
                        borderRadius: '50%',
                        background: '#fff',
                        boxShadow: '0 0 8px ' + accent() + ', 0 1px 3px rgba(0,0,0,.5)',
                        pointerEvents: 'none',
                        transition: 'width .12s ease, height .12s ease',
                      },
                    })
                    : null,
                ]);
              })()
              : null,
            c.progress
              ? h('div', {
                style: {
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: metaFs + 'px',
                  color: inkSoft(),
                  textShadow: '0 1px 4px rgba(0,0,0,.5)',
                  opacity: '.7',
                fontVariantNumeric: 'tabular-nums',
              },
            }, [
              h('span', null, fmt(estMs() / 1000)),
              h('span', null, fmt(pb && pb.duration)),
            ])
              : null,
          ]),

          // 编辑窗口：顶部拖拽条 + 右下缩放手柄
          c.windowEdit
            ? h('div', {
              ref: topBarEl,
              style: {
                position: 'absolute',
                left: '0',
                right: '0',
                top: '0',
                height: '34px',
                zIndex: '6',
                cursor: 'move',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'linear-gradient(180deg, rgba(255,255,255,.12) 0%, rgba(255,255,255,0) 100%)',
              },
            }, [
              h('div', {
                style: {
                  width: '46px',
                  height: '4px',
                  borderRadius: '2px',
                  background: 'rgba(255,255,255,.5)',
                },
              }),
            ])
            : null,
          c.windowEdit
            ? h('div', {
              ref: resizeEl,
              style: {
                position: 'absolute',
                right: '0',
                bottom: '0',
                width: '22px',
                height: '22px',
                zIndex: '6',
                cursor: 'nwse-resize',
                background:
                  'linear-gradient(135deg, rgba(255,255,255,0) 50%, rgba(255,255,255,.45) 50%, rgba(255,255,255,.45) 62%, rgba(255,255,255,0) 62%)',
              },
            })
            : null,

          // 编辑模式的十字辅助线：对齐控制条中心，方便定位
          c.ctrlEdit && c.ctrlShow
            ? h('div', {
              style: {
                position: 'absolute',
                left: '0',
                right: '0',
                top: (Number(c.ctrlY) || 50) + '%',
                height: '1px',
                background: 'repeating-linear-gradient(90deg, rgba(255,255,255,.42) 0 7px, rgba(255,255,255,0) 7px 14px)',
                zIndex: '1',
                pointerEvents: 'none',
              },
            })
            : null,
          c.ctrlEdit && c.ctrlShow
            ? h('div', {
              style: {
                position: 'absolute',
                top: '0',
                bottom: '0',
                left: (Number(c.ctrlX) || 50) + '%',
                width: '1px',
                background: 'repeating-linear-gradient(180deg, rgba(255,255,255,.42) 0 7px, rgba(255,255,255,0) 7px 14px)',
                zIndex: '1',
                pointerEvents: 'none',
              },
            })
            : null,
          c.ctrlEdit && c.ctrlShow
            ? h('div', {
              style: {
                position: 'absolute',
                left: (Number(c.ctrlX) || 50) + '%',
                top: (Number(c.ctrlY) || 50) + '%',
                width: '9px',
                height: '9px',
                marginLeft: '-4px',
                marginTop: '-4px',
                borderRadius: '50%',
                border: '1px solid rgba(255,255,255,.85)',
                boxShadow: '0 0 6px rgba(0,0,0,.5)',
                zIndex: '1',
                pointerEvents: 'none',
              },
            })
            : null,

          // 窗口固定十字线：中心永远是 50% / 50%，用来对照控制条是否居中
          c.ctrlEdit && c.ctrlShow
            ? h('div', {
              style: {
                position: 'absolute',
                left: '0',
                right: '0',
                top: '50%',
                height: '1px',
                background: 'rgba(255,64,64,.85)',
                zIndex: '1',
                pointerEvents: 'none',
              },
            })
            : null,
          c.ctrlEdit && c.ctrlShow
            ? h('div', {
              style: {
                position: 'absolute',
                top: '0',
                bottom: '0',
                left: '50%',
                width: '1px',
                background: 'rgba(255,64,64,.85)',
                zIndex: '1',
                pointerEvents: 'none',
              },
            })
            : null,
          c.ctrlEdit && c.ctrlShow
            ? h('div', {
              style: {
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: '13px',
                height: '13px',
                marginLeft: '-7px',
                marginTop: '-7px',
                border: '1px solid rgba(255,64,64,.9)',
                borderRadius: '2px',
                zIndex: '1',
                pointerEvents: 'none',
              },
            })
            : null,

          // 暂停屏保：封面 + 歌名，点击恢复播放
          idleCover.value && coverSrc
            ? h('div', {
              onClick: event => {
                event.stopPropagation();
                try { ctx.nowPlaying.command('togglePlayback'); } catch (error) {}
              },
              onPointerdown: stopEvt,
              onMousedown: stopEvt,
              style: {
                position: 'absolute',
                left: '0',
                right: '0',
                top: '0',
                bottom: (c.progress ? 52 : 16) + 'px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: Math.round(coverSize * 0.11) + 'px',
                zIndex: '1',
                cursor: 'pointer',
              },
            }, [
              h('div', {
                style: {
                  position: 'relative',
                  width: coverSize + 'px',
                  height: coverSize + 'px',
                  borderRadius: Math.round(coverSize * 0.08) + 'px',
                  backgroundImage: 'url("' + coverSrc + '")',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  boxShadow: '0 16px 48px rgba(0,0,0,.55)',
                  border: '1px solid rgba(255,255,255,.12)',
                },
              }),
              h('div', {
                style: {
                  maxWidth: '82%',
                  textAlign: 'center',
                  color: ink(),
                  textShadow: '0 2px 12px rgba(0,0,0,.6)',
                },
              }, [
                h('div', {
                  style: {
                    fontSize: Math.round(Math.max(14, Math.min(30, coverSize * 0.11))) + 'px',
                    fontWeight: '600',
                    lineHeight: '1.35',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  },
                }, (pb && pb.title) || ''),
                pb && pb.artist
                  ? h('div', {
                    style: {
                      marginTop: '4px',
                      fontSize: Math.round(Math.max(11, Math.min(21, coverSize * 0.082))) + 'px',
                      opacity: '.66',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    },
                  }, pb.artist)
                  : null,
              ]),
            ])
            : null,

          // 播放控制：位置/透明度/显隐都可在设置里调
          c.ctrlShow
            ? h('div', {
              style: {
                position: 'absolute',
                left: (Number(c.ctrlX) || 50) + '%',
                top: (Number(c.ctrlY) || 93) + '%',
                transform: 'translate(-50%, -50%) scale(' + (Math.max(60, Math.min(200, Number(c.ctrlScale) || 100)) / 100) + ')',
                transformOrigin: 'center center',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '8px',
                zIndex: '2',
                opacity: pointerInside.value
                  ? '1'
                  : String(Math.max(0, Math.min(100, Number(c.ctrlIdleOpacity) || 0)) / 100),
                transition: 'opacity .22s ease',
                outline: c.ctrlEdit ? '1px dashed rgba(255,255,255,.55)' : 'none',
                outlineOffset: '5px',
                borderRadius: '999px',
                padding: c.ctrlEdit ? '4px' : '0',
              },
            }, [
            scrollOffset.value !== 0
              ? h('button', {
                type: 'button',
                onClick: event => {
                  event.stopPropagation();
                  scrollOffset.value = 0;
                  wheelPending = 0;
                  if (scrollTimer) clearTimeout(scrollTimer);
                },
                onPointerdown: stopEvt,
                onMousedown: stopEvt,
                style: {
                  // 绝对定位在左侧，出现/消失不改变容器宽度，控制条不会偏移
                  position: 'absolute',
                  right: '100%',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  marginRight: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 11px',
                  borderRadius: '999px',
                  border: '1px solid rgba(255,255,255,.22)',
                  background: 'rgba(0,0,0,.42)',
                  color: ink(),
                  font: 'inherit',
                  fontSize: '11px',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                },
              }, '回到当前')
              : null,
            h('div', {
              style: {
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
                padding: '3px',
                borderRadius: '999px',
                background: 'rgba(0,0,0,.42)',
              },
            }, [
              ctrlBtn('prev', () => {
                try { ctx.nowPlaying.command('previousTrack'); } catch (error) {}
              }, '上一首'),
              ctrlBtn(pb && pb.isPlaying ? 'pause' : 'play', () => {
                try { ctx.nowPlaying.command('togglePlayback'); } catch (error) {}
              }, pb && pb.isPlaying ? '暂停' : '播放'),
              ctrlBtn('next', () => {
                try { ctx.nowPlaying.command('nextTrack'); } catch (error) {}
              }, '下一首'),
              // 播放模式：图标随当前模式变化，点击循环切换
              ctrlBtn(playModeIcon(), () => {
                try { ctx.nowPlaying.command('togglePlayMode'); } catch (error) {}
                const order = ['sequential', 'list', 'random', 'single'];
                const i = order.indexOf(String(playMode.value || 'sequential'));
                playMode.value = order[(i + 1) % order.length];
                modeLockUntil = Date.now() + 2600;
              }, '播放模式：' + playModeLabel()),
              // 音量：悬停出现音量条，按钮切换静音
              h('div', {
                style: { position: 'relative', display: 'flex', alignItems: 'center' },
                onMouseenter: () => { volOpen.value = true; },
                onMouseleave: () => { volOpen.value = false; },
              }, [
                ctrlBtn(volumeIcon(), () => {
                  try { ctx.nowPlaying.command('toggleMute'); } catch (error) {}
                  muted.value = !muted.value;
                  volLockUntil = Date.now() + 2200;
                }, muted.value ? '取消静音' : '静音'),
                volOpen.value
                  ? (() => {
                    const v = muted.value ? 0 : volume.value;
                    // 下方空间不够就自动翻到上方
                    const ctrlYpx = ((Number(c.ctrlY) || 93) / 100) * size.value.h;
                    const showBelow = size.value.h - ctrlYpx > 46;
                    return h('div', {
                      onPointerdown: stopEvt,
                      style: {
                        position: 'absolute',
                        left: '50%',
                        ...(showBelow ? { top: '100%' } : { bottom: '100%' }),
                        transform: 'translate(-50%, 0)',
                        width: '134px',
                        height: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '7px',
                        padding: '0 9px',
                        boxSizing: 'border-box',
                        borderRadius: '999px',
                        background: 'rgba(0,0,0,.66)',
                        zIndex: '4',
                      },
                    }, [
                      // 轨道：拖动只在这一块内计算，避免被右侧数值影响
                      h('div', {
                        onMousedown: startVolumeDrag,
                        style: {
                          position: 'relative',
                          flex: '1 1 auto',
                          height: '3px',
                          borderRadius: '2px',
                          background: 'rgba(255,255,255,.3)',
                          cursor: 'pointer',
                        },
                      }, [
                        h('div', {
                          style: {
                            width: v + '%',
                            height: '100%',
                            borderRadius: '2px',
                            background: accent(),
                          },
                        }),
                        h('div', {
                          style: {
                            position: 'absolute',
                            left: v + '%',
                            top: '50%',
                            width: '8px',
                            height: '8px',
                            marginLeft: '-4px',
                            marginTop: '-4px',
                            borderRadius: '50%',
                            background: '#fff',
                            boxShadow: '0 0 6px ' + accent(),
                          },
                        }),
                      ]),
                      h('span', {
                        style: {
                          flex: '0 0 auto',
                          minWidth: '22px',
                          textAlign: 'right',
                          fontSize: '10px',
                          lineHeight: '1',
                          color: '#fff',
                          opacity: '.8',
                          fontVariantNumeric: 'tabular-nums',
                        },
                      }, String(v)),
                    ]);
                  })()
                  : null,
              ]),
              // 分隔线 + 编辑窗口
              h('div', {
                style: {
                  width: '1px',
                  height: '16px',
                  margin: '0 3px',
                  background: 'rgba(255,255,255,.16)',
                },
              }),
              h('button', {
                type: 'button',
                title: c.windowEdit ? '完成编辑（锁定窗口）' : '编辑窗口：拖动顶部条移动，右下角缩放',
                onClick: event => {
                  event.stopPropagation();
                  toggleWindowEdit();
                },
                onPointerdown: stopEvt,
                onMousedown: stopEvt,
                style: {
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0',
                  border: 'none',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  color: c.windowEdit ? '#fff' : ink(),
                  background: c.windowEdit ? withAlpha(accent(), 0.55) : 'transparent',
                  opacity: c.windowEdit ? '1' : '.85',
                  transition: 'background .18s ease, opacity .18s ease',
                },
              }, [
                h('svg', {
                  width: '16',
                  height: '16',
                  viewBox: '0 0 24 24',
                  fill: 'currentColor',
                  style: { display: 'block' },
                }, [h('path', { d: CTRL_ICON.layout })]),
              ]),
              // 编辑模式：遮罩只盖住按钮组，避免误触；保存按钮在遮罩之外
              c.ctrlEdit
                ? h('div', {
                  onMousedown: startCtrlDrag,
                  onPointerdown: stopEvt,
                  style: {
                    position: 'absolute',
                    left: '-8px',
                    right: '-8px',
                    top: '-8px',
                    bottom: '-8px',
                    cursor: 'move',
                    zIndex: '3',
                  },
                })
                : null,
            ]),
            // 编辑模式下的保存按钮
            c.ctrlEdit
              ? h('button', {
                type: 'button',
                onClick: event => {
                  event.stopPropagation();
                  saveCtrlPos();
                },
                onPointerdown: stopEvt,
                onMousedown: stopEvt,
                style: {
                  // 同样浮在容器右侧，避免退出编辑时整条右移
                  position: 'absolute',
                  left: '100%',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  marginLeft: '10px',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  border: 'none',
                  background: accent(),
                  color: '#fff',
                  font: 'inherit',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 2px 10px rgba(0,0,0,.35)',
                  zIndex: '4',
                },
              }, '保存')
              : null,
              ])
            : null,
        ]);
      };

      // 渲染兜底：出错时窗口里能看到原因，而不是变成一块透明
      return () => {
        try {
          return renderInner();
        } catch (error) {
          console.warn('[lyric-stage] 渲染异常', error);
          return h('div', {
            style: {
              padding: '14px 16px',
              borderRadius: '12px',
              background: 'rgba(28,4,4,0.88)',
              color: '#ff9a90',
              font: '12px/1.5 system-ui, "Microsoft YaHei", sans-serif',
              wordBreak: 'break-all',
            },
          }, '副屏词幕渲染出错：' + ((error && error.message) || String(error)));
        }
      };
    },
  };

  const app = createApp(App);
  app.mount(ctx.container);
  ctx.dispose(() => app.unmount());
}
