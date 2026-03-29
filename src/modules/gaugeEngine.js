/**
 * ============================================================
 * Gauge Engine — Motor de Cálculo de Amigurumi
 * ============================================================
 * 
 * Motor de cálculo puro (sem dependências de UI) que converte
 * dimensões físicas (cm) em contagens de pontos e carreiras
 * para receitas de amigurumi em crochê.
 * 
 * Fórmulas Fundamentais:
 *   pontos_na_volta = circunferência_cm × pontos_por_cm
 *   num_carreiras    = altura_cm × carreiras_por_cm
 *   circunferência   = π × diâmetro_cm
 * 
 * O gauge é parametrizado pelo tipo de fio e tamanho do gancho.
 * Todas as contagens de pontos são arredondadas para múltiplo de 6
 * (padrão amigurumi: anel mágico com 6 pontos iniciais).
 */

// ── Presets de Gauge ────────────────────────────────────────────
// Cada preset define pontos/cm e carreiras/cm para uma combinação
// de fio + gancho. Baseados em médias reais de gauge amigurumi.
export const GAUGE_PRESETS = {
  fino: {
    label: 'Fino (Linha 1-2)',
    hookSizes: ['2.0mm', '2.5mm', '3.0mm'],
    defaultHook: '2.5mm',
    stitchesPerCm: 2.8,
    rowsPerCm: 3.0,
    stitchWidthCm: 1 / 2.8,   // ~0.357cm
    rowHeightCm: 1 / 3.0,     // ~0.333cm
  },
  medio: {
    label: 'Médio (Fio 3-4)',
    hookSizes: ['3.0mm', '3.5mm', '4.0mm'],
    defaultHook: '3.5mm',
    stitchesPerCm: 2.0,
    rowsPerCm: 2.0,
    stitchWidthCm: 1 / 2.0,   // 0.5cm
    rowHeightCm: 1 / 2.0,     // 0.5cm
  },
  grosso: {
    label: 'Grosso (Fio 5-6)',
    hookSizes: ['4.0mm', '5.0mm', '6.0mm'],
    defaultHook: '5.0mm',
    stitchesPerCm: 1.5,
    rowsPerCm: 1.5,
    stitchWidthCm: 1 / 1.5,   // ~0.667cm
    rowHeightCm: 1 / 1.5,     // ~0.667cm
  },
};

// ── Constantes ──────────────────────────────────────────────────
const BASE_STITCHES = 6;       // Anel mágico padrão
const INC_PER_ROUND = 6;       // Aumento padrão por volta
const MIN_STITCHES = 6;        // Mínimo absoluto
const MAX_ASPECT_RATIO = 5;    // Proporção máxima antes de alerta
const MIN_ASPECT_RATIO = 0.2;  // Proporção mínima antes de alerta

/**
 * Classe principal do motor de cálculo.
 * Instancie com um preset de gauge e use os métodos para calcular.
 */
export class GaugeEngine {
  /**
   * @param {string} yarnType - 'fino', 'medio', ou 'grosso'
   * @param {string} [hookSize] - Tamanho do gancho (ex: '3.5mm')
   */
  constructor(yarnType = 'medio', hookSize = null) {
    this.setGauge(yarnType, hookSize);
  }

  /**
   * Atualiza o gauge com novo tipo de fio e gancho
   */
  setGauge(yarnType, hookSize = null) {
    const preset = GAUGE_PRESETS[yarnType] || GAUGE_PRESETS.medio;
    this.yarnType = yarnType;
    this.hookSize = hookSize || preset.defaultHook;
    this.stitchesPerCm = preset.stitchesPerCm;
    this.rowsPerCm = preset.rowsPerCm;
    this.stitchWidthCm = preset.stitchWidthCm;
    this.rowHeightCm = preset.rowHeightCm;
    this.preset = preset;
  }

  /**
   * Retorna o gauge atual como objeto
   */
  getGauge() {
    return {
      yarnType: this.yarnType,
      hookSize: this.hookSize,
      stitchesPerCm: this.stitchesPerCm,
      rowsPerCm: this.rowsPerCm,
      stitchWidthCm: this.stitchWidthCm,
      rowHeightCm: this.rowHeightCm,
      // Amostra 10×10cm
      sampleStitches: Math.round(this.stitchesPerCm * 10),
      sampleRows: Math.round(this.rowsPerCm * 10),
    };
  }

