/**
 * ============================================================
 * Amigurumi Pattern Generator Engine (Refatorado)
 * ============================================================
 * 
 * Converte primitivas geométricas 3D em receitas de crochê
 * matematicamente precisas para amigurumi.
 * 
 * Refatoração:
 * - Agora usa GaugeEngine para cálculos parametrizados
 * - Aceita gauge configurável (tipo de fio, gancho)
 * - Inclui dimensões reais (cm) em cada parte da receita
 * - Validação de proporções via GaugeEngine.validate()
 * 
 * Matemática Central:
 * - Amigurumi trabalhado em espiral contínua
 * - Esferas: regra dos 6 aumentos (anel mágico com 6pb)
 * - Cilindros: base circular + voltas uniformes
 * - Elipsoides: taxa de aumento variável
 */

import { GaugeEngine } from './gaugeEngine.js';

export class PatternGenerator {
  /**
   * @param {string} [yarnType='medio'] - Tipo de fio
   * @param {string} [hookSize=null] - Tamanho do gancho
   */
  constructor(yarnType = 'medio', hookSize = null) {
    this.gaugeEngine = new GaugeEngine(yarnType, hookSize);
    this.recipe = null;
  }

  /**
   * Atualiza o gauge do gerador.
   */
  setGauge(yarnType, hookSize) {
    this.gaugeEngine.setGauge(yarnType, hookSize);
  }

  /**
   * Gera a receita completa de amigurumi a partir das partes do corpo.
   * 
   * @param {Array} parts - Do ShapeDecomposer
   * @param {number} [totalWidth] - Largura total alvo em cm
   * @param {number} [totalHeight] - Altura total alvo em cm
   * @returns {Object} Receita completa com materiais, abreviações, partes e montagem
   */
  generate(parts, totalWidth = null, totalHeight = null) {
    const gauge = this.gaugeEngine.getGauge();

    const recipeParts = parts
      .filter(p => p.visible !== false)
      .map(part => this._generatePartPattern(part));

    // Calcular estimativa de fio (~2m para cada 20 pontos)
    let totalStitches = 0;
    recipeParts.forEach(rp => {
      rp.rows.forEach(row => {
        totalStitches += row.stitchCount || 0;
      });
    });
    const yarnMeters = Math.ceil(totalStitches * 0.1);

    // Validar proporções se dimensões totais fornecidas
    let warnings = [];
    if (totalWidth && totalHeight) {
      warnings = this.gaugeEngine.validate(totalWidth, totalHeight, parts);
    }

    this.recipe = {
      title: 'Amigurumi Personalizado — Criador de Amigurumis',
      materials: this._getMaterials(parts, yarnMeters),
      abbreviations: this._getAbbreviations(),
      gauge: gauge,
      parts: recipeParts,
      assembly: this._generateAssembly(parts),
      totalStitches,
      estimatedYarn: yarnMeters,
      warnings,
      dimensions: {
        width: totalWidth,
        height: totalHeight,
      },
    };

    this._validateRecipe(this.recipe);
    return this.recipe;
  }

  // ── Geração de Padrão por Parte ─────────────────────────────

  _generatePartPattern(part) {
    const { type, dimensions, name, color } = part;
    const ge = this.gaugeEngine;

    let rows;
    let realDimensions = {};

    switch (type) {
      case 'sphere': {
        const calc = ge.calcSphere(dimensions.radius * 2);
        rows = this._spherePattern(dimensions.radius * 2);
        realDimensions = {
          diametro: calc.realDiameterCm,
          altura: calc.realHeightCm,
          tipo: 'Esfera',
        };
        break;
      }
      case 'ellipsoid': {
        const widthCm = (dimensions.radiusX || dimensions.radius || 2) * 2;
        const heightCm = dimensions.height || (dimensions.radiusY || 2) * 2;
        const calc = ge.calcEllipsoid(widthCm, heightCm);
        rows = this._ellipsoidPattern(dimensions);
        realDimensions = {
          largura: calc.realWidthCm,
          altura: calc.realHeightCm,
          tipo: 'Elipsoide',
        };
        break;
      }
      case 'cylinder': {
        const calc = ge.calcCylinder(dimensions.radius * 2, dimensions.height);
        rows = this._cylinderPattern(dimensions.radius * 2, dimensions.height);
        realDimensions = {
          diametro: calc.realDiameterCm,
          altura: calc.realHeightCm,
          tipo: 'Cilindro',
        };
        break;
      }
      case 'cone': {
        const calc = ge.calcCone(
          (dimensions.radiusBottom || 1.5) * 2,
          (dimensions.radiusTop || 0.5) * 2,
          dimensions.height || 3
        );
        rows = this._conePattern(dimensions);
        realDimensions = {
          base: calc.realBottomDiameterCm,
          topo: calc.realTopDiameterCm,
          altura: calc.realHeightCm,
          tipo: 'Cone',
        };
        break;
      }
      default:
        rows = this._spherePattern(dimensions.radius * 2 || dimensions.height);
        realDimensions = { tipo: 'Indefinido' };
    }

    return {
      name,
      color,
      type,
      dimensions,
      realDimensions,
      rows,
      totalRows: rows.filter(r => r.stitchCount !== null).length,
      quantity: 1,
      mirror: name.includes('Esq.') ? name.replace('Esq.', 'Dir.') : null,
    };
  }

