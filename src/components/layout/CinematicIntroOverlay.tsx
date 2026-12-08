import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { useExplorerStore } from '../../store/useExplorerStore';

export function CinematicIntroOverlay() {
  const introCompleted = useExplorerStore((s) => s.introCompleted);
  const skipIntro = useExplorerStore((s) => s.skipIntro);

  return (
    <AnimatePresence>
      {!introCompleted && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-end bg-gradient-to-t from-[#08090B]/88 via-transparent to-transparent pb-20 px-6 text-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.55 }}
            className="pointer-events-auto max-w-2xl"
          >
            <div className="mb-2 inline-flex items-center gap-2 rounded-[2px] border border-[#282B30] bg-[#101114]/90 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#76B900]">
              Rack-Scale Hardware Architecture
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#F5F5F7] sm:text-4xl">
              NVIDIA GB200 NVL72
            </h1>
            <p className="mt-1.5 text-[13px] text-[#92969E] sm:text-[14px]">
              Explore the architecture behind rack-scale AI computing.
            </p>

            {/* Restrained Technical Specification Strip */}
            <div className="mt-4 inline-flex flex-wrap items-center justify-center divide-x divide-[#282B30] rounded-[3px] border border-[#282B30] bg-[#101114]/92 backdrop-blur-sm">
              {[
                { val: '72', label: 'GPUs' },
                { val: '36', label: 'CPUs' },
                { val: '18', label: 'Compute Trays' },
                { val: '130 TB/s', label: 'NVLink' },
              ].map((stat) => (
                <div key={stat.label} className="px-3.5 py-2">
                  <span className="font-mono text-[12px] font-semibold text-[#F5F5F7]">
                    {stat.val}
                  </span>{' '}
                  <span className="text-[11px] text-[#92969E]">{stat.label}</span>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={skipIntro}
                className="inline-flex items-center gap-1 rounded-[3px] border border-[#282B30] bg-[#15171A]/95 px-3 py-1.5 text-[11px] font-medium text-[#F5F5F7] transition hover:border-[#76B900]"
              >
                Skip Intro
                <ChevronRight className="h-3.5 w-3.5 text-[#76B900]" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
