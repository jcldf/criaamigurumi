/**
 * ============================================================
 * Shape Decomposer Module (Refatorado)
 * ============================================================
 * 
 * Analisa a imagem enviada e decompõe em primitivas geométricas
 * (esferas, elipsoides, cilindros, cones) para construção de amigurumi.
 * 
 * Agora suporta:
 * - Dimensões parametrizáveis (targetWidth, targetHeight)
 * - Redimensionamento proporcional via rescale()
 * - Preservação das proporções relativas originais entre partes
 */

// ── Templates de Partes do Corpo ────────────────────────────────
const TEMPLATES = {
  animal: {
    parts: [
      { name: 'Cabeça', type: 'sphere', relativeY: 0.75, relativeSize: 0.35, color: null },
      { name: 'Corpo', type: 'ellipsoid', relativeY: 0.35, relativeSize: 0.40, color: null },
      { name: 'Orelha Esq.', type: 'sphere', relativeY: 0.92, relativeSize: 0.10, offsetX: -0.15, color: null },
      { name: 'Orelha Dir.', type: 'sphere', relativeY: 0.92, relativeSize: 0.10, offsetX: 0.15, color: null },
      { name: 'Braço Esq.', type: 'cylinder', relativeY: 0.45, relativeSize: 0.12, offsetX: -0.22, color: null },
      { name: 'Braço Dir.', type: 'cylinder', relativeY: 0.45, relativeSize: 0.12, offsetX: 0.22, color: null },
      { name: 'Perna Esq.', type: 'cylinder', relativeY: 0.10, relativeSize: 0.13, offsetX: -0.10, color: null },
      { name: 'Perna Dir.', type: 'cylinder', relativeY: 0.10, relativeSize: 0.13, offsetX: 0.10, color: null },
    ]
  },
  humanoid: {
    parts: [
      { name: 'Cabeça', type: 'sphere', relativeY: 0.80, relativeSize: 0.30, color: null },
      { name: 'Corpo', type: 'ellipsoid', relativeY: 0.45, relativeSize: 0.35, color: null },
      { name: 'Braço Esq.', type: 'cylinder', relativeY: 0.50, relativeSize: 0.10, offsetX: -0.25, color: null },
      { name: 'Braço Dir.', type: 'cylinder', relativeY: 0.50, relativeSize: 0.10, offsetX: 0.25, color: null },
      { name: 'Perna Esq.', type: 'cylinder', relativeY: 0.12, relativeSize: 0.12, offsetX: -0.10, color: null },
      { name: 'Perna Dir.', type: 'cylinder', relativeY: 0.12, relativeSize: 0.12, offsetX: 0.10, color: null },
    ]
  },
  round: {
    parts: [
      { name: 'Corpo', type: 'sphere', relativeY: 0.40, relativeSize: 0.55, color: null },
      { name: 'Orelha Esq.', type: 'sphere', relativeY: 0.80, relativeSize: 0.10, offsetX: -0.18, color: null },
      { name: 'Orelha Dir.', type: 'sphere', relativeY: 0.80, relativeSize: 0.10, offsetX: 0.18, color: null },
      { name: 'Pé Esq.', type: 'sphere', relativeY: 0.08, relativeSize: 0.10, offsetX: -0.12, color: null },
      { name: 'Pé Dir.', type: 'sphere', relativeY: 0.08, relativeSize: 0.10, offsetX: 0.12, color: null },
    ]
  },
  simple: {
    parts: [
      { name: 'Cabeça', type: 'sphere', relativeY: 0.72, relativeSize: 0.38, color: null },
      { name: 'Corpo', type: 'ellipsoid', relativeY: 0.30, relativeSize: 0.42, color: null },
    ]
  },
  flower: {
    parts: [
      { name: 'Centro', type: 'sphere', relativeY: 0.70, relativeSize: 0.30, color: null },
      { name: 'Caule', type: 'cylinder', relativeY: 0.35, relativeSize: 0.08, color: null },
      { name: 'Vaso', type: 'cylinder', relativeY: 0.10, relativeSize: 0.20, color: null },
    ]
  }
};

export class ShapeDecomposer {
  constructor() {
    // Dimensões alvo padrão (podem ser alteradas pelo usuário)
    this.targetHeight = 20; // cm
    this.targetWidth = 12;  // cm — será calculado pela análise da imagem
    this.parts = [];
    this._originalParts = []; // Preserva as partes originais para rescale
  }

