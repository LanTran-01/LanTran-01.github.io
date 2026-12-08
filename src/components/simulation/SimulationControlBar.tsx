import { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { SimulationId } from '../../types/hardware';

const SIMULATIONS: {
  id: SimulationId;
  label: string;
  accent: string;
  description: string;
  illustrativeNote: string;
}[] = [
  {
    id: 'gpu-to-gpu',
    label: 'GPU-to-GPU',
    accent: '#76B900',
    description: 'All-to-all Blackwell tensor collective via 5th-Gen NVLink copper backplane.',
    illustrativeNote: 'Illustrative traffic pulse (~1.8 TB/s per GPU spec)',
  },
  {
    id: 'cpu-to-gpu',
    label: 'CPU-to-GPU',
    accent: '#00D9FF',
    description: 'Coherent Grace CPU ↔ Blackwell GPU memory transfers over NVLink-C2C.',
    illustrativeNote: 'Illustrative coherent path (900 GB/s NVLink-C2C spec)',
  },
  {
    id: 'nvlink-fabric',
    label: 'NVLink Fabric',
    accent: '#76B900',
    description: 'Rack-wide 72-GPU ↔ 18-NVSwitch all-to-all switching animation.',
    illustrativeNote: 'Illustrative fabric flow (~130 TB/s aggregate spec)',
  },
  {
    id: 'external-network',
    label: 'External Net',
    accent: '#00D9FF',
    description: 'Scale-out ConnectX-7 & BlueField-3 400 Gb/s uplinks exiting front OSFP ports.',
    illustrativeNote: 'Illustrative scale-out traffic (400 Gb/s/port spec)',
  },
  {
    id: 'power-distribution',
    label: 'Power Flow',
    accent: '#FFB020',
    description: '3-Phase AC → Power Shelves → 50V DC Vertical Busbar → Compute & Switch Trays.',
    illustrativeNote: 'Illustrative load path (~120 kW reference rack)',
  },
  {
    id: 'coolant-circulation',
    label: 'Coolant Loop',
    accent: '#3182F6',
    description: 'Chilled blue supply manifold → copper cold plates → heated red return manifold.',
    illustrativeNote: 'Illustrative closed-loop DLC circulation',
  },
];

export function SimulationControlBar() {
  const [open, setOpen] = useState(false);

  const activeSimulation = useExplorerStore((s) => s.activeSimulation);
  const simulationPlaying = useExplorerStore((s) => s.simulationPlaying);
  const simulationSpeed = useExplorerStore((s) => s.simulationSpeed);
  const setActiveSimulation = useExplorerStore((s) => s.setActiveSimulation);
  const setSimulationPlaying = useExplorerStore((s) => s.setSimulationPlaying);
  const setSimulationSpeed = useExplorerStore((s) => s.setSimulationSpeed);
  const resetSimulation = useExplorerStore((s) => s.resetSimulation);

  const activeMeta = SIMULATIONS.find((s) => s.id === activeSimulation);

  return (
    <div className="pointer-events-auto rounded-[4px] border border-[#282B30] bg-[#101114]/92 backdrop-blur-md">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left"
      >
        <div className="flex items-center gap-1.5">
          <Activity
            className="h-3.5 w-3.5"
            style={{ color: activeMeta ? activeMeta.accent : '#92969E' }}
          />
          <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#F5F5F7]">
            Simulations
          </span>
          {activeMeta && (
            <span
              className="rounded-[2px] px-1.5 py-0.5 font-mono text-[9px]"
              style={{
                backgroundColor: `${activeMeta.accent}20`,
                color: activeMeta.accent,
              }}
            >
              {activeMeta.label}
            </span>
          )}
        </div>
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 text-[#92969E]" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-[#92969E]" />
        )}
      </button>

      {open && (
        <div className="w-[270px] border-t border-[#282B30] p-2.5 sm:w-[300px]">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[9px] uppercase tracking-wider text-[#92969E]">
              Illustrative Educational Simulation
            </span>
            <span className="font-mono text-[9px] text-[#6d727c]">Not Live Telemetry</span>
          </div>

          <div className="grid grid-cols-2 gap-1">
            {SIMULATIONS.map((sim) => {
              const active = activeSimulation === sim.id;
              return (
                <button
                  key={sim.id}
                  type="button"
                  onClick={() =>
                    setActiveSimulation(active ? 'none' : sim.id)
                  }
                  className={`flex items-center gap-1.5 rounded-[3px] border px-2 py-1 text-left text-[10.5px] transition ${
                    active
                      ? 'border-[#76B900] bg-[#15171A] text-[#F5F5F7]'
                      : 'border-[#282B30] bg-[#08090B] text-[#92969E] hover:border-[#434853] hover:text-[#F5F5F7]'
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: sim.accent }}
                  />
                  <span className="truncate">{sim.label}</span>
                </button>
              );
            })}
          </div>

          {activeMeta && (
            <div className="mt-2 rounded-[3px] border border-[#24272d] bg-[#08090B] px-2 py-1.5">
              <div className="text-[10.5px] leading-snug text-[#d2d6de]">
                {activeMeta.description}
              </div>
              <div className="mt-1 font-mono text-[9.5px] text-[#92969E]">
                {activeMeta.illustrativeNote}
              </div>
            </div>
          )}

          {/* Playback Controls */}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#282B30] pt-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSimulationPlaying(!simulationPlaying)}
                disabled={activeSimulation === 'none'}
                className="flex h-6 items-center gap-1 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2 text-[10px] text-[#F5F5F7] hover:border-[#76B900] disabled:opacity-40"
              >
                {simulationPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {simulationPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={resetSimulation}
                className="flex h-6 items-center gap-1 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2 text-[10px] text-[#92969E] hover:text-[#F5F5F7]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[9.5px] text-[#92969E]">
                {simulationSpeed.toFixed(2)}×
              </span>
              <input
                type="range"
                min={0.25}
                max={3}
                step={0.25}
                value={simulationSpeed}
                onChange={(e) => setSimulationSpeed(Number(e.target.value))}
                className="cad-slider w-16"
                aria-label="Simulation speed"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
