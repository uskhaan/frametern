'use strict';
const React = require('react');
const {toByteArray} = require('base64-js');
const {encodePixels} = require('./transport');
const {InferenceSession, Tensor} = require('onnxruntime-react-native');
const {useFrameProcessor, runAtTargetFps} = require('react-native-vision-camera');
const {Worklets, useRunOnJS} = require('react-native-worklets-core');
const {useResizePlugin} = require('vision-camera-resize-plugin');
const {prepare, decode, projectBox} = require('./core');

async function loadDetector(uri, {side, labels, confidence = 0.5, iouThreshold = 0.45}) {
  if (!Number.isInteger(side) || side < 1 || !Array.isArray(labels) || !labels.length ||
      ![confidence, iouThreshold].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) {
    throw new Error('Supply a positive integer side, nonempty labels and thresholds in [0,1]');
  }
  const session = await InferenceSession.create(uri);
  if (session.inputNames.length !== 1 || session.outputNames.length !== 1) {
    await session.release();
    throw new Error('Expected one RGB input and one detection output');
  }
  const options = {side, labels: labels.slice(), confidence, iouThreshold};
  let closed = false, active = null, closing;
  async function infer(rgb) {
    const start = performance.now();
    const input = new Tensor('float32', prepare(rgb, side), [1, 3, side, side]);
    const prepared = performance.now();
    const outputs = await session.run({[session.inputNames[0]]: input});
    const inferred = performance.now();
    const boxes = decode(outputs[session.outputNames[0]], options);
    return {boxes, preprocessMs: prepared - start, inferenceMs: inferred - prepared};
  }
  return {side,
    async detect(rgb) {
      if (closed) throw new Error('Detector is closed');
      if (active) return null;
      active = infer(rgb);
      try { return await active; } finally { active = null; }
    },
    close() {
      closed = true;
      if (!closing) closing = Promise.resolve(active).catch(() => {}).then(() => session.release());
      return closing;
    }
  };
}

function useDetectorFrames(detector, onResult, onError, fps = 3) {
  const {resize} = useResizePlugin();
  const busy = React.useMemo(() => Worklets.createSharedValue(false), [detector]);
  const enabled = React.useRef(null);
  React.useLayoutEffect(() => {
    enabled.current = detector;
    return () => { enabled.current = null; };
  }, [detector]);
  const deliver = useRunOnJS(async (bytes, frame) => {
    try {
      if (!detector || enabled.current !== detector) return;
      const result = await detector.detect(toByteArray(bytes));
      if (result && enabled.current === detector) onResult({...result, frame});
    } catch (error) {
      if (enabled.current === detector) onError(error);
    } finally { busy.value = false; }
  }, [detector, onResult, onError, busy]);
  const side = detector?.side ?? 0;
  return useFrameProcessor(frame => {
    'worklet';
    if (!side || busy.value) return;
    runAtTargetFps(fps, () => {
      'worklet';
      const length = Math.min(frame.width, frame.height);
      const crop = {x: Math.floor((frame.width - length) / 2), y: Math.floor((frame.height - length) / 2),
        width: length, height: length};
      const pixels = resize(frame, {crop, scale: {width: side, height: side}, pixelFormat: 'rgb', dataType: 'uint8'});
      const payload = encodePixels(pixels);
      busy.value = true;
      deliver(payload, {width: frame.width, height: frame.height, timestamp: frame.timestamp,
        orientation: frame.orientation, isMirrored: frame.isMirrored});
    });
  }, [side, busy, fps, resize, deliver]);
}

module.exports = {loadDetector, useDetectorFrames, projectBox};
