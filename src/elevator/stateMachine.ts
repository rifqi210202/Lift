import {
  buttonIdToFloor,
  type ElevatorButtonId,
  type ElevatorEvent,
  type ElevatorState,
  type FloorId,
} from './types';

export const DOOR_SPEED = 0.62; // full open/close in ~1.6s
export const DOOR_HOLD_SECONDS = 3.2;
export const FLOOR_TRAVEL_SPEED = 0.85; // floors per second
export const MOMENTARY_LIGHT_SECONDS = 0.85;
export const AUTO_DEMO_SEQUENCE: readonly FloorId[] = [5, 2, 0, 4, 1, 3];

export function createInitialElevatorState(): ElevatorState {
  return {
    positionFloor: 4,
    currentFloor: 4,
    targetFloor: null,
    direction: 'idle',
    displayDirection: 'up',
    doorPhase: 'open',
    doorProgress: 1,
    doorHoldTimer: 0,
    litFloors: [],
    doorOpenLit: false,
    doorOpenLitTimer: 0,
    doorCloseLit: false,
    doorCloseLitTimer: 0,
    alarmLit: false,
    hallUpLit: false,
    hallDownLit: false,
    sheaveAngle: 0,
    cableScroll: 0,
    fanAngle: 0,
    displayAnimPhase: 0,
    travelMotion: 0,
    autoDemo: false,
    autoDemoTimer: 1.5,
  };
}

/**
 * Selects the next floor from the illuminated queue using elevator directional priority.
 */
export function selectNextTargetFloor(
  positionFloor: number,
  currentDirection: 'up' | 'down' | 'idle',
  litFloors: readonly FloorId[],
): FloorId | null {
  if (litFloors.length === 0) return null;

  const unique = Array.from(new Set(litFloors));
  const above = unique.filter((f) => f > positionFloor + 0.01).sort((a, b) => a - b);
  const below = unique.filter((f) => f < positionFloor - 0.01).sort((a, b) => b - a);
  const atCurrent = unique.find((f) => Math.abs(f - positionFloor) <= 0.01);

  if (atCurrent !== undefined) {
    return atCurrent;
  }

  if (currentDirection === 'up') {
    if (above.length > 0) return above[0];
    if (below.length > 0) return below[0];
  } else if (currentDirection === 'down') {
    if (below.length > 0) return below[0];
    if (above.length > 0) return above[0];
  }

  // Idle: pick nearest floor
  return unique.reduce((nearest, candidate) =>
    Math.abs(candidate - positionFloor) < Math.abs(nearest - positionFloor)
      ? candidate
      : nearest,
  );
}

