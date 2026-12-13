export type FloorId = 0 | 1 | 2 | 3 | 4 | 5;

export type DoorPhase = 'closed' | 'opening' | 'open' | 'closing';

export type TravelDirection = 'up' | 'down' | 'idle';

export type CameraPresetId = 'front' | 'cop' | 'interior' | 'side' | 'rear';

export type ElevatorButtonId =
  | 'floor-5'
  | 'floor-4'
  | 'floor-3'
  | 'floor-2'
  | 'floor-1'
  | 'floor-0'
  | 'door-open'
  | 'door-close'
  | 'alarm'
  | 'hall-up'
  | 'hall-down';

export interface ElevatorEvent {
  type: 'button-press' | 'door-open-start' | 'door-close-start' | 'floor-arrived' | 'alarm-toggle';
  floor?: FloorId;
  active?: boolean;
}

export interface ElevatorState {
  /** Continuous elevator position in floor units (0 = B, 1..5 = Lantai 1..5) */
  positionFloor: number;
  /** Integer floor displayed on the LED screens */
  currentFloor: FloorId;
  /** Current active target floor, or null when idle */
  targetFloor: FloorId | null;
  /** Active travel direction */
  direction: TravelDirection;
  /** Last non-idle direction shown on indicator screens (defaults to 'up' to match reference mockup) */
  displayDirection: 'up' | 'down';
  /** Door animation state */
  doorPhase: DoorPhase;
  /** Normalized door opening amount: 0 = closed, 1 = fully open */
  doorProgress: number;
  /** Remaining dwell seconds while doors stay open */
  doorHoldTimer: number;
  /** Illuminated floor call buttons */
  litFloors: FloorId[];
  /** Illuminated momentary / toggle control buttons */
  doorOpenLit: boolean;
  doorOpenLitTimer: number;
  doorCloseLit: boolean;
  doorCloseLitTimer: number;
  alarmLit: boolean;
  hallUpLit: boolean;
  hallDownLit: boolean;
  /** Mechanical animation accumulators */
  sheaveAngle: number;
  cableScroll: number;
  fanAngle: number;
  displayAnimPhase: number;
  /** Subtle cabin micro-vibration amplitude during travel (0..1) */
  travelMotion: number;
  /** Whether automated demonstration cycle is active */
  autoDemo: boolean;
  /** Countdown to next automated demo action */
  autoDemoTimer: number;
}

export const FLOOR_ORDER: readonly FloorId[] = [5, 4, 3, 2, 1, 0] as const;

export function formatFloorShort(floor: FloorId): string {
  return floor === 0 ? 'B' : String(floor);
}

export function formatFloorLong(floor: FloorId): string {
  return floor === 0 ? 'Basement' : `Lantai ${floor}`;
}

export function buttonIdToFloor(buttonId: ElevatorButtonId): FloorId | null {
  switch (buttonId) {
    case 'floor-5':
      return 5;
    case 'floor-4':
      return 4;
    case 'floor-3':
      return 3;
    case 'floor-2':
      return 2;
    case 'floor-1':
      return 1;
    case 'floor-0':
      return 0;
    default:
      return null;
  }
}
