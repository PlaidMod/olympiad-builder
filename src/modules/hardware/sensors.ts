/** Interfaces for AR measuring and accelerometer/leveling. */

export interface ARBoundingBox {
  widthCm: number;
  heightCm: number;
  lengthCm: number;
}

export interface ARMeasurementResult {
  boundingBoxCm: ARBoundingBox;
  pass: boolean;
  violations: string[];
}

export interface LevelReading {
  pitchDegrees: number;
  rollDegrees: number;
  withinTolerance: boolean;
}

export interface ARMeasurer {
  measureDeviceEnvelope(targetEnvelope: ARBoundingBox): Promise<ARMeasurementResult>;
}

export interface LevelSensor {
  subscribe(callback: (reading: LevelReading) => void): () => void;
}
