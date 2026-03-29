/**
 * ============================================================
 * Main Application — Criador de Amigurumis
 * ============================================================
 * 
 * Orquestra o pipeline completo:
 * Upload → Decomposição → Modelo 3D + Réguas + Controles → Receita
 * 
 * Arquitetura Reativa:
 * Quando o usuário altera qualquer controle de dimensão/gauge:
 * 1. ShapeDecomposer.rescale() → novas dimensões das partes
 * 2. ThreePreview.rescaleModel() → modelo 3D atualizado
 * 3. RulerOverlay.update() → réguas sincronizadas
 * 4. GaugeEngine.validate() → validação de proporções
 * 5. PatternGenerator.generate() → receita recalculada
 * 6. RecipeOutput.render() → receita renderizada
 */

import { ImageUploader } from './modules/imageUpload.js';
import { ShapeDecomposer } from './modules/shapeDecomposer.js';
import { ThreePreview } from './modules/threePreview.js';
import { PatternGenerator } from './modules/patternGenerator.js';
import { RecipeOutput } from './modules/recipeOutput.js';
import { TripoAPI } from './modules/tripoAPI.js';
import { GaugeEngine } from './modules/gaugeEngine.js';
import { RulerOverlay } from './modules/rulerOverlay.js';
import { DimensionControls } from './modules/dimensionControls.js';

class App {
  constructor() {
    this.currentStep = 1;

    // Modules
    this.imageUploader = new ImageUploader();
    this.shapeDecomposer = new ShapeDecomposer();
    this.threePreview = new ThreePreview();
    this.patternGenerator = new PatternGenerator();
    this.recipeOutput = new RecipeOutput();
    this.tripoAPI = new TripoAPI();
    this.gaugeEngine = new GaugeEngine();
    this.rulerOverlay = null;       // Created after 3D container is ready
    this.dimensionControls = null;  // Created after workspace panel is shown

    // State
    this.imageData = null;
    this.imageElement = null;
    this.imageFile = null;
    this.parts = null;
    this.recipe = null;
    this.threeInitialized = false;
    this.usedTripo = false;

    // Debounce timer for dimension changes
    this._recalcTimer = null;
  }

  init() {
    // Initialize modules
    this.imageUploader.init();
    this.recipeOutput.init('recipe-content');

    // Load saved API key
    const savedKey = localStorage.getItem('tripo_api_key');
    if (savedKey) {
      this.tripoAPI.setApiKey(savedKey);
      const input = document.getElementById('api-key-input');
      if (input) input.value = savedKey;
      this._updateApiBadge(true);
    }

    // API key toggle
    document.getElementById('api-key-toggle').addEventListener('click', () => {
      const body = document.getElementById('api-key-body');
      const arrow = document.getElementById('api-toggle-arrow');
      body.classList.toggle('open');
      arrow.style.transform = body.classList.contains('open') ? 'rotate(180deg)' : '';
    });

    // API key save
    document.getElementById('api-key-save').addEventListener('click', () => {
      const key = document.getElementById('api-key-input').value.trim();
      if (key) {
        this.tripoAPI.setApiKey(key);
        localStorage.setItem('tripo_api_key', key);
        this._updateApiBadge(true);
        document.getElementById('api-key-status').textContent = '✅ Chave salva! Modelo 3D realista será usado.';
      } else {
        this.tripoAPI.setApiKey('');
        localStorage.removeItem('tripo_api_key');
        this._updateApiBadge(false);
        document.getElementById('api-key-status').textContent = 'Chave removida. Usaremos modelo simplificado.';
      }
    });

    // Image upload callbacks
    this.imageUploader.onImageLoaded = (data, img, file) => {
      this.imageData = data;
      this.imageElement = img;
      this.imageFile = file || document.getElementById('file-input').files[0] || null;
      document.getElementById('btn-to-step2').disabled = false;
    };

    this.imageUploader.onImageRemoved = () => {
      this.imageData = null;
      this.imageElement = null;
      this.imageFile = null;
      document.getElementById('btn-to-step2').disabled = true;
    };

    // Navigation — now only 2 steps
    document.getElementById('btn-to-step2').addEventListener('click', () => this._goToStep(2));
    document.getElementById('btn-back-to-1').addEventListener('click', () => this._goToStep(1));

    // Recipe actions
    document.getElementById('btn-copy-recipe').addEventListener('click', () => this._copyRecipe());
    document.getElementById('btn-print-recipe').addEventListener('click', () => window.print());

    // Step buttons (click on progress)
    document.querySelectorAll('.step[data-step]').forEach(btn => {
      btn.addEventListener('click', () => {
        const step = parseInt(btn.dataset.step);
        if (step <= this.currentStep || (step === 2 && this.imageData)) {
          this._goToStep(step);
        }
      });
    });
  }

