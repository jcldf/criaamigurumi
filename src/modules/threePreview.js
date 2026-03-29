/**
 * ============================================================
 * Three.js 3D Preview Module (Refatorado)
 * ============================================================
 * 
 * Renderiza modelos de amigurumi com suporte a:
 * 1. Modelos GLB da Tripo3D API (realistas com textura)
 * 2. Primitivas paramétricas como fallback
 * 
 * Refatoração:
 * - Método getModelBoundingBox() para dados das réguas
 * - Método rescaleModel(width, height) para redimensionamento em tempo real
 * - Exposição de proporções do modelo para sincronização
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ── Simple Orbit Controls ──────────────────────────────────────
class SimpleOrbitControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.target = new THREE.Vector3(0, 0.5, 0);
    this.rotateSpeed = 0.005;
    this.zoomSpeed = 0.001;
    this.minDistance = 0.5;
    this.maxDistance = 80;
    this._spherical = new THREE.Spherical();
    this._isDragging = false;
    this._prevMouse = { x: 0, y: 0 };
    this._button = -1;
    this._updateSpherical();
    this._bindEvents();
  }

  _updateSpherical() {
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.target);
    this._spherical.setFromVector3(offset);
  }

  _bindEvents() {
    this.domElement.addEventListener('mousedown', (e) => {
      this._isDragging = true;
      this._button = e.button;
      this._prevMouse = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mouseup', () => { this._isDragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this._isDragging) return;
      const dx = e.clientX - this._prevMouse.x;
      const dy = e.clientY - this._prevMouse.y;
      this._prevMouse = { x: e.clientX, y: e.clientY };
      if (this._button === 0) {
        this._spherical.theta -= dx * this.rotateSpeed;
        this._spherical.phi -= dy * this.rotateSpeed;
        this._spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this._spherical.phi));
      } else if (this._button === 2) {
        const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1);
        this.target.addScaledVector(right, -dx * 0.005);
        this.target.addScaledVector(up, dy * 0.005);
      }
      this._applySpherical();
    });
    this.domElement.addEventListener('wheel', (e) => {
      e.preventDefault();
      this._spherical.radius *= 1 + e.deltaY * this.zoomSpeed;
      this._spherical.radius = Math.max(this.minDistance, Math.min(this.maxDistance, this._spherical.radius));
      this._applySpherical();
    }, { passive: false });
    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch support
    let lastTouchDist = 0;
    this.domElement.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        this._isDragging = true;
        this._button = 0;
        this._prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        lastTouchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      }
    }, { passive: true });
    this.domElement.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length === 1 && this._isDragging) {
        const dx = e.touches[0].clientX - this._prevMouse.x;
        const dy = e.touches[0].clientY - this._prevMouse.y;
        this._prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        this._spherical.theta -= dx * this.rotateSpeed;
        this._spherical.phi -= dy * this.rotateSpeed;
        this._spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this._spherical.phi));
        this._applySpherical();
      } else if (e.touches.length === 2) {
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        this._spherical.radius *= 1 + (lastTouchDist - dist) * 0.005;
        this._spherical.radius = Math.max(this.minDistance, Math.min(this.maxDistance, this._spherical.radius));
        lastTouchDist = dist;
        this._applySpherical();
      }
    }, { passive: false });
    this.domElement.addEventListener('touchend', () => { this._isDragging = false; }, { passive: true });
  }

  _applySpherical() {
    const offset = new THREE.Vector3().setFromSpherical(this._spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);
  }
  update() {}
}

// ── Main Preview Class ─────────────────────────────────────────
export class ThreePreview {
  constructor() {
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.meshes = [];
    this.loadedModel = null;
    this.animationId = null;
    this._modelGroup = null;  // Grupo para reescala
    this._originalScale = 1;   // Escala original do modelo
    this._baseWidth = 1;       // Largura base em unidades Three.js
    this._baseHeight = 1;      // Altura base em unidades Three.js
  }

  init(containerId) {
    const container = document.getElementById(containerId);
    const canvas = document.getElementById('three-canvas');

    // Scene
    this.scene = new THREE.Scene();

    // Gradient background
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 512; bgCanvas.height = 512;
    const bgCtx = bgCanvas.getContext('2d');
    const gradient = bgCtx.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, '#1a1a2e');
    gradient.addColorStop(0.5, '#16213e');
    gradient.addColorStop(1, '#0f3460');
    bgCtx.fillStyle = gradient;
    bgCtx.fillRect(0, 0, 512, 512);
    this.scene.background = new THREE.CanvasTexture(bgCanvas);

    // Camera
    const aspect = container.clientWidth / container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.01, 1000);
    this.camera.position.set(2, 1.5, 3);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;

    // Lights
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 10, 7);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    this.scene.add(dirLight);
    const fillLight = new THREE.DirectionalLight(0xffd4cc, 0.4);
    fillLight.position.set(-5, 3, -5);
    this.scene.add(fillLight);

    // Ground plane (subtle grid)
    const groundGeo = new THREE.CircleGeometry(3, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a3e,
      roughness: 0.95,
      transparent: true,
      opacity: 0.6,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Controls
    this.controls = new SimpleOrbitControls(this.camera, canvas);
    this.controls._applySpherical();

    // Resize observer
    this._resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this._resizeObserver.observe(container);

    this._animate();
  }

  /**
   * Carrega modelo GLB (da Tripo3D API ou qualquer fonte).
   * @param {string} glbUrl - URL do arquivo GLB (pode ser blob URL)
   * @returns {Promise} resolve quando o modelo está carregado
   */
  async loadGLB(glbUrl) {
    this._clearScene();

    return new Promise((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.load(
        glbUrl,
        (gltf) => {
          this.loadedModel = gltf.scene;

          // Auto-escala para ~1.5 unidades de altura
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);
          this._originalScale = 1.5 / maxDim;
          gltf.scene.scale.setScalar(this._originalScale);

          // Centralizar e colocar na base
          const scaledBox = new THREE.Box3().setFromObject(gltf.scene);
          const center = scaledBox.getCenter(new THREE.Vector3());
          gltf.scene.position.x -= center.x;
          gltf.scene.position.z -= center.z;
          gltf.scene.position.y -= scaledBox.min.y;

          // Sombras
          gltf.scene.traverse((child) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });

          // Guardar dimensões base para rescale
          const finalBox = new THREE.Box3().setFromObject(gltf.scene);
          const finalSize = finalBox.getSize(new THREE.Vector3());
          this._baseWidth = finalSize.x;
          this._baseHeight = finalSize.y;

          this.scene.add(gltf.scene);
          this._modelGroup = gltf.scene;
          this._focusCameraOnObject(gltf.scene);
          resolve(gltf);
        },
        undefined,
        (error) => {
          console.error('Error loading GLB:', error);
          reject(error);
        }
      );
    });
  }

  /**
   * Constrói modelo paramétrico a partir de partes decompostas (fallback).
   */
  buildModel(parts) {
    this._clearScene();

    parts.forEach((part) => {
      const mesh = this._createMesh(part);
      if (mesh) {
        mesh.userData = { partId: part.id, partName: part.name };
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.meshes.push(mesh);
      }
    });

    if (this.meshes.length > 0) {
      const group = new THREE.Group();
      this.meshes.forEach(m => {
        this.scene.remove(m);
        group.add(m);
      });

      const box = new THREE.Box3().setFromObject(group);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      this._originalScale = 1.5 / maxDim;
      group.scale.setScalar(this._originalScale);

      const scaledBox = new THREE.Box3().setFromObject(group);
      const center = scaledBox.getCenter(new THREE.Vector3());
      group.position.sub(center);
      group.position.y -= scaledBox.min.y;

      // Guardar dimensões base
      const finalBox = new THREE.Box3().setFromObject(group);
      const finalSize = finalBox.getSize(new THREE.Vector3());
      this._baseWidth = finalSize.x;
      this._baseHeight = finalSize.y;

      this.scene.add(group);
      this.loadedModel = group;
      this._modelGroup = group;
      this._focusCameraOnObject(group);
    }
  }

  /**
   * Reescala o modelo em tempo real com novas dimensões.
   * Mantém as proporções relativas entre as partes.
   * 
   * @param {number} targetWidthCm - Nova largura em cm
   * @param {number} targetHeightCm - Nova altura em cm
   * @param {number} originalWidthCm - Largura original em cm
   * @param {number} originalHeightCm - Altura original em cm
   */
  rescaleModel(targetWidthCm, targetHeightCm, originalWidthCm, originalHeightCm) {
    const model = this._modelGroup || this.loadedModel;
    if (!model) return;

    const scaleX = targetWidthCm / originalWidthCm;
    const scaleY = targetHeightCm / originalHeightCm;

    // Aplicar escala sobre a escala original do modelo
    model.scale.set(
      this._originalScale * scaleX,
      this._originalScale * scaleY,
      this._originalScale * scaleX // Z segue X para manter simetria
    );

    // Re-centralizar na base
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    model.position.x = -center.x + model.position.x;
    model.position.y = -box.min.y;
  }

  /**
   * Retorna o bounding box do modelo em unidades 3D.
   * @returns {{ width: number, height: number, depth: number } | null}
   */
  getModelBoundingBox() {
    const model = this._modelGroup || this.loadedModel;
    if (!model) return null;

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());

    return {
      width: size.x,
      height: size.y,
      depth: size.z,
    };
  }

  /**
   * Retorna a altura do modelo em cm (baseado na escala 1.5 unidades ≈ 20cm).
   */
  getModelHeightCm() {
    const model = this._modelGroup || this.loadedModel;
    if (!model) return '0';
    const box = new THREE.Box3().setFromObject(model);
    const h = box.getSize(new THREE.Vector3()).y;
    return (h * (20 / 1.5)).toFixed(1);
  }

  // ── Privados ──────────────────────────────────────────────────

  _createMesh(part) {
    let geometry;
    const { type, dimensions, position, color } = part;

    switch (type) {
      case 'sphere':
        geometry = new THREE.SphereGeometry(dimensions.radius, 32, 32);
        break;
      case 'ellipsoid': {
        geometry = new THREE.SphereGeometry(1, 32, 32);
        geometry.scale(
          dimensions.radiusX || dimensions.radius,
          dimensions.radiusY || dimensions.height / 2,
          dimensions.radiusX || dimensions.radius
        );
        break;
      }
      case 'cylinder':
        geometry = new THREE.CylinderGeometry(dimensions.radius, dimensions.radius, dimensions.height, 24);
        break;
      case 'cone':
        geometry = new THREE.CylinderGeometry(dimensions.radiusTop || 0.3, dimensions.radiusBottom || 1, dimensions.height, 24);
        break;
      default:
        geometry = new THREE.SphereGeometry(dimensions.radius || 1, 32, 32);
    }

    // Material tipo fio (yarn-like)
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.85,
      metalness: 0.02,
    });

    // Textura de bump para simular pontos de crochê
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = 128; bumpCanvas.height = 128;
    const bumpCtx = bumpCanvas.getContext('2d');
    bumpCtx.fillStyle = '#808080';
    bumpCtx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 3) {
      for (let x = 0; x < 128; x += 3) {
        const off = (y % 6 === 0) ? 1 : 0;
        const b = ((x + off) % 6 < 3) ? 145 : 115;
        bumpCtx.fillStyle = `rgb(${b},${b},${b})`;
        bumpCtx.fillRect(x, y, 3, 3);
      }
    }
    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(6, 6);
    material.bumpMap = bumpTex;
    material.bumpScale = 0.2;

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position.x, position.y, position.z);
    return mesh;
  }

  _focusCameraOnObject(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);

    this.controls.target.copy(center);
    this.camera.position.set(
      center.x + maxDim * 1.5,
      center.y + maxDim * 0.5,
      center.z + maxDim * 2
    );
    this.camera.lookAt(center);
    this.controls._updateSpherical();
  }

  _clearScene() {
    this.meshes.forEach(m => {
      this.scene.remove(m);
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (m.material.map) m.material.map.dispose();
        m.material.dispose();
      }
    });
    this.meshes = [];

    if (this.loadedModel) {
      this.scene.remove(this.loadedModel);
      this.loadedModel.traverse((child) => {
        if (child.isMesh) {
          child.geometry.dispose();
          if (child.material.map) child.material.map.dispose();
          child.material.dispose();
        }
      });
      this.loadedModel = null;
    }
    this._modelGroup = null;
  }

  _animate() {
    this.animationId = requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this._clearScene();
    if (this.renderer) this.renderer.dispose();
  }
}