  // ── Cálculos Fundamentais ───────────────────────────────────

  /**
   * Calcula o número de pontos para uma circunferência dada.
   * Fórmula: pontos = circunferência_cm × pontos_por_cm
   * Resultado arredondado para o múltiplo de 6 mais próximo (≥ MIN_STITCHES).
   * 
   * @param {number} circumferenceCm - Circunferência em centímetros
   * @returns {number} Número de pontos (múltiplo de 6)
   */
  stitchesForCircumference(circumferenceCm) {
    const raw = circumferenceCm * this.stitchesPerCm;
    return this._roundToMultipleOf6(raw);
  }

  /**
   * Calcula o número de pontos na volta para um diâmetro dado.
   * Fórmula: pontos = π × diâmetro_cm × pontos_por_cm
   * 
   * @param {number} diameterCm - Diâmetro em centímetros
   * @returns {number} Número de pontos (múltiplo de 6)
   */
  stitchesForDiameter(diameterCm) {
    const circumference = Math.PI * diameterCm;
    return this.stitchesForCircumference(circumference);
  }

  /**
   * Calcula o número de carreiras para uma altura dada.
   * Fórmula: carreiras = altura_cm × carreiras_por_cm
   * 
   * @param {number} heightCm - Altura em centímetros
   * @returns {number} Número de carreiras (arredondado, ≥ 1)
   */
  rowsForHeight(heightCm) {
    return Math.max(1, Math.round(heightCm * this.rowsPerCm));
  }

  /**
   * Converte contagem de pontos → diâmetro real em cm.
   * Fórmula inversa: diâmetro = pontos / (π × pontos_por_cm)
   * 
   * @param {number} stitchCount - Número de pontos na volta
   * @returns {number} Diâmetro em centímetros
   */
  diameterFromStitches(stitchCount) {
    return stitchCount / (Math.PI * this.stitchesPerCm);
  }

  /**
   * Converte contagem de carreiras → altura real em cm.
   * 
   * @param {number} rowCount - Número de carreiras
   * @returns {number} Altura em centímetros
   */
  heightFromRows(rowCount) {
    return rowCount / this.rowsPerCm;
  }

  // ── Cálculos por Tipo de Forma ──────────────────────────────

  /**
   * Calcula parâmetros de crochê para uma esfera.
   * Esferas em amigurumi: anel mágico com 6pb,
   * aumenta 6 por volta até max, carreiras retas, diminui de volta.
   * 
   * @param {number} diameterCm - Diâmetro desejado em cm
   * @returns {Object} { maxStitches, increaseRounds, evenRounds, decreaseRounds, totalRows, realDiameterCm, realHeightCm }
   */
  calcSphere(diameterCm) {
    const maxStitches = this.stitchesForDiameter(diameterCm);
    const increaseRounds = Math.ceil((maxStitches - BASE_STITCHES) / INC_PER_ROUND);
    const evenRounds = Math.max(1, increaseRounds);
    const decreaseRounds = increaseRounds;
    const totalRows = 1 + increaseRounds + evenRounds + decreaseRounds; // +1 for magic ring

    // Dimensões reais resultantes
    const realDiameterCm = this.diameterFromStitches(maxStitches);
    const realHeightCm = this.heightFromRows(totalRows);

    return {
      maxStitches,
      increaseRounds,
      evenRounds,
      decreaseRounds,
      totalRows,
      realDiameterCm,
      realHeightCm,
    };
  }