  // ── Navigation ────────────────────────────────────────────

  _updateApiBadge(hasKey) {
    const badge = document.getElementById('api-badge');
    if (hasKey) {
      badge.textContent = 'Ativa ✓';
      badge.classList.add('active');
    } else {
      badge.textContent = 'Opcional';
      badge.classList.remove('active');
    }
  }

  _goToStep(step) {
    // Hide all panels
    document.querySelectorAll('.step-panel').forEach(p => p.classList.remove('active'));

    // Update step indicators
    document.querySelectorAll('.step').forEach(s => {
      const sStep = parseInt(s.dataset.step);
      s.classList.remove('active', 'completed');
      if (sStep < step) s.classList.add('completed');
      if (sStep === step) s.classList.add('active');
    });

    // Progress bar (2 steps: 0% → 100%)
    document.getElementById('progress-fill').style.width = `${(step - 1) * 100}%`;

    // Show correct panel
    const panels = ['panel-upload', 'panel-workspace'];
    document.getElementById(panels[step - 1]).classList.add('active');

    // Trigger step processing
    if (step === 2 && this.imageData) this._processWorkspace();

    this.currentStep = step;
  }

  // ── Step 2: Unified Workspace ─────────────────────────────

  async _processWorkspace() {
    // Set reference image
    const refImg = document.getElementById('reference-img');
    if (this.imageData) refImg.src = this.imageData.src;

    // Initialize 3D scene if needed
    if (!this.threeInitialized) {
      await new Promise(r => setTimeout(r, 100));
      this.threePreview.init('three-container');
      this.threeInitialized = true;
    }

    // Create ruler overlay
    if (!this.rulerOverlay) {
      const threeContainer = document.getElementById('three-container');
      this.rulerOverlay = new RulerOverlay(threeContainer);
      this.rulerOverlay.create();
    }

    // Create dimension controls
    if (!this.dimensionControls) {
      const ctrlContainer = document.getElementById('dimension-controls-container');
      this.dimensionControls = new DimensionControls(ctrlContainer, (config) => {
        this._onDimensionChange(config);
      });
      this.dimensionControls.render();
    }

    const loading = document.getElementById('three-loading');
    const loadingText = document.getElementById('three-loading-text');
    const progressFill = document.getElementById('tripo-progress-fill');
    const progressBar = document.getElementById('tripo-progress-bar');
    loading.classList.remove('hidden');

    // Show recipe loading
    const recipeLoading = document.getElementById('recipe-loading');
    const recipeContent = document.getElementById('recipe-content');
    recipeLoading.classList.remove('hidden');
    recipeContent.classList.add('hidden');

    // ── Try Tripo3D API if key is available ──
    if (this.tripoAPI.hasApiKey() && this.imageFile) {
      progressBar.style.display = 'block';
      this.usedTripo = true;

      this.tripoAPI.onProgress = (status, message) => {
        loadingText.textContent = message;
        if (status === 'uploading') progressFill.style.width = '10%';
        else if (status === 'creating') progressFill.style.width = '20%';
        else if (status === 'generating') {
          const match = message.match(/(\d+)%/);
          if (match) progressFill.style.width = `${20 + parseInt(match[1]) * 0.7}%`;
          else progressFill.style.width = '50%';
        }
        else if (status === 'downloading') progressFill.style.width = '95%';
        else if (status === 'done') progressFill.style.width = '100%';
      };

      try {
        const glbUrl = await this.tripoAPI.generateModel(this.imageFile);
        await this.threePreview.loadGLB(glbUrl);

        // Still decompose for recipe generation
        this.parts = this.shapeDecomposer.decompose(this.imageData, this.imageElement);

        document.getElementById('model-mode-display').textContent = 'Modo: IA Tripo3D ✨';
        this._updateDimensionDisplays();

        loading.classList.add('hidden');

        // Initialize controls with decomposed dimensions
        this._initControlsFromParts();

        // Generate recipe
        this._generateRecipe();
        // Update rulers
        this.rulerOverlay.update(this.shapeDecomposer.targetWidth, this.shapeDecomposer.targetHeight);

        return;
      } catch (error) {
        console.error('Tripo3D falhou:', error);
        loadingText.innerHTML = `<span style="color:var(--clr-danger)">⚠️ Erro da API: ${error.message}</span>`;
        progressFill.style.width = '0%';
        this._showToast("Erro Tripo3D: " + error.message);

        // Fall through to parametric fallback
        await new Promise(r => setTimeout(r, 2000));
      }
    }

    // ── Fallback: parametric model ──
    progressBar.style.display = 'none';
    loadingText.textContent = 'Gerando modelo simplificado...';
    this.usedTripo = false;

    setTimeout(() => {
      this.parts = this.shapeDecomposer.decompose(this.imageData, this.imageElement);
      this.threePreview.buildModel(this.parts);

      document.getElementById('model-mode-display').textContent = 'Modo: Simplificado';
      this._updateDimensionDisplays();

      loading.classList.add('hidden');

      // Initialize controls
      this._initControlsFromParts();

      // Generate recipe
      this._generateRecipe();
      // Update rulers
      this.rulerOverlay.update(this.shapeDecomposer.targetWidth, this.shapeDecomposer.targetHeight);
    }, 400);
  }

