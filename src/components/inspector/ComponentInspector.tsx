import {
  ArrowLeft,
  BookOpen,
  Crosshair,
  Droplets,
  Expand,
  ExternalLink,
  Link2,
  Network,
  Zap,
} from 'lucide-react';
import { HARDWARE_NODES } from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { ConnectionType, VerificationLevel } from '../../types/hardware';

const VERIFICATION_STYLE: Record<VerificationLevel, { label: string; color: string }> = {
  verified: { label: 'Verified Spec', color: '#76B900' },
  reference: { label: 'Reference Config', color: '#00D9FF' },
  schematic: { label: 'Schematic Viz', color: '#FFB020' },
  illustrative: { label: 'Illustrative', color: '#A78BFA' },
};

export function ComponentInspector() {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const focusedModuleId = useExplorerStore((s) => s.focusedModuleId);
  const activeOverlays = useExplorerStore((s) => s.activeOverlays);
  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const toggleIsolate = useExplorerStore((s) => s.toggleIsolate);
  const setOverlays = useExplorerStore((s) => s.setOverlays);
  const clearAllOverlays = useExplorerStore((s) => s.clearAllOverlays);
  const exitFocusedView = useExplorerStore((s) => s.exitFocusedView);

  const node = HARDWARE_NODES[selectedId] ?? HARDWARE_NODES['rack-root'];
  const isIsolated = isolatedId === node.id;
  const verMeta = VERIFICATION_STYLE[node.verification];
  const hasActiveLinks = Object.values(activeOverlays).some(Boolean);

  const handleToggleConnections = () => {
    if (hasActiveLinks) {
      clearAllOverlays();
      return;
    }
    const patch: Partial<Record<ConnectionType, boolean>> = {};
    if (node.category === 'power') patch.power = true;
    else if (node.category === 'cooling') {
      patch['coolant-supply'] = true;
      patch['coolant-return'] = true;
    } else if (node.category === 'management') patch.management = true;
    else if (node.category === 'network') patch.network = true;
    else if (node.category === 'superchip' || node.category === 'processor' || node.category === 'memory') {
      patch['nvlink-c2c'] = true;
      patch.nvlink = true;
    } else {
      patch.nvlink = true;
    }
    setOverlays(patch);
  };

  return (
    <aside className="flex h-full flex-col border-l border-[#282B30] bg-[#101114]">
      {/* Clean Inspector Header */}
      <div className="border-b border-[#282B30] px-3.5 py-3">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#92969E]">
            {node.category} {node.rackUnit ? `• ${node.rackUnit}` : ''}
          </span>
          <span
            className="rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px]"
            style={{
              borderColor: `${verMeta.color}44`,
              color: verMeta.color,
              backgroundColor: `${verMeta.color}12`,
            }}
          >
            {verMeta.label}
          </span>
        </div>

        <h2 className="text-[14px] font-semibold leading-snug text-[#F5F5F7]">{node.name}</h2>
        <div className="mt-1 text-[11px] text-[#92969E]">{node.location}</div>
      </div>

      {/* Streamlined 2–3 Action Row */}
      {node.id !== 'rack-root' && (
        <div className="flex items-center gap-1.5 border-b border-[#282B30] bg-[#0c0d10] px-3 py-2">
          {focusedModuleId ? (
            <button
              type="button"
              onClick={exitFocusedView}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[3px] border border-[#76B900]/55 bg-[#76B900]/12 px-2.5 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition hover:bg-[#76B900]/20"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#76B900]" />
              Back to Rack
            </button>
          ) : (
            <button
              type="button"
              onClick={() => selectComponent(node.id, { focusCamera: true, enterInternalIfTray: true })}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[3px] border border-[#76B900]/55 bg-[#76B900]/12 px-2.5 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition hover:bg-[#76B900]/20"
            >
              <Expand className="h-3.5 w-3.5 text-[#76B900]" />
              Focus View
            </button>
          )}

          <button
            type="button"
            onClick={() => toggleIsolate(node.id)}
            className={`flex items-center justify-center gap-1 rounded-[3px] border px-2.5 py-1.5 text-[11px] transition ${
              isIsolated
                ? 'border-[#76B900] bg-[#76B900]/15 text-[#76B900]'
                : 'border-[#282B30] bg-[#15171A] text-[#c3c7cf] hover:border-[#4b515c] hover:text-[#F5F5F7]'
            }`}
            title="Isolate this component"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{isIsolated ? 'Unisolate' : 'Isolate'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleConnections}
            className={`flex items-center justify-center gap-1 rounded-[3px] border px-2.5 py-1.5 text-[11px] transition ${
              hasActiveLinks
                ? 'border-[#00D9FF]/70 bg-[#00D9FF]/12 text-[#00D9FF]'
                : 'border-[#282B30] bg-[#15171A] text-[#c3c7cf] hover:border-[#4b515c] hover:text-[#F5F5F7]'
            }`}
            title="Toggle 3D connection lines"
          >
            <Network className="h-3.5 w-3.5" />
            <span>Links</span>
          </button>
        </div>
      )}

      {/* Scrollable Technical Details */}
      <div className="flex-1 space-y-4 overflow-y-auto px-3.5 py-3 text-[11.5px]">
        <p className="leading-relaxed text-[#b4b9c2]">{node.description}</p>

        {/* Key Specifications */}
        <section>
          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
            Specifications
          </div>
          <div className="divide-y divide-[#22252b] rounded-[3px] border border-[#282B30] bg-[#15171A]">
            {node.specs.map((spec, idx) => (
              <div key={idx} className="px-2.5 py-1.5">
                <div className="text-[10px] text-[#92969E]">{spec.label}</div>
                <div className="mt-0.5 font-mono text-[11px] text-[#F5F5F7]">{spec.value}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Power & Cooling */}
        <section className="grid grid-cols-1 gap-2">
          <div className="rounded-[3px] border border-[#282B30] bg-[#15171A] p-2.5">
            <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#FFB020]">
              <Zap className="h-3 w-3" />
              Power Delivery
            </div>
            <div className="text-[11px] leading-snug text-[#d4d8df]">{node.powerDelivery}</div>
          </div>

          <div className="rounded-[3px] border border-[#282B30] bg-[#15171A] p-2.5">
            <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#3182F6]">
              <Droplets className="h-3 w-3" />
              Cooling
            </div>
            <div className="text-[11px] leading-snug text-[#d4d8df]">{node.coolingMethod}</div>
          </div>
        </section>

        {/* Interfaces */}
        <section>
          <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
            <Link2 className="h-3 w-3 text-[#00D9FF]" />
            Interfaces
          </div>
          <ul className="space-y-1">
            {node.interfaces.map((iface, idx) => (
              <li
                key={idx}
                className="rounded-[3px] border border-[#24272d] bg-[#15171A] px-2.5 py-1 font-mono text-[10.5px] text-[#d7dbe2]"
              >
                {iface}
              </li>
            ))}
          </ul>
        </section>

        {/* Connected Components */}
        {node.connectedIds.length > 0 && (
          <section>
            <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
              Jump to Connected Part
            </div>
            <div className="flex flex-wrap gap-1.5">
              {node.connectedIds.map((cid) => {
                const target = HARDWARE_NODES[cid];
                if (!target) return null;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => selectComponent(cid, { focusCamera: true })}
                    className="rounded-[3px] border border-[#282B30] bg-[#15171A] px-2 py-1 text-[10.5px] text-[#d2d6de] transition hover:border-[#76B900] hover:text-[#F5F5F7]"
                  >
                    {target.shortName}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Official NVIDIA Documentation */}
        <section className="pb-2">
          <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
            <BookOpen className="h-3 w-3 text-[#76B900]" />
            References
          </div>
          <div className="space-y-1.5">
            {node.references.map((ref, idx) => (
              <a
                key={idx}
                href={ref.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start justify-between gap-2 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2.5 py-2 transition hover:border-[#76B900]"
              >
                <div className="text-[11px] font-medium text-[#F5F5F7]">{ref.title}</div>
                <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-[#92969E]" />
              </a>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}