  // ── Padrões por Tipo de Forma ───────────────────────────────

  /**
   * Padrão de esfera (forma mais comum em amigurumi).
   * Usa a regra clássica de 6 aumentos por volta.
   */
  _spherePattern(diameterCm) {
    const ge = this.gaugeEngine;
    const circumferenceCm = Math.PI * diameterCm;
    let maxStitches = ge.stitchesForCircumference(circumferenceCm);
    maxStitches = Math.max(12, maxStitches);

    const rows = [];
    let currentStitches = 6;
    let rowNum = 1;

    // Volta 1: Anel mágico
    rows.push({
      row: rowNum++,
      instruction: `6 pb em AM`,
      stitchCount: 6,
      details: 'Anel mágico',
    });

    // Voltas de aumento
    while (currentStitches < maxStitches) {
      const prevStitches = currentStitches;
      currentStitches += 6;
      if (currentStitches > maxStitches) currentStitches = maxStitches;

      const pbBetween = Math.floor(prevStitches / 6) - 1;
      let instruction;

      if (pbBetween < 0) {
        instruction = `aum ×6`;
      } else if (pbBetween === 0) {
        instruction = `(pb, aum) ×6`;
      } else {
        instruction = `(${pbBetween}pb, aum) ×6`;
      }

      rows.push({
        row: rowNum++,
        instruction,
        stitchCount: currentStitches,
        details: `+6 aum`,
      });
    }

    // Voltas retas (corpo da esfera)
    const numIncreaseRounds = rows.length - 1;
    const numEvenRounds = Math.max(1, numIncreaseRounds);

    if (numEvenRounds === 1) {
      rows.push({
        row: rowNum++,
        instruction: `${currentStitches} pb`,
        stitchCount: currentStitches,
        details: `1 volta`,
      });
    } else {
      const startRow = rowNum;
      const endRow = rowNum + numEvenRounds - 1;
      rows.push({
        row: `${startRow}-${endRow}`,
        instruction: `${currentStitches} pb`,
        stitchCount: currentStitches,
        details: `${numEvenRounds} voltas`,
      });
      rowNum += numEvenRounds;
    }

    // Lembrete de enchimento
    rows.push({
      row: null,
      instruction: 'Encha com fibra de enchimento.',
      stitchCount: null,
      details: 'nota',
    });

    // Voltas de diminuição (espelho do aumento)
    while (currentStitches > 6) {
      const prevStitches = currentStitches;
      currentStitches -= 6;
      if (currentStitches < 6) currentStitches = 6;

      const pbBetween = Math.floor(currentStitches / 6) - 1;
      let instruction;

      if (pbBetween < 0 || currentStitches <= 6) {
        instruction = `dim ×6`;
      } else if (pbBetween === 0) {
        instruction = `(pb, dim) ×6`;
      } else {
        instruction = `(${pbBetween}pb, dim) ×6`;
      }

      rows.push({
        row: rowNum++,
        instruction,
        stitchCount: currentStitches,
        details: `-${prevStitches - currentStitches} dim`,
      });
    }

    rows.push({
      row: null,
      instruction: 'Feche, arremate e esconda as pontas.',
      stitchCount: null,
      details: 'finalização',
    });

    return rows;
  }

