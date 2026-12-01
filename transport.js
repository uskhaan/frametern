// Worklets Core 1.x cannot pass ArrayBuffers between runtimes. Use an ASCII
// payload and bounded string chunks rather than serializing one object per byte.
function encodePixels(bytes) {
  'worklet';
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const chunks = [];
  let chunk = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const word = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    chunk += alphabet[(word >>> 18) & 63] + alphabet[(word >>> 12) & 63] +
      (i + 1 < bytes.length ? alphabet[(word >>> 6) & 63] : '=') +
      (i + 2 < bytes.length ? alphabet[word & 63] : '=');
    if (chunk.length >= 8192) { chunks.push(chunk); chunk = ''; }
  }
  chunks.push(chunk);
  return chunks.join('');
}
module.exports = {encodePixels};
