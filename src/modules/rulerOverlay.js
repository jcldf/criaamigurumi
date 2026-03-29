/**
 * ============================================================
 * Ruler Overlay — Réguas de Proporção e Tamanho
 * ============================================================
 * 
 * Renderiza réguas SVG interativas sobrepostas ao canvas 3D.
 * - Régua horizontal (largura) no topo
 * - Régua vertical (altura) na lateral esquerda
 * - Unidades em centímetros com subdivisões em milímetros
 * - Sincronização dinâmica com controles de dimensão
 */

export class RulerOverlay {
  /**
   * @param {HTMLElement} containerEl - O container do canvas 3D
   */
  constructor(containerEl) {
    this.container = containerEl;
    this.svgH = null; // Horizontal ruler SVG
    this.svgV = null; // Vertical ruler SVG
    this.widthCm = 20;
    this.heightCm = 20;
    this.rulerThickness = 28; // px
    this._created = false;
  }

  /**
   * Cria os elementos SVG das réguas e os insere no DOM.
   */
  create() {
    if (this._created) return;

    // Wrapper para posicionar as réguas sobre o canvas
    this.wrapper = document.createElement('div');
    this.wrapper.className = 'ruler-wrapper';
    this.wrapper.innerHTML = `
      <svg class="ruler ruler-horizontal" id="ruler-h"></svg>
      <svg class="ruler ruler-vertical" id="ruler-v"></svg>
      <div class="ruler-corner">cm</div>
    `;
    this.container.style.position = 'relative';
    this.container.appendChild(this.wrapper);

    this.svgH = this.wrapper.querySelector('#ruler-h');
    this.svgV = this.wrapper.querySelector('#ruler-v');
    this._created = true;

    // Observe container size changes
    this._resizeObserver = new ResizeObserver(() => this._render());
    this._resizeObserver.observe(this.container);

    this._render();
  }

  /**
   * Atualiza as réguas com novas dimensões.
   * @param {number} widthCm - Largura em centímetros
   * @param {number} heightCm - Altura em centímetros
   */
  update(widthCm, heightCm) {
    this.widthCm = widthCm;
    this.heightCm = heightCm;
    this._render();
  }

  /**
   * Renderiza as graduações das réguas com base nas dimensões atuais.
   * @private
   */
  _render() {
    if (!this.svgH || !this.svgV) return;

    const rt = this.rulerThickness;
    const cw = this.container.clientWidth - rt;  // Espaço útil horizontal
    const ch = this.container.clientHeight - rt;  // Espaço útil vertical

    // ── Régua Horizontal ────────────────────────────────────
    this.svgH.setAttribute('width', cw);
    this.svgH.setAttribute('height', rt);
    this.svgH.style.left = `${rt}px`;
    this.svgH.style.top = '0';

    let hSVG = '';
    const pxPerCmH = cw / this.widthCm;

    for (let cm = 0; cm <= this.widthCm; cm++) {
      const x = cm * pxPerCmH;

      // Traço cm (maior)
      hSVG += `<line x1="${x}" y1="${rt}" x2="${x}" y2="${rt - 12}" stroke="var(--clr-ruler)" stroke-width="1.2"/>`;

      // Label cm
      if (cm < this.widthCm) {
        hSVG += `<text x="${x + 3}" y="${rt - 14}" class="ruler-label">${cm}</text>`;
      }

      // Subdivisões em mm (se há espaço suficiente, >4px por mm)
      if (pxPerCmH > 40 && cm < this.widthCm) {
        for (let mm = 1; mm < 10; mm++) {
          const mx = x + mm * (pxPerCmH / 10);
          const tickH = mm === 5 ? 8 : 4; // Traço de 5mm mais alto
          hSVG += `<line x1="${mx}" y1="${rt}" x2="${mx}" y2="${rt - tickH}" stroke="var(--clr-ruler-tick)" stroke-width="0.7"/>`;
        }
      }
    }

    this.svgH.innerHTML = hSVG;

    // ── Régua Vertical ──────────────────────────────────────
    this.svgV.setAttribute('width', rt);
    this.svgV.setAttribute('height', ch);
    this.svgV.style.left = '0';
    this.svgV.style.top = `${rt}px`;

    let vSVG = '';
    const pxPerCmV = ch / this.heightCm;

    for (let cm = 0; cm <= this.heightCm; cm++) {
      const y = cm * pxPerCmV;

      // Traço cm
      vSVG += `<line x1="${rt}" y1="${y}" x2="${rt - 12}" y2="${y}" stroke="var(--clr-ruler)" stroke-width="1.2"/>`;

      // Label cm (rotated)
      if (cm < this.heightCm) {
        vSVG += `<text x="${rt - 15}" y="${y + 12}" class="ruler-label ruler-label-v">${cm}</text>`;
      }

      // Subdivisões mm
      if (pxPerCmV > 40 && cm < this.heightCm) {
        for (let mm = 1; mm < 10; mm++) {
          const my = y + mm * (pxPerCmV / 10);
          const tickW = mm === 5 ? 8 : 4;
          vSVG += `<line x1="${rt}" y1="${my}" x2="${rt - tickW}" y2="${my}" stroke="var(--clr-ruler-tick)" stroke-width="0.7"/>`;
        }
      }
    }

    this.svgV.innerHTML = vSVG;
  }

  /**
   * Destrói as réguas e limpa observadores.
   */
  destroy() {
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this.wrapper) this.wrapper.remove();
    this._created = false;
  }
}
