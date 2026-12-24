(() => {
  'use strict';

  const format = 'starro-special-collection-capture';
  const cdn = 'https://cdn.jsdelivr.net/npm/';
  const engine = cdn + 'tesseract.js@6.0.1/dist/';
  const rowHeight = 74;
  const padding = 16;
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

  function effectKey(value) {
    return (value || '').normalize('NFKC').toUpperCase()
      .replace(/\s+/g, '')
      .replace(/習得二刀連擊時/g, '').replace(/暴擊/g, '爆擊')
      .replace(/(增加|傷害\+|機率\+)(\d{1,2})96(?=[火風水地暗聖念毒無全、,;。]|$)/g, '$1$2%')
      .replace(/[^\p{Script=Han}A-Z0-9.+%\-]/gu, '').replace(/\.(?!\d)/g, '');
  }

  function effectScore(observed, expected) {
    if (!observed || !expected) return 0;
    if (observed === expected) return 1;
    if (observed.length >= 12 && expected.startsWith(observed)) return .87;
    if (Math.min(observed.length, expected.length) < 10) return 0;
    const score = 1 - editDistance(observed, expected) / Math.max(observed.length, expected.length);
    return score >= .84 ? Math.min(.94, score) : 0;
  }

  function readRows(rows, items) {
    const index = items.map(item => ({ item, name: nameKey(item.name), effect: effectKey(item.effect) }));
    const matches = [];
    const unknown = [];
    for (const { name, effect } of rows) {
      const key = nameKey(name);
      const observed = effectKey(effect);
      const source = [name, effect].filter(Boolean).join('｜');
      if (!key && !observed) {
        unknown.push('有綠點的列未讀出文字');
        continue;
      }
      const exact = index.filter(row => row.name === key);
      const close = index.filter(row => {
        if (row.name.length < 4 || key.length < 3) return false;
        if (key.length >= 4 && row.name.startsWith(key)) return true;
        const limit = row.name.length >= 7 ? 2 : 1;
        return Math.abs(key.length - row.name.length) <= limit && editDistance(key, row.name) <= limit;
      });
      const exactEffects = observed ? index.filter(row => row.effect === observed) : [];

      if (exact.length === 1) {
        const row = exact[0];
        const score = effectScore(observed, row.effect);
        const conflict = exactEffects.length && !exactEffects.includes(row) &&
          (score < .7 || exactEffects.some(candidate => close.includes(candidate)));
        matches.push({ item: row.item, confirmed: !conflict, ...(conflict ? { source } : {}) });
        continue;
      }
      const ranked = (exact.length ? exact : close).map(row => ({ row, score: effectScore(observed, row.effect) }))
        .sort((left, right) => right.score - left.score);
      const [best, next] = ranked;
      if (best?.score >= .84 && (!next || best.score - next.score >= .06) &&
          (!exactEffects.length || exactEffects.includes(best.row))){
        matches.push({ item: best.row.item, confirmed: true });
      } else if (ranked.length === 1 || (!ranked.length && exactEffects.length === 1)) {
        matches.push({ item: (best?.row ?? exactEffects[0]).item, confirmed: false, source });
      } else unknown.push(source);
    }
    return { matches, unknown };
  }

  function readColumns(blocks, rowCount) {
    const rows = Array.from({ length: rowCount }, () => ({ name: '', effect: '' }));
    const bandHeight = rowCount * rowHeight + padding;
    for (const block of blocks ?? []) {
      for (const paragraph of block.paragraphs) {
        for (const { text, bbox } of paragraph.lines) {
          const y = (bbox.y0 + bbox.y1) / 2;
          const key = y < bandHeight ? 'name' : 'effect';
          const row = rows[Math.floor((y % bandHeight) / rowHeight)];
          if (row && text.trim()) row[key] = [row[key], text.trim()].filter(Boolean).join(' ');
        }
      }
    }
    return rows;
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
    const image = pixels.getImageData(0, 0, canvas.width, canvas.height);
    const rows = greenRows(image);
    if (!rows.length) return null;

    const reference = rows[Math.floor(rows.length / 2)];
    const expected = Math.round(reference.x + reference.size * 17.5);
    let separator = Math.min(canvas.width, expected);
    if (separator < canvas.width) {
      // Find the nearest gap between the two columns across the completed rows.
      let lowestInk = Infinity;
      const radius = Math.round(reference.size * 2);
      for (let x = Math.max(0, expected - radius); x < Math.min(canvas.width, expected + radius); x++) {
        let ink = Math.abs(x - expected) / (radius + 1);
        for (const row of rows) {
          const low = Math.max(0, Math.round(row.y - row.size * .8));
          const high = Math.min(canvas.height, Math.round(row.y + row.size * .8));
          for (let y = low; y < high; y++) {
            const offset = (y * canvas.width + x) * 4;
            if (image.data[offset] + image.data[offset + 1] + image.data[offset + 2] < 450) ink++;
          }
        }
        if (ink < lowestInk) { lowestInk = ink; separator = x; }
      }
    }
    const packed = document.createElement('canvas');
    const bandHeight = rows.length * rowHeight + padding;
    packed.width = 2048;
    packed.height = bandHeight * 2;
    const context = packed.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, packed.width, packed.height);
    context.filter = 'grayscale(1) contrast(1.35)';
    rows.forEach(({ x, y, size }, index) => {
      const left = Math.ceil(x + size);
      const top = Math.max(0, Math.round(y - size * 0.94));
      const height = Math.min(canvas.height - top, Math.round(size * 1.88));
      const zoom = 32 / size;
      for (const [start, end, offset] of [[left, separator, 0], [separator, canvas.width, bandHeight]]) {
        const width = Math.min(end - start, (packed.width - 24) / zoom);
        if (width > 0) context.drawImage(canvas, start, top, width, height, 12, 10 + index * rowHeight + offset,
          width * zoom, height * zoom);
      }
    });
    return { canvas: packed, rowCount: rows.length };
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

  async function createOcrWorker(language = 'chi_tra') {
    const tesseract = await loadEngine();
    const worker = await tesseract.createWorker(language, 1, {
      workerPath: engine + 'worker.min.js',
      corePath: cdn + 'tesseract.js-core@6.0.0',
      langPath: cdn + '@tesseract.js-data/' + language + '@1.0.0/4.0.0_best_int'
    }, { load_system_dawg: '0', load_freq_dawg: '0' });
    try {
      await worker.setParameters({ tessedit_pageseg_mode: tesseract.PSM.SPARSE_TEXT });
    } catch (error) {
      await worker.terminate();
      throw error;
    }
    return worker;
  }

  async function createReader() {
    const worker = await createOcrWorker();
    return {
      async read({ canvas, rowCount }) {
        const { data } = await worker.recognize(canvas, {}, { blocks: true });
        return readColumns(data.blocks, rowCount);
      },
      close: () => worker.terminate()
    };
  }

  const capture = { category, createReader, createOcrWorker, greenRows, prepareImage, readCapture, readColumns, readRows };
  if (typeof module !== 'undefined') module.exports = capture;
  else window.StarroCollectionCapture = capture;
})();
