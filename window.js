// 副屏词幕 —— 浮窗入口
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
  metaSize: 12,
  lyricAlign: 'center',
  lineGap: 100,
  cornerCover: false,
  cornerCoverSize: 46,
  bootFade: true,
  lineEnter: true,
  lineEnterAmt: 26,
  breath: true,
  breathAmt: 15,
  breathBg: true,
  peakCap: true,
  idleCover: true,
  idleDelay: 5,
  transMode: 'cur',
  romaMode: 'off',
  charStyle: 'fill',
  charJump: 2,
  focusBlur: true,
  focusBlurAmt: 50,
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
  layers: 2,
  sideBars: true,
  sideMode: 'ticks',
  sideWidth: 3,
  sideLength: 220,
  sideHue: 60,
  sideGlow: 10,
  followAccent: true,
  sideCustom: false,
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
            '100%{opacity:1;transform:translateY(0) scale(1);filter:blur(0)}}';
        document.head.appendChild(animEl);
      }

      const rootEl = ref(null);
      const topBarEl = ref(null);
      const resizeEl = ref(null);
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

      const isDark = () => {
        const a = snapshot.value && snapshot.value.appearance;
        return !a || a.isDark !== false;
      };
      const accentRaw = () => {
        const a = snapshot.value && snapshot.value.appearance;
        return (a && a.accentColor) || '#8b7cf6';
      };
      // 频谱用色：跟随封面主色，或用户指定
      const accent = () => (cfg.value.followAccent ? accentRaw() : (cfg.value.spectrumColor || accentRaw()));
      // 歌词用色：跟随封面主色，或用户指定
      const lyricInk = () => (cfg.value.followAccent ? accentRaw() : (cfg.value.lyricColor || accentRaw()));
      // 边缘光基色：自定义时用 sideTint，否则跟随频谱色
      const sideBase = () => (cfg.value.sideCustom ? (cfg.value.sideTint || '#8b7cf6') : accent());
      const ink = () => (isDark() ? '#ffffff' : '#141318');
      const inkSoft = () => (isDark() ? 'rgba(255,255,255,.55)' : 'rgba(20,19,24,.55)');

      const playback = () => (snapshot.value && snapshot.value.playback) || null;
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
      const currentIndex = () => {
        const ls = lines();
        if (!ls.length) return -1;
        const ms = seekMs();
        let idx = -1;
        let best = -Infinity;
        for (let i = 0; i < ls.length; i++) {
          const t = lineTime(ls[i]);
          if (t <= ms && t >= best) {
            best = t;
            idx = i;
          }
        }
        return idx;
      };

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

      const lineRatio = () => {
        const idx = currentIndex();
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

      const tickFrame = time => {
        if (time - lastPaint < 33) return;
        lastPaint = time;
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
        if (rawBins) {
          // 背景光晕：按低/中/高能量加权混出当前主色（与频谱样式无关）
          const binN = rawBins.length;
          const segAvg = (a, b) => {
            const from = Math.floor(binN * a);
            const to = Math.max(from + 1, Math.floor(binN * b));
            let sum = 0;
            let cnt = 0;
            for (let i = from; i < to && i < binN; i++) {
              sum += rawBins[i];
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
            drawGlowField(rawBins, glowLevel.value);
          }

          let gp = 0;
          for (const v of rawBins) if (v > gp) gp = v;
          const gain = cfg.value.gain;
          waves.value = LAYERS.map((layer, li) => buildLayer(rawBins, layer, li, gp, gain));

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
          const bass = bassPulse(rawBins);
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
          if (cfg.value.spectrumStyle === 'bars') {
            // 乘 1.16 留出余量：否则最响的那根永远顶在上限，一片削平
            barPeak = Math.max(0.22, barPeak * 0.998, gp * 1.15);
            // 同波浪：>1 用幂曲线拉开对比，避免整体乘到天花板被削平
            const gs = Math.max(0.06, Math.min(2, (Number(gain) || 100) / 100));
            const amp = Math.min(1, Math.pow(gs, 0.65));
            const kcurve = Math.min(2.2, Math.max(0.45, 1 + (gs - 1) * 0.9));
            const avg3 = i => {
              const a = rawBins[i - 1] === undefined ? rawBins[i] : rawBins[i - 1];
              const c = rawBins[i + 1] === undefined ? rawBins[i] : rawBins[i + 1];
              return (a + rawBins[i] * 2 + c) / 4;
            };
            const idxs = ensureBarMap(rawBins);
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
        // 用户会以为插件坏了，所以在设置面板里明确告诉他。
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

      const textWidth = (text, fs) => {
        if (!text) return 0;
        try {
          if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
          measureCtx.font = '600 ' + fs + 'px ' + fontStack();
          const w = measureCtx.measureText(text).width;
          return w * 1.02;
        } catch (error) {
          return text.length * fs;
        }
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
            if (Array.isArray(bins) || ArrayBuffer.isView(bins)) rawBins = Array.from(bins);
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

      const tipColor = () => (cfg.value.followAccent ? mixWhite(lyricInk(), 0.74) : (cfg.value.tipColor || '#ffffff'));
      const sheenTop = () => (cfg.value.followAccent ? mixWhite(lyricInk(), 0.3) : (cfg.value.sheenColor || '#ff8a80'));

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
        cfg.value.followAccent ? ghostAt(alpha) : withAlpha(cfg.value.ghostColor || '#8a8a94', alpha);

      // 逐字上色：
      //   已唱 → 竖向渐变（上亮下实，做出厚度）
      //   正在唱 → 边界处一道近白高光，向两侧羽化
      //   未唱 → 越靠右越淡（整行横向衰减）
      const charLine = (cs, ms) => cs.map((c, i) => {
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

        if (p >= 1) {
          return h('span', {
            key: 'k' + i,
            style: {
              backgroundImage: 'linear-gradient(180deg,' + sheenTop() + ' 0%,' + lyricInk() + ' 76%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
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

        // 描边扫过：底层是未唱的淡色字，上面叠一层"描边发光"，
        // 用 clip-path 从左往右揭开 —— 像手写一样一个字一个字描出来
        if (styleMode === 'stroke') {
          const clip = 'inset(0 ' + (100 - b).toFixed(1) + '% 0 0)';
          const strokeLayer = (width, color, blur) => h('span', {
            style: {
              position: 'absolute',
              left: '0',
              top: '0',
              color: 'transparent',
              WebkitTextStroke: width + 'px ' + color,
              filter: blur ? 'blur(' + blur + 'px)' : 'none',
              clipPath: clip,
              WebkitClipPath: clip,
              pointerEvents: 'none',
            },
          }, text);
          return h('span', {
            key: 'k' + i,
            style: { position: 'relative', display: 'inline-block', color: ghost },
          }, [
            h('span', { key: 'ghost' }, text),
            strokeLayer(2.6, withAlpha(accent(), 0.45), 3),
            strokeLayer(1.1, tip, 0),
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
            ...(jumpOn
              ? {
                display: 'inline-block',
                transform: 'translateY(' + jumpY.toFixed(2) + 'px)',
                willChange: 'transform',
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
          onPointerdown: event => event.stopPropagation(),
          onMousedown: event => event.stopPropagation(),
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

      const lyricBlock = () => {
        const ls = lines();
        const idx = currentIndex();
        const pb = playback();
        const fontRatio = cfg.value.fontSizeRatio || 16;
        const fs = Math.max(16, Math.min(80, Math.round(size.value.w / fontRatio)));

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
        const ratio = lineRatio();
        const alignMode = cfg.value.lyricAlign === 'left' ? 'left' : 'center';
        const lhScale = Math.max(0.85, Math.min(1.35, (Number(cfg.value.lineGap) || 100) / 100));
        // 节拍呼吸：低频能量 + 冲击共同驱动，最大约 1.5%
        const breathAmp = cfg.value.breath
          ? Math.max(0, Math.min(40, Number(cfg.value.breathAmt) || 0)) / 1000
          : 0;
        const breathScale = 1 + (beamEnergy.value * 0.55 + beamPunch.value * 0.45) * breathAmp;

        // 当前行换行后会变高，行距必须跟着长，否则翻译会压到下一行上
        const curLine = ls[idx] || {};
        const curText = curLine.text || '';
        const padX = cfg.value.sideBars && cfg.value.sideMode !== 'beam' ? 46 : 26;
        const availW = Math.max(1, size.value.w - padX * 2 - 12);
        const wrapLines = Math.max(1, Math.min(3, Math.ceil((textWidth(curText, fs) * 1.02) / availW)));
        const curH = wrapLines * fs * 1.3;
        const transMode = String(cfg.value.transMode || 'cur');
        const romaMode = String(cfg.value.romaMode || 'off');
        const showSubAll = transMode === 'all' || romaMode === 'all';
        const subH =
          (romaMode !== 'off' ? Math.round(fs * 0.36 * 1.4) : 0) +
          (transMode !== 'off' ? Math.round(fs * 0.42 * 1.4) : 0) +
          (romaMode !== 'off' || transMode !== 'off' ? 8 : 0);
        const rowH = Math.max(
          Math.round(fs * 1.85 * lhScale + (showSubAll ? subH : 0)),
          Math.round(curH / 2 + subH + fs * 0.58),
        );

        // 行数按可用高度算：窗口拉高就多显示几行，不要固定 ±2
        const c0 = cfg.value;
        const specOn = !!c0.spectrum && c0.spectrumStyle !== 'off';
        const specH = specOn ? Math.max(0, Math.min(240, Math.round(size.value.h * (Number(c0.spectrumHeight) || 12) / 100))) : 0;
        const metaFs0 = Math.max(8, Math.min(22, Number(c0.metaSize) || 12));
        const bottomH = specH + (c0.progress ? Math.round(metaFs0 * 2.4) : 0);
        const availH = Math.max(fs * 2, size.value.h - 40 - metaFs0 * 2 - bottomH - 24);
        const fitRows = Math.max(1, Math.floor(availH / rowH));
        const perSide = Math.max(1, Math.min(6, Math.floor((fitRows - 1) / 2)));

        // 滚轮滚动时以偏移后的行为中心；当前行仍按真实进度高亮
        const center = Math.max(0, Math.min(ls.length - 1, idx + scrollOffset.value));
        const rows = [];
        const from = Math.max(0, center - perSide);
        const to = Math.min(ls.length - 1, center + perSide);

        for (let i = from; i <= to; i++) {
          const d = i - center;
          const dist = Math.abs(d);
          // 只有真正在唱的那句才放大/高亮，滚动不应改变
          const isCur = i === idx;
          const line = ls[i] || {};
          const text = line.text || '';
          const hovered = hoverIdx.value === i;
          const near = Math.max(0.36, 0.62 - Math.max(0, dist - 1) * 0.06);
          const rowFs = isCur ? fs : Math.round(fs * near);
          const opacity = isCur || hovered ? 1 : Math.max(0.1, 0.44 - Math.max(0, dist - 1) * 0.08);
          const cs = isCur ? timedChars(line) : null;
          // 亮背景可读性：描边压住亮底、投影把字从背景里托起来、当前行加一条暗底
          const outlineK = Math.max(0, Math.min(100, Number(cfg.value.charOutline) || 0)) / 100;
          const shadowK = Math.max(0, Math.min(100, Number(cfg.value.charShadow) || 0)) / 100;
          const plateK = Math.max(0, Math.min(100, Number(cfg.value.curPlate) || 0)) / 100;
          // 投影必须用 drop-shadow，不能用 text-shadow：
          // 逐字渐变是 background-clip:text + color:transparent，
          // text-shadow 会画在这层背景之上、从透明字形里透出来，把整字染黑。
          const filters = [];
          // 失去焦点（鼠标移出窗口）时给当前句以外的行做景深虚化，可关、可调力度
          if (cfg.value.focusBlur !== false && !(isCur || hovered || pointerInside.value)) {
            const bAmt = Math.max(0, Math.min(100, Number(cfg.value.focusBlurAmt) || 0)) / 100;
            const px = (0.55 + dist * 0.55) * bAmt * 2;
            if (px > 0.05) filters.push('blur(' + px.toFixed(1) + 'px)');
          }
          if (shadowK > 0) {
            filters.push('drop-shadow(0 1px ' + Math.round(2 + shadowK * 5) + 'px rgba(0,0,0,' + (0.28 + shadowK * 0.4).toFixed(2) + '))');
            filters.push('drop-shadow(0 0 ' + Math.round(4 + shadowK * 14) + 'px rgba(0,0,0,' + (shadowK * 0.5).toFixed(2) + '))');
          }
          if (hovered) {
            filters.push('drop-shadow(0 0 12px ' + withAlpha(lyricInk(), 0.6) + ')');
          }

          const body = cs
            ? charLine(cs, ms)
            : isCur
              ? [
                h('span', { style: { color: ink(), opacity: '.24' } }, text),
                h('span', {
                  style: {
                    position: 'absolute',
                    left: '0',
                    top: '0',
                    width: '100%',
                    color: lyricInk(),
                    clipPath: 'inset(0 ' + Math.round((1 - ratio) * 100) + '% 0 0)',
                  },
                }, text),
              ]
              : text;

          rows.push(h('div', {
            key: 'r' + i,
            onClick: text
              ? event => {
                seekToLine(line);
                const root = rootEl.value;
                if (root) {
                  // 记窗口坐标，涟漪固定在这里，不跟着歌词滚动
                  const rr = root.getBoundingClientRect();
                  clickFx.value = {
                    x: event.clientX - rr.left,
                    y: event.clientY - rr.top,
                    at: Date.now(),
                  };
                }
              }
              : undefined,
            onMouseenter: () => { hoverIdx.value = i; },
            onMouseleave: () => { if (hoverIdx.value === i) hoverIdx.value = -1; },
            // 窗口拖动绑在根元素上，pointerdown / mousedown 都要拦住，否则点击会变成拖窗
            onPointerdown: event => event.stopPropagation(),
            onMousedown: event => event.stopPropagation(),
            style: {
              cursor: 'pointer',
              position: 'absolute',
              left: '6px',
              right: '6px',
              top: '50%',
              borderRadius: '12px',
              // 当前行不铺底；悬停用文字发光代替背景框
              background: 'transparent',
              ...(outlineK > 0
                ? {
                  // 描边是居中描边（会吃掉一点字内空间），所以上限压到 0.9px
                  WebkitTextStroke:
                    (outlineK * 0.9).toFixed(2) + 'px rgba(0,0,0,' + (0.16 + outlineK * 0.42).toFixed(2) + ')',
                }
                : {}),
              transition: 'transform .42s cubic-bezier(.22,.61,.36,1), opacity .35s ease, filter .35s ease',
              border: 'none',
              outline: 'none',
              transform: 'translateY(calc(-50% + ' + (d * rowH) + 'px))',
              opacity: String(opacity),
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
                transform: isCur ? 'scale(' + breathScale.toFixed(4) + ')' : 'none',
                transformOrigin: 'center center',
                willChange: isCur ? 'transform' : 'auto',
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
                    'translateY(' + (amt * rest).toFixed(1) + 'px) scale(' +
                    (1 - (amt / 800) * rest).toFixed(3) + ')',
                  filter: 'blur(' + (amt * 0.42 * rest).toFixed(1) + 'px)',
                };
              })(),
            }, [
            // 当前行背后铺一层模糊的同文本，做出辉光
            isCur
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
                  whiteSpace: 'pre-wrap',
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
            }, body),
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
                      fontSize: Math.round(fs * 0.36) + 'px',
                      color: inkSoft(),
                      opacity: '.68',
                      lineHeight: '1.35',
                    },
                  }, line.romanized)
                  : null,
                showTrans
                  ? h('div', {
                    key: 'trans',
                    style: {
                      fontSize: Math.round(fs * 0.42) + 'px',
                      color: inkSoft(),
                      opacity: isCur ? '.82' : '.62',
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

        return h('div', {
          style: {
            position: 'relative',
            flex: '1 1 auto',
            minHeight: '0',
            overflow: 'hidden',
            opacity: idleCover.value || trackFading.value ? '0' : '1',
            transition: trackFading.value ? 'opacity .17s ease' : 'opacity .42s ease',
            pointerEvents: idleCover.value ? 'none' : 'auto',
            // 上下渐隐：边缘行淡出，而不是半透明状态下突然消失
            maskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 12%, #000 88%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 12%, #000 88%, rgba(0,0,0,0) 100%)',
          },
        }, rows);
      };

      // 底部频谱：柱形 / 波浪
      const spectrumBlock = () => {
        const c = cfg.value;
        const mh = Math.max(0, Math.min(260, Math.round((size.value.h * (c.spectrumHeight || 12)) / 100)));
        if (c.spectrumStyle === 'off' || mh <= 10) return null;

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

        const buildChildren = () => (useBars
          ? [
            h('defs', null, [
              h('linearGradient', { id: 'stageBar', x1: '0', y1: '0', x2: '0', y2: '1' }, [
                h('stop', { offset: '0', 'stop-color': mixWhite(accent(), 0.62), 'stop-opacity': '1' }),
                h('stop', { offset: '1', 'stop-color': accent(), 'stop-opacity': '0.5' }),
              ]),
              rainbow ? rainbowDef('stageBarX') : null,
            ]),
            ...Array.from({ length: count }, (_, i) => {
              const v = Math.max(0, Math.min(1, sampleBar(i)));
              const bh = Math.max(1.5, v * (mh - 3));
              return h('rect', {
                key: 'b' + i,
                x: (i * slot + (slot - barW) / 2).toFixed(1),
                y: (mh - bh).toFixed(1),
                width: barW.toFixed(1),
                height: bh.toFixed(1),
                rx: Math.min(2, barW / 3).toFixed(1),
                fill: rainbow ? 'url(#stageBarX)' : 'url(#stageBar)',
              });
            }),
            // 峰值帽：柱顶一条细白线，缓慢下落
            cfg.value.peakCap
              ? h('g', { key: 'peaks' }, Array.from({ length: count }, (_, i) => {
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
              }))
              : null,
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
          style: { position: 'relative', height: mh + 'px' },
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
            zIndex: '0',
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
            zIndex: '0',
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
              zIndex: '0',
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
            zIndex: '0',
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
            fill: accent(),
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
        const hue = cfg.value.sideCustom ? 0 : hueValue.value;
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
            scrollOffset.value = Math.max(-12, Math.min(12, scrollOffset.value + dir));
            if (scrollTimer) clearTimeout(scrollTimer);
            // 3 秒没再滚就回到当前行
            scrollTimer = setTimeout(() => { scrollOffset.value = 0; }, 3000);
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
            background: 'rgba(0,0,0,' + Math.max(0, Math.min(95, Number(c.bgOpacity) || 0)) / 100 + ')',
            color: ink(),
            fontFamily: fontStack(),
            overflow: 'hidden',
            userSelect: 'none',
            cursor: 'default',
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
                zIndex: '0',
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
                zIndex: '0',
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
                  zIndex: '0',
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
                opacity: (glowStrength * (0.45 + 0.55 * glowLevel.value) * chorusK).toFixed(3),
                pointerEvents: 'none',
                zIndex: '0',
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
                opacity: (glowStrength * 0.8 * chorusK).toFixed(3),
                pointerEvents: 'none',
                zIndex: '0',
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
                opacity: (glowStrength * 0.95 * chorusK).toFixed(3),
                pointerEvents: 'none',
                zIndex: '0',
              },
            }, [auroraBlob(0), auroraBlob(1), auroraBlob(2)])
            : null,
          c.bgGlow && glowStyle === 'collide' ? collideGlow(glowStrength * chorusK) : null,
          c.sideBars && c.sideMode !== 'beam' ? sideStrip('left') : null,
          c.sideBars && c.sideMode !== 'beam' ? sideStrip('right') : null,
          c.sideBars && c.sideMode === 'beam' ? sideBeam('left') : null,
          c.sideBars && c.sideMode === 'beam' ? sideBeam('right') : null,
          // 抖动层压在光效之上、文字之下
          (c.bgGlow || c.sideBars) && c.grain !== false
            ? grainLayer(
              Math.max(0, Math.min(100, Number(c.grainAmount) || 0)) / 100 * 0.11
            )
            : null,
          h('div', {
            style: {
              display: 'flex',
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
                  onPointerdown: event => event.stopPropagation(),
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
              onPointerdown: event => event.stopPropagation(),
              onMousedown: event => event.stopPropagation(),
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
                  if (scrollTimer) clearTimeout(scrollTimer);
                },
                onPointerdown: event => event.stopPropagation(),
                onMousedown: event => event.stopPropagation(),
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
                      onPointerdown: event => event.stopPropagation(),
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
                onPointerdown: event => event.stopPropagation(),
                onMousedown: event => event.stopPropagation(),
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
                  onPointerdown: event => event.stopPropagation(),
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
                onPointerdown: event => event.stopPropagation(),
                onMousedown: event => event.stopPropagation(),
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
