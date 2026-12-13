import { useState } from 'react';
import {
  Bell,
  Camera,
  ChevronDown,
  ChevronUp,
  DoorClosed,
  DoorOpen,
  Download,
  Eye,
  Play,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { isButtonLit } from '../elevator/stateMachine';
import {
  FLOOR_ORDER,
  formatFloorShort,
  type CameraPresetId,
  type ElevatorButtonId,
  type ElevatorState,
} from '../elevator/types';

type DockTab = 'panel' | 'camera' | 'animation';

interface ControlDockProps {
  elevatorState: ElevatorState;
  activePreset: CameraPresetId;
  cutawayMode: boolean;
  soundEnabled: boolean;
  collapsed: boolean;
  hoveredLabel: string | null;
  exporting: boolean;
  exportSummary: string | null;
  onToggleCollapse: () => void;
  onPressButton: (id: ElevatorButtonId) => void;
  onSelectPreset: (preset: CameraPresetId) => void;
  onResetCamera: () => void;
  onToggleCutaway: () => void;
  onToggleAutoDemo: () => void;
  onToggleSound: () => void;
  onExportGlb: () => void;
  onCapturePng: () => void;
}

const CAMERA_LABELS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'front', label: 'Depan' },
  { id: 'cop', label: 'Panel Tombol' },
  { id: 'interior', label: 'Interior' },
  { id: 'side', label: 'Samping' },
  { id: 'rear', label: 'Belakang' },
];

