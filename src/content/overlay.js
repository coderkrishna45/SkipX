(function (root) {
  'use strict';

  const SkipX = (root.SkipX = root.SkipX || {});

  const OVERLAY_CSS = `
    :host {
      all: initial;
      position: fixed;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      user-select: none;
      -webkit-user-select: none;
      pointer-events: auto;
    }

    * {
      box-sizing: border-box;
    }

    .sx-wrap {
      --sx-bg: rgba(15, 23, 42, 0.88);
      --sx-bg-elevated: rgba(30, 41, 59, 0.92);
      --sx-border: rgba(148, 163, 184, 0.24);
      --sx-text: #f8fafc;
      --sx-muted: #94a3b8;
      --sx-accent: #6366f1;
      --sx-accent-2: #06b6d4;
      --sx-ad: #f59e0b;
      --sx-shadow: 0 12px 32px rgba(2, 6, 23, 0.45);
      --sx-pill-hover: rgba(99, 102, 241, 0.18);
      color: var(--sx-text);
      font-size: 13px;
      line-height: 1.3;
    }

    .sx-wrap[data-theme="light"] {
      --sx-bg: rgba(255, 255, 255, 0.92);
      --sx-bg-elevated: rgba(241, 245, 249, 0.96);
      --sx-border: rgba(15, 23, 42, 0.14);
      --sx-text: #0f172a;
      --sx-muted: #64748b;
      --sx-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
      --sx-pill-hover: rgba(99, 102, 241, 0.12);
    }

    .sx-hidden {
      display: none !important;
    }

    .sx-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 999px;
      background: var(--sx-bg);
      border: 1px solid var(--sx-border);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: var(--sx-shadow);
      transition: transform 0.16s ease, border-color 0.2s ease, opacity 0.2s ease;
    }

    .sx-pill.sx-ad-active {
      border-color: rgba(245, 158, 11, 0.75);
      box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.25), var(--sx-shadow);
    }

    .sx-drag-handle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
      color: var(--sx-muted);
      padding: 2px 3px;
      border-radius: 6px;
      touch-action: none;
    }

    .sx-drag-handle:active {
      cursor: grabbing;
    }

    .sx-brand-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--sx-accent), var(--sx-accent-2));
      flex-shrink: 0;
    }

    .sx-pill.sx-ad-active .sx-brand-dot {
      background: var(--sx-ad);
      animation: sx-pulse 1s infinite ease-in-out;
    }

    @keyframes sx-pulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.35); opacity: 0.7; }
    }

    .sx-speed-readout {
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.01em;
      min-width: 36px;
      text-align: center;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 999px;
      transition: background 0.15s ease;
    }

    .sx-speed-readout:hover {
      background: var(--sx-pill-hover);
    }

    .sx-ad-badge {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      padding: 2px 6px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.2);
      color: #fbbf24;
    }

    .sx-wrap[data-theme="light"] .sx-ad-badge {
      color: #b45309;
    }

    .sx-icon-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--sx-text);
      width: 24px;
      height: 24px;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
      padding: 0;
      transition: background 0.15s ease, color 0.15s ease, transform 0.12s ease;
    }

    .sx-icon-btn:hover {
      background: var(--sx-pill-hover);
    }

    .sx-icon-btn:active {
      transform: scale(0.92);
    }

    .sx-icon-btn.sx-active {
      background: linear-gradient(135deg, var(--sx-accent), var(--sx-accent-2));
      color: #ffffff;
    }

    .sx-panel {
      margin-top: 8px;
      width: 264px;
      padding: 12px;
      border-radius: 16px;
      background: var(--sx-bg);
      border: 1px solid var(--sx-border);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: var(--sx-shadow);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .sx-panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 600;
      color: var(--sx-muted);
    }

    .sx-brand-title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--sx-text);
      font-weight: 700;
      font-size: 12px;
    }

    .sx-slider-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .sx-step-btn {
      appearance: none;
      border: 1px solid var(--sx-border);
      background: var(--sx-bg-elevated);
      color: var(--sx-text);
      width: 26px;
      height: 26px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .sx-step-btn:hover {
      border-color: var(--sx-accent);
    }

    .sx-slider {
      flex: 1;
      accent-color: var(--sx-accent);
      cursor: pointer;
      height: 4px;
    }

    .sx-presets {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 4px;
    }

    .sx-preset-btn {
      appearance: none;
      border: 1px solid var(--sx-border);
      background: var(--sx-bg-elevated);
      color: var(--sx-text);
      padding: 5px 0;
      border-radius: 8px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .sx-preset-btn:hover {
      border-color: var(--sx-accent);
    }

    .sx-preset-btn.sx-active {
      background: linear-gradient(135deg, var(--sx-accent), var(--sx-accent-2));
      border-color: transparent;
      color: #ffffff;
    }

    .sx-actions-row {
      display: flex;
      gap: 6px;
    }

    .sx-action-btn {
      flex: 1;
      appearance: none;
      border: 1px solid var(--sx-border);
      background: var(--sx-bg-elevated);
      color: var(--sx-text);
      border-radius: 9px;
      padding: 6px 8px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      transition: all 0.15s ease;
    }

    .sx-action-btn:hover {
      border-color: var(--sx-accent);
    }

    .sx-action-btn.sx-active {
      background: rgba(99, 102, 241, 0.22);
      border-color: var(--sx-accent);
    }

    .sx-toast {
      position: fixed;
      top: 18px;
      left: 50%;
      transform: translateX(-50%);
      padding: 7px 14px;
      border-radius: 999px;
      background: var(--sx-bg);
      border: 1px solid var(--sx-border);
      color: var(--sx-text);
      font-weight: 700;
      font-size: 13px;
      box-shadow: var(--sx-shadow);
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.18s ease;
    }

    .sx-toast.sx-visible {
      opacity: 1;
    }
  `;

  class SpeedOverlay {
    /**
     * @param {object} callbacks
     */
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.host = null;
      this.shadow = null;
      this.wrap = null;
      this.pill = null;
      this.panel = null;
      this.speedReadout = null;
      this.adBadge = null;
      this.boostBtn = null;
      this.expandBtn = null;
      this.slider = null;
      this.presetButtons = [];
      this.smartAdBtn = null;
      this.pipBtn = null;
      this.toastEl = null;
      this.toastTimer = null;

      this.state = {
        speed: 1.0,
        boosted: false,
        isAdActive: false,
        smartAdMode: true,
        expanded: false,
        visible: true,
        theme: 'dark',
        hasVideo: false,
      };

      this.position = { x: 20, y: 76 };
      this.dragState = null;
    }

    mount() {
      if (this.host) {
        this.ensureMountedInContainer();
        return;
      }

      this.host = document.createElement('skipx-overlay');
      this.host.setAttribute('data-skipx', 'true');
      this.shadow = this.host.attachShadow({ mode: 'open' });

      const style = document.createElement('style');
      style.textContent = OVERLAY_CSS;

      this.wrap = document.createElement('div');
      this.wrap.className = 'sx-wrap sx-hidden';
      this.wrap.setAttribute('data-theme', 'dark');

      // Compact floating pill
      this.pill = document.createElement('div');
      this.pill.className = 'sx-pill';

      const dragHandle = document.createElement('span');
      dragHandle.className = 'sx-drag-handle';
      dragHandle.title = 'Drag SkipX controller';
      dragHandle.innerHTML = '⋮⋮';

      const dot = document.createElement('span');
      dot.className = 'sx-brand-dot';

      this.speedReadout = document.createElement('span');
      this.speedReadout.className = 'sx-speed-readout';
      this.speedReadout.title = 'Click to toggle Normal / Boost speed';
      this.speedReadout.textContent = '1x';

      this.adBadge = document.createElement('span');
      this.adBadge.className = 'sx-ad-badge sx-hidden';
      this.adBadge.textContent = 'AD';

      const decQuickBtn = document.createElement('button');
      decQuickBtn.type = 'button';
      decQuickBtn.className = 'sx-icon-btn';
      decQuickBtn.title = 'Slower';
      decQuickBtn.textContent = '−';

      const incQuickBtn = document.createElement('button');
      incQuickBtn.type = 'button';
      incQuickBtn.className = 'sx-icon-btn';
      incQuickBtn.title = 'Faster';
      incQuickBtn.textContent = '+';

      this.boostBtn = document.createElement('button');
      this.boostBtn.type = 'button';
      this.boostBtn.className = 'sx-icon-btn';
      this.boostBtn.title = 'Toggle Normal / Boost speed';
      this.boostBtn.textContent = '⚡';

      this.expandBtn = document.createElement('button');
      this.expandBtn.type = 'button';
      this.expandBtn.className = 'sx-icon-btn';
      this.expandBtn.title = 'Expand controls';
      this.expandBtn.textContent = '▾';

      this.pill.append(
        dragHandle,
        dot,
        this.speedReadout,
        this.adBadge,
        decQuickBtn,
        incQuickBtn,
        this.boostBtn,
        this.expandBtn
      );

      // Expanded control panel
      this.panel = document.createElement('div');
      this.panel.className = 'sx-panel sx-hidden';

      const header = document.createElement('div');
      header.className = 'sx-panel-header';
      const title = document.createElement('span');
      title.className = 'sx-brand-title';
      title.textContent = 'SkipX Speed';

      const hideBtn = document.createElement('button');
      hideBtn.type = 'button';
      hideBtn.className = 'sx-icon-btn';
      hideBtn.title = 'Hide floating controller (press V to restore)';
      hideBtn.textContent = '✕';
      header.append(title, hideBtn);

      const sliderRow = document.createElement('div');
      sliderRow.className = 'sx-slider-row';

      const stepDownBtn = document.createElement('button');
      stepDownBtn.type = 'button';
      stepDownBtn.className = 'sx-step-btn';
      stepDownBtn.textContent = '−';

      this.slider = document.createElement('input');
      this.slider.type = 'range';
      this.slider.className = 'sx-slider';
      this.slider.min = String(SkipX.MIN_SPEED);
      this.slider.max = String(SkipX.MAX_SPEED);
      this.slider.step = '0.25';
      this.slider.value = '1';

      const stepUpBtn = document.createElement('button');
      stepUpBtn.type = 'button';
      stepUpBtn.className = 'sx-step-btn';
      stepUpBtn.textContent = '+';

      sliderRow.append(stepDownBtn, this.slider, stepUpBtn);

      const presetsGrid = document.createElement('div');
      presetsGrid.className = 'sx-presets';
      this.presetButtons = SkipX.PRESET_SPEEDS.map((preset) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sx-preset-btn';
        btn.dataset.speed = String(preset);
        btn.textContent = `${preset}x`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.callbacks.onSetSpeed(preset);
        });
        presetsGrid.appendChild(btn);
        return btn;
      });

      const actionsRow = document.createElement('div');
      actionsRow.className = 'sx-actions-row';

      this.smartAdBtn = document.createElement('button');
      this.smartAdBtn.type = 'button';
      this.smartAdBtn.className = 'sx-action-btn';
      this.smartAdBtn.textContent = 'Smart Ad: ON';

      this.pipBtn = document.createElement('button');
      this.pipBtn.type = 'button';
      this.pipBtn.className = 'sx-action-btn';
      this.pipBtn.textContent = 'PiP';

      actionsRow.append(this.smartAdBtn, this.pipBtn);

      this.panel.append(header, sliderRow, presetsGrid, actionsRow);

      this.toastEl = document.createElement('div');
      this.toastEl.className = 'sx-toast';

      this.wrap.append(this.pill, this.panel, this.toastEl);
      this.shadow.append(style, this.wrap);

      // Event bindings (stop propagation so video player hotkeys don't trigger on clicks)
      const stop = (e) => e.stopPropagation();
      this.wrap.addEventListener('keydown', stop);
      this.wrap.addEventListener('keyup', stop);
      this.wrap.addEventListener('dblclick', stop);

      this.speedReadout.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onToggleBoost();
      });

      this.boostBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onToggleBoost();
      });

      decQuickBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onStepSpeed(-1);
      });

      incQuickBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onStepSpeed(1);
      });

      stepDownBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onStepSpeed(-1);
      });

      stepUpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onStepSpeed(1);
      });

      this.expandBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.state.expanded = !this.state.expanded;
        this.callbacks.onToggleExpanded(this.state.expanded);
        this.render();
      });

      hideBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onHideOverlay();
      });

      this.slider.addEventListener('input', (e) => {
        e.stopPropagation();
        this.callbacks.onSetSpeed(Number(this.slider.value));
      });

      this.smartAdBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onToggleSmartAd();
      });

      this.pipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onTogglePip();
      });

      this.setupDragging(dragHandle);
      this.ensureMountedInContainer();
      this.applyPosition(this.position.x, this.position.y);

      document.addEventListener('fullscreenchange', () => this.ensureMountedInContainer());
      window.addEventListener('resize', () => this.applyPosition(this.position.x, this.position.y));
    }

    ensureMountedInContainer() {
      if (!this.host) return;
      const target = document.fullscreenElement || document.documentElement || document.body;
      if (target && this.host.parentElement !== target) {
        target.appendChild(this.host);
      }
    }

    setupDragging(handle) {
      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        handle.setPointerCapture(e.pointerId);
        this.dragState = {
          startX: e.clientX,
          startY: e.clientY,
          originX: this.position.x,
          originY: this.position.y,
        };
      });

      handle.addEventListener('pointermove', (e) => {
        if (!this.dragState) return;
        const dx = e.clientX - this.dragState.startX;
        const dy = e.clientY - this.dragState.startY;
        this.applyPosition(this.dragState.originX + dx, this.dragState.originY + dy);
      });

      const endDrag = (e) => {
        if (!this.dragState) return;
        try {
          handle.releasePointerCapture(e.pointerId);
        } catch (_err) {
          // ignore
        }
        this.dragState = null;
        this.callbacks.onPositionChange({ ...this.position });
      };

      handle.addEventListener('pointerup', endDrag);
      handle.addEventListener('pointercancel', endDrag);
    }

    setPosition(pos) {
      if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;
      this.applyPosition(pos.x, pos.y);
    }

    applyPosition(x, y) {
      const vw = Math.max(320, window.innerWidth || 1280);
      const vh = Math.max(240, window.innerHeight || 720);
      const clampedX = Math.min(Math.max(8, x), vw - 140);
      const clampedY = Math.min(Math.max(8, y), vh - 48);
      this.position = { x: Math.round(clampedX), y: Math.round(clampedY) };
      if (this.host) {
        this.host.style.left = `${this.position.x}px`;
        this.host.style.top = `${this.position.y}px`;
      }
    }

    resolveTheme(themeSetting) {
      if (themeSetting === 'light' || themeSetting === 'dark') {
        return themeSetting;
      }
      if (typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      }
      return 'dark';
    }

    update(nextState) {
      Object.assign(this.state, nextState);
      this.render();
    }

    showToast(text) {
      if (!this.toastEl) return;
      this.toastEl.textContent = text;
      this.toastEl.classList.add('sx-visible');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        if (this.toastEl) {
          this.toastEl.classList.remove('sx-visible');
        }
      }, 1100);
    }

    render() {
      if (!this.wrap) return;
      const shouldShow = this.state.visible && this.state.hasVideo;
      this.wrap.classList.toggle('sx-hidden', !shouldShow);
      this.wrap.setAttribute('data-theme', this.resolveTheme(this.state.theme));

      const formatted = SkipX.formatSpeed(this.state.speed);
      this.speedReadout.textContent = formatted;
      this.slider.value = String(SkipX.clampSpeed(this.state.speed));

      this.pill.classList.toggle('sx-ad-active', Boolean(this.state.isAdActive));
      this.adBadge.classList.toggle('sx-hidden', !this.state.isAdActive);
      this.boostBtn.classList.toggle('sx-active', Boolean(this.state.boosted));

      this.panel.classList.toggle('sx-hidden', !this.state.expanded);
      this.expandBtn.textContent = this.state.expanded ? '▴' : '▾';
      this.expandBtn.title = this.state.expanded ? 'Collapse controls' : 'Expand controls';

      for (const btn of this.presetButtons) {
        const presetVal = Number(btn.dataset.speed);
        btn.classList.toggle('sx-active', Math.abs(presetVal - this.state.speed) < 0.01);
      }

      this.smartAdBtn.textContent = this.state.smartAdMode ? 'Smart Ad: ON' : 'Smart Ad: OFF';
      this.smartAdBtn.classList.toggle('sx-active', Boolean(this.state.smartAdMode));
    }
  }

  SkipX.SpeedOverlay = SpeedOverlay;
})(typeof globalThis !== 'undefined' ? globalThis : this);