  /**
   * Calcula parâmetros de crochê para um elipsoide (esfera achatada/alongada).
   * 
   * @param {number} widthCm - Largura (diâmetro horizontal) em cm
   * @param {number} heightCm - Altura total em cm
   * @returns {Object} Parâmetros calculados
   */
  calcEllipsoid(widthCm, heightCm) {
    const maxStitches = this.stitchesForDiameter(widthCm);
    const totalRowsCm = this.rowsForHeight(heightCm);
    const increaseRounds = Math.ceil((maxStitches - BASE_STITCHES) / INC_PER_ROUND);
    const decreaseRounds = increaseRounds;
    const evenRounds = Math.max(1, totalRowsCm - increaseRounds - decreaseRounds - 1);

    const realWidthCm = this.diameterFromStitches(maxStitches);
    const realHeightCm = this.heightFromRows(1 + increaseRounds + evenRounds + decreaseRounds);

    return {
      maxStitches,
      increaseRounds,
      evenRounds,
      decreaseRounds,
      totalRows: 1 + increaseRounds + evenRounds + decreaseRounds,
      realWidthCm,
      realHeightCm,
    };
  }

  /**
   * Calcula parâmetros para um cilindro (braço, perna, tubo).
   * 
   * @param {number} diameterCm - Diâmetro em cm
   * @param {number} heightCm - Altura em cm
   * @returns {Object} Parâmetros calculados
   */
  calcCylinder(diameterCm, heightCm) {
    const maxStitches = this.stitchesForDiameter(diameterCm);
    const increaseRounds = Math.ceil((maxStitches - BASE_STITCHES) / INC_PER_ROUND);
    const bodyRows = this.rowsForHeight(heightCm);

    const realDiameterCm = this.diameterFromStitches(maxStitches);
    const realHeightCm = this.heightFromRows(bodyRows);

    return {
      maxStitches,
      increaseRounds,
      bodyRows,
      totalRows: 1 + increaseRounds + bodyRows,
      realDiameterCm,
      realHeightCm,
    };
  }

  /**
   * Calcula parâmetros para um cone (parte cônica/afunilada).
   * 
   * @param {number} bottomDiameterCm - Diâmetro da base em cm
   * @param {number} topDiameterCm - Diâmetro do topo em cm
   * @param {number} heightCm - Altura em cm
   * @returns {Object} Parâmetros calculados
   */
  calcCone(bottomDiameterCm, topDiameterCm, heightCm) {
    const maxStitches = this.stitchesForDiameter(bottomDiameterCm);
    const minStitches = Math.max(MIN_STITCHES, this.stitchesForDiameter(topDiameterCm));
    const bodyRows = this.rowsForHeight(heightCm);
    const stitchDiff = maxStitches - minStitches;
    const incRoundsInBody = Math.ceil(stitchDiff / INC_PER_ROUND);
    const incEveryNRows = incRoundsInBody > 0
      ? Math.max(1, Math.floor(bodyRows / incRoundsInBody))
      : Infinity;

    return {
      maxStitches,
      minStitches,
      bodyRows,
      incEveryNRows,
      totalRows: 1 + Math.ceil((minStitches - BASE_STITCHES) / INC_PER_ROUND) + bodyRows,
      realBottomDiameterCm: this.diameterFromStitches(maxStitches),
      realTopDiameterCm: this.diameterFromStitches(minStitches),
      realHeightCm: this.heightFromRows(bodyRows),
    };
  }

  // ── Cálculos de Proporção e Compensação ─────────────────────

  /**
   * Calcula dimensões de todas as partes mantendo proporções
   * relativas, dado um novo target de largura e altura.
   * 
   * Se o usuário altera apenas a altura, a largura de cada parte
   * é ajustada proporcionalmente (e vice-versa).
   * 
   * @param {Array} parts - Array de partes com dimensions originais
   * @param {number} originalWidth - Largura original total em cm
   * @param {number} originalHeight - Altura original total em cm
   * @param {number} targetWidth - Nova largura desejada em cm
   * @param {number} targetHeight - Nova altura desejada em cm
   * @returns {Array} Partes com dimensões recalculadas
   */
  rescalePartsProportionally(parts, originalWidth, originalHeight, targetWidth, targetHeight) {
    const scaleX = targetWidth / originalWidth;
    const scaleY = targetHeight / originalHeight;

    return parts.map(part => {
      const d = { ...part.dimensions };
      const p = { ...part.position };

      // Escalar dimensões horizontais pelo fator X
      if (d.radius !== undefined) d.radius *= scaleX;
      if (d.radiusX !== undefined) d.radiusX *= scaleX;
      if (d.radiusBottom !== undefined) d.radiusBottom *= scaleX;
      if (d.radiusTop !== undefined) d.radiusTop *= scaleX;

      // Escalar dimensão vertical pelo fator Y
      if (d.height !== undefined) d.height *= scaleY;
      if (d.radiusY !== undefined) d.radiusY *= scaleY;

      // Escalar posições
      p.x *= scaleX;
      p.y *= scaleY;

      return {
        ...part,
        dimensions: d,
        position: p,
      };
    });
  }