  /**
   * Padrão de elipsoide (esfera achatada/alongada).
   */
  _ellipsoidPattern(dimensions) {
    const ge = this.gaugeEngine;
    const widthCm = (dimensions.radiusX || dimensions.radius || 2) * 2;
    const heightCm = dimensions.height || (dimensions.radiusY || 2) * 2;

    let maxStitches = ge.stitchesForDiameter(widthCm);
    maxStitches = Math.max(12, maxStitches);

    const totalRowsCm = ge.rowsForHeight(heightCm);
    const incRounds = Math.ceil((maxStitches - 6) / 6);
    const decRounds = incRounds;
    const evenRounds = Math.max(1, Math.round(totalRowsCm - incRounds - decRounds - 1));

    const rows = [];
    let currentStitches = 6;
    let rowNum = 1;

    rows.push({
      row: rowNum++,
      instruction: `6 pb em AM`,
      stitchCount: 6,
      details: 'Anel mágico',
    });

    while (currentStitches < maxStitches) {
      const prevStitches = currentStitches;
      currentStitches += 6;
      if (currentStitches > maxStitches) currentStitches = maxStitches;

      const pbBetween = Math.floor(prevStitches / 6) - 1;
      let instruction;
      if (pbBetween < 0) instruction = `aum ×6`;
      else if (pbBetween === 0) instruction = `(pb, aum) ×6`;
      else instruction = `(${pbBetween}pb, aum) ×6`;

      rows.push({ row: rowNum++, instruction, stitchCount: currentStitches, details: `+6 aum` });
    }

    if (evenRounds === 1) {
      rows.push({ row: rowNum++, instruction: `${currentStitches} pb`, stitchCount: currentStitches, details: '1 volta' });
    } else {
      rows.push({ row: `${rowNum}-${rowNum + evenRounds - 1}`, instruction: `${currentStitches} pb`, stitchCount: currentStitches, details: `${evenRounds} voltas` });
      rowNum += evenRounds;
    }

    rows.push({ row: null, instruction: 'Encha com fibra de enchimento.', stitchCount: null, details: 'nota' });

    while (currentStitches > 6) {
      const prevStitches = currentStitches;
      currentStitches -= 6;
      if (currentStitches < 6) currentStitches = 6;

      const pbBetween = Math.floor(currentStitches / 6) - 1;
      let instruction;
      if (pbBetween < 0 || currentStitches <= 6) instruction = `dim ×6`;
      else if (pbBetween === 0) instruction = `(pb, dim) ×6`;
      else instruction = `(${pbBetween}pb, dim) ×6`;

      rows.push({ row: rowNum++, instruction, stitchCount: currentStitches, details: `-${prevStitches - currentStitches} dim` });
    }

    rows.push({ row: null, instruction: 'Feche, arremate e esconda as pontas. Deixe uma linha longa para costura.', stitchCount: null, details: 'finalização' });

    return rows;
  }

  /**
   * Padrão de cilindro (braços, pernas, tubos).
   */
  _cylinderPattern(diameterCm, heightCm) {
    const ge = this.gaugeEngine;
    let maxStitches = ge.stitchesForDiameter(diameterCm);
    maxStitches = Math.max(6, maxStitches);

    const totalBodyRows = Math.max(2, ge.rowsForHeight(heightCm));

    const rows = [];
    let currentStitches = 6;
    let rowNum = 1;

    rows.push({ row: rowNum++, instruction: `6 pb em AM`, stitchCount: 6, details: 'Anel mágico' });

    while (currentStitches < maxStitches) {
      const prevStitches = currentStitches;
      currentStitches += 6;
      if (currentStitches > maxStitches) currentStitches = maxStitches;

      const pbBetween = Math.floor(prevStitches / 6) - 1;
      let instruction;
      if (pbBetween < 0) instruction = `aum ×6`;
      else if (pbBetween === 0) instruction = `(pb, aum) ×6`;
      else instruction = `(${pbBetween}pb, aum) ×6`;

      rows.push({ row: rowNum++, instruction, stitchCount: currentStitches, details: `+6 aum` });
    }

    if (totalBodyRows === 1) {
      rows.push({ row: rowNum++, instruction: `${currentStitches} pb`, stitchCount: currentStitches, details: '1 volta' });
    } else {
      rows.push({ row: `${rowNum}-${rowNum + totalBodyRows - 1}`, instruction: `${currentStitches} pb`, stitchCount: currentStitches, details: `${totalBodyRows} voltas` });
      rowNum += totalBodyRows;
    }

    rows.push({ row: null, instruction: 'Encha levemente com fibra.', stitchCount: null, details: 'nota' });
    rows.push({ row: null, instruction: 'Arremate deixando uma linha longa para costura.', stitchCount: null, details: 'finalização' });

    return rows;
  }

