import type {CameraProps, Frame} from 'react-native-vision-camera';
export interface Size {width: number; height: number}
export interface Box extends Size {x: number; y: number}
export interface Detection extends Box {label: string; classId: number; score: number}
export interface Result {boxes: Detection[]; preprocessMs: number; inferenceMs: number}
export type FrameInfo = Pick<Frame, 'width' | 'height' | 'timestamp' | 'orientation' | 'isMirrored'>;
export interface Detector {
  readonly side: number;
  detect(rgb: Uint8Array): Promise<Result | null>;
  close(): Promise<void>;
}
export function loadDetector(uri: string, options: {
  side: number; labels: string[]; confidence?: number; iouThreshold?: number;
}): Promise<Detector>;
export function useDetectorFrames(detector: Detector | null,
  onResult: (result: Result & {frame: FrameInfo}) => void,
  onError: (error: unknown) => void, fps?: number): NonNullable<CameraProps['frameProcessor']>;
export function projectBox(box: Box, frame: Size, preview: Size,
  rotation?: 0 | 90 | 180 | 270, mirror?: boolean): Box;
