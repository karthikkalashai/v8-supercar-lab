import type { SystemId } from './part';
import type { MissionProgress } from './mission';

export type AppMode = 'explore' | 'free' | 'guided';
export type ShellMode = 'on' | 'xray' | 'off';

export type PaintSwatchId =
  | 'crimson'
  | 'pearl_white'
  | 'grigio_graphite'
  | 'acid_yellow'
  | 'sapphire_blue'
  | 'stealth_carbon';

export interface PaintSwatch {
  id: PaintSwatchId;
  label: string;
  hex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
}

export const PAINT_SWATCHES: readonly PaintSwatch[] = [
  {
    id: 'crimson',
    label: 'Crimson',
    hex: '#b91c1c',
    metalness: 0.35,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  },
  {
    id: 'pearl_white',
    label: 'Pearl White',
    hex: '#e2e8f0',
    metalness: 0.25,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  },
  {
    id: 'grigio_graphite',
    label: 'Grigio Graphite',
    hex: '#3f4652',
    metalness: 0.48,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  },
  {
    id: 'acid_yellow',
    label: 'Acid Yellow',
    hex: '#eab308',
    metalness: 0.3,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  },
  {
    id: 'sapphire_blue',
    label: 'Sapphire Blue',
    hex: '#1d4ed8',
    metalness: 0.42,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  },
  {
    id: 'stealth_carbon',
    label: 'Stealth Matte Carbon',
    hex: '#1c2026',
    metalness: 0.22,
    roughness: 0.46,
    clearcoat: 0.15,
    clearcoatRoughness: 0.38,
  },
] as const;

export type CameraTrackingState =
  | 'off'
  | 'initializing'
  | 'tracking'
  | 'denied'
  | 'error'
  | 'sim';

export type LightingQuality = 'good' | 'fair' | 'poor' | 'unknown';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'warning' | 'success';
}

export interface AppState {
  mode: AppMode;
  shellMode: ShellMode;
  paintSwatch: PaintSwatchId;
  explodeTarget: number; // 0..1
  explodeCurrent: number; // 0..1 spring-damped
  engineRunning: boolean;
  slowMotion: boolean;
  throttle: number; // 0..1 -> 1100..8500 RPM
  rpm: number;
  hoveredPartId: string | null;
  selectedPartId: string | null;
  focusedPartId: string | null;
  showAlone: boolean;
  activeSystem: SystemId | null;
  removedPartIds: string[];
  rightPanelCollapsed: boolean;
  cameraCardCollapsed: boolean;
  cameraState: CameraTrackingState;
  handsDetected: { left: boolean; right: boolean };
  lightingQuality: LightingQuality;
  audioEnabled: boolean;
  tutorialOpen: boolean;
  activeMission: MissionProgress | null;
  toast: ToastMessage | null;
  fps: number;
  drawCalls: number;
  triangles: number;
}
