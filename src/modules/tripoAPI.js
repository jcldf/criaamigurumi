/**
 * Tripo3D API Integration Module
 * Generates real 3D models from 2D images using the Tripo3D API.
 * Free tier: 300 credits/month. Each generation costs ~2-10 credits.
 *
 * Flow:
 * 1. Upload image to Tripo → get image token
 * 2. Create task (image_to_model) → get task ID
 * 3. Poll task status until done
 * 4. Download GLB model
 *
 * API docs: https://platform.tripo3d.ai/docs
 */

// Em desenvolvimento: Vite proxy encaminha /api/tripo → https://api.tripo3d.ai/v2/openapi
// Em produção (Vercel): a Vercel Function /api/tripo/[...path].js faz o mesmo
const TRIPO_BASE_URL = '/api/tripo';

export class TripoAPI {
  constructor() {
    this.apiKey = '';
    this.onProgress = null; // callback(status, message)
  }

  setApiKey(key) {
    this.apiKey = key.trim();
  }

  hasApiKey() {
    return this.apiKey.length > 10;
  }

  /**
   * Main pipeline: image → 3D model → GLB blob URL
   * @param {File|Blob} imageFile - The uploaded image
   * @returns {Promise<string>} blob URL for the GLB model
   */
  async generateModel(imageFile) {
    if (!this.hasApiKey()) {
      throw new Error('Chave API da Tripo3D não configurada.');
    }

    try {
      // Step 1: Upload image
      this._progress('uploading', '📤 Enviando imagem para Tripo3D...');
      const imageToken = await this._uploadImage(imageFile);

      // Step 2: Create generation task
      this._progress('creating', '🧠 Iniciando geração 3D com IA...');
      const taskId = await this._createTask(imageToken);

      // Step 3: Poll until complete
      this._progress('generating', '⏳ Gerando modelo 3D... Isso pode levar 30-90 segundos.');
      const taskResult = await this._pollTask(taskId);

      // Step 4: Download GLB
      this._progress('downloading', '📥 Baixando modelo 3D...');
      const glbUrl = await this._downloadModel(taskResult);

      this._progress('done', '✅ Modelo 3D pronto!');
      return glbUrl;

    } catch (error) {
      this._progress('error', `❌ Erro: ${error.message}`);
      throw error;
    }
  }

  /**
   * Upload image to Tripo3D and get an image token
   */
  async _uploadImage(imageFile) {
    const formData = new FormData();
    formData.append('file', imageFile);

    const response = await fetch(`${TRIPO_BASE_URL}/upload`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Falha no upload: ${response.status} — ${errorData.message || 'Verifique sua chave API.'}`);
    }

    const data = await response.json();
    if (data.code !== 0) {
      throw new Error(`Upload falhou: ${data.message || 'Erro desconhecido'}`);
    }

    return data.data.image_token;
  }

  /**
   * Create an image-to-model generation task
   */
  async _createTask(imageToken) {
    const payload = {
      type: 'image_to_model',
      file: {
        type: 'image_token',
        file_token: imageToken,
      },
    };

    const response = await fetch(`${TRIPO_BASE_URL}/task`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Falha na criação: ${response.status} — ${errorData.message || 'Erro desconhecido'}`);
    }

    const data = await response.json();
    if (data.code !== 0) {
      throw new Error(`Criação falhou: ${data.message || 'Erro desconhecido'}`);
    }

    return data.data.task_id;
  }

  /**
   * Poll task status until completion (max ~3 minutes)
   */
  async _pollTask(taskId) {
    const maxAttempts = 60; // 60 × 3s = 3 minutes
    const pollInterval = 3000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await this._sleep(pollInterval);

      const response = await fetch(`${TRIPO_BASE_URL}/task/${taskId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });

      if (!response.ok) continue;

      const data = await response.json();
      if (data.code !== 0) continue;

      const status = data.data.status;
      const progress = data.data.progress || 0;

      if (status === 'success') {
        return data.data;
      }

      if (status === 'failed' || status === 'cancelled') {
        throw new Error(`Geração falhou: ${data.data.message || status}`);
      }

      // Update progress
      this._progress('generating', `⏳ Gerando modelo 3D... ${progress}%`);
    }

    throw new Error('Tempo limite excedido (3 minutos). Tente novamente.');
  }

  /**
   * Download the GLB model and return a blob URL
   */
  async _downloadModel(taskResult) {
    // The pbr_model_url or model_url from the task result (v2 API uses 'result' instead of 'output')
    const modelUrl = taskResult.result?.pbr_model?.url
      || taskResult.result?.model?.url
      || taskResult.output?.pbr_model_url // fallback for older API
      || taskResult.output?.model_url
      || taskResult.output?.model?.url;

    if (!modelUrl) {
      console.error('Task result:', taskResult);
      throw new Error('URL do modelo não encontrada na resposta.');
    }

    // O plugin customizado do Vite no node resolverá qualquer problema de SNI, referer ou CORS
    const proxyUrl = `/api/download?url=${encodeURIComponent(modelUrl)}`;
    
    try {
      const response = await fetch(proxyUrl);
      if (response.ok) {
        const blob = await response.blob();
        return URL.createObjectURL(blob);
      }
    } catch(e) {}

    return modelUrl;
  }

  _progress(status, message) {
    if (this.onProgress) {
      this.onProgress(status, message);
    }
  }

  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
