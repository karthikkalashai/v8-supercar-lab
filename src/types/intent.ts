export type InputSource = 'hand' | 'pointer' | 'keyboard' | 'sim';
export type HandSide = 'left' | 'right';

export interface ScreenPoint {
  /** Normalized viewport X in [0, 1] (0 = left, 1 = right) */
  x: number;
  /** Normalized viewport Y in [0, 1] (0 = top, 1 = bottom) */
  y: number;
}

export type Intent =
  | {
      type: 'hover';
      source: InputSource;
      hand?: HandSide;
      point: ScreenPoint;
      timestamp: number;
    }
  | {
      type: 'grab';
      source: InputSource;
      hand?: HandSide;
      point: ScreenPoint;
      /** Pre-pinch buffered position (80 ms prior) to eliminate pinch drift */
      grabPoint: ScreenPoint;
      timestamp: number;
    }
  | {
      type: 'move';
      source: InputSource;
      hand?: HandSide;
      point: ScreenPoint;
      deltaX: number;
      deltaY: number;
      timestamp: number;
    }
  | {
      type: 'release';
      source: InputSource;
      hand?: HandSide;
      point: ScreenPoint;
      /** True when released due to 150ms tracking loss freeze */
      trackingLost?: boolean;
      timestamp: number;
    }
  | {
      type: 'rotate';
      source: InputSource;
      deltaAzimuth: number;
      deltaPolar: number;
      deltaZoom?: number;
      timestamp: number;
    }
  | {
      type: 'explode';
      source: InputSource;
      /** Target normalized explode factor [0, 1] or delta */
      value?: number;
      delta?: number;
      timestamp: number;
    }
  | {
      type: 'focus';
      source: InputSource;
      partId?: string | null;
      point?: ScreenPoint;
      timestamp: number;
    }
  | {
      type: 'reset';
      source: InputSource;
      scope: 'view' | 'car' | 'all';
      timestamp: number;
    }
  | {
      type: 'pause';
      source: InputSource;
      paused?: boolean;
      timestamp: number;
    };
