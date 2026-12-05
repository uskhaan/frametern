# Run FrameTern on a phone

This native development app runs the library in the parent checkout through a local file dependency. The back camera and preview overlay use the same component shipped in the npm package.

## Prepare the app

Install Node 22 LTS (22.13 or newer) and npm. For Android, install Android Studio, the SDK requested by Gradle, and JDK 17. Enable USB debugging, connect your phone, and verify it appears in `adb devices`. For iOS, use a Mac with Xcode and CocoaPods, connect an iPhone with Developer Mode enabled, and select your signing team in Xcode if prompted.

From the repository root:

```sh
cd example
npm ci
npm run android -- --device
```

For an iPhone, use `npm run ios -- --device` instead of the Android command. The Expo CLI generates the native project on first build. This app requires a native build containing the inference and camera modules. Keep Metro running while editing the library. After changing native dependencies, rebuild the app.

## Try your detector

1. Place a compatible ONNX file in the phone's Files or Downloads app. For a public test case, use the FP32 YOLOv8n detector linked in the [library README](../README.md#choose-a-compatible-detector) and its COCO labels in training order.
2. Tap **Choose ONNX file**, enter the comma-separated labels and model input side, then **Open camera**. Allow camera access when prompted. The file picker copies the selected file to the app cache.
3. Point the camera at a recognizable object inside the center square. Tap **Overlay rotation** to select the clockwise angle from the sensor to the preview. Check the center and edges in portrait and landscape.
4. Tap **Close detector** and reopen it. Record phone, OS, model shape, rotation, FrameTern commit, first error, and observed behavior in the issue. Use a public object or test photograph for shareable screenshots.

A host-side bundle or passing unit tests cannot verify camera alignment or sustained performance. Device results belong in the linked QA issue.
