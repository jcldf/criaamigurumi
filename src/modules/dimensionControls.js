/**
 * ============================================================
 * Dimension Controls — Controles de Largura, Altura e Gauge
 * ============================================================
 * 
 * Painel de controles interativos que permite ao usuário definir:
 * - Largura total desejada do amigurumi (cm)
 * - Altura total desejada do amigurumi (cm)
 * - Tipo de fio (fino, médio, grosso)
 * - Tamanho do gancho de crochê
 * - Toggle de proporcionalidade
 * 
 * Emite eventos via callback sempre que qualquer valor muda,
 * permitindo recálculo reativo do modelo e da receita.
 */

import { GAUGE_PRESETS } from './gaugeEngine.js';

export class DimensionControls {
  /**
   * @param {HTMLElement} containerEl - Container onde renderizar os controles
   * @param {Function} onChange - Callback(config) chamado a cada mudança
   */
  constructor(containerEl, onChange) {
    this.container = containerEl;
    this.onChange = onChange;

    // Estado atual dos controles
    this.state = {
      width: 12,       // cm
      height: 20,      // cm
      yarnType: 'medio',
      hookSize: '3.5mm',
      lockAspect: true, // manter proporção ao alterar uma dimensão
    };

    // Proporção original (aspect ratio) para lock
    this._aspectRatio = this.state.height / this.state.width;
  }

  /**
   * Renderiza os controles no container.
   */
  render() {
    this.container.innerHTML = `
      <div class="dim-controls" id="dim-controls">
        <div class="dim-controls-header">
          <span class="dim-controls-icon">📐</span>
          <span class="dim-controls-title">Dimensões do Amigurumi</span>
        </div>

        <div class="dim-controls-grid">
          <!-- Altura -->
          <div class="dim-control-group">
            <label class="dim-label" for="ctrl-height">
              <span class="dim-label-icon">↕</span> Altura
            </label>
            <div class="dim-input-row">
              <input type="range" id="ctrl-height-slider" class="dim-slider"
                min="3" max="50" step="0.5" value="${this.state.height}" />
              <div class="dim-input-wrap">
                <input type="number" id="ctrl-height" class="dim-input"
                  min="3" max="50" step="0.5" value="${this.state.height}" />
                <span class="dim-unit">cm</span>
              </div>
            </div>
          </div>

          <!-- Largura -->
          <div class="dim-control-group">
            <label class="dim-label" for="ctrl-width">
              <span class="dim-label-icon">↔</span> Largura
            </label>
            <div class="dim-input-row">
              <input type="range" id="ctrl-width-slider" class="dim-slider"
                min="3" max="50" step="0.5" value="${this.state.width}" />
              <div class="dim-input-wrap">
                <input type="number" id="ctrl-width" class="dim-input"
                  min="3" max="50" step="0.5" value="${this.state.width}" />
                <span class="dim-unit">cm</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Aspect Lock Toggle -->
        <div class="dim-lock-row">
          <label class="dim-toggle" for="ctrl-lock-aspect">
            <input type="checkbox" id="ctrl-lock-aspect" ${this.state.lockAspect ? 'checked' : ''} />
            <span class="dim-toggle-slider"></span>
            <span class="dim-toggle-label">🔗 Manter proporção</span>
          </label>
        </div>

        <!-- Gauge Controls -->
        <div class="dim-gauge-row">
          <div class="dim-control-group dim-control-sm">
            <label class="dim-label" for="ctrl-yarn">🧶 Fio</label>
            <select id="ctrl-yarn" class="dim-select">
              ${Object.entries(GAUGE_PRESETS).map(([key, preset]) =>
                `<option value="${key}" ${key === this.state.yarnType ? 'selected' : ''}>${preset.label}</option>`
              ).join('')}
            </select>
          </div>
          <div class="dim-control-group dim-control-sm">
            <label class="dim-label" for="ctrl-hook">🪝 Gancho</label>
            <select id="ctrl-hook" class="dim-select">
              ${this._getHookOptions()}
            </select>
          </div>
        </div>

        <!-- Validation Alerts -->
        <div id="dim-alerts" class="dim-alerts"></div>
      </div>
    `;

    this._bindEvents();
  }

