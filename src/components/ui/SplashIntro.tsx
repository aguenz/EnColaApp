import React, {useEffect} from 'react';
import {motion} from 'motion/react';
import {AnimatedTransitBackground} from './AnimatedTransitBackground';
import {EnColaLogo} from './EnColaLogo';

interface SplashIntroProps {
  onComplete: () => void;
  durationMs?: number;
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SplashIntro: React.FC<SplashIntroProps> = ({
  onComplete,
  durationMs = 3600,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, durationMs);
    return () => window.clearTimeout(timer);
  }, [onComplete, durationMs]);

  return (
    <motion.div
      role="presentation"
      onClick={onComplete}
      initial={{opacity: 1}}
      animate={{opacity: 1}}
      exit={{opacity: 0, scale: 1.04, filter: 'blur(6px)'}}
      transition={{duration: 0.55, ease: EASE}}
      className="fixed inset-0 z-[1400] bg-[#0C1017] flex flex-col items-center justify-center px-6 overflow-hidden cursor-pointer select-none"
    >
      {/* Animated Transit Routes & Aurora Background */}
      <AnimatedTransitBackground variant="splash" />

      {/* Subtle Ambient Radial Glow */}
      <motion.div
        aria-hidden="true"
        initial={{opacity: 0, scale: 0.75}}
        animate={{opacity: [0, 0.75, 0.55], scale: [0.75, 1.08, 1]}}
        transition={{duration: 1.8, ease: EASE}}
        className="pointer-events-none absolute w-[420px] h-[420px] sm:w-[500px] sm:h-[500px] rounded-full bg-gradient-to-tr from-emerald-500/20 via-cyan-500/15 to-amber-400/15 blur-3xl"
      />

      {/* Centered Large Animated Logo + Wordmark */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <motion.div
          initial={{scale: 0.82, opacity: 0, y: 8}}
          animate={{scale: 1, opacity: 1, y: 0}}
          transition={{duration: 0.55, ease: EASE}}
        >
          <EnColaLogo size={156} />
        </motion.div>

        <motion.h1
          initial={{opacity: 0, y: 14}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.5, delay: 0.42, ease: EASE}}
          className="mt-7 font-display text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white leading-none"
        >
          En<span className="text-emerald-400">Cola</span>
        </motion.h1>

        <div
          aria-label="Camioneticas, Metro y Metrobús"
          className="mt-4 flex items-center justify-center gap-2.5 sm:gap-3 text-sm sm:text-base md:text-lg font-semibold tracking-wide"
        >
          {[
            {
              label: 'Camioneticas',
              colorClass: 'text-emerald-400',
              delay: 0.58,
            },
            {
              label: 'Metro',
              colorClass: 'text-orange-400',
              delay: 0.78,
            },
            {
              label: 'Metrobús',
              colorClass: 'text-sky-400',
              delay: 0.98,
            },
          ].map((mode, idx) => (
            <React.Fragment key={mode.label}>
              {idx > 0 && (
                <motion.span
                  aria-hidden="true"
                  initial={{opacity: 0, scale: 0.5}}
                  animate={{opacity: 0.45, scale: 1}}
                  transition={{duration: 0.3, delay: mode.delay - 0.08, ease: EASE}}
                  className="text-slate-500"
                >
                  ·
                </motion.span>
              )}
              <motion.span
                initial={{opacity: 0, y: 10, scale: 0.92}}
                animate={{
                  opacity: [0, 1, 1, 0.82, 1],
                  y: [10, 0, -2.5, 0, 0],
                  scale: [0.92, 1, 1.04, 1, 1],
                }}
                transition={{
                  duration: 1.7,
                  delay: mode.delay,
                  times: [0, 0.28, 0.55, 0.8, 1],
                  ease: EASE,
                }}
                className={mode.colorClass}
              >
                {mode.label}
              </motion.span>
            </React.Fragment>
          ))}
        </div>

        {/* Minimalist Tempo Line */}
        <div className="mt-10 w-40 sm:w-48 h-[3px] rounded-full bg-white/[0.08] overflow-hidden">
          <motion.div
            initial={{scaleX: 0}}
            animate={{scaleX: 1}}
            transition={{duration: (durationMs - 250) / 1000, ease: 'easeInOut'}}
            style={{transformOrigin: 'left'}}
            className="h-full w-full rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-amber-400"
          />
        </div>
      </div>
    </motion.div>
  );
};
