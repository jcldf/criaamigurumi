/**
 * ============================================================
 * Recipe Output Module (Refatorado)
 * ============================================================
 * 
 * Renderiza a receita de amigurumi gerada como HTML premium,
 * com dimensões reais em cm ao lado de cada parte,
 * alertas de validação, e funcionalidades de cópia/impressão.
 * 
 * Renomeado para "Criador de Amigurumis".
 */

export class RecipeOutput {
  constructor() {
    this.container = null;
    this.recipe = null;
  }

  init(containerId = 'recipe-content') {
    this.container = document.getElementById(containerId);
  }

  /**
   * Renderiza a receita completa no DOM.
   * @param {Object} recipe - Do PatternGenerator
   */
  render(recipe) {
    this.recipe = recipe;
    if (!this.container) return;
    this.container.innerHTML = '';
    this.container.classList.remove('hidden');

    // Alertas de validação (se houver)
    if (recipe.warnings && recipe.warnings.length > 0) {
      this._renderWarnings(recipe.warnings);
    }

    // Cabeçalho
    this._renderHeader(recipe);

    // Dimensões gerais
    if (recipe.dimensions && recipe.dimensions.width && recipe.dimensions.height) {
      this._renderDimensionsOverview(recipe.dimensions);
    }

    // Materiais
    this._renderMaterials(recipe.materials);

    // Abreviações
    this._renderAbbreviations(recipe.abbreviations);

    // Gauge
    this._renderGauge(recipe.gauge);

    // Cada parte do corpo
    recipe.parts.forEach(part => {
      this._renderPart(part);
    });

    // Montagem
    this._renderAssembly(recipe.assembly);

    // Estatísticas
    this._renderStats(recipe);
  }

  // ── Seções de Renderização ──────────────────────────────────

  _renderWarnings(warnings) {
    const section = document.createElement('div');
    section.className = 'recipe-section recipe-warnings';
    section.innerHTML = warnings.map(w => {
      const icon = w.type === 'danger' ? '🚫' : w.type === 'warning' ? '⚠️' : 'ℹ️';
      return `<div class="recipe-alert recipe-alert-${w.type}">${icon} ${w.message}</div>`;
    }).join('');
    this.container.appendChild(section);
  }

  _renderHeader(recipe) {
    const section = document.createElement('div');
    section.className = 'recipe-section';
    section.innerHTML = `
      <div class="recipe-section-title">🧶 ${recipe.title}</div>
      <p style="color: var(--clr-text-light); font-size: var(--fs-sm);">
        Receita gerada automaticamente pelo Criador de Amigurumis. Todas as contagens de pontos
        foram verificadas matematicamente para garantir precisão.
      </p>
    `;
    this.container.appendChild(section);
  }

  _renderDimensionsOverview(dimensions) {
    const section = document.createElement('div');
    section.className = 'recipe-section';
    section.innerHTML = `
      <div class="recipe-section-title">📏 Dimensões Alvo</div>
      <div class="recipe-dimensions-grid">
        <div class="recipe-dim-card">
          <span class="recipe-dim-value">${dimensions.width.toFixed(1)}<small>cm</small></span>
          <span class="recipe-dim-label">Largura</span>
        </div>
        <div class="recipe-dim-card">
          <span class="recipe-dim-value">${dimensions.height.toFixed(1)}<small>cm</small></span>
          <span class="recipe-dim-label">Altura</span>
        </div>
      </div>
    `;
    this.container.appendChild(section);
  }

  _renderMaterials(materials) {
    const section = document.createElement('div');
    section.className = 'recipe-section';
    let html = '<div class="recipe-section-title">📦 Materiais</div><div class="recipe-materials">';
    materials.forEach(mat => {
      const colorDot = mat.color
        ? `<span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${mat.color};border:1px solid rgba(0,0,0,0.1);vertical-align:middle;margin-right:4px;"></span>`
        : '';
      html += `<div class="material-item"><span class="material-icon">${mat.icon}</span><span>${colorDot}${mat.text}</span></div>`;
    });
    html += '</div>';
    section.innerHTML = html;
    this.container.appendChild(section);
  }