  // ── Reactive Pipeline ─────────────────────────────────────

  /**
   * Inicializa os controles de dimensão com os valores do decomposer.
   */
  _initControlsFromParts() {
    if (!this.dimensionControls || !this.shapeDecomposer) return;

    const dims = this.shapeDecomposer.getCurrentDimensions();
    this.dimensionControls.setOriginalAspect(dims.width, dims.height);
  }

  /**
   * Callback quando qualquer dimensão ou gauge muda.
   * Dispara o recálculo reativo completo (debounced).
   */
  _onDimensionChange(config) {
    // Debounce para evitar recálculos excessivos durante drag do slider
    clearTimeout(this._recalcTimer);
    this._recalcTimer = setTimeout(() => {
      this._recalculate(config);
    }, 150);
  }

  /**
   * Pipeline de recálculo completo:
   * dimensions → rescale parts → rescale model → update rulers → regenerate recipe
   */
  _recalculate(config) {
    if (!this.parts || !this.shapeDecomposer) return;

    const { width, height, yarnType, hookSize } = config;

    // 1. Atualizar gauge
    this.gaugeEngine.setGauge(yarnType, hookSize);
    this.patternGenerator.setGauge(yarnType, hookSize);

    // 2. Rescale partes proporcionalmente
    this.parts = this.shapeDecomposer.rescale(width, height);

    // 3. Rescale modelo 3D
    const origDims = this.shapeDecomposer.getOriginalDimensions();
    this.threePreview.rescaleModel(width, height, origDims.width, origDims.height);

    // 4. Atualizar réguas
    if (this.rulerOverlay) {
      this.rulerOverlay.update(width, height);
    }

    // 5. Validar proporções
    const warnings = this.gaugeEngine.validate(width, height, this.parts);
    if (this.dimensionControls) {
      this.dimensionControls.showAlerts(warnings);
    }

    // 6. Atualizar displays
    this._updateDimensionDisplays();

    // 7. Regenerar receita
    this._generateRecipe();
  }

  /**
   * Gera a receita com os parâmetros atuais.
   */
  _generateRecipe() {
    if (!this.parts) return;

    const recipeLoading = document.getElementById('recipe-loading');
    recipeLoading.classList.add('hidden');

    const dims = this.shapeDecomposer.getCurrentDimensions();
    this.recipe = this.patternGenerator.generate(this.parts, dims.width, dims.height);
    this.recipe.title = 'Amigurumi Personalizado — Criador de Amigurumis';
    this.recipeOutput.render(this.recipe);
  }

  /**
   * Atualiza os displays de dimensão na barra de info.
   */
  _updateDimensionDisplays() {
    const dims = this.shapeDecomposer.getCurrentDimensions();
    document.getElementById('model-height-display').textContent = `Altura: ${dims.height.toFixed(1)}cm`;
    document.getElementById('model-width-display').textContent = `Largura: ${dims.width.toFixed(1)}cm`;
  }

  // ── Utilities ─────────────────────────────────────────────

  _copyRecipe() {
    const text = this.recipeOutput.getPlainText();
    navigator.clipboard.writeText(text).then(() => {
      this._showToast('✅ Receita copiada para a área de transferência!');
    }).catch(() => {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        this._showToast('✅ Receita copiada!');
      } catch {
        this._showToast('❌ Erro ao copiar.');
      }
      document.body.removeChild(textArea);
    });
  }

  _showToast(message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }
}

// ── Bootstrap ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});