export function ControlDock({
  elevatorState,
  activePreset,
  cutawayMode,
  soundEnabled,
  collapsed,
  hoveredLabel,
  exporting,
  exportSummary,
  onToggleCollapse,
  onPressButton,
  onSelectPreset,
  onResetCamera,
  onToggleCutaway,
  onToggleAutoDemo,
  onToggleSound,
  onExportGlb,
  onCapturePng,
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('panel');

  const doorOpenLit = isButtonLit(elevatorState, 'door-open');
  const doorCloseLit = isButtonLit(elevatorState, 'door-close');
  const alarmLit = isButtonLit(elevatorState, 'alarm');
  const hallUpLit = isButtonLit(elevatorState, 'hall-up');
  const hallDownLit = isButtonLit(elevatorState, 'hall-down');

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(900px,95vw)] pointer-events-none flex flex-col items-center">
      {/* Subtle hover readout when pointing at a 3D button directly in the scene */}
      {hoveredLabel && (
        <div className="mb-2 px-3 py-1 rounded-md bg-zinc-900 text-amber-300 text-xs font-medium tracking-wide shadow-sm pointer-events-none">
          Klik tombol 3D: {hoveredLabel}
        </div>
      )}

      {/* Collapse / Expand Handle (Zen / Cinema Mode) */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Tampilkan panel kontrol' : 'Sembunyikan panel kontrol'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#ffffffeb] text-zinc-700 hover:text-zinc-950 border border-zinc-300/90 shadow-sm text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{collapsed ? 'Tampilkan Kontrol' : 'Sembunyikan Kontrol'}</span>
      </button>

      {/* Collapsible Unified Horizontal Bottom Dock (No backdrop-filter over WebGL!) */}
      <div
        className={`w-full transition-all duration-200 ease-out origin-bottom ${
          collapsed
            ? 'opacity-0 translate-y-4 pointer-events-none h-0 overflow-hidden'
            : 'opacity-100 translate-y-0 pointer-events-auto'
        }`}
      >
        <div className="bg-[#fffffff0] border border-zinc-300/90 rounded-xl shadow-[0_10px_32px_rgba(15,23,42,0.10)] px-4 py-3 space-y-2.5">
          {/* Top Dock Row: Segmented Tabs + Quick Utility Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-200/90">
            <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg" role="tablist" aria-label="Kategori kontrol lift">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'panel'}
                onClick={() => setActiveTab('panel')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'panel'
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                Panel Tombol
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'camera'}
                onClick={() => setActiveTab('camera')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'camera'
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                Sudut Kamera
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'animation'}
                onClick={() => setActiveTab('animation')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'animation'
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                Animasi & Ekspor
              </button>
            </div>

            {/* Always-handy Cutaway & Audio toggles */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleCutaway}
                aria-pressed={cutawayMode}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cutawayMode
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Potongan Kaca</span>
              </button>
              <button
                type="button"
                onClick={onToggleAutoDemo}
                aria-pressed={elevatorState.autoDemo}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  elevatorState.autoDemo
                    ? 'bg-amber-500 text-zinc-950 border-amber-500'
                    : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
                }`}
              >
                {elevatorState.autoDemo ? (
                  <Square className="w-3 h-3 fill-current" />
                ) : (
                  <Play className="w-3 h-3 fill-current" />
                )}
                <span>Demo Otomatis</span>
              </button>
              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Matikan suara lift' : 'Aktifkan suara lift'}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
                )}
              </button>
            </div>
          </div>

          {/* Tab 1: Tactile Elevator Buttons (mirrors 3D COP & Hall Call 1:1) */}
          {activeTab === 'panel' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Floor Selector Buttons B, 1..5 */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-zinc-500 mr-1 whitespace-nowrap">
                  Lantai
                </span>
                {[...FLOOR_ORDER].reverse().map((floor) => {
                  const id = `floor-${floor}` as ElevatorButtonId;
                  const lit = isButtonLit(elevatorState, id);
                  const isCurrent = elevatorState.currentFloor === floor;
                  return (
                    <button
                      key={floor}
                      type="button"
                      onClick={() => onPressButton(id)}
                      aria-pressed={lit}
                      aria-label={floor === 0 ? 'Tombol Basement' : `Tombol Lantai ${floor}`}
                      className={`w-10 h-10 rounded-full font-mono-tabular text-sm font-semibold transition-all duration-150 flex items-center justify-center border cursor-pointer shrink-0 ${
                        lit
                          ? 'bg-amber-400 text-zinc-950 border-amber-500 ring-2 ring-amber-400/60 shadow-[0_0_14px_rgba(245,158,11,0.55)]'
                          : isCurrent
                            ? 'bg-zinc-900 text-amber-300 border-zinc-900 hover:bg-zinc-800'
                            : 'bg-zinc-100 text-zinc-800 border-zinc-300 hover:bg-zinc-200'
                      }`}
                    >
                      {formatFloorShort(floor)}
                    </button>
                  );
                })}
              </div>

              {/* Door Open / Close, Alarm Bell & Exterior Hall Call */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onPressButton('door-open')}
                  aria-pressed={doorOpenLit}
                  className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-xs font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    doorOpenLit
                      ? 'bg-amber-400 text-zinc-950 border-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                      : 'bg-zinc-100 text-zinc-800 border-zinc-300 hover:bg-zinc-200'
                  }`}
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>Buka Pintu</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPressButton('door-close')}
                  aria-pressed={doorCloseLit}
                  className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-xs font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    doorCloseLit
                      ? 'bg-amber-400 text-zinc-950 border-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                      : 'bg-zinc-100 text-zinc-800 border-zinc-300 hover:bg-zinc-200'
                  }`}
                >
                  <DoorClosed className="w-3.5 h-3.5" />
                  <span>Tutup Pintu</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPressButton('alarm')}
                  aria-pressed={alarmLit}
                  className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-xs font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    alarmLit
                      ? 'bg-amber-500 text-zinc-950 border-amber-600 shadow-[0_0_14px_rgba(245,158,11,0.55)]'
                      : 'bg-zinc-100 text-zinc-800 border-zinc-300 hover:bg-zinc-200'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Bel</span>
                </button>

                <span className="hidden sm:inline-block h-5 w-px bg-zinc-200 mx-0.5" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => onPressButton('hall-up')}
                  aria-pressed={hallUpLit}
                  aria-label="Tombol Panggil Naik Hall"
                  className={`w-9 h-10 rounded-lg text-xs font-bold border transition-all flex items-center justify-center cursor-pointer ${
                    hallUpLit
                      ? 'bg-amber-400 text-zinc-950 border-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                      : 'bg-zinc-100 text-zinc-700 border-zinc-300 hover:bg-zinc-200'
                  }`}
                >
                  ▲
                </button>
                <button
                  type="button"
                  onClick={() => onPressButton('hall-down')}
                  aria-pressed={hallDownLit}
                  aria-label="Tombol Panggil Turun Hall"
                  className={`w-9 h-10 rounded-lg text-xs font-bold border transition-all flex items-center justify-center cursor-pointer ${
                    hallDownLit
                      ? 'bg-amber-400 text-zinc-950 border-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                      : 'bg-zinc-100 text-zinc-700 border-zinc-300 hover:bg-zinc-200'
                  }`}
                >
                  ▼
                </button>
              </div>
            </div>
          )}

          {/* Tab 2: Camera Presets matching all 5 mockups */}
          {activeTab === 'camera' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {CAMERA_LABELS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    aria-pressed={activePreset === preset.id}
                    className={`h-10 px-3.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activePreset === preset.id
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-100 text-zinc-800 border-zinc-300 hover:bg-zinc-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onResetCamera}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Kamera</span>
              </button>
            </div>
          )}

          {/* Tab 3: Embedded GLB Animation Info & Exports */}
          {activeTab === 'animation' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-zinc-600 leading-relaxed">
                <span className="font-semibold text-zinc-900">Klip animasi dalam file .GLB: </span>
                <span>
                  Buka Tutup Pintu · Layar Info Lantai · Nyala Tombol Ditekan · Putaran Pulley & Kipas
                </span>
                {exportSummary && (
                  <span className="block text-amber-700 font-medium mt-0.5">{exportSummary}</span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onCapturePng}
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg text-xs font-semibold text-zinc-800 bg-zinc-100 border border-zinc-300 hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Simpan PNG</span>
                </button>
                <button
                  type="button"
                  onClick={onExportGlb}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exporting ? 'Mengekspor .GLB...' : 'Unduh Model .GLB'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
