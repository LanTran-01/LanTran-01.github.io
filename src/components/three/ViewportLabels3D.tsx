import { Html } from '@react-three/drei';
import { HARDWARE_NODES } from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';

interface LabelDef {
  id: string;
  label: string;
  sub: string;
  pos: [number, number, number];
  accent: string;
}

const RACK_LABELS: LabelDef[] = [
  { id: 'group-mgmt-switches', label: 'ToR Management Switches', sub: '2× 1RU OOB (U42–U43)', pos: [0.38, 2.02, 0.35], accent: '#A78BFA' },
  { id: 'group-power-shelves', label: 'Upper Power Shelves', sub: '4× 33 kW (U34–U37)', pos: [-0.42, 1.69, 0.35], accent: '#FFB020' },
  { id: 'compute-tray-15', label: 'Upper Compute Trays', sub: 'Trays 11–18 (U26–U33)', pos: [0.42, 1.41, 0.42], accent: '#00D9FF' },
  { id: 'group-switch-trays', label: 'NVLink Switch Core', sub: '9 Trays • 18 NVSwitch5', pos: [-0.45, 1.02, 0.44], accent: '#76B900' },
  { id: 'compute-tray-05', label: 'Lower Compute Trays', sub: 'Trays 01–10 (U7–U16)', pos: [0.42, 0.58, 0.42], accent: '#00D9FF' },
  { id: 'nvlink-backplane', label: 'Copper Cable Backplane', sub: '1,296 Logical Links', pos: [0, 1.05, -0.68], accent: '#76B900' },
  { id: 'cooling-manifolds', label: 'Liquid Cooling Manifolds', sub: 'Supply (Blue) / Return (Red)', pos: [0.44, 0.95, -0.52], accent: '#3182F6' },
  { id: 'dc-busbar', label: '50V DC Power Busbar', sub: '~120 kW Vertical Spine', pos: [-0.44, 0.95, -0.52], accent: '#FFB020' },
];

export function ViewportLabels3D() {
  const showLabels = useExplorerStore((s) => s.showLabels);
  const selectedId = useExplorerStore((s) => s.selectedId);
  const focusedModuleId = useExplorerStore((s) => s.focusedModuleId);
  const selectComponent = useExplorerStore((s) => s.selectComponent);

  if (!showLabels) return null;

  if (focusedModuleId && focusedModuleId.startsWith('compute-tray-')) {
    const tray = HARDWARE_NODES[focusedModuleId];
    const baseY = tray?.position.y ?? 0.6;
    const num = focusedModuleId.replace('compute-tray-', '');
    const trayLabels: LabelDef[] = [
      { id: `ct-${num}-superchip-a`, label: 'GB200 Superchip A', sub: '1 Grace + 2 Blackwell', pos: [-0.14, baseY + 0.14, 0.60], accent: '#76B900' },
      { id: `ct-${num}-superchip-b`, label: 'GB200 Superchip B', sub: '1 Grace + 2 Blackwell', pos: [0.14, baseY + 0.14, 0.60], accent: '#76B900' },
      { id: `ct-${num}-cold-plates`, label: 'Copper Cold Plates', sub: 'Direct-to-Chip DLC', pos: [0, baseY + 0.22, 0.56], accent: '#3182F6' },
      { id: `ct-${num}-cx7`, label: '4× ConnectX-7 NICs', sub: '400 Gb/s Scale-Out', pos: [-0.12, baseY + 0.10, 1.02], accent: '#00D9FF' },
      { id: `ct-${num}-bf3`, label: '2× BlueField-3 DPUs', sub: 'Storage & Offload', pos: [0.16, baseY + 0.10, 1.02], accent: '#00D9FF' },
    ];
    return (
      <group>
        {trayLabels.map((item) => (
          <Html key={item.id} position={item.pos} center distanceFactor={2.6} zIndexRange={[10, 0]}>
            <button
              type="button"
              onClick={() => selectComponent(item.id, { focusCamera: true, enterInternalIfTray: true })}
              className="pointer-events-auto group flex items-center gap-1.5 rounded border border-[#282B30] bg-[#08090B]/90 px-2 py-1 text-left backdrop-blur-sm transition hover:border-[#76B900]"
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: item.accent }} />
              <div className="leading-tight whitespace-nowrap">
                <div className="text-[10px] font-medium text-[#F5F5F7]">{item.label}</div>
                <div className="font-mono text-[9px] text-[#92969E]">{item.sub}</div>
              </div>
            </button>
          </Html>
        ))}
      </group>
    );
  }

  if (focusedModuleId && focusedModuleId.startsWith('switch-tray-')) {
    const tray = HARDWARE_NODES[focusedModuleId];
    const baseY = tray?.position.y ?? 1.0;
    const num = focusedModuleId.replace('switch-tray-', '');
    const switchLabels: LabelDef[] = [
      { id: `st-${num}-nvswitch-a`, label: 'NVSwitch5 ASIC A', sub: '7.2 TB/s Non-Blocking', pos: [-0.12, baseY + 0.14, 0.62], accent: '#76B900' },
      { id: `st-${num}-nvswitch-b`, label: 'NVSwitch5 ASIC B', sub: '7.2 TB/s Non-Blocking', pos: [0.12, baseY + 0.14, 0.62], accent: '#76B900' },
      { id: `st-${num}-cooling`, label: 'Copper Cold Plates', sub: 'Direct-to-Chip DLC', pos: [0, baseY + 0.21, 0.56], accent: '#3182F6' },
      { id: `st-${num}-mgmt`, label: 'NVOS Mgmt Controller', sub: 'Out-of-Band Telemetry', pos: [-0.16, baseY + 0.10, 0.95], accent: '#A78BFA' },
    ];
    return (
      <group>
        {switchLabels.map((item) => (
          <Html key={item.id} position={item.pos} center distanceFactor={2.6} zIndexRange={[10, 0]}>
            <button
              type="button"
              onClick={() => selectComponent(item.id, { focusCamera: true, enterInternalIfTray: true })}
              className="pointer-events-auto group flex items-center gap-1.5 rounded border border-[#282B30] bg-[#08090B]/90 px-2 py-1 text-left backdrop-blur-sm transition hover:border-[#76B900]"
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: item.accent }} />
              <div className="leading-tight whitespace-nowrap">
                <div className="text-[10px] font-medium text-[#F5F5F7]">{item.label}</div>
                <div className="font-mono text-[9px] text-[#92969E]">{item.sub}</div>
              </div>
            </button>
          </Html>
        ))}
      </group>
    );
  }

  return (
    <group>
      {RACK_LABELS.map((item) => {
        const active = selectedId === item.id;
        return (
          <Html key={item.id} position={item.pos} center distanceFactor={3.6} zIndexRange={[10, 0]}>
            <button
              type="button"
              onClick={() => selectComponent(item.id, { focusCamera: true })}
              className={`pointer-events-auto flex items-center gap-1.5 rounded border px-2 py-1 text-left backdrop-blur-sm transition ${
                active
                  ? 'border-[#76B900] bg-[#15171A]/95'
                  : 'border-[#282B30] bg-[#08090B]/88 hover:border-[#4b515c]'
              }`}
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: item.accent }} />
              <div className="leading-tight whitespace-nowrap">
                <div className="text-[10px] font-medium text-[#F5F5F7]">{item.label}</div>
                <div className="font-mono text-[9px] text-[#92969E]">{item.sub}</div>
              </div>
            </button>
          </Html>
        );
      })}
    </group>
  );
}
