import React, {useEffect, useState} from 'react';
import {Text, View} from 'react-native';
import {Camera, useCameraDevice, useCameraPermission} from 'react-native-vision-camera';
import {loadDetector, projectBox, useDetectorFrames} from 'frametern';

// Consumer app responsibilities:
// - modelPath must be an absolute path to a readable local ONNX file.
// - labels must be stable between renders and in the model's training order.
// - configure the Worklets Core Babel plugin and native camera permissions in the app.
// rotation is the clockwise angle from raw sensor pixels to the displayed preview.
export function DetectorCamera({modelPath, labels, side = 640, rotation, mirror = false, active = true}) {
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const [detector, setDetector] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [size, setSize] = useState(null);
  useEffect(() => {
    let mounted = true, instance;
    setResult(null);
    setError(null);
    setDetector(null);
    loadDetector(modelPath, {side, labels}).then(value => {
      instance = value;
      if (mounted) setDetector(value);
      else void value.close();
    }).catch(reason => { if (mounted) setError(reason); });
    return () => { mounted = false; if (instance) void instance.close(); };
  }, [modelPath, labels, side]);
  const frameProcessor = useDetectorFrames(detector, setResult, setError);
  if (error) return <Text>{String(error)}</Text>;
  if (!hasPermission) return <Text onPress={requestPermission}>Allow camera access</Text>;
  if (!device || !detector) return <Text>Loading camera and detector…</Text>;
  return <View style={{flex: 1}} onLayout={e => setSize(e.nativeEvent.layout)}>
    <Camera style={{flex: 1}} device={device} isActive={active} resizeMode="cover"
      frameProcessor={frameProcessor} pixelFormat="yuv" />
    {size && result?.boxes.map((box, i) => {
      const b = projectBox(box, result.frame, size, rotation, mirror);
      return <View pointerEvents="none" key={i} style={{position: 'absolute', left: b.x,
        top: b.y, width: b.width, height: b.height, borderWidth: 2, borderColor: 'lime'}}>
        <Text style={{color: 'white', backgroundColor: 'black'}}>{box.label}</Text>
      </View>;
    })}
  </View>;
}
