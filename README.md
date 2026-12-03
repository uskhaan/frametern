# FrameTern

![FrameTern wordmark beside a flying Arctic tern framed by detection brackets](https://raw.githubusercontent.com/uskhaan/frametern/main/assets/brand/frametern-banner.png)

FrameTern runs a caller-supplied ONNX object detector on a live React Native camera. It samples the center square of each selected frame and returns labeled boxes that you can draw over the preview.

**Bring your own model.** Your app supplies a readable local model file and its class labels. FrameTern ships no weights, downloads no model, and has no fallback detector. The camera example uses the same public API as your app.

## Install

Use a native React Native app with VisionCamera v4 and install the runtime and frame-processing peers:

```sh
npm install frametern@alpha onnxruntime-react-native@^1.20.0 react-native-vision-camera@4 vision-camera-resize-plugin@3 react-native-worklets-core@^1.5.0
```

Add `react-native-worklets-core/plugin` to the plugins array in your Babel configuration. Add `NSCameraUsageDescription` to the iOS Info.plist and `android.permission.CAMERA` to the Android manifest. Install iOS pods and rebuild the native app after adding the dependencies. [VisionCamera v4 setup](https://visioncamera4.margelo.com/docs/guides)

## Choose a compatible detector

| Setting | Expected value |
| --- | --- |
| Input | One float32 RGB tensor shaped `[1, 3, S, S]`, normalized to 0–1. Set `side` to the model’s input size `S`. |
| Output | One float32 tensor shaped `[1, 4+C, N]`, where `C` is the number of classes and `N` the number of candidates. |
| Box coordinates | Center x, center y, width, height in model-input pixels. |
| Scores | One probability per class following the four box channels. Supply labels in the exact order used during training. |

A raw YOLOv8-style detection export fits this layout. Exports with a separate objectness channel, embedded NMS, or segmentation masks need a different decoder.

## Usage with a live camera

Copy the [example component](https://github.com/uskhaan/frametern/blob/main/example.jsx) into your app as `DetectorCamera.jsx`. It handles camera permission, detector loading, cleanup and the box overlay. Here is a screen for an app that has its own two-class parcel detector:

```jsx
import React from 'react';
import {DetectorCamera} from './DetectorCamera';

const labels = ['parcel', 'envelope']; // Replace with your model’s classes in order.

export function ParcelScreen({modelPath, sensorToPreviewRotation, isFocused}) {
  return (
    <DetectorCamera
      modelPath={modelPath}
      side={640}
      labels={labels}
      rotation={sensorToPreviewRotation}
      active={isFocused}
    />
  );
}
```

Pass the absolute path to the ONNX file your app has placed in device storage. Keep the labels array stable between renders so the example can reuse its session. Supply the clockwise rotation from raw sensor pixels to the displayed preview (0, 90, 180 or 270 degrees). The example uses the back camera and a centered cover preview. Set `mirror` when the preview is horizontally flipped relative to the rotated input.

## Usage with RGB pixels

For a still image or a custom frame source, decode and crop it to a square, then resize it to your detector’s input size. Pass interleaved RGB bytes in row-major order. For a 640-square input this is exactly `640 * 640 * 3` bytes.

```js
import {loadDetector} from 'frametern';

export async function detectImage(modelPath, labels, rgbBytes) {
  const detector = await loadDetector(modelPath, {side: 640, labels});
  try {
    return await detector.detect(rgbBytes);
  } finally {
    await detector.close();
  }
}
```

For repeated calls, load the detector once and close it when the session ends. A completed frame with no detections yields `boxes: []`. A concurrent call while inference is busy yields `null`.

## API

| API | Behavior |
| --- | --- |
| `loadDetector(path, options)` | Opens the provided model. Requires `side` and `labels`. Optional `confidence` (default 0.5) filters candidates and `iouThreshold` (default 0.45) controls suppression of overlapping boxes within each class. |
| `useDetectorFrames(detector, onResult, onError, fps)` | Returns a VisionCamera frame processor. Defaults to 3 samples per second, skips frames while busy and accepts `null` while the detector loads. Results include frame dimensions, timestamp, orientation and mirror metadata. |
| `projectBox(box, frame, preview, rotation, mirror)` | Maps a normalized crop-relative box into layout coordinates for a centered cover preview. Use the measured preview width and height in layout units. |
| `detector.detect(rgbBytes)` | Returns boxes with `label`, `classId`, `score`, `x`, `y`, `width` and `height`, plus `preprocessMs` and `inferenceMs` for the frame. |
| `detector.close()` | Waits for active inference before releasing the native session. |

## Troubleshooting

- **Unexpected output shape:** Compare the output shape and label count with the table above. For two classes the second dimension must be 6.
- **Wrong names on correct boxes:** Check label order against the training export.
- **Missing objects at the edges:** The detector sees only the centered square of the sensor image. Move the object inside that square.
- **Overlay rotated or shifted:** Check the sensor-to-preview rotation, relative mirroring, measured layout and `resizeMode="cover"`.
- **Slow camera updates:** Start at the default sampling rate. At side 640 each sampled frame crosses runtimes as about 1.56 MiB of base64. Reported preprocessing and inference durations exclude resize and transfer time.

## Validation

Host-side tests cover decoding, geometry, RGB conversion and payload encoding. The optional smoke test uses a separately obtained public detector and photo. Physical-device compatibility and sustained recording performance remain unverified.

## Develop

Run npm test for geometry, input conversion and decoding checks. Run npm pack to build the same distributable used for publication. For pre-release device evaluation, install the tarball in a native app, run the example on each platform, verify alignment at the screen edges after rotation and compare recording with inference enabled and disabled.

To repeat the real-model smoke test from a source checkout, install onnxruntime-web and jpeg-js in a separate tools directory. Set NODE_PATH to its node_modules and run node scripts/check-model.cjs /path/to/yolov8n_fp32.onnx /path/to/bus.jpg with the public [YOLOv8n FP32 export](https://huggingface.co/mmoz-root/kernelvision) and the [bus photo](https://github.com/ultralytics/ultralytics/blob/main/ultralytics/assets/bus.jpg). The check expects COCO class IDs 5 and 0.

## Contribute

Run the [native example app](./example/README.md) against your local checkout. The [contributor guide](./CONTRIBUTING.md) covers bug reports, pull requests, verification and npm releases.
