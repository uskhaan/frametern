'use strict';

function prepare(rgb, side) {
  const pixels = side * side;
  if (rgb.length !== pixels * 3) throw new Error('Expected a square RGB byte image');
  const planes = new Float32Array(rgb.length);
  for (let p = 0; p < pixels; p++) {
    for (let c = 0; c < 3; c++) planes[c * pixels + p] = rgb[p * 3 + c] / 255;
  }
  return planes;
}

function overlap(a, b) {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  const intersection = width * height;
  return intersection / (a.width * a.height + b.width * b.height - intersection);
}

function decode(output, options) {
  const {labels, side, confidence, iouThreshold} = options;
  const [batch, channels, count] = output.dims;
  if (output.type !== 'float32' || output.dims.length !== 3 || batch !== 1 ||
      channels !== 4 + labels.length || output.data.length !== channels * count) {
    throw new Error('Expected float32 [1, ' + (4 + labels.length) + ', candidates], received ' +
      output.type + ' [' + output.dims.join(', ') + ']');
  }
  const boxes = [];
  const values = output.data;
  const clamp = value => Math.max(0, Math.min(1, value / side));
  for (let i = 0; i < count; i++) {
    let score = -Infinity;
    let classId = -1;
    for (let c = 0; c < labels.length; c++) {
      const probability = values[(4 + c) * count + i];
      if (probability > score) {
        score = probability;
        classId = c;
      }
    }
    if (!Number.isFinite(score) || score < confidence) continue;
    const cx = values[i], cy = values[count + i];
    const w = values[2 * count + i], h = values[3 * count + i];
    if (![cx, cy, w, h].every(Number.isFinite)) continue;
    const x = clamp(cx - w / 2), y = clamp(cy - h / 2);
    const width = clamp(cx + w / 2) - x, height = clamp(cy + h / 2) - y;
    if (width > 0 && height > 0) boxes.push({classId, label: labels[classId], score, x, y, width, height});
  }
  const kept = [];
  for (const box of boxes.sort((a, b) => b.score - a.score)) {
    if (!kept.some(other => other.classId === box.classId && overlap(box, other) > iouThreshold)) kept.push(box);
  }
  return kept;
}

// Model input is a square crop centered in the native frame.
function projectBox(box, frame, preview, rotation = 0, mirror = false) {
  const side = Math.min(frame.width, frame.height);
  let x = Math.floor((frame.width - side) / 2) + box.x * side;
  let y = Math.floor((frame.height - side) / 2) + box.y * side;
  let w = box.width * side, h = box.height * side;
  let fw = frame.width, fh = frame.height;
  if (![0, 90, 180, 270].includes(rotation)) throw new Error('Expected clockwise quarter-turn rotation');
  for (let angle = 0; angle < rotation; angle += 90) {
    [x, y, w, h] = [fh - y - h, x, h, w];
    [fw, fh] = [fh, fw];
  }
  if (mirror) x = fw - x - w;
  const scale = Math.max(preview.width / fw, preview.height / fh);
  return {x: x * scale + (preview.width - fw * scale) / 2,
    y: y * scale + (preview.height - fh * scale) / 2, width: w * scale, height: h * scale};
}

module.exports = {prepare, decode, projectBox};