  _renderAbbreviations(abbreviations) {
    const section = document.createElement('div');
    section.className = 'recipe-section';
    let html = '<div class="recipe-section-title">📖 Abreviações</div><div class="recipe-abbreviations">';
    abbreviations.forEach(abbr => {
      html += `<div class="abbrev-item"><span class="abbrev-code">${abbr.code}</span><span>— ${abbr.desc}</span></div>`;
    });
    html += '</div>';
    section.innerHTML = html;
    this.container.appendChild(section);
  }

  _renderGauge(gauge) {
    const section = document.createElement('div');
    section.className = 'recipe-section';

    if (gauge) {
      section.innerHTML = `
        <div class="recipe-section-title">📐 Gauge (Amostra)</div>
        <div class="recipe-note">
          <strong>${gauge.sampleStitches} pontos × ${gauge.sampleRows} carreiras = 10cm × 10cm</strong><br>
          Fio: ${gauge.yarnType === 'fino' ? 'Fino' : gauge.yarnType === 'grosso' ? 'Grosso' : 'Médio'} | 
          Agulha: ${gauge.hookSize} | 
          ${gauge.stitchesPerCm} pt/cm × ${gauge.rowsPerCm} carr/cm<br>
          <em>Ajuste o tamanho da agulha se necessário para atingir o gauge.</em>
        </div>
      `;
    } else {
      section.innerHTML = `
        <div class="recipe-section-title">📐 Gauge (Amostra)</div>
        <div class="recipe-note">
          <strong>20 pontos × 20 carreiras = 10cm × 10cm</strong><br>
          Use agulha de crochê 3.5mm com fio de espessura média.
        </div>
      `;
    }
    this.container.appendChild(section);
  }

  _renderPart(part) {
    const section = document.createElement('div');
    section.className = 'recipe-section recipe-part';

    let html = `
      <div class="recipe-part-header">
        <div class="recipe-part-title">
          <span class="recipe-part-color" style="background:${part.color || '#ddd'}"></span>
          ${part.name}
          ${part.mirror ? `<span class="recipe-part-badge">faça 2× — repetir para ${part.mirror}</span>` : ''}
        </div>
    `;

    // Dimensões reais da parte (fidelidade modelo ↔ receita)
    if (part.realDimensions) {
      const rd = part.realDimensions;
      let dimText = `${rd.tipo}`;
      if (rd.diametro) dimText += ` — ⌀ ${rd.diametro.toFixed(1)}cm`;
      if (rd.largura) dimText += ` — largura: ${rd.largura.toFixed(1)}cm`;
      if (rd.base) dimText += ` — base: ${rd.base.toFixed(1)}cm, topo: ${rd.topo.toFixed(1)}cm`;
      if (rd.altura) dimText += `, altura: ${rd.altura.toFixed(1)}cm`;
      html += `<div class="recipe-part-dims">📏 ${dimText}</div>`;
    } else {
      const dimInfo = this._formatDimensions(part);
      if (dimInfo) html += `<div class="recipe-note">${dimInfo}</div>`;
    }

    html += `</div>`;

    // Carreiras
    part.rows.forEach(row => {
      if (row.stitchCount === null) {
        if (row.details === 'nota') {
          html += `<div class="recipe-note">💡 ${row.instruction}</div>`;
        } else {
          html += `<div class="recipe-note">✨ ${row.instruction}</div>`;
        }
      } else {
        html += `
          <div class="recipe-row">
            <span class="row-label">Carr ${row.row}.</span>
            <span class="row-instruction">${row.instruction}</span>
            <span class="row-count">[${row.stitchCount}]</span>
          </div>
        `;
      }
    });

    section.innerHTML = html;
    this.container.appendChild(section);
  }

  _renderAssembly(assembly) {
    const section = document.createElement('div');
    section.className = 'recipe-section';
    let html = '<div class="recipe-section-title">🧩 Guia de Montagem</div>';
    assembly.forEach(step => {
      html += `<div class="assembly-step"><span class="assembly-number">${step.step}</span><span class="assembly-text">${step.text}</span></div>`;
    });
    section.innerHTML = html;
    this.container.appendChild(section);
  }