  /**
   * Define o aspect ratio original (chamado após o decompose).
   */
  setOriginalAspect(width, height) {
    this.state.width = Math.round(width * 10) / 10;
    this.state.height = Math.round(height * 10) / 10;
    this._aspectRatio = height / width;
    this._syncUI();
  }

  /**
   * Retorna o estado atual dos controles.
   */
  getState() {
    return { ...this.state };
  }

  /**
   * Exibe alertas de validação.
   * @param {Array<{type: string, message: string}>} alerts
   */
  showAlerts(alerts) {
    const el = document.getElementById('dim-alerts');
    if (!el) return;

    if (!alerts || alerts.length === 0) {
      el.innerHTML = '';
      return;
    }

    el.innerHTML = alerts.map(a => {
      const icon = a.type === 'danger' ? '🚫' : a.type === 'warning' ? '⚠️' : 'ℹ️';
      return `<div class="dim-alert dim-alert-${a.type}">${icon} ${a.message}</div>`;
    }).join('');
  }

  // ── Privados ──────────────────────────────────────────────

  _bindEvents() {
    const heightSlider = document.getElementById('ctrl-height-slider');
    const heightInput = document.getElementById('ctrl-height');
    const widthSlider = document.getElementById('ctrl-width-slider');
    const widthInput = document.getElementById('ctrl-width');
    const lockAspect = document.getElementById('ctrl-lock-aspect');
    const yarnSelect = document.getElementById('ctrl-yarn');
    const hookSelect = document.getElementById('ctrl-hook');

    // Height change
    const onHeightChange = (val) => {
      this.state.height = parseFloat(val) || 3;
      if (this.state.lockAspect) {
        this.state.width = Math.round((this.state.height / this._aspectRatio) * 10) / 10;
        this.state.width = Math.max(3, Math.min(50, this.state.width));
      }
      this._syncUI();
      this._emit();
    };

    heightSlider.addEventListener('input', (e) => onHeightChange(e.target.value));
    heightInput.addEventListener('change', (e) => onHeightChange(e.target.value));

    // Width change
    const onWidthChange = (val) => {
      this.state.width = parseFloat(val) || 3;
      if (this.state.lockAspect) {
        this.state.height = Math.round((this.state.width * this._aspectRatio) * 10) / 10;
        this.state.height = Math.max(3, Math.min(50, this.state.height));
      }
      this._syncUI();
      this._emit();
    };

    widthSlider.addEventListener('input', (e) => onWidthChange(e.target.value));
    widthInput.addEventListener('change', (e) => onWidthChange(e.target.value));

    // Lock toggle
    lockAspect.addEventListener('change', (e) => {
      this.state.lockAspect = e.target.checked;
      if (this.state.lockAspect) {
        this._aspectRatio = this.state.height / this.state.width;
      }
    });

    // Yarn type
    yarnSelect.addEventListener('change', (e) => {
      this.state.yarnType = e.target.value;
      const preset = GAUGE_PRESETS[this.state.yarnType];
      this.state.hookSize = preset.defaultHook;
      hookSelect.innerHTML = this._getHookOptions();
      this._emit();
    });

    // Hook size
    hookSelect.addEventListener('change', (e) => {
      this.state.hookSize = e.target.value;
      this._emit();
    });
  }

  _syncUI() {
    const heightSlider = document.getElementById('ctrl-height-slider');
    const heightInput = document.getElementById('ctrl-height');
    const widthSlider = document.getElementById('ctrl-width-slider');
    const widthInput = document.getElementById('ctrl-width');

    if (heightSlider) heightSlider.value = this.state.height;
    if (heightInput) heightInput.value = this.state.height;
    if (widthSlider) widthSlider.value = this.state.width;
    if (widthInput) widthInput.value = this.state.width;
  }

  _emit() {
    if (this.onChange) {
      this.onChange(this.getState());
    }
  }

  _getHookOptions() {
    const preset = GAUGE_PRESETS[this.state.yarnType] || GAUGE_PRESETS.medio;
    return preset.hookSizes.map(size =>
      `<option value="${size}" ${size === this.state.hookSize ? 'selected' : ''}>${size}</option>`
    ).join('');
  }
}
