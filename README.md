# FrameTern

![FrameTern wordmark beside a flying Arctic tern framed by detection brackets](https://raw.githubusercontent.com/uskhaan/frametern/main/assets/brand/frametern-banner.png)

FrameTern runs a caller-supplied ONNX object detector on frames from a React Native camera. It samples the center square of each selected frame, converts it to RGB input, and returns labeled boxes that the app can draw over the preview.

**Bring your own model.** Your app supplies a readable local ONNX model file and its class labels. FrameTern does not bundle weights, download a model, or provide a fallback detector.

## Install in a native React Native app

```sh
npm install frametern onnxruntime-react-native@^1.20.0 react-native-vision-camera@^4 react-native-worklets-core@^1.5.0 vision-camera-resize-plugin@^3
```

These are native dependencies. Install the iOS pods and rebuild the native app after adding them. Expo Go does not include these native modules; use a development build that includes them if the app is based on Expo.

### App setup FrameTern cannot perform

- Add `react-native-worklets-core/plugin` to the app's Babel plugins. Restart Metro with a clean cache after changing Babel configuration. The plugin must process the application bundle containing FrameTern's frame-processor callback.
- Add `NSCameraUsageDescription` to the iOS app's `Info.plist` and `android.permission.CAMERA` to the Android manifest. Request camera access at runtime.
- Put the ONNX model in app-accessible device storage and pass its absolute, readable local path as `modelPath`. FrameTern does not manage model downloads or asset extraction.
- Pass labels in the exact class order used by the model. Keep the labels array stable between renders so the example does not reload the session unnecessarily.
- Rebuild the native app after installing or changing native dependencies. Follow the [VisionCamera v4 setup guide](https://visioncamera4.margelo.com/docs/guides).

## Model format

| Setting | Expected value |
| --- | --- |
| Input | One float32 RGB tensor shaped `[1, 3, S, S]`, normalized to 0–1. Set `side` to `S`. |
| Output | One float32 tensor shaped `[1, 4+C, N]`, where `C` is the class count and `N` is the candidate count. |
| Box coordinates | Center x, center y, width, height in model-input pixels. |
| Scores | One probability per class after the four box channels. Labels must use the model's class order. |

A raw YOLOv8-style detection export fits this layout. Exports with a separate objectness channel, embedded NMS, or segmentation masks need a different decoder.

## Camera usage

The package includes [example.jsx](https://github.com/uskhaan/frametern/blob/main/example.jsx) as a component example to copy or adapt in your app. It requests camera permission, loads and closes the supplied model session, and draws detection boxes. It does not configure native app permissions, install native dependencies, or supply a model.

```jsx
import React from 'react';
import {DetectorCamera} from './DetectorCamera';

const labels = ['parcel', 'envelope']; // Replace with the model's classes in training order.

export function ParcelScreen({modelPath, sensorToPreviewRotation, isFocused}) {
  return (
    <DetectorCamera
      modelPath={modelPath} // Absolute path to a model already on device.
      side={640}
      labels={labels}
      rotation={sensorToPreviewRotation} // Clockwise sensor-to-preview rotation: 0, 90, 180, or 270.
      active={isFocused}
    />
  );
}
```

The example uses the back camera and a centered `cover` preview. Pass `mirror` when the preview is horizontally flipped relative to the rotated sensor image. Provide the measured preview dimensions when projecting boxes. Keep `labels` stable between renders.

For a custom frame source or still image, supply interleaved RGB bytes in row-major order after cropping to a square and resizing to the model input size. A 640-square image requires `640 * 640 * 3` bytes:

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

Load once for repeated calls and close the detector when the session ends. A completed frame without detections returns `boxes: []`. A concurrent inference request returns `null`.

## API

| API | Behavior |
| --- | --- |
| `loadDetector(path, options)` | Opens the caller-provided model. Requires `side` and `labels`. Optional `confidence` (default 0.5) filters candidates; `iouThreshold` (default 0.45) controls per-class suppression. |
| `useDetectorFrames(detector, onResult, onError, fps)` | Returns a VisionCamera frame processor. Defaults to 3 samples per second, skips frames while busy, and accepts `null` while loading. Results include frame dimensions, timestamp, orientation, and mirror metadata. |
| `projectBox(box, frame, preview, rotation, mirror)` | Maps a normalized crop-relative box into layout coordinates for a centered cover preview. |
| `detector.detect(rgbBytes)` | Returns boxes with `label`, `classId`, `score`, `x`, `y`, `width`, and `height`, plus `preprocessMs` and `inferenceMs`. |
| `detector.close()` | Waits for active inference before releasing the native session. |

## Android native dependency notes

FrameTern is JavaScript and does not own Gradle, the NDK, or ONNX Runtime's native binaries. The reported ONNX Runtime `VersionNumber` Gradle error comes from evaluating native dependency build configuration against the consumer app's Gradle setup; [ONNX Runtime users have reported this with Gradle 9](https://github.com/microsoft/onnxruntime/discussions/32604). Resolve it by aligning the app's Gradle/Android Gradle Plugin versions with the selected `onnxruntime-react-native` release, or selecting a compatible runtime release; FrameTern cannot safely patch a consumer's Gradle files. The peer range remains `onnxruntime-react-native@^1.20.0` and does not promise compatibility with every consumer Gradle version.

The 16 KB page-alignment warning concerns packaged native `.so` libraries, not FrameTern's JavaScript. [Android's guidance](https://developer.android.com/guide/practices/page-sizes) documents AGP 8.5.1+ for packaging alignment and NDK r28+ for 16 KB-aligned native builds by default, but prebuilt native dependencies must also provide compatible binaries. Inspect the final app package and update/rebuild the dependency that supplies a flagged library. A JavaScript package cannot certify or repair alignment of those binaries.

## Troubleshooting

- **A Worklet helper cannot be shared:** Confirm the consumer app's Babel config includes `react-native-worklets-core/plugin`, the plugin transforms the FrameTern callback, and Metro was restarted after the config change. FrameTern keeps frame-processor helpers inline so they do not depend on importing ordinary functions into the camera runtime.
- **Unexpected output shape:** Compare the output shape and label count with the table above. For two classes the channel dimension must be 6.
- **Wrong names on correct boxes:** Check the label order against the model export.
- **Missing objects at the edges:** The detector sees only the centered square crop of each sensor frame.
- **Overlay rotated or shifted:** Check sensor-to-preview rotation, relative mirroring, measured layout size, and `resizeMode="cover"`.
- **Slow updates:** The default sampling rate is 3 FPS. At side 640 each selected frame transfers about 1.56 MiB as base64, excluding string overhead. Reported preprocessing and inference durations exclude resize and runtime-transfer time.

## Validation and development

Run `npm test` for host-side decoding, geometry, RGB conversion, and payload encoding checks. Run `npm pack --dry-run` to inspect the package contents. The optional real-model smoke check needs separately obtained `onnxruntime-web`, `jpeg-js`, an ONNX model, and an image; it is not part of the normal test suite. No physical-device performance or Android/iOS compatibility claim is made by these host-side checks.

To repeat the real-model smoke test from a source checkout, install onnxruntime-web and jpeg-js in a separate tools directory. Set NODE_PATH to its node_modules and run node scripts/check-model.cjs /path/to/yolov8n_fp32.onnx /path/to/bus.jpg with the public [YOLOv8n FP32 export](https://huggingface.co/mmoz-root/kernelvision) and the [bus photo](https://github.com/ultralytics/ultralytics/blob/main/ultralytics/assets/bus.jpg). The check expects COCO class IDs 5 and 0.

## Contribute

Run the [native example app](https://github.com/uskhaan/frametern/blob/main/example/README.md) against your local checkout. The [contributor guide](https://github.com/uskhaan/frametern/blob/main/CONTRIBUTING.md) covers bug reports, pull requests, verification and npm releases.