  /**
   * Padrão de cone (parte cônica/afunilada).
   */
  _conePattern(dimensions) {
    const ge = this.gaugeEngine;
    const bottomDiameter = (dimensions.radiusBottom || 1.5) * 2;
    const topDiameter = (dimensions.radiusTop || 0.5) * 2;
    const heightCm = dimensions.height || 3;

    let maxStitches = ge.stitchesForDiameter(bottomDiameter);
    maxStitches = Math.max(12, maxStitches);
    let minStitches = ge.stitchesForDiameter(topDiameter);
    minStitches = Math.max(6, minStitches);

    const rows = [];
    let currentStitches = 6;
    let rowNum = 1;

    rows.push({ row: rowNum++, instruction: `6 pb em AM`, stitchCount: 6, details: 'Anel mágico' });

    while (currentStitches < minStitches) {
      const prevStitches = currentStitches;
      currentStitches += 6;
      if (currentStitches > minStitches) currentStitches = minStitches;

      const pbBetween = Math.floor(prevStitches / 6) - 1;
      let instruction;
      if (pbBetween < 0) instruction = `aum ×6`;
      else if (pbBetween === 0) instruction = `(pb, aum) ×6`;
      else instruction = `(${pbBetween}pb, aum) ×6`;

      rows.push({ row: rowNum++, instruction, stitchCount: currentStitches, details: `+6 aum` });
    }

    const heightRows = Math.max(2, ge.rowsForHeight(heightCm));
    const stitchDiff = maxStitches - minStitches;
    const incEveryNRows = stitchDiff > 0 ? Math.max(1, Math.floor(heightRows / (stitchDiff / 6))) : Infinity;

    let bodyRowCount = 0;
    while (bodyRowCount < heightRows) {
      if (currentStitches < maxStitches && bodyRowCount % incEveryNRows === 0 && bodyRowCount > 0) {
        currentStitches += 6;
        if (currentStitches > maxStitches) currentStitches = maxStitches;

        const pbBetween = Math.floor((currentStitches - 6) / 6) - 1;
        let instruction;
        if (pbBetween <= 0) instruction = `(pb, aum) ×6`;
        else instruction = `(${pbBetween}pb, aum) ×6`;

        rows.push({ row: rowNum++, instruction, stitchCount: currentStitches, details: `+6 aum (alargando)` });
      } else {
        rows.push({ row: rowNum++, instruction: `${currentStitches} pb`, stitchCount: currentStitches, details: '' });
      }
      bodyRowCount++;
    }

    rows.push({ row: null, instruction: 'Encha levemente com fibra. Arremate deixando linha para costura.', stitchCount: null, details: 'finalização' });

    return rows;
  }

  // ── Materiais, Abreviações, Montagem ────────────────────────

  _getMaterials(parts, yarnMeters) {
    const gauge = this.gaugeEngine.getGauge();
    const uniqueColors = [...new Set(parts.map(p => p.color))];
    const materials = [
      { icon: '🧶', text: `Fio ${gauge.yarnType === 'fino' ? 'fino' : gauge.yarnType === 'grosso' ? 'grosso' : 'médio'} (algodão ou acrílico) — ~${yarnMeters}m total` },
    ];

    uniqueColors.forEach((color, i) => {
      materials.push({ icon: '🎨', text: `Cor ${i + 1}: ${this._getColorName(color)}`, color });
    });

    materials.push(
      { icon: '🪝', text: `Agulha de crochê ${gauge.hookSize}` },
      { icon: '👀', text: 'Olhos de segurança 8-10mm (se aplicável)' },
      { icon: '🧸', text: 'Fibra de enchimento (poliéster)' },
      { icon: '🪡', text: 'Agulha de tapeçaria' },
      { icon: '✂️', text: 'Tesoura' },
    );

    return materials;
  }

  _getAbbreviations() {
    return [
      { code: 'AM', desc: 'Anel Mágico' },
      { code: 'pb', desc: 'Ponto Baixo' },
      { code: 'aum', desc: 'Aumento (2 pb no mesmo ponto)' },
      { code: 'dim', desc: 'Diminuição (2 pb juntos)' },
      { code: 'corr', desc: 'Correntinha' },
      { code: 'pbx', desc: 'Ponto Baixíssimo' },
      { code: 'BLO', desc: 'Pela Alça de Trás (Back Loop Only)' },
      { code: 'FLO', desc: 'Apenas o Aro da Frente (Front Loop Only)' },
      { code: 'mpa', desc: 'Meio Ponto Alto' },
      { code: 'pa', desc: 'Ponto Alto' },
    ];
  }

