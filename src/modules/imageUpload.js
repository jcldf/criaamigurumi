/**
 * Image Upload Module
 * Handles drag-and-drop and file picker uploads, image preview,
 * and color extraction from the uploaded image.
 */

export class ImageUploader {
  constructor() {
    this.imageData = null;
    this.imageElement = null;
    this.onImageLoaded = null;
    this.onImageRemoved = null;
  }

  init() {
    this.dropZone = document.getElementById('drop-zone');
    this.fileInput = document.getElementById('file-input');
    this.previewContainer = document.getElementById('image-preview-container');
    this.previewImg = document.getElementById('image-preview');
    this.imageName = document.getElementById('image-name');
    this.imageSize = document.getElementById('image-size');
    this.removeBtn = document.getElementById('remove-image');
    this.paletteSwatch = document.getElementById('palette-swatches');

    this._bindEvents();
  }

  _bindEvents() {
    // Drag and drop
    this.dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      this.dropZone.classList.add('drag-over');
    });

    this.dropZone.addEventListener('dragleave', () => {
      this.dropZone.classList.remove('drag-over');
    });

    this.dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      this.dropZone.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) {
        this._processFile(file);
      }
    });

    // Click on drop zone
    this.dropZone.addEventListener('click', () => {
      this.fileInput.click();
    });

    // File input change
    this.fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        this._processFile(file);
      }
    });

    // Remove button
    this.removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this._removeImage();
    });
  }

  _processFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        this.imageElement = img;
        this.imageData = {
          src: e.target.result,
          name: file.name,
          size: file.size,
          width: img.width,
          height: img.height,
          aspectRatio: img.width / img.height,
        };

        this._showPreview(file);
        this._extractColors(img);

        if (this.onImageLoaded) {
          this.onImageLoaded(this.imageData, img, file);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  _showPreview(file) {
    this.previewImg.src = this.imageData.src;
    this.imageName.textContent = file.name;
    this.imageSize.textContent = `${this.imageData.width}×${this.imageData.height}px • ${this._formatFileSize(file.size)}`;
    this.previewContainer.classList.remove('hidden');
    this.dropZone.style.display = 'none';
  }

  _removeImage() {
    this.imageData = null;
    this.imageElement = null;
    this.previewContainer.classList.add('hidden');
    this.dropZone.style.display = '';
    this.fileInput.value = '';
    this.paletteSwatch.innerHTML = '';

    if (this.onImageRemoved) {
      this.onImageRemoved();
    }
  }

  _extractColors(img) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const size = 100;
    canvas.width = size;
    canvas.height = size;
    ctx.drawImage(img, 0, 0, size, size);

    const data = ctx.getImageData(0, 0, size, size).data;
    const colorBuckets = {};

    for (let i = 0; i < data.length; i += 16) { // Sample every 4th pixel
      const r = Math.round(data[i] / 32) * 32;
      const g = Math.round(data[i + 1] / 32) * 32;
      const b = Math.round(data[i + 2] / 32) * 32;
      const a = data[i + 3];
      if (a < 128) continue; // Skip transparent

      const key = `${r},${g},${b}`;
      colorBuckets[key] = (colorBuckets[key] || 0) + 1;
    }

    // Sort by frequency and pick top colors
    const sorted = Object.entries(colorBuckets)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    // Filter out similar colors
    const palette = [];
    for (const [key] of sorted) {
      const [r, g, b] = key.split(',').map(Number);
      const isTooSimilar = palette.some(([pr, pg, pb]) => {
        const dist = Math.sqrt((r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2);
        return dist < 60;
      });
      if (!isTooSimilar) {
        palette.push([r, g, b]);
      }
      if (palette.length >= 6) break;
    }

    this.imageData.palette = palette.map(([r, g, b]) => `rgb(${r},${g},${b})`);
    this._renderPalette(palette);
  }

  _renderPalette(palette) {
    this.paletteSwatch.innerHTML = '';
    palette.forEach(([r, g, b]) => {
      const swatch = document.createElement('div');
      swatch.className = 'swatch';
      swatch.style.backgroundColor = `rgb(${r},${g},${b})`;

      const label = document.createElement('span');
      label.className = 'swatch-label';
      label.textContent = this._rgbToHex(r, g, b);
      swatch.appendChild(label);

      this.paletteSwatch.appendChild(swatch);
    });
  }

  _rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(c => c.toString(16).padStart(2, '0')).join('');
  }

  _formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
}
