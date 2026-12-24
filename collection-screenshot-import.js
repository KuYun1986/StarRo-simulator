(() => {
  'use strict';

  const format = 'starro-special-collection-capture';
  const cdn = 'https://cdn.jsdelivr.net/npm/';
  const engine = cdn + 'tesseract.js@6.0.1/dist/';
  let engineRequest;

  function category(item) {
    if (!['特殊收藏', 'JRO收藏'].includes(item.group)) return '';
    if (/^\[H\]JRO裝備-\d+$/.test(item.game)) return 'equipment';
    if (/^\[I\]JRO卡片-\d+$/.test(item.game)) return 'card';
    return '';
  }

  function nameKey(value) {
    return value.normalize('NFKC').toUpperCase().replace(/[^\p{Script=Han}A-Z0-9]/gu, '');
  }

  function readNames(source, items) {
    const names = items.map(item => [item, nameKey(item.name)]);
    const matches = [];
    const unknown = [];
    for (const line of source.split(/\r?\n/).map(value => value.trim()).filter(Boolean)) {
      const key = nameKey(line);
      if (!key) continue;
      const exact = names.filter(([, name]) => key.startsWith(name) &&
        (!/\d$/.test(name) || !/^\d/.test(key.slice(name.length)))
      ).sort((a, b) => b[1].length - a[1].length);
      if (exact.length && exact[0][1] !== exact[1]?.[1]) {
        matches.push({ item: exact[0][0], confirmed: true });
        continue;
      }
      const partial = names.filter(([, name]) => key.length >= 5 && name.startsWith(key));
      const close = partial.length ? partial : names.filter(([, name]) => {
        const limit = name.length >= 9 ? 2 : 1;
        if (name.length < 5) return false;
        const prefix = key.slice(0, name.length + (key.length === name.length + 1 ? 1 : 0));
        return editDistance(prefix, name) <= limit;
      });
      if (close.length === 1) matches.push({ item: close[0][0], confirmed: false, source: line });
      else unknown.push(line);
    }
    return { matches, unknown };
  }

  function editDistance(left, right) {
    let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
    for (let i = 0; i < left.length; i++) {
      const row = [i + 1];
      for (let j = 0; j < right.length; j++) {
        row.push(Math.min(row[j] + 1, previous[j + 1] + 1, previous[j] + Number(left[i] !== right[j])));
      }
      previous = row;
    }
    return previous[right.length];
  }

  function readCapture(source, items, keyOf) {
    const data = JSON.parse(source);
    if (data?.version !== 1 || data.type !== format || !Array.isArray(data.selected) ||
      data.selected.some(key => typeof key !== 'string')) {
      throw new Error('請選擇特殊收藏匯入檔');
    }
    const index = new Map(items.map(item => [keyOf(item), item]));
    const matches = [];
    const unknown = [];
    for (const key of new Set(data.selected)) {
      const item = index.get(key);
      if (item) matches.push({ item, confirmed: true });
      else unknown.push(key.split('|').at(-1));
    }
    return { matches, unknown };
  }

  function greenRows({ width, height, data }) {
    const green = new Uint8Array(width * height);
    for (let i = 0; i < green.length; i++) {
      const pixel = i * 4;
      const r = data[pixel], g = data[pixel + 1], b = data[pixel + 2];
      if (data[pixel + 3] > 180 && g >= 112 && g >= r + 12 && g >= b + 28) green[i] = 1;
    }
    const dots = [];
    for (let i = 0; i < green.length; i++) {
      if (!green[i]) continue;
      green[i] = 0;
      const pixels = [i];
      let left = width, right = 0, top = height, bottom = 0;
      for (let p = 0; p < pixels.length; p++) {
        const point = pixels[p];
        const x = point % width, y = Math.floor(point / width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        for (const next of [
          x > 0 ? point - 1 : -1,
          x + 1 < width ? point + 1 : -1,
          point - width,
          point + width
        ]) {
          if (!green[next]) continue;
          green[next] = 0;
          pixels.push(next);
        }
      }
      const w = right - left + 1, h = bottom - top + 1;
      if (w < 4 || h < 4 || w > 48 || h > 48 || w / h < 0.65 || w / h > 1.55 ||
          pixels.length < w * h * 0.52 || right + w * 3 >= width) continue;
      dots.push({ x: (left + right) / 2, y: (top + bottom) / 2, size: (w + h) / 2 });
    }
    let rows = [];
    for (const dot of dots) {
      const column = dots.filter(other =>
        Math.abs(dot.x - other.x) <= dot.size * 0.5 &&
        Math.abs(dot.size - other.size) <= dot.size * 0.35
      );
      if (column.length > rows.length) rows = column;
    }
    return rows.sort((a, b) => a.y - b.y);
  }

  async function prepareImage(file) {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const pixels = canvas.getContext('2d', { willReadFrequently: true });
    pixels.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const rows = greenRows(pixels.getImageData(0, 0, canvas.width, canvas.height));
    if (!rows.length) return null;

    const names = document.createElement('canvas');
    names.width = 840;
    names.height = rows.length * 74 + 16;
    const context = names.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, names.width, names.height);
    context.filter = 'grayscale(1) contrast(1.35)';
    rows.forEach(({ x, y, size }, index) => {
      const left = Math.ceil(x + size);
      const top = Math.max(0, Math.round(y - size * 0.94));
      const width = Math.min(canvas.width - left, Math.round(size * 18));
      const height = Math.min(canvas.height - top, Math.round(size * 1.88));
      context.drawImage(canvas, left, top, width, height, 12, 14 + index * 74, width * 32 / size, height * 32 / size);
    });
    return names;
  }

  function loadEngine() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    return engineRequest ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = engine + 'tesseract.min.js';
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => {
        engineRequest = undefined;
        script.remove();
        reject(new Error('辨識元件下載失敗，請稍後重試'));
      };
      document.head.append(script);
    });
  }

  async function createReader() {
    const tesseract = await loadEngine();
    const worker = await tesseract.createWorker('chi_tra', 1, {
      workerPath: engine + 'worker.min.js',
      corePath: cdn + 'tesseract.js-core@6.0.0',
      langPath: cdn + '@tesseract.js-data/chi_tra@1.0.0/4.0.0_best_int'
    }, { load_system_dawg: '0', load_freq_dawg: '0' });
    try {
      await worker.setParameters({ tessedit_pageseg_mode: tesseract.PSM.SINGLE_BLOCK });
    } catch (error) {
      await worker.terminate();
      throw error;
    }
    return {
      async read(canvas) {
        const { data } = await worker.recognize(canvas);
        return data.text;
      },
      close: () => worker.terminate()
    };
  }

  const capture = { category, createReader, greenRows, prepareImage, readCapture, readNames };
  if (typeof module !== 'undefined') module.exports = capture;
  else window.StarroCollectionCapture = capture;
})();