  _generateAssembly(parts) {
    const ge = this.gaugeEngine;
    const assembly = [];
    let stepNum = 1;

    const heads = parts.filter(p => p.name.includes('Cabeça'));
    const bodies = parts.filter(p => p.name.includes('Corpo') || p.name.includes('Centro'));
    const ears = parts.filter(p => p.name.includes('Orelha'));
    const arms = parts.filter(p => p.name.includes('Braço'));
    const legs = parts.filter(p => p.name.includes('Perna') || p.name.includes('Pé'));
    const others = parts.filter(p =>
      !p.name.includes('Cabeça') && !p.name.includes('Corpo') &&
      !p.name.includes('Centro') && !p.name.includes('Orelha') &&
      !p.name.includes('Braço') && !p.name.includes('Perna') &&
      !p.name.includes('Pé')
    );

    if (bodies.length && heads.length) {
      assembly.push({ step: stepNum++, text: `Costure a Cabeça ao Corpo. Posicione centralizada no topo do corpo. Use pontos invisíveis ao redor da base da cabeça.` });
    }

    if (ears.length) {
      assembly.push({ step: stepNum++, text: `Costure as Orelhas no topo da cabeça, simétricas, com ~3 pontos de distância entre elas.` });
    }

    if (arms.length) {
      const armRow = Math.round((bodies[0]?.dimensions?.height || 5) * ge.rowsPerCm / 2 + 1);
      assembly.push({ step: stepNum++, text: `Costure os Braços nas laterais do corpo, na carreira ${armRow}, simétricos. Não encha muito.` });
    }

    if (legs.length) {
      assembly.push({ step: stepNum++, text: `Costure as Pernas/Pés na base do corpo, com ~2-4 pontos de distância entre elas.` });
    }

    others.forEach(part => {
      assembly.push({ step: stepNum++, text: `Costure a parte "${part.name}" na posição adequada conforme o modelo 3D.` });
    });

    assembly.push({ step: stepNum++, text: 'Insira os olhos de segurança na cabeça (entre as carreiras 4-6 do rosto, com ~4-6 pontos de distância). Opcional: borde boca e detalhes.' });
    assembly.push({ step: stepNum++, text: 'Esconda todas as pontas de linha restantes com a agulha de tapeçaria. Seu amigurumi está pronto! 🎉' });

    return assembly;
  }

  _validateRecipe(recipe) {
    recipe.parts.forEach(part => {
      let prevCount = 0;
      part.rows.forEach((row, i) => {
        if (row.stitchCount === null) return;
        if (i === 0) { prevCount = row.stitchCount; return; }
        if (row.stitchCount > 6 && row.stitchCount % 6 !== 0) {
          console.warn(`[AVISO] ${part.name}, Carr ${row.row}: contagem ${row.stitchCount} não é múltiplo de 6`);
        }
        prevCount = row.stitchCount;
      });
    });
  }

  _getColorName(color) {
    if (!color) return 'Cor principal';
    if (typeof color !== 'string') return 'Cor personalizada';

    const c = color.toLowerCase();
    if (c.includes('0,0,0') || c === '#000000') return 'Preto';

    let r = 128, g = 128, b = 128;
    const rgbMatch = c.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    const hexMatch = c.match(/#([0-9a-f]{6})/);

    if (rgbMatch) { r = parseInt(rgbMatch[1]); g = parseInt(rgbMatch[2]); b = parseInt(rgbMatch[3]); }
    else if (hexMatch) { r = parseInt(hexMatch[1].substr(0, 2), 16); g = parseInt(hexMatch[1].substr(2, 2), 16); b = parseInt(hexMatch[1].substr(4, 2), 16); }

    const brightness = (r + g + b) / 3;
    if (brightness > 220) return 'Branco/Creme';
    if (brightness < 40) return 'Preto/Escuro';
    if (brightness < 80) return 'Marrom Escuro';

    const max = Math.max(r, g, b);
    if (r === max && r > g + 30 && r > b + 30) return brightness > 160 ? 'Rosa' : 'Vermelho';
    if (g === max && g > r + 30 && g > b + 30) return brightness > 160 ? 'Verde Claro' : 'Verde';
    if (b === max && b > r + 30 && b > g + 30) return brightness > 160 ? 'Azul Claro' : 'Azul';
    if (r > 150 && g > 150 && b < 100) return 'Amarelo';
    if (r > 150 && g > 100 && b < 80) return 'Laranja';
    if (r > 130 && g > 100 && b > 80 && brightness > 120) return 'Bege';
    if (brightness > 160) return 'Cor Clara';
    return 'Cor Média';
  }

  getRecipe() { return this.recipe; }
}