  /**
   * Analisa a imagem e decompõe em partes de amigurumi.
   * 
   * @param {Object} imageData - Dados da imagem do ImageUploader
   * @param {HTMLImageElement} imageElement - Elemento DOM da imagem
   * @param {number} [targetHeight=20] - Altura alvo em cm
   * @param {number} [targetWidth] - Largura alvo em cm (auto-calculada se omitida)
   * @returns {Array} Array de objetos de partes do corpo com parâmetros 3D
   */
  decompose(imageData, imageElement, targetHeight = 20, targetWidth = null) {
    const analysis = this._analyzeImage(imageData, imageElement);
    const template = this._selectTemplate(analysis);

    this.targetHeight = targetHeight;

    // Calcular largura automaticamente baseada no aspect ratio da imagem
    // se não fornecida explicitamente
    if (targetWidth === null) {
      const imgAspect = imageData.aspectRatio; // width/height
      this.targetWidth = Math.round(targetHeight * imgAspect * 0.6 * 10) / 10;
      this.targetWidth = Math.max(5, Math.min(40, this.targetWidth));
    } else {
      this.targetWidth = targetWidth;
    }

    const palette = imageData.palette || ['#f5e6d3', '#d4a574', '#8b6f47'];

    this.parts = template.parts.map((part, index) => {
      const sizeCm = part.relativeSize * this.targetHeight;
      const yCm = part.relativeY * this.targetHeight;
      const xCm = (part.offsetX || 0) * this.targetWidth;

      const colorIndex = Math.min(index, palette.length - 1);
      const color = part.color || palette[colorIndex % palette.length];

      return {
        id: `part-${index}`,
        name: part.name,
        type: part.type,
        position: { x: xCm, y: yCm, z: 0 },
        dimensions: this._getDimensions(part.type, sizeCm),
        color: color,
        visible: true,
      };
    });

    // Salvar cópia original para rescale proporcional
    this._originalParts = JSON.parse(JSON.stringify(this.parts));
    this._originalWidth = this.targetWidth;
    this._originalHeight = this.targetHeight;

    return this.parts;
  }

  /**
   * Redimensiona todas as partes proporcionalmente para novas dimensões.
   * Preserva as relações proporcionais originais entre as partes.
   * 
   * @param {number} newWidth - Nova largura total em cm
   * @param {number} newHeight - Nova altura total em cm
   * @returns {Array} Partes redimensionadas
   */
  rescale(newWidth, newHeight) {
    if (this._originalParts.length === 0) return this.parts;

    const scaleX = newWidth / this._originalWidth;
    const scaleY = newHeight / this._originalHeight;

    this.targetWidth = newWidth;
    this.targetHeight = newHeight;

    this.parts = this._originalParts.map(original => {
      const part = JSON.parse(JSON.stringify(original));
      const d = part.dimensions;
      const p = part.position;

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

      return part;
    });

    return this.parts;
  }

  /**
   * Retorna as dimensões originais da decomposição.
   */
  getOriginalDimensions() {
    return {
      width: this._originalWidth || this.targetWidth,
      height: this._originalHeight || this.targetHeight,
    };
  }

  /**
   * Retorna as dimensões atuais (após rescale).
   */
  getCurrentDimensions() {
    return {
      width: this.targetWidth,
      height: this.targetHeight,
    };
  }

  // ── Análise de Imagem ─────────────────────────────────────

  _analyzeImage(imageData, imageElement) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const w = 100;
    const h = Math.round(100 / imageData.aspectRatio);
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(imageElement, 0, 0, w, h);

    const pixelData = ctx.getImageData(0, 0, w, h).data;

    let topMass = 0, bottomMass = 0, leftMass = 0, rightMass = 0;
    let totalPixels = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const brightness = (pixelData[i] + pixelData[i + 1] + pixelData[i + 2]) / 3;
        const alpha = pixelData[i + 3];

        if (alpha > 128 && brightness < 240) {
          totalPixels++;
          if (y < h / 2) topMass++;
          else bottomMass++;
          if (x < w / 2) leftMass++;
          else rightMass++;
        }
      }
    }

    const verticalRatio = topMass / (bottomMass || 1);
    const fillRatio = totalPixels / (w * h);
    const aspectRatio = imageData.aspectRatio;

    return {
      verticalRatio,
      fillRatio,
      aspectRatio,
      colorCount: (imageData.palette || []).length,
    };
  }

  _selectTemplate(analysis) {
    const { aspectRatio, fillRatio, verticalRatio } = analysis;

    if (aspectRatio > 0.7 && aspectRatio < 1.3 && fillRatio > 0.4) {
      return TEMPLATES.round;
    }

    if (aspectRatio < 0.65) {
      if (verticalRatio > 1.2) return TEMPLATES.humanoid;
      return TEMPLATES.animal;
    }

    if (fillRatio < 0.3) return TEMPLATES.flower;

    return TEMPLATES.animal;
  }

  _getDimensions(type, sizeCm) {
    switch (type) {
      case 'sphere':
        return { radius: sizeCm / 2, height: sizeCm };
      case 'ellipsoid':
        return { radiusX: sizeCm / 2, radiusY: sizeCm / 1.6, height: sizeCm };
      case 'cylinder':
        return { radius: sizeCm / 3, height: sizeCm };
      case 'cone':
        return { radiusBottom: sizeCm / 2.5, radiusTop: sizeCm / 6, height: sizeCm };
      default:
        return { radius: sizeCm / 2, height: sizeCm };
    }
  }

  getParts() {
    return this.parts;
  }
}
