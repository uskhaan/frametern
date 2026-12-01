# FrameTern

![FrameTern wordmark beside a flying Arctic tern framed by detection brackets](https://raw.githubusercontent.com/uskhaan/frametern/main/assets/brand/frametern-banner.png)

Run your ONNX object detector on a live React Native camera and draw boxes aligned with the preview. The hook samples a square center crop, runs ONNX Runtime and returns boxes, class scores, frame timestamps and inference timings. This experimental alpha has host-side tests. A host ONNX Runtime smoke test recognized a bus and three people in the Ultralytics bus sample with the linked FP32 model. Physical-device compatibility and sustained recording performance are unverified.

## Install

In a native React Native app with VisionCamera v4:

    npm install frametern@alpha onnxruntime-react-native@1 react-native-vision-camera@4 vision-camera-resize-plugin@3 react-native-worklets-core@1

Enable the react-native-worklets-core/plugin Babel plugin, configure camera permissions, install iOS pods, and rebuild the native app. Use a native development build. [VisionCamera v4 setup](https://visioncamera4.margelo.com/docs/guides)

## Bring a model

Use one float32 RGB input [1,3,S,S] with samples in [0,1], and one float32 output [1,4+C,N]. The first four channels are center x/y, width and height in input pixels. The remaining C channels are class probabilities in label order. Use a raw YOLOv8-style detection export without objectness or built-in NMS. Segmentation, multi-input models and normalized box coordinates require different decoders. The camera samples only the center square. Objects entirely outside that crop cannot be detected.

Supply a readable local filesystem path, the input side and the ordered labels. A reference export with a documented compatible tensor layout is [YOLOv8n FP32](https://huggingface.co/mmoz-root/kernelvision). Use the model provider’s license and class list. Model weights are distributed separately.

    const detector = await loadDetector(modelPath, {side: 640, labels});
    const result = await detector.detect(rgbBytes);
    await detector.close();

Import the functions from `frametern`. detect accepts interleaved RGB bytes for a pre-cropped square. It returns null while a run is busy. close waits for the active run before releasing the session.

## Live camera

Use the included [example component](./example.jsx) in your app. Supply the clockwise sensor-to-preview rotation for the current camera and UI orientation. For mirrored previews pass the relative mirror flag to projectBox after rotation. The projection assumes a centered cover preview. Output boxes use normalized square-crop coordinates until projected.

useDetectorFrames defaults to 3 sampled frames per second and skips work while busy. The hook encodes resized RGB bytes as base64 because Worklets Core 1.x cannot share an ArrayBuffer. It transfers that string to the React Native JS runtime, builds the planar tensor there and calls native ONNX Runtime. At 640 square, one RGB transfer is about 1.56 MiB of ASCII payload. preprocessMs measures RGB-to-tensor work; inferenceMs measures the session.run call. Neither includes camera resize or cross-runtime transfer. Frame timestamps come directly from VisionCamera.

## Develop

Run npm test for geometry, input conversion and decoding checks. Run npm pack to build the same distributable used for publication. For pre-release device evaluation, install the tarball in a native app, run the example on each platform, verify alignment at the screen edges after rotation and compare recording with inference enabled and disabled.

To repeat the real-model smoke test from a source checkout, install onnxruntime-web and jpeg-js in a separate tools directory. Set NODE_PATH to its node_modules and run node scripts/check-model.cjs /path/to/yolov8n_fp32.onnx /path/to/bus.jpg with the linked FP32 export and the [bus photo](https://github.com/ultralytics/ultralytics/blob/main/ultralytics/assets/bus.jpg). The check expects COCO class IDs 5 and 0.