export function pressElevatorButton(
  state: ElevatorState,
  buttonId: ElevatorButtonId,
): { state: ElevatorState; events: ElevatorEvent[] } {
  const events: ElevatorEvent[] = [{ type: 'button-press' }];
  const floor = buttonIdToFloor(buttonId);

  if (floor !== null) {
    // Pressing the floor we are already stationary on: light briefly / open doors
    const isAtFloor =
      Math.abs(state.positionFloor - floor) < 0.02 && state.direction === 'idle';

    if (isAtFloor) {
      const nextDoorPhase = state.doorProgress < 0.99 ? 'opening' : 'open';
      if (state.doorPhase !== 'opening' && state.doorPhase !== 'open') {
        events.push({ type: 'door-open-start' });
      }
      const nextLit = state.litFloors.includes(floor)
        ? state.litFloors
        : [...state.litFloors, floor];
      return {
        state: {
          ...state,
          litFloors: nextLit,
          doorPhase: nextDoorPhase,
          doorHoldTimer: DOOR_HOLD_SECONDS,
        },
        events,
      };
    }

    const litFloors = state.litFloors.includes(floor)
      ? state.litFloors
      : [...state.litFloors, floor];

    const targetFloor = selectNextTargetFloor(
      state.positionFloor,
      state.direction,
      litFloors,
    );

    let doorPhase = state.doorPhase;
    let doorHoldTimer = state.doorHoldTimer;
    if (doorPhase === 'open') {
      // Begin closing shortly so the user sees the button glow and then doors close
      doorPhase = 'closing';
      doorHoldTimer = 0;
      events.push({ type: 'door-close-start' });
    } else if (doorPhase === 'opening') {
      doorHoldTimer = 0.45;
    }

    const nextDisplayDirection =
      targetFloor !== null && targetFloor !== state.currentFloor
        ? targetFloor > state.positionFloor
          ? 'up'
          : 'down'
        : state.displayDirection;

    return {
      state: {
        ...state,
        litFloors,
        targetFloor,
        displayDirection: nextDisplayDirection,
        doorPhase,
        doorHoldTimer,
      },
      events,
    };
  }

  if (buttonId === 'door-open') {
    const canOpen = state.direction === 'idle';
    const nextDoorPhase = canOpen
      ? state.doorProgress >= 0.99
        ? 'open'
        : 'opening'
      : state.doorPhase;

    if (canOpen && state.doorPhase !== 'opening' && state.doorPhase !== 'open') {
      events.push({ type: 'door-open-start' });
    }

    return {
      state: {
        ...state,
        doorOpenLit: true,
        doorOpenLitTimer: MOMENTARY_LIGHT_SECONDS,
        doorCloseLit: false,
        doorCloseLitTimer: 0,
        doorPhase: nextDoorPhase,
        doorHoldTimer: canOpen ? DOOR_HOLD_SECONDS : state.doorHoldTimer,
      },
      events,
    };
  }

  if (buttonId === 'door-close') {
    const canClose = state.direction === 'idle' && state.doorProgress > 0.01;
    const nextDoorPhase = canClose ? 'closing' : state.doorPhase;
    if (canClose && state.doorPhase !== 'closing' && state.doorPhase !== 'closed') {
      events.push({ type: 'door-close-start' });
    }
    return {
      state: {
        ...state,
        doorCloseLit: true,
        doorCloseLitTimer: MOMENTARY_LIGHT_SECONDS,
        doorOpenLit: false,
        doorOpenLitTimer: 0,
        doorPhase: nextDoorPhase,
        doorHoldTimer: 0,
      },
      events,
    };
  }

  if (buttonId === 'alarm') {
    const nextAlarm = !state.alarmLit;
    events.push({ type: 'alarm-toggle', active: nextAlarm });
    return {
      state: {
        ...state,
        alarmLit: nextAlarm,
      },
      events,
    };
  }

  if (buttonId === 'hall-up') {
    const nextDoorPhase =
      state.direction === 'idle' && state.doorProgress < 0.99
        ? 'opening'
        : state.doorPhase;
    if (state.direction === 'idle' && state.doorPhase !== 'opening' && state.doorPhase !== 'open') {
      events.push({ type: 'door-open-start' });
    }
    return {
      state: {
        ...state,
        hallUpLit: true,
        displayDirection: 'up',
        doorPhase: nextDoorPhase,
        doorHoldTimer: state.direction === 'idle' ? DOOR_HOLD_SECONDS : state.doorHoldTimer,
      },
      events,
    };
  }

  if (buttonId === 'hall-down') {
    const nextDoorPhase =
      state.direction === 'idle' && state.doorProgress < 0.99
        ? 'opening'
        : state.doorPhase;
    if (state.direction === 'idle' && state.doorPhase !== 'opening' && state.doorPhase !== 'open') {
      events.push({ type: 'door-open-start' });
    }
    return {
      state: {
        ...state,
        hallDownLit: true,
        displayDirection: 'down',
        doorPhase: nextDoorPhase,
        doorHoldTimer: state.direction === 'idle' ? DOOR_HOLD_SECONDS : state.doorHoldTimer,
      },
      events,
    };
  }

  return { state, events };
}

