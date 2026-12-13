import { useEffect, useImperativeHandle, useRef, forwardRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildElevatorModel, type ElevatorModelRig } from '../elevator/buildElevator';
import { createContactShadowTexture } from '../elevator/textures';
import {
  createInitialElevatorState,
  pressElevatorButton,
  stepElevatorState,
} from '../elevator/stateMachine';
import { exportElevatorToGlb, type GlbExportResult } from '../elevator/glbExporter';
import { ElevatorAudioEngine } from '../elevator/audio';
import type {
  CameraPresetId,
  ElevatorButtonId,
  ElevatorState,
} from '../elevator/types';

export interface ElevatorViewportHandle {
  pressButton: (buttonId: ElevatorButtonId) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  resetCamera: () => void;
  setCutawayMode: (enabled: boolean) => void;
  setAutoDemo: (enabled: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  exportGlb: () => Promise<GlbExportResult>;
  capturePng: () => void;
}

interface ElevatorViewportProps {
  onStateChange: (state: ElevatorState) => void;
  onHoveredLabelChange: (label: string | null) => void;
  onCameraPresetSync: (preset: CameraPresetId) => void;
}

interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPose> = {
  front: {
    position: [1.35, 1.82, 6.25],
    target: [0.0, 1.56, 0.0],
  },
  cop: {
    position: [0.46, 1.48, 0.28],
    target: [-0.88, 1.44, 0.24],
  },
  interior: {
    position: [0.22, 1.56, 2.55],
    target: [-0.14, 1.50, -0.35],
  },
  side: {
    position: [6.15, 1.84, 0.65],
    target: [0.0, 1.58, 0.0],
  },
  rear: {
    position: [-0.45, 1.86, -6.25],
    target: [0.0, 1.60, 0.0],
  },
};

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const ElevatorViewport = forwardRef<ElevatorViewportHandle, ElevatorViewportProps>(
  function ElevatorViewport({ onStateChange, onHoveredLabelChange, onCameraPresetSync }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    // Mutable refs so React UI updates never tear down the WebGL renderer
    const callbacksRef = useRef({
      onStateChange,
      onHoveredLabelChange,
      onCameraPresetSync,
    });
    callbacksRef.current = {
      onStateChange,
      onHoveredLabelChange,
      onCameraPresetSync,
    };

    const stateRef = useRef<ElevatorState>(createInitialElevatorState());
    const rigRef = useRef<ElevatorModelRig | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const audioRef = useRef<ElevatorAudioEngine | null>(null);
    const wakeLoopRef = useRef<() => void>(() => {});
    const cameraGoalRef = useRef<{
      active: boolean;
      pos: THREE.Vector3;
      target: THREE.Vector3;
    }>({
      active: false,
      pos: new THREE.Vector3(...CAMERA_PRESETS.front.position),
      target: new THREE.Vector3(...CAMERA_PRESETS.front.target),
    });

    const emitUiState = (nextState: ElevatorState) => {
      callbacksRef.current.onStateChange(nextState);
    };

    const handleButtonPressInternal = (buttonId: ElevatorButtonId) => {
      const { state: next, events } = pressElevatorButton(stateRef.current, buttonId);
      stateRef.current = next;
      rigRef.current?.triggerButtonDepression(buttonId);

      const audio = audioRef.current;
      if (audio) {
        for (const ev of events) {
          if (ev.type === 'button-press') audio.playButtonClick();
          else if (ev.type === 'door-open-start' || ev.type === 'door-close-start')
            audio.playDoorMotor();
          else if (ev.type === 'alarm-toggle') audio.playAlarmBell(Boolean(ev.active));
        }
      }

      emitUiState(next);
      wakeLoopRef.current();
    };

    useImperativeHandle(ref, () => ({
      pressButton: (buttonId: ElevatorButtonId) => {
        handleButtonPressInternal(buttonId);
      },
      setCameraPreset: (preset: CameraPresetId) => {
        const pose = CAMERA_PRESETS[preset];
        cameraGoalRef.current.pos.set(...pose.position);
        cameraGoalRef.current.target.set(...pose.target);
        cameraGoalRef.current.active = true;
        callbacksRef.current.onCameraPresetSync(preset);
        wakeLoopRef.current();
      },
      resetCamera: () => {
        const pose = CAMERA_PRESETS.front;
        cameraGoalRef.current.pos.set(...pose.position);
        cameraGoalRef.current.target.set(...pose.target);
        cameraGoalRef.current.active = true;
        callbacksRef.current.onCameraPresetSync('front');
        wakeLoopRef.current();
      },
      setCutawayMode: (enabled: boolean) => {
        rigRef.current?.setCutawayMode(enabled);
        wakeLoopRef.current();
      },
      setAutoDemo: (enabled: boolean) => {
        stateRef.current = {
          ...stateRef.current,
          autoDemo: enabled,
          autoDemoTimer: enabled ? 0.6 : 1.5,
        };
        emitUiState(stateRef.current);
        wakeLoopRef.current();
      },
      setSoundEnabled: (enabled: boolean) => {
        audioRef.current?.setEnabled(enabled);
      },
      exportGlb: async () => {
        if (!rigRef.current) {
          throw new Error('Model 3D belum siap diekspor.');
        }
        return exportElevatorToGlb(rigRef.current.root, 'lift-3d-animasi.glb');
      },
      capturePng: () => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return;
        renderer.render(scene, camera);
        const url = renderer.domElement.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `lift-3d-lantai-${stateRef.current.currentFloor === 0 ? 'B' : stateRef.current.currentFloor}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      const audio = new ElevatorAudioEngine();
      audioRef.current = audio;

      // --- Scene & Architectural Light Studio Backdrop ---
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xeef1f4);
      scene.fog = new THREE.Fog(0xeef1f4, 12, 26);
      sceneRef.current = scene;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const camera = new THREE.PerspectiveCamera(38, width / height, 0.08, 60);
      camera.position.set(...CAMERA_PRESETS.front.position);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      rendererRef.current = renderer;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // --- Mandatory Studio PBR Environment Map (RoomEnvironment) ---
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      pmrem.dispose();

      // --- Studio 3-Point + Warm Cabin Interior Lighting (balanced contrast) ---
      const hemiLight = new THREE.HemisphereLight(0xedf2f8, 0x9e9a92, 0.54);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.15);
      keyLight.position.set(4.6, 6.8, 5.4);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.camera.left = -3.6;
      keyLight.shadow.camera.right = 3.6;
      keyLight.shadow.camera.top = 4.5;
      keyLight.shadow.camera.bottom = -1.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xd4e2f4, 0.58);
      rimLight.position.set(-4.4, 4.6, -5.2);
      scene.add(rimLight);

      // Interior cabin warm recessed downlight pool (matches warm glow in Images 1, 2, 5)
      const cabinTopLight = new THREE.PointLight(0xffe4b8, 1.45, 4.2, 1.6);
      cabinTopLight.position.set(0, 2.52, -0.02);
      scene.add(cabinTopLight);

      const cabinFillLight = new THREE.PointLight(0xfff0d4, 0.45, 3.2, 1.6);
      cabinFillLight.position.set(0.18, 1.35, 0.35);
      scene.add(cabinFillLight);

      // --- Ground Studio Floor & Soft Contact Shadow Disc ---
      const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.16 });
      const shadowPlaneGeo = new THREE.PlaneGeometry(24, 24);
      const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0;
      shadowPlane.receiveShadow = true;
      scene.add(shadowPlane);

      const contactShadowTex = createContactShadowTexture();
      const contactShadowMat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      });
      const contactShadowGeo = new THREE.PlaneGeometry(3.4, 3.2);
      const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.008;
      scene.add(contactShadow);

      // --- Build Composite 3D Elevator Model ---
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const rig = buildElevatorModel(maxAniso, isSoftwareGl);
      rigRef.current = rig;
      scene.add(rig.root);

      // Sync initial visual pose immediately
      rig.syncState(stateRef.current, 0.016);

      // --- OrbitControls ---
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...CAMERA_PRESETS.front.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 0.85;
      controls.maxDistance = 12.0;
      controls.maxPolarAngle = Math.PI * 0.51;
      controls.update();
      controlsRef.current = controls;

      // Cancel scripted preset transition whenever the user manually grabs OrbitControls
      const onControlsStart = () => {
        cameraGoalRef.current.active = false;
      };
      const onControlsChange = () => {
        requestRender();
      };
      controls.addEventListener('start', onControlsStart);
      controls.addEventListener('change', onControlsChange);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // --- High-Performance Raycasting for 3D Button Clicks & Hover ---
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      let pointerDownX = 0;
      let pointerDownY = 0;
      let lastHoverCheck = 0;
      let hoveredId: ElevatorButtonId | null = null;

      const updatePointer = (ev: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const pickButton = (ev: PointerEvent): { id: ElevatorButtonId; label: string } | null => {
        updatePointer(ev);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(rig.interactables, false);
        if (hits.length === 0) return null;
        const { buttonId, label } = hits[0].object.userData as {
          buttonId?: ElevatorButtonId;
          label?: string;
        };
        if (!buttonId) return null;
        return { id: buttonId, label: label ?? buttonId };
      };

      const onPointerDown = (ev: PointerEvent) => {
        pointerDownX = ev.clientX;
        pointerDownY = ev.clientY;
      };

      const onPointerUp = (ev: PointerEvent) => {
        const moveDist = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
        if (moveDist > 7) return; // User orbited, not clicked
        const picked = pickButton(ev);
        if (picked) {
          handleButtonPressInternal(picked.id);
        }
      };

      const onPointerMove = (ev: PointerEvent) => {
        const now = performance.now();
        if (now - lastHoverCheck < 55) return;
        lastHoverCheck = now;

        const picked = pickButton(ev);
        const nextId = picked ? picked.id : null;
        if (nextId !== hoveredId) {
          hoveredId = nextId;
          rig.setHoveredButton(nextId);
          renderer.domElement.style.cursor = nextId ? 'pointer' : 'grab';
          callbacksRef.current.onHoveredLabelChange(picked ? picked.label : null);
          requestRender();
        }
      };

      renderer.domElement.style.cursor = 'grab';
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointermove', onPointerMove);

      // --- WebGL Context Lost / Restored Safety ---
      const onContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      // --- Software-WebGL-Safe Frame Pacing & Animation Loop ---
      let disposed = false;
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let loopActive = false;
      let lastTime = performance.now();
      let lastUiPush = 0;

      function afterDraw(cb: () => void) {
        if (disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (status === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      }

      const needsContinuousAnimation = (): boolean => {
        const s = stateRef.current;
        if (cameraGoalRef.current.active) return true;
        if (s.autoDemo) return true;
        if (s.direction !== 'idle') return true;
        if (s.doorPhase === 'opening' || s.doorPhase === 'closing') return true;
        if (s.litFloors.length > 0) return true;
        if (s.doorOpenLit || s.doorCloseLit || s.hallUpLit || s.hallDownLit || s.alarmLit)
          return true;
        if (!isSoftwareGl) return true;
        return false;
      };

      const stepFrame = () => {
        if (disposed) return;
        const now = performance.now();
        const maxDt = isSoftwareGl ? 0.32 : 0.1;
        const dt = Math.min(Math.max((now - lastTime) / 1000, 0.008), maxDt);
        lastTime = now;

        // 1. Step pure elevator simulation (sub-step in 0.08s increments for accuracy on slow frames)
        let prev = stateRef.current;
        let remaining = dt;
        const allEvents: ReturnType<typeof stepElevatorState>['events'] = [];
        while (remaining > 0.0001) {
          const stepDt = Math.min(remaining, 0.08);
          const res = stepElevatorState(prev, stepDt);
          prev = res.state;
          if (res.events.length > 0) allEvents.push(...res.events);
          remaining -= stepDt;
        }
        const next = prev;
        const oldState = stateRef.current;
        stateRef.current = next;

        for (const ev of allEvents) {
          if (ev.type === 'floor-arrived') audio.playArrivalChime();
          else if (ev.type === 'door-open-start' || ev.type === 'door-close-start')
            audio.playDoorMotor();
        }

        const discreteChanged =
          oldState.currentFloor !== next.currentFloor ||
          oldState.doorPhase !== next.doorPhase ||
          oldState.direction !== next.direction ||
          oldState.alarmLit !== next.alarmLit ||
          oldState.doorOpenLit !== next.doorOpenLit ||
          oldState.doorCloseLit !== next.doorCloseLit ||
          oldState.hallUpLit !== next.hallUpLit ||
          oldState.hallDownLit !== next.hallDownLit ||
          oldState.litFloors.length !== next.litFloors.length;

        if (discreteChanged || now - lastUiPush > 150) {
          lastUiPush = now;
          emitUiState(next);
        }

        // 2. Smooth exponential camera preset transition
        if (cameraGoalRef.current.active) {
          const goal = cameraGoalRef.current;
          const lambda = isSoftwareGl ? 11 : 6.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, lambda, dt);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, lambda, dt);

          if (
            camera.position.distanceTo(goal.pos) < 0.025 &&
            controls.target.distanceTo(goal.target) < 0.025
          ) {
            camera.position.copy(goal.pos);
            controls.target.copy(goal.target);
            goal.active = false;
          }
        }

        controls.update();

        // 3. Synchronize 3D model meshes, displays & button lights
        rig.syncState(next, dt);

        // 4. Render frame
        renderer.render(scene, camera);
      };

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        if (!loopActive) {
          lastTime = performance.now();
          loopActive = true;
        }

        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          stepFrame();

          const done = () => {
            renderBusy = false;
            if (disposed) return;
            if (renderDirty || needsContinuousAnimation()) {
              requestRender();
            } else {
              loopActive = false;
            }
          };

          if (isSoftwareGl) {
            afterDraw(done);
          } else {
            done();
          }
        });
      }

      wakeLoopRef.current = requestRender;
      requestRender();

      // --- Responsive Resize ---
      const onResize = () => {
        if (!container || disposed) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      };
      window.addEventListener('resize', onResize);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', onResize);
        controls.removeEventListener('start', onControlsStart);
        controls.removeEventListener('change', onControlsChange);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        rig.dispose();
        envTexture.dispose();
        shadowPlaneGeo.dispose();
        shadowPlaneMat.dispose();
        contactShadowGeo.dispose();
        contactShadowMat.dispose();
        contactShadowTex.dispose();
        audio.dispose();
        renderer.dispose();
      };
    }, []);

    return (
      <div className="relative w-full h-full">
        <div
          ref={mountRef}
          data-testid="elevator-3d-canvas-host"
          className="w-full h-full outline-none"
        />
        {contextLost && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#eef1f4] text-zinc-800 p-6">
            <div className="max-w-sm text-center space-y-2">
              <p className="text-base font-semibold">Tampilan WebGL sedang dimuat ulang</p>
              <p className="text-sm text-zinc-600">
                Konteks grafis 3D terputus sementara. Muat ulang halaman jika pratinjau belum tampil kembali.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
