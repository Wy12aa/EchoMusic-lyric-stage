const ACCENT = '#8b7cf6';

// 宿主的全局样式把 input 的 appearance 清掉了，轨道和勾选框都没了。
// 这里补一套自带样式，作用域限定在 .ls-panel 内。
const PANEL_CSS = `
.ls-panel input[type="range"] {
  -webkit-appearance: none !important;
  appearance: none !important;
  width: 150px !important;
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

// 内置预设：一套完整的「外观」——配色 + 频谱形态 + 背景光，直接套用即成型。
// 窗口类偏好（字号、行距、字体、控制条位置、穿透）不覆盖，保留用户自己的习惯。
const LOOK_BASE = {
  followAccent: false,
  charStyle: 'fill',
  charJump: 2,
  charOutline: 0,
  charShadow: 0,
  curPlate: 0,
  focusBlur: true,
  focusBlurAmt: 50,
  bgOpacity: 62,
  bgCover: true,
  bgCoverBlur: 24,
  bgCoverDim: 52,
  spectrumStyle: 'wave',
  spectrumColorMode: 'solid',
  spectrumHeight: 12,
  layers: 2,
  gain: 100,
  punch: 100,
  peakCap: true,
  sideBars: true,
  sideMode: 'ticks',
  sideWidth: 3,
  sideLength: 220,
  sideGlow: 10,
  sideHue: 60,
  bgGlow: true,
  bgGlowStrength: 45,
  glowStyle: 'field',
  grain: true,
  grainAmount: 55,
  specMirror: false,
  specMirrorAmt: 30,
  chorusFx: true,
};

const BUILTIN_PRESETS = [
  {
    id: 'night-red',
    name: '暗夜红',
    data: {
      ...LOOK_BASE,
      lyricColor: '#ff4d4d',
      ghostColor: '#8a8a94',
      tipColor: '#ffd6d2',
      sheenColor: '#ff8f88',
      spectrumColor: '#ff4d4d',
      sideTint: '#ff4d4d',
      sideCustom: false,
      spectrumColorMode: 'solid',
      specLowColor: '#ff2f45',
      specMidColor: '#ff7a3d',
      specHighColor: '#ffc2a0',
      bgGlowStrength: 42,
      glowStyle: 'field',
    },
  },
  {
    id: 'cool-blue',
    name: '冷调蓝',
    data: {
      ...LOOK_BASE,
      lyricColor: '#5aa9ff',
      ghostColor: '#7d8798',
      tipColor: '#d6ebff',
      sheenColor: '#8fc4ff',
      spectrumColor: '#5aa9ff',
      sideTint: '#5aa9ff',
      sideCustom: false,
      sideMode: 'beam',
      sideWidth: 3,
      sideLength: 260,
      sideGlow: 14,
      spectrumColorMode: 'rainbow',
      specLowColor: '#2f6bff',
      specMidColor: '#3fc0ff',
      specHighColor: '#a8f0ff',
      glowStyle: 'aurora',
      bgGlowStrength: 55,
      specMirror: true,
      specMirrorAmt: 22,
    },
  },
  {
    id: 'warm-gold',
    name: '暖金',
    data: {
      ...LOOK_BASE,
      lyricColor: '#f2b544',
      ghostColor: '#8f8877',
      tipColor: '#ffe9bd',
      sheenColor: '#ffcf7a',
      spectrumColor: '#f2b544',
      sideTint: '#f2b544',
      sideCustom: false,
      spectrumStyle: 'bars',
      barWidth: 2,
      barGap: 5,
      spectrumColorMode: 'rainbow',
      specLowColor: '#ff8a00',
      specMidColor: '#ffc44d',
      specHighColor: '#ffe9b0',
      glowStyle: 'collide',
      bgGlowStrength: 50,
    },
  },
  {
    id: 'mono-white',
    name: '单色白',
    data: {
      ...LOOK_BASE,
      lyricColor: '#ffffff',
      ghostColor: '#8d8d96',
      tipColor: '#ffffff',
      sheenColor: '#e8e8ee',
      spectrumColor: '#dfe3ea',
      sideTint: '#dfe3ea',
      sideCustom: false,
      spectrumColorMode: 'solid',
      specLowColor: '#cfd6e0',
      specMidColor: '#e8edf5',
      specHighColor: '#ffffff',
      bgGlow: false,
      glowStyle: 'field',
      specMirror: true,
      specMirrorAmt: 28,
    },
  },
];

const PRESET_KEYS = ['followAccent', 'lyricColor', 'ghostColor', 'tipColor', 'sheenColor', 'spectrumColor', 'sideTint'];

const DEFAULTS = {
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
  sideGlow: 10,
  sideHue: 60,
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
      // 浮窗把运行异常/逐字检测结果写进 storage，设置面板这边轮询读
      const health = reactive({ tick: null, chars: null });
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
      const PRESET_SKIP = ['ctrlEdit', 'windowEdit'];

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
            if (preset.data[key] !== undefined) draft[key] = preset.data[key];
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

      const label = text => h('div', { style: { fontSize: '13px' } }, text);
      const sub = text => h('div', { style: { fontSize: '11px', opacity: '.5', marginTop: '3px' } }, text);

      const slider = (key, min, max, step, fmt) =>
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, [
          h('input', {
            type: 'range',
            min,
            max,
            step,
            value: draft[key],
            style: { width: '150px', accentColor: ACCENT },
            onInput: event => {
              draft[key] = Number(event.target.value);
              queueSave();
            },
          }),
          h(
            'span',
            {
              style: {
                minWidth: '48px',
                textAlign: 'right',
                fontSize: '12px',
                opacity: '.65',
                fontVariantNumeric: 'tabular-nums',
              },
            },
            fmt(draft[key]),
          ),
        ]);

      const tag = (node, text) => {
        if (node) node.__lsText = String(text || '').toLowerCase();
        return node;
      };

      const toggle = (key, text, hint) =>
        tag(h('label', { style: { display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer' } }, [
          h('input', {
            type: 'checkbox',
            checked: draft[key],
            style: { marginTop: '3px', accentColor: ACCENT },
            onChange: event => {
              draft[key] = event.target.checked;
              queueSave();
            },
          }),
          h('div', null, [label(text), hint ? sub(hint) : null]),
        ]), text + ' ' + (hint || ''));

      const segment = (key, options) =>
        h(
          'div',
          { style: { display: 'flex', gap: '6px' } },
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
                  padding: '4px 14px',
                  borderRadius: '999px',
                  cursor: 'pointer',
                  font: 'inherit',
                  fontSize: '12px',
                  border: '1px solid ' + (draft[key] === option.value ? ACCENT : 'rgba(128,128,128,.35)'),
                  background: draft[key] === option.value ? ACCENT : 'transparent',
                  color: draft[key] === option.value ? '#fff' : 'inherit',
                },
              },
              option.label,
            ),
          ),
        );

      const field = (text, control, hint) =>
        tag(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, [
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' } }, [
            h('div', null, [label(text), hint ? sub(hint) : null]),
            control,
          ]),
        ]), text + ' ' + (hint || ''));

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
              : '当前歌曲：没有逐字时间轴 — 逐字样式（渐变/描边/跳字）不会生效')
            : h('div', { style: { opacity: '.45' } }, '逐字检测：等待播放'),
        ]), '运行状态 异常 自检 逐字 时间轴');

      const groupHeaderNode = (text, open, onToggle) =>
        h('div', {
          onClick: onToggle,
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            margin: '4px 0 -2px',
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
            },
          }, text),
          h('div', { style: { flex: '1', height: '1px', background: 'rgba(128,128,128,.18)' } }),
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

      const searchBar = () =>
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
                  ['预设', '窗口', '歌词', '频谱', '侧边', '播放控制条', '其他'].forEach(key => {
                    collapsed[key] = true;
                  });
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
          if (group.title) {
            out.push(groupHeaderNode(group.title, open, () => {
              // 注意：之前写成 !(collapsed[key] !== true)，展开态 undefined → 结果恒为 false，
              // 等于永远只写"展开"，所以点了没反应。这里直接显式判断。
              collapsed[key] = collapsed[key] === true ? false : true;
            }));
          }
          if (open) out.push(h('div', { style: { display: 'grid', gap: '12px' } }, list));
        });
        if (!out.length) out.push(sub('没有匹配的设置项，换个关键词试试'));
        return out;
      };

      const colorPicker = key =>
        h('input', {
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

      return () => {
        const style = String(draft.spectrumStyle || 'wave');
        const sideStyle = String(draft.sideMode || 'ticks');
        const custom = !draft.followAccent;
        const showSpectrum = style !== 'off';
        const showSide = !!draft.sideBars;

        const items = [
          groupTitle('预设'),
          presetRow(),
          presetIo(),

          groupTitle('窗口'),
          toggle('windowEdit', '编辑窗口', '开启后顶部出现拖拽条、右下出现缩放手柄；关闭时窗口锁定'),
          toggle('bgGlow', '频谱光晕', '把频谱的形状投到背景：低频在左、高频在右，能量越强那一段光越高'),
          draft.bgGlow
            ? field('光晕形式', segment('glowStyle', [
              { label: '投影', value: 'field' },
              { label: '极光', value: 'aurora' },
              { label: '对撞', value: 'collide' },
            ]), '投影=频谱形状铺到背景；极光=色块缓慢游动；对撞=两侧色块向中间漫延')
            : null,
          draft.bgGlow ? field('光晕强度', slider('bgGlowStrength', 10, 100, 5, v => v + '%')) : null,
          draft.bgGlow || draft.sideBars
            ? toggle('grain', '颗粒抖动', '给大面积光晕叠一层极细噪点，消除色阶断层导致的"一圈一圈"')
            : null,
          (draft.bgGlow || draft.sideBars) && draft.grain !== false
            ? field('颗粒强度', slider('grainAmount', 0, 100, 5, v => v + '%'))
            : null,
          toggle('cornerCover', '角标封面', '左上角显示一张常驻专辑封面'),
          draft.cornerCover ? field('角标尺寸', slider('cornerCoverSize', 28, 96, 2, v => v + 'px')) : null,
          toggle('bootFade', '启动淡入', '插件加载时窗口从透明放大浮现'),
          field('背景不透明度', slider('bgOpacity', 0, 90, 2, v => v + '%')),
          toggle('bgCover', '背景显示专辑封面', '自动模糊并压暗，保证歌词可读'),
          draft.bgCover ? field('封面模糊', slider('bgCoverBlur', 0, 40, 2, v => v + 'px')) : null,
          draft.bgCover ? field('封面暗度', slider('bgCoverDim', 0, 90, 2, v => v + '%'), '越高文字越清楚') : null,
          field('歌词字号', slider('fontSizeRatio', 12, 24, 1, v => '1/' + v), '数值越大字越小，按窗口宽度换算'),
          field('标题字号', slider('metaSize', 8, 22, 1, v => v + 'px'), '歌名与底部时间的字号'),

          groupTitle('歌词'),
          toggle('idleCover', '暂停时显示封面', '暂停超过设定时间后，歌词淡出、中央显示专辑封面'),
          draft.idleCover ? field('等待时间', slider('idleDelay', 2, 60, 1, v => v + ' 秒')) : null,
          toggle('lineEnter', '换行入场', '新的一句从下方浮起并聚焦，可关掉对比效果'),
          draft.lineEnter ? field('入场幅度', slider('lineEnterAmt', 8, 60, 2, v => v + 'px')) : null,
          toggle('breath', '节拍呼吸', '当前行随低频轻微缩放，整屏更"活"'),
          draft.breath ? field('呼吸幅度', slider('breathAmt', 5, 40, 1, v => (v / 10).toFixed(1) + '%')) : null,
          draft.breath ? toggle('breathBg', '背景图同步缩放', '专辑封面背景也跟着起伏，幅度约为文字的 1.8 倍') : null,
          field('对齐', segment('lyricAlign', [
            { label: '居中', value: 'center' },
            { label: '左对齐', value: 'left' },
          ])),
          field('行距', slider('lineGap', 85, 135, 5, v => (v / 100).toFixed(2) + '×'), '相对字号的行间距，字体不同可以微调'),
          field('字体', segment('fontFamily', [
            { label: '默认', value: 'system' },
            { label: '黑体', value: 'yahei' },
            { label: '宋体', value: 'song' },
            { label: '楷体', value: 'kai' },
            { label: '圆体', value: 'round' },
          ])),
          field('翻译', segment('transMode', [
            { label: '不显示', value: 'off' },
            { label: '仅当前行', value: 'cur' },
            { label: '全部', value: 'all' },
          ])),
          field('罗马音', segment('romaMode', [
            { label: '不显示', value: 'off' },
            { label: '仅当前行', value: 'cur' },
            { label: '全部', value: 'all' },
          ])),
          field('逐字样式', segment('charStyle', [
            { label: '渐变', value: 'fill' },
            { label: '描边', value: 'stroke' },
            { label: '跳字', value: 'jump' },
          ]), '当前唱到的字：渐变填充 / 描边扫过 / 上浮'),
          draft.charStyle === 'jump' ? field('上浮幅度', slider('charJump', 1, 24, 1, v => v + 'px')) : null,
          field('文字描边', slider('charOutline', 0, 100, 5, v => v + '%'), '亮封面、亮背景下把字压清楚'),
          field('文字投影', slider('charShadow', 0, 100, 5, v => v + '%'), '字后加一层暗影，跟背景拉开距离'),
          field('当前行底条', slider('curPlate', 0, 100, 5, v => v + '%'), '只给正在唱的那一句加一条暗底'),
          toggle('focusBlur', '失去焦点时模糊', '鼠标移出窗口后，当前句以外的歌词做景深虚化'),
          draft.focusBlur !== false
            ? field('模糊程度', slider('focusBlurAmt', 0, 100, 5, v => v + '%'), '0 基本不虚，100 最虚')
            : null,
          toggle('followAccent', '跟随封面主色', custom ? '色板已生效' : '关闭后可用下面的色板自定义'),
          custom ? field('已唱颜色', colorPicker('lyricColor')) : null,
          custom ? field('未唱颜色', colorPicker('ghostColor')) : null,
          custom ? field('逐字高光', colorPicker('tipColor'), '扫过字间那道亮边') : null,
          custom ? field('渐变顶色', colorPicker('sheenColor'), '已唱文字上沿的颜色') : null,

          groupTitle('频谱'),
          field('样式', segment('spectrumStyle', [
            { label: '波浪', value: 'wave' },
            { label: '柱形', value: 'bars' },
            { label: '关闭', value: 'off' },
          ])),
          showSpectrum && custom ? field('频谱颜色', colorPicker('spectrumColor')) : null,
          showSpectrum ? field('配色', segment('spectrumColorMode', [
            { label: '单色', value: 'solid' },
            { label: '按频率渐变', value: 'rainbow' },
          ]), '柱形按横向位置取色，波浪按各层频段取色') : null,
          showSpectrum && draft.spectrumColorMode === 'rainbow' ? field('低频颜色', colorPicker('specLowColor')) : null,
          showSpectrum && draft.spectrumColorMode === 'rainbow' ? field('中频颜色', colorPicker('specMidColor')) : null,
          showSpectrum && draft.spectrumColorMode === 'rainbow' ? field('高频颜色', colorPicker('specHighColor')) : null,
          showSpectrum && style === 'bars' ? field('柱形粗细', slider('barWidth', 1, 10, 1, v => v + 'px')) : null,
          showSpectrum && style === 'bars' ? field('柱间距', slider('barGap', 1, 16, 1, v => v + 'px'), '柱宽+间距越小，柱子越多') : null,
          showSpectrum && style === 'bars' ? toggle('peakCap', '峰值帽', '柱顶留一条白线缓慢下落，VU 表的经典细节') : null,
          showSpectrum && style === 'wave' ? field('波浪层数', segment('layers', [{ label: '2 层', value: 2 }, { label: '3 层', value: 3 }])) : null,
          showSpectrum ? field('频谱高度', slider('spectrumHeight', 6, 22, 1, v => v + '%')) : null,
          showSpectrum ? toggle('specMirror', '频谱倒影', '把频谱镜像一层翻到上方，像放在玻璃台面上') : null,
          showSpectrum && draft.specMirror
            ? field('倒影浓度', slider('specMirrorAmt', 10, 100, 5, v => v + '%'))
            : null,
          showSpectrum ? toggle('chorusFx', '副歌增强', '副歌段落背景光更亮、频谱略微抬高，整首歌更有起伏') : null,
          showSpectrum ? field('频谱起伏', slider('gain', 10, 200, 5, v => (v / 100).toFixed(2) + '×'), '越大对比越强（峰更尖、谷更深），越小越平越矮') : null,
          showSpectrum ? field('律动强度', slider('punch', 0, 250, 5, v => (v / 100).toFixed(2) + '×'), '0 = 只看响度；1.0 以上强化鼓点') : null,

          groupTitle('侧边'),
          toggle('sideBars', '显示侧边', '在左右两侧显示律动'),
          showSide ? field('样式', segment('sideMode', [
            { label: '刻度', value: 'ticks' },
            { label: '边缘光', value: 'beam' },
          ])) : null,
          showSide && sideStyle === 'ticks' ? field('刻度数量', slider('tickCount', 8, 56, 2, v => v + ' 条')) : null,
          showSide && sideStyle === 'ticks' ? field('刻度长度', slider('tickLen', 6, 48, 2, v => v + 'px')) : null,
          showSide && sideStyle === 'ticks' ? field('刻度粗细', slider('barWidth', 1, 10, 1, v => v + 'px')) : null,
          showSide && sideStyle === 'beam' ? toggle('sideCustom', '自定义边缘光颜色', draft.sideCustom ? '不再跟随频谱色' : '当前跟随频谱颜色') : null,
          showSide && sideStyle === 'beam' && draft.sideCustom ? field('边缘光颜色', colorPicker('sideTint')) : null,
          showSide && sideStyle === 'beam' ? field('边缘厚度', slider('sideWidth', 1, 12, 1, v => v + 'px'), '鼓点冲击时会自动变粗') : null,
          showSide && sideStyle === 'beam' ? field('亮区长度', slider('sideLength', 60, 600, 20, v => v + 'px'), '静息时中间亮区的长度，能量满时扩展到全高') : null,
          showSide && sideStyle === 'beam' ? field('律动灵敏度', slider('beamSpeed', 0, 100, 5, v => String(v)), '越大收放越快；越小越绵长') : null,
          showSide && sideStyle === 'beam' && !draft.sideCustom ? field('变色速度', slider('sideHue', 0, 180, 5, v => (v === 0 ? '不变色' : String(v))), '色相滚动的快慢，越响转得越快') : null,
          showSide && sideStyle === 'beam' ? field('辉光扩散', slider('sideGlow', 0, 40, 2, v => v + 'px'), '光向外散开的范围，越大越像氛围灯') : null,

          groupTitle('播放控制条'),
          toggle('ctrlShow', '显示控制条', '上一首 / 播放暂停 / 下一首'),
          draft.ctrlShow ? field('无焦点透明度', slider('ctrlIdleOpacity', 0, 100, 5, v => v + '%'), '鼠标不在窗口时的不透明度') : null,
          draft.ctrlShow ? field('控制条大小', slider('ctrlScale', 60, 200, 5, v => v + '%')) : null,
          draft.ctrlShow ? toggle('ctrlEdit', '编辑位置', '开启后窗口里出现十字辅助线，拖动控制条对准中心后点保存') : null,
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

        return h('div', {
          class: 'ls-panel',
          style: { display: 'grid', gap: '12px', padding: '4px 2px' },
        }, [searchBar(), ...renderGroups(items)]);
      };
    },
  });

  try {
    ctx.ui.settings.define({ title: '副屏词幕设置', component: SettingsPanel });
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