  /**
   * Calcula o bounding box total das partes (largura e altura totais).
   * 
   * @param {Array} parts - Array de partes com dimensions e position
   * @returns {{ width: number, height: number }}
   */
  calculateTotalBounds(parts) {
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;

    parts.forEach(part => {
      const d = part.dimensions;
      const p = part.position;

      const halfWidth = d.radiusX || d.radius || d.radiusBottom || (d.height / 4) || 1;
      const halfHeight = (d.height || (d.radius * 2)) / 2;

      minX = Math.min(minX, p.x - halfWidth);
      maxX = Math.max(maxX, p.x + halfWidth);
      minY = Math.min(minY, p.y - halfHeight);
      maxY = Math.max(maxY, p.y + halfHeight);
    });

    return {
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    };
  }

  // ── Validação de Proporção ──────────────────────────────────

  /**
   * Valida se as dimensões dadas produzem um amigurumi viável.
   * Retorna lista de alertas (vazia se tudo ok).
   * 
   * @param {number} widthCm - Largura total em cm
   * @param {number} heightCm - Altura total em cm
   * @param {Array} [parts] - Opcionalmente, partes individuais para validar
   * @returns {Array<{type: string, message: string}>} Lista de alertas
   */
  validate(widthCm, heightCm, parts = []) {
    const warnings = [];
    const ratio = heightCm / widthCm;

    // Verificar proporção geral
    if (ratio > MAX_ASPECT_RATIO) {
      warnings.push({
        type: 'danger',
        message: `Proporção altura/largura muito extrema (${ratio.toFixed(1)}:1). O amigurumi ficará muito fino e difícil de manter a forma. Considere aumentar a largura.`,
      });
    }

    if (ratio < MIN_ASPECT_RATIO) {
      warnings.push({
        type: 'danger',
        message: `Proporção altura/largura muito achatada (1:${(1 / ratio).toFixed(1)}). O amigurumi ficará muito baixo e largo. Considere aumentar a altura.`,
      });
    }

    // Verificar tamanho mínimo
    if (widthCm < 3) {
      warnings.push({
        type: 'warning',
        message: `Largura de ${widthCm}cm é muito pequena. Recomendado mínimo de 3cm para conseguir trabalhar os pontos.`,
      });
    }

    if (heightCm < 3) {
      warnings.push({
        type: 'warning',
        message: `Altura de ${heightCm}cm é muito pequena. Amigurumis muito pequenos são difíceis de montar.`,
      });
    }

    // Verificar tamanho máximo
    if (widthCm > 40 || heightCm > 40) {
      warnings.push({
        type: 'info',
        message: `Dimensões grandes (${widthCm}×${heightCm}cm). Vai precisar de muito fio e enchimento. Considere usar fio grosso.`,
      });
    }

    // Validar partes individuais
    parts.forEach(part => {
      const d = part.dimensions;
      const diam = (d.radius || d.radiusX || d.radiusBottom || 0) * 2;
      const stitches = this.stitchesForDiameter(diam);

      if (stitches < MIN_STITCHES) {
        warnings.push({
          type: 'warning',
          message: `"${part.name}" tem diâmetro muito pequeno (${diam.toFixed(1)}cm → ${stitches} pontos). Mínimo recomendado: 6 pontos.`,
        });
      }
    });

    return warnings;
  }

  // ── Utilidades Internas ─────────────────────────────────────

  /**
   * Arredonda para o múltiplo de 6 mais próximo (≥ MIN_STITCHES).
   * @private
   */
  _roundToMultipleOf6(n) {
    const result = Math.round(n / 6) * 6;
    return Math.max(MIN_STITCHES, result);
  }
}