  _renderStats(recipe) {
    const section = document.createElement('div');
    section.className = 'recipe-section';
    section.innerHTML = `
      <div class="recipe-section-title">📊 Estatísticas</div>
      <div class="recipe-materials">
        <div class="material-item"><span class="material-icon">🔢</span> Total de pontos: ~${recipe.totalStitches}</div>
        <div class="material-item"><span class="material-icon">🧶</span> Fio estimado: ~${recipe.estimatedYarn}m</div>
        <div class="material-item"><span class="material-icon">📏</span> Peças: ${recipe.parts.length}</div>
        <div class="material-item"><span class="material-icon">⏱️</span> Tempo estimado: ${this._estimateTime(recipe.totalStitches)}</div>
      </div>
    `;
    this.container.appendChild(section);
  }

  // ── Utilidades ──────────────────────────────────────────────

  _formatDimensions(part) {
    const d = part.dimensions;
    if (!d) return '';
    switch (part.type) {
      case 'sphere': return `Esfera — diâmetro: ~${(d.radius * 2).toFixed(1)}cm`;
      case 'ellipsoid': return `Elipsoide — largura: ~${((d.radiusX || d.radius) * 2).toFixed(1)}cm, altura: ~${d.height.toFixed(1)}cm`;
      case 'cylinder': return `Cilindro — diâmetro: ~${(d.radius * 2).toFixed(1)}cm, altura: ~${d.height.toFixed(1)}cm`;
      case 'cone': return `Cone — base: ~${((d.radiusBottom || d.radius) * 2).toFixed(1)}cm, topo: ~${((d.radiusTop || d.radius * 0.3) * 2).toFixed(1)}cm, altura: ~${d.height.toFixed(1)}cm`;
      default: return '';
    }
  }

  _estimateTime(totalStitches) {
    const minutes = Math.round(totalStitches / 40);
    if (minutes < 60) return `${minutes} minutos`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h${mins > 0 ? mins + 'min' : ''}`;
  }

  /**
   * Gera versão em texto puro para clipboard.
   */
  getPlainText() {
    if (!this.recipe) return '';

    let text = '';
    text += `${this.recipe.title}\n`;
    text += `${'='.repeat(40)}\n\n`;

    text += `MATERIAIS\n${'-'.repeat(20)}\n`;
    this.recipe.materials.forEach(m => { text += `• ${m.text}\n`; });

    text += `\nABREVIAÇÕES\n${'-'.repeat(20)}\n`;
    this.recipe.abbreviations.forEach(a => { text += `${a.code} — ${a.desc}\n`; });

    if (this.recipe.gauge) {
      text += `\nGAUGE: ${this.recipe.gauge.sampleStitches} pontos × ${this.recipe.gauge.sampleRows} carreiras = 10cm × 10cm\n`;
      text += `Agulha: ${this.recipe.gauge.hookSize}\n\n`;
    }

    if (this.recipe.dimensions && this.recipe.dimensions.width) {
      text += `DIMENSÕES: ${this.recipe.dimensions.width.toFixed(1)}cm × ${this.recipe.dimensions.height.toFixed(1)}cm\n\n`;
    }

    this.recipe.parts.forEach(part => {
      text += `${'='.repeat(40)}\n`;
      text += `${part.name}${part.mirror ? ` (faça 2x)` : ''}\n`;
      if (part.realDimensions) {
        const rd = part.realDimensions;
        text += `${rd.tipo}`;
        if (rd.diametro) text += ` — ⌀ ${rd.diametro.toFixed(1)}cm`;
        if (rd.largura) text += ` — largura: ${rd.largura.toFixed(1)}cm`;
        if (rd.altura) text += `, altura: ${rd.altura.toFixed(1)}cm`;
        text += '\n';
      }
      text += `${'='.repeat(40)}\n`;

      part.rows.forEach(row => {
        if (row.stitchCount === null) {
          text += `${row.instruction}\n`;
        } else {
          text += `Carr ${row.row}. ${row.instruction} [${row.stitchCount}]\n`;
        }
      });
      text += '\n';
    });

    text += `GUIA DE MONTAGEM\n${'-'.repeat(20)}\n`;
    this.recipe.assembly.forEach(step => { text += `${step.step}. ${step.text}\n`; });

    text += `\n--- Gerado pelo Criador de Amigurumis ---\n`;
    return text;
  }
}