export function stepElevatorState(
  prev: ElevatorState,
  rawDt: number,
): { state: ElevatorState; events: ElevatorEvent[] } {
  const dt = Math.min(Math.max(rawDt, 0), 0.1);
  if (dt === 0) return { state: prev, events: [] };

  const events: ElevatorEvent[] = [];
  let state: ElevatorState = {
    ...prev,
    fanAngle: (prev.fanAngle + dt * 4.5) % (Math.PI * 2),
    displayAnimPhase: (prev.displayAnimPhase + dt * (prev.direction === 'idle' ? 1.1 : 3.2)) % 1000,
  };

  // Decay momentary button lights
  if (state.doorOpenLitTimer > 0) {
    state.doorOpenLitTimer = Math.max(0, state.doorOpenLitTimer - dt);
    if (state.doorOpenLitTimer === 0) {
      state.doorOpenLit = false;
    }
  }
  if (state.doorCloseLitTimer > 0) {
    state.doorCloseLitTimer = Math.max(0, state.doorCloseLitTimer - dt);
    if (state.doorCloseLitTimer === 0) {
      state.doorCloseLit = false;
    }
  }

  // Clear same-floor lit button once doors are fully open for a brief visual confirmation
  if (
    state.direction === 'idle' &&
    state.doorPhase === 'open' &&
    state.litFloors.includes(state.currentFloor) &&
    state.doorHoldTimer < DOOR_HOLD_SECONDS - 0.55
  ) {
    state.litFloors = state.litFloors.filter((f) => f !== state.currentFloor);
  }

  // Clear hall call lights shortly after doors finish opening
  if (
    state.direction === 'idle' &&
    state.doorPhase === 'open' &&
    state.doorHoldTimer < DOOR_HOLD_SECONDS - 0.9
  ) {
    if (state.hallUpLit) state.hallUpLit = false;
    if (state.hallDownLit) state.hallDownLit = false;
  }

  // 1. Handle Door State Machine
  if (state.doorPhase === 'opening') {
    state.doorProgress = Math.min(1, state.doorProgress + DOOR_SPEED * dt);
    if (state.doorProgress >= 1) {
      state.doorProgress = 1;
      state.doorPhase = 'open';
      state.doorHoldTimer = Math.max(state.doorHoldTimer, DOOR_HOLD_SECONDS);
    }
  } else if (state.doorPhase === 'open') {
    if (state.doorHoldTimer > 0) {
      state.doorHoldTimer = Math.max(0, state.doorHoldTimer - dt);
    }
    const nextTarget = selectNextTargetFloor(
      state.positionFloor,
      state.direction,
      state.litFloors.filter((f) => f !== state.currentFloor),
    );
    if (nextTarget !== null && state.doorHoldTimer <= 0) {
      state.targetFloor = nextTarget;
      state.doorPhase = 'closing';
      events.push({ type: 'door-close-start' });
    }
  } else if (state.doorPhase === 'closing') {
    state.doorProgress = Math.max(0, state.doorProgress - DOOR_SPEED * dt);
    if (state.doorProgress <= 0) {
      state.doorProgress = 0;
      state.doorPhase = 'closed';
    }
  }

  // 2. Handle Floor Travel when doors are fully closed
  if (state.doorPhase === 'closed') {
    const nextTarget =
      state.targetFloor !== null && state.litFloors.includes(state.targetFloor)
        ? state.targetFloor
        : selectNextTargetFloor(state.positionFloor, state.direction, state.litFloors);

    state.targetFloor = nextTarget;

    if (nextTarget !== null) {
      const diff = nextTarget - state.positionFloor;
      const stepDist = FLOOR_TRAVEL_SPEED * dt;

      if (Math.abs(diff) <= stepDist) {
        // Arrived at target floor
        const deltaMove = diff;
        state.positionFloor = nextTarget;
        state.currentFloor = nextTarget;
        state.direction = 'idle';
        state.travelMotion = 0;
        state.sheaveAngle += deltaMove * 4.2;
        state.cableScroll += deltaMove * 1.4;
        state.litFloors = state.litFloors.filter((f) => f !== nextTarget);
        state.targetFloor = selectNextTargetFloor(
          state.positionFloor,
          state.displayDirection,
          state.litFloors,
        );
        state.doorPhase = 'opening';
        state.doorHoldTimer = DOOR_HOLD_SECONDS;
        events.push({ type: 'floor-arrived', floor: nextTarget });
        events.push({ type: 'door-open-start' });
      } else {
        const sign = diff > 0 ? 1 : -1;
        state.direction = sign > 0 ? 'up' : 'down';
        state.displayDirection = state.direction;
        const deltaMove = sign * stepDist;
        state.positionFloor += deltaMove;
        state.currentFloor = Math.min(
          5,
          Math.max(0, Math.round(state.positionFloor)),
        ) as FloorId;
        state.sheaveAngle += deltaMove * 4.2;
        state.cableScroll += deltaMove * 1.4;
        state.travelMotion = Math.min(1, state.travelMotion + dt * 4);
      }
    } else {
      state.direction = 'idle';
      state.travelMotion = Math.max(0, state.travelMotion - dt * 6);
    }
  } else {
    state.travelMotion = Math.max(0, state.travelMotion - dt * 6);
  }

  // 3. Auto-demo sequencer
  if (state.autoDemo && state.direction === 'idle' && state.litFloors.length === 0) {
    state.autoDemoTimer -= dt;
    if (state.autoDemoTimer <= 0) {
      const idx = AUTO_DEMO_SEQUENCE.indexOf(state.currentFloor);
      const nextFloor = AUTO_DEMO_SEQUENCE[(idx + 1) % AUTO_DEMO_SEQUENCE.length];
      const pressed = pressElevatorButton(state, `floor-${nextFloor}` as ElevatorButtonId);
      state = {
        ...pressed.state,
        autoDemo: true,
        autoDemoTimer: 2.4,
      };
      events.push(...pressed.events);
    }
  }

  return { state, events };
}

export function isButtonLit(state: ElevatorState, buttonId: ElevatorButtonId): boolean {
  const floor = buttonIdToFloor(buttonId);
  if (floor !== null) {
    return state.litFloors.includes(floor);
  }
  switch (buttonId) {
    case 'door-open':
      return state.doorOpenLit;
    case 'door-close':
      return state.doorCloseLit;
    case 'alarm':
      return state.alarmLit;
    case 'hall-up':
      return state.hallUpLit;
    case 'hall-down':
      return state.hallDownLit;
    default:
      return false;
  }
}
