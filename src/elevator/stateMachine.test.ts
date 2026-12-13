import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialElevatorState,
  isButtonLit,
  pressElevatorButton,
  selectNextTargetFloor,
  stepElevatorState,
} from './stateMachine';
import { formatFloorLong, formatFloorShort } from './types';

test('initial state matches mockup Lantai 4 with doors open and upward indicator', () => {
  const state = createInitialElevatorState();
  assert.equal(state.currentFloor, 4);
  assert.equal(state.displayDirection, 'up');
  assert.equal(state.doorPhase, 'open');
  assert.equal(state.doorProgress, 1);
  assert.equal(formatFloorShort(4), '4');
  assert.equal(formatFloorLong(0), 'Basement');
});

test('pressing a floor button lights it up, closes doors, travels, and opens on arrival', () => {
  let state = createInitialElevatorState();
  const press = pressElevatorButton(state, 'floor-5');
  state = press.state;

  assert.equal(isButtonLit(state, 'floor-5'), true);
  assert.equal(state.doorPhase, 'closing');
  assert.equal(state.targetFloor, 5);

  let arrived = false;
  const initialSheave = state.sheaveAngle;
  for (let i = 0; i < 80; i++) {
    const step = stepElevatorState(state, 0.08);
    state = step.state;
    if (step.events.some((e) => e.type === 'floor-arrived' && e.floor === 5)) {
      arrived = true;
    }
  }

  assert.equal(arrived, true);
  assert.equal(state.currentFloor, 5);
  assert.equal(isButtonLit(state, 'floor-5'), false);
  assert.equal(state.doorPhase, 'open');
  assert.equal(state.doorProgress, 1);
  assert.ok(state.sheaveAngle > initialSheave, 'traction sheave must rotate during ascent');
});

test('pressing door close and door open buttons illuminates each button and drives doors', () => {
  let state = createInitialElevatorState();

  state = pressElevatorButton(state, 'door-close').state;
  assert.equal(isButtonLit(state, 'door-close'), true);
  assert.equal(state.doorPhase, 'closing');

  // Step partway closed
  for (let i = 0; i < 15; i++) {
    state = stepElevatorState(state, 0.08).state;
  }
  assert.ok(state.doorProgress < 0.5);

  state = pressElevatorButton(state, 'door-open').state;
  assert.equal(isButtonLit(state, 'door-open'), true);
  assert.equal(isButtonLit(state, 'door-close'), false);
  assert.equal(state.doorPhase, 'opening');
});

test('pressing alarm bell toggles amber illumination cleanly', () => {
  let state = createInitialElevatorState();
  assert.equal(isButtonLit(state, 'alarm'), false);

  state = pressElevatorButton(state, 'alarm').state;
  assert.equal(isButtonLit(state, 'alarm'), true);

  state = pressElevatorButton(state, 'alarm').state;
  assert.equal(isButtonLit(state, 'alarm'), false);
});

test('pressing hall call buttons illuminates them and opens doors when idle', () => {
  let state = createInitialElevatorState();
  state = { ...state, doorPhase: 'closed', doorProgress: 0 };

  state = pressElevatorButton(state, 'hall-down').state;
  assert.equal(isButtonLit(state, 'hall-down'), true);
  assert.equal(state.displayDirection, 'down');
  assert.equal(state.doorPhase, 'opening');
});

test('directional scheduler prioritizes floors in current travel direction', () => {
  assert.equal(selectNextTargetFloor(2, 'up', [0, 3, 5]), 3);
  assert.equal(selectNextTargetFloor(3, 'down', [1, 5, 2]), 2);
  assert.equal(selectNextTargetFloor(4, 'idle', [0, 5]), 5);
});
