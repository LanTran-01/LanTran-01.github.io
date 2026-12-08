import {
  ArrowUpLeft,
  BookOpen,
  Cpu,
  Crosshair,
  Droplets,
  Expand,
  ExternalLink,
  Eye,
  EyeOff,
  Focus,
  Layers,
  Link2,
  Network,
  Zap,
} from 'lucide-react';
import {
  HARDWARE_NODES,
  resolveOwningComputeTrayId,
} from '../../data/hardware/gb200HardwareModel';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { ConnectionType, VerificationLevel } from '../../types/hardware';

const VERIFICATION_STYLE: Record<VerificationLevel, { label: string; color: string }> = {
  verified: { label: 'Verified Spec', color: '#76B900' },
  reference: { label: 'Reference Config', color: '#00D9FF' },
  schematic: { label: 'Schematic Viz', color: '#FFB020' },
  illustrative: { label: 'Illustrative Geometry', color: '#A78BFA' },
};

export function ComponentInspector() {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const isolatedId = useExplorerStore((s) => s.isolatedId);
  const hiddenIds = useExplorerStore((s) => s.hiddenIds);
  const focusedComputeTrayId = useExplorerStore((s) => s.focusedComputeTrayId);
  const trayCoverRemoved = useExplorerStore((s) => s.trayCoverRemoved);
  const selectComponent = useExplorerStore((s) => s.selectComponent);
  const triggerFocusCamera = useExplorerStore((s) => s.triggerFocusCamera);
  const toggleIsolate = useExplorerStore((s) => s.toggleIsolate);
  const toggleHidden = useExplorerStore((s) => s.toggleHidden);
  const setSubExplodeFactor = useExplorerStore((s) => s.setSubExplodeFactor);
  const setOverlays = useExplorerStore((s) => s.setOverlays);
  const enterComputeTrayView = useExplorerStore((s) => s.enterComputeTrayView);
  const exitComputeTrayView = useExplorerStore((s) => s.exitComputeTrayView);
  const setTrayCoverRemoved = useExplorerStore((s) => s.setTrayCoverRemoved);

  const node = HARDWARE_NODES[selectedId] ?? HARDWARE_NODES['rack-root'];
  const parentNode = node.parentId ? HARDWARE_NODES[node.parentId] : null;
  const isIsolated = isolatedId === node.id;
  const isHidden = Boolean(hiddenIds[node.id]);
  const verMeta = VERIFICATION_STYLE[node.verification];
  const owningTrayId = resolveOwningComputeTrayId(node.id);

  const handleExplodeComponent = () => {
    if (node.id.startsWith('compute-tray-') || owningTrayId) {
      if (owningTrayId && focusedComputeTrayId !== owningTrayId) {
        enterComputeTrayView(owningTrayId);
      }
      setSubExplodeFactor(
        node.category === 'superchip' || node.category === 'processor' ? 'superchip' : 'compute-tray',
        0.85
      );
    } else if (node.category === 'switch') {
      setSubExplodeFactor('switch-tray', 0.85);
    } else if (node.category === 'power') {
      setSubExplodeFactor('power-shelf', 0.85);
    } else if (node.category === 'cooling') {
      setSubExplodeFactor('cooling', 0.85);
    } else {
      setSubExplodeFactor('rack', 0.8);
    }
  };

  const handleShowConnections = () => {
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
      {/* Inspector Header */}
      <div className="border-b border-[#282B30] px-3.5 py-3">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="rounded-[2px] border border-[#282B30] bg-[#15171A] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[#92969E]">
            {node.category}
          </span>
          <span
            className="rounded-[2px] border px-1.5 py-0.5 font-mono text-[9.5px]"
            style={{
              borderColor: `${verMeta.color}55`,
              color: verMeta.color,
              backgroundColor: `${verMeta.color}14`,
            }}
          >
            {verMeta.label}
          </span>
        </div>

        <h2 className="text-[14px] font-semibold leading-snug text-[#F5F5F7]">{node.name}</h2>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-[#92969E]">
          <span>ID: {node.id}</span>
          <span>QTY: {node.quantity}</span>
          {node.rackUnit && <span>LOC: {node.rackUnit}</span>}
        </div>
      </div>

      {/* Primary Engineering Action Bar */}
      <div className="grid grid-cols-3 gap-1.5 border-b border-[#282B30] bg-[#0c0d10] p-2.5">
        <button
          type="button"
          onClick={triggerFocusCamera}
          className="flex items-center justify-center gap-1 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2 py-1.5 text-[10.5px] text-[#F5F5F7] transition hover:border-[#76B900]"
        >
          <Focus className="h-3 w-3 text-[#76B900]" />
          Focus
        </button>

        <button
          type="button"
          onClick={() => toggleIsolate(node.id)}
          className={`flex items-center justify-center gap-1 rounded-[3px] border px-2 py-1.5 text-[10.5px] transition ${
            isIsolated
              ? 'border-[#76B900] bg-[#76B900]/15 text-[#76B900]'
              : 'border-[#282B30] bg-[#15171A] text-[#F5F5F7] hover:border-[#4b515c]'
          }`}
        >
          <Crosshair className="h-3 w-3" />
          {isIsolated ? 'Unisolate' : 'Isolate'}
        </button>

        <button
          type="button"
          onClick={handleExplodeComponent}
          className="flex items-center justify-center gap-1 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2 py-1.5 text-[10.5px] text-[#F5F5F7] transition hover:border-[#76B900]"
        >
          <Expand className="h-3 w-3 text-[#00D9FF]" />
          Explode
        </button>

        <button
          type="button"
          onClick={handleShowConnections}
          className="flex items-center justify-center gap-1 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2 py-1.5 text-[10.5px] text-[#F5F5F7] transition hover:border-[#00D9FF]"
        >
          <Network className="h-3 w-3 text-[#00D9FF]" />
          Links
        </button>

        <button
          type="button"
          onClick={() => toggleHidden(node.id)}
          disabled={node.id === 'rack-root'}
          className={`flex items-center justify-center gap-1 rounded-[3px] border px-2 py-1.5 text-[10.5px] transition disabled:opacity-35 ${
            isHidden
              ? 'border-[#F05252]/60 bg-[#F05252]/12 text-[#F05252]'
              : 'border-[#282B30] bg-[#15171A] text-[#F5F5F7] hover:border-[#4b515c]'
          }`}
        >
          {isHidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          {isHidden ? 'Show' : 'Hide'}
        </button>

        <button
          type="button"
          disabled={!parentNode}
          onClick={() => {
            if (!parentNode) return;
            if (focusedComputeTrayId && !resolveOwningComputeTrayId(parentNode.id)) {
              exitComputeTrayView();
            }
            selectComponent(parentNode.id, { focusCamera: true, enterInternalIfTray: false });
          }}
          className="flex items-center justify-center gap-1 rounded-[3px] border border-[#282B30] bg-[#15171A] px-2 py-1.5 text-[10.5px] text-[#F5F5F7] transition hover:border-[#4b515c] disabled:opacity-35"
        >
          <ArrowUpLeft className="h-3 w-3" />
          Parent
        </button>
      </div>

      {/* Dedicated Compute Tray Internal Assembly Controls */}
      {owningTrayId && (
        <div className="flex items-center gap-1.5 border-b border-[#282B30] bg-[#121614] px-3 py-2">
          {focusedComputeTrayId === owningTrayId ? (
            <>
              <button
                type="button"
                onClick={() => setTrayCoverRemoved(!trayCoverRemoved)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-[3px] border border-[#76B900]/50 bg-[#15171A] px-2 py-1 text-[11px] font-medium text-[#F5F5F7] hover:border-[#76B900]"
              >
                <Layers className="h-3 w-3 text-[#76B900]" />
                {trayCoverRemoved ? 'Replace Top Cover' : 'Remove Top Cover'}
              </button>
              <button
                type="button"
                onClick={exitComputeTrayView}
                className="rounded-[3px] border border-[#282B30] bg-[#15171A] px-2.5 py-1 text-[11px] text-[#92969E] hover:text-[#F5F5F7]"
              >
                Exit Tray
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => enterComputeTrayView(owningTrayId)}
              className="flex w-full items-center justify-center gap-1.5 rounded-[3px] border border-[#76B900]/60 bg-[#76B900]/12 px-2.5 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition hover:bg-[#76B900]/20"
            >
              <Cpu className="h-3.5 w-3.5 text-[#76B900]" />
              Inspect Compute Tray Internal Assembly
            </button>
          )}
        </div>
      )}

      {/* Scrollable Technical Details */}
      <div className="flex-1 space-y-4 overflow-y-auto px-3.5 py-3 text-[11.5px]">
        {/* Location & Functional Description */}
        <section>
          <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
            Physical Location
          </div>
          <div className="text-[#F5F5F7]">{node.location}</div>
          <p className="mt-2 leading-relaxed text-[#b4b9c2]">{node.description}</p>
          <div className="mt-2 rounded-[3px] border border-[#282B30] bg-[#0c0d10] px-2.5 py-1.5 text-[10.5px] text-[#92969E]">
            <span className="font-mono text-[9.5px] uppercase text-[#c2c7d0]">Geometry Note: </span>
            {node.geometryNote}
          </div>
        </section>

        {/* Verified Specifications Table */}
        <section>
          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
            Hardware Specifications
          </div>
          <div className="divide-y divide-[#22252b] rounded-[3px] border border-[#282B30] bg-[#15171A]">
            {node.specs.map((spec, idx) => (
              <div key={idx} className="px-2.5 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-[#92969E]">{spec.label}</span>
                  <span
                    className="font-mono text-[8.5px] uppercase"
                    style={{ color: VERIFICATION_STYLE[spec.verification].color }}
                  >
                    {spec.verification}
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[#F5F5F7]">{spec.value}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Interfaces */}
        <section>
          <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
            <Link2 className="h-3 w-3 text-[#00D9FF]" />
            Communication Interfaces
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

        {/* Power Delivery & Cooling */}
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
              Cooling Method
            </div>
            <div className="text-[11px] leading-snug text-[#d4d8df]">{node.coolingMethod}</div>
          </div>
        </section>

        {/* Connected Components */}
        {node.connectedIds.length > 0 && (
          <section>
            <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
              Connected Components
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

        {/* Official NVIDIA Reference Documentation */}
        <section className="pb-2">
          <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#92969E]">
            <BookOpen className="h-3 w-3 text-[#76B900]" />
            Official Reference Documentation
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
                <div>
                  <div className="text-[11px] font-medium text-[#F5F5F7]">{ref.title}</div>
                  {ref.section && (
                    <div className="mt-0.5 font-mono text-[9.5px] text-[#92969E]">
                      {ref.section}
                    </div>
                  )}
                </div>
                <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-[#92969E]" />
              </a>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}
