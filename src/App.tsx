import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  ElevatorViewport,
  type ElevatorViewportHandle,
} from './components/ElevatorViewport';
import { ControlDock } from './components/ControlDock';
import { ReferenceModal } from './components/ReferenceModal';
import { createInitialElevatorState } from './elevator/stateMachine';
import {
  formatFloorLong,
  type CameraPresetId,
  type ElevatorButtonId,
  type ElevatorState,
} from './elevator/types';

function formatDoorStatus(state: ElevatorState): string {
  switch (state.doorPhase) {
    case 'open':
      return 'Pintu Terbuka';
    case 'opening':
      return 'Membuka Pintu';
    case 'closing':
      return 'Menutup Pintu';
    case 'closed':
      return state.direction === 'up'
        ? 'Bergerak Naik'
        : state.direction === 'down'
          ? 'Bergerak Turun'
          : 'Pintu Tertutup';
  }
}

export default function App() {
  const viewportRef = useRef<ElevatorViewportHandle | null>(null);
  const [elevatorState, setElevatorState] = useState<ElevatorState>(() =>
    createInitialElevatorState(),
  );
  const [activePreset, setActivePreset] = useState<CameraPresetId>('front');
  const [cutawayMode, setCutawayMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [showReferences, setShowReferences] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportSummary, setExportSummary] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Keyboard shortcut 'H' to toggle Zen / Cinema HUD mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape' && showReferences) {
        setShowReferences(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showReferences]);

  const handlePressButton = (id: ElevatorButtonId) => {
    viewportRef.current?.pressButton(id);
  };

  const handleSelectPreset = (preset: CameraPresetId) => {
    setActivePreset(preset);
    viewportRef.current?.setCameraPreset(preset);
  };

  const handleResetCamera = () => {
    setActivePreset('front');
    viewportRef.current?.resetCamera();
  };

  const handleToggleCutaway = () => {
    setCutawayMode((prev) => {
      const next = !prev;
      viewportRef.current?.setCutawayMode(next);
      return next;
    });
  };

  const handleToggleAutoDemo = () => {
    viewportRef.current?.setAutoDemo(!elevatorState.autoDemo);
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      viewportRef.current?.setSoundEnabled(next);
      return next;
    });
  };

  const handleExportGlb = async () => {
    if (exporting || !viewportRef.current) return;
    setExporting(true);
    setExportError(null);
    try {
      const res = await viewportRef.current.exportGlb();
      const mb = (res.byteLength / (1024 * 1024)).toFixed(2);
      setExportSummary(
        `Berhasil mengunduh ${res.fileName} (${mb} MB · ${res.animationNames.length} klip animasi)`,
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal mengekspor file .GLB.',
      );
    } finally {
      setExporting(false);
    }
  };

  const handleCapturePng = () => {
    viewportRef.current?.capturePng();
  };

  const litSummary = [
    ...elevatorState.litFloors.map((f) => `floor-${f}`),
    ...(elevatorState.doorOpenLit ? ['door-open'] : []),
    ...(elevatorState.doorCloseLit ? ['door-close'] : []),
    ...(elevatorState.alarmLit ? ['alarm'] : []),
    ...(elevatorState.hallUpLit ? ['hall-up'] : []),
    ...(elevatorState.hallDownLit ? ['hall-down'] : []),
  ].join(',');

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#eef1f4] select-none"
      data-floor={elevatorState.currentFloor}
      data-door-phase={elevatorState.doorPhase}
      data-lit-buttons={litSummary}
      data-camera-preset={activePreset}
      data-cutaway={String(cutawayMode)}
    >
      {/* Clean 3-Zone Top Bar (No pills, no backdrop-filter over WebGL) */}
      <header className="fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 h-14 bg-[#ffffffeb] border-b border-zinc-200/90">
        {/* Zone 1: Single-line Brand Title */}
        <h1 className="text-sm sm:text-base font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0">
          Studio Lift 3D
        </h1>

        {/* Zone 2: Clean Unboxed Live Floor Readout + Reference Link */}
        <div className="hidden md:flex items-center gap-3 text-xs font-medium text-zinc-600 min-w-0">
          <span className="font-mono-tabular font-semibold text-zinc-950 whitespace-nowrap">
            {formatFloorLong(elevatorState.currentFloor)}
          </span>
          <span aria-hidden="true" className="text-zinc-300">
            ·
          </span>
          <span className="whitespace-nowrap">{formatDoorStatus(elevatorState)}</span>
          <span aria-hidden="true" className="text-zinc-300">
            ·
          </span>
          <button
            type="button"
            onClick={() => setShowReferences(true)}
            className="text-zinc-700 hover:text-zinc-950 underline underline-offset-4 decoration-zinc-300 hover:decoration-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lihat Referensi Mockup
          </button>
        </div>

        {/* Zone 3: Single Primary Action (Download Binary .GLB) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportGlb}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Mengekspor...' : 'Unduh .GLB'}</span>
          </button>
        </div>
      </header>

      {/* Brief Export Notification Banner (non-blocking, below header) */}
      {(exportSummary || exportError) && (
        <div
          role="status"
          className={`fixed top-16 right-4 sm:right-6 z-20 max-w-sm rounded-lg border px-3.5 py-2 text-xs font-medium shadow-sm ${
            exportError
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-white border-zinc-300 text-zinc-800'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span>{exportError ?? exportSummary}</span>
            <button
              type="button"
              onClick={() => {
                setExportSummary(null);
                setExportError(null);
              }}
              aria-label="Tutup notifikasi ekspor"
              className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Full-Viewport 3D Interactive Canvas (100% Unobstructed Center) */}
      <div className="w-full h-full pt-14">
        <ElevatorViewport
          ref={viewportRef}
          onStateChange={setElevatorState}
          onHoveredLabelChange={setHoveredLabel}
          onCameraPresetSync={setActivePreset}
        />
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <ControlDock
        elevatorState={elevatorState}
        activePreset={activePreset}
        cutawayMode={cutawayMode}
        soundEnabled={soundEnabled}
        collapsed={dockCollapsed}
        hoveredLabel={hoveredLabel}
        exporting={exporting}
        exportSummary={exportSummary}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        onPressButton={handlePressButton}
        onSelectPreset={handleSelectPreset}
        onResetCamera={handleResetCamera}
        onToggleCutaway={handleToggleCutaway}
        onToggleAutoDemo={handleToggleAutoDemo}
        onToggleSound={handleToggleSound}
        onExportGlb={handleExportGlb}
        onCapturePng={handleCapturePng}
      />

      {/* Optional Reference Mockup Comparison Dialog */}
      <ReferenceModal
        open={showReferences}
        onClose={() => setShowReferences(false)}
      />
    </main>
  );
}
