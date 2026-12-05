import { Capacitor } from '@capacitor/core';

export type CombatCameraPreset = 'default' | 'arena';

export function getBrowserCameraPreview(): CombatCameraPreset {
  if (!Capacitor.isNativePlatform() && new URLSearchParams(window.location.search).get('camera') === 'arena') {
    return 'arena';
  }
  return 'default';
}

export function getCombatFraming(preset: CombatCameraPreset, aspect: number, short: boolean) {
  const portrait = aspect < 0.85;

  if (preset === 'arena') {
    return {
      height: portrait ? 21.5 : short ? 15.8 : 16.8,
      setback: portrait ? 9.8 : short ? 7.7 : 8.4,
      lookAhead: 0.14,
    };
  }

  return {
    height: portrait ? 22.8 : short ? 16.5 : 17.5,
    setback: portrait ? 15.2 : short ? 12.2 : 13.5,
    lookAhead: 0.22,
  };
}
