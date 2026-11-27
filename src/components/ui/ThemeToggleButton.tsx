import React from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {Moon, Sun} from 'lucide-react';

interface ThemeToggleButtonProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
  className?: string;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  theme,
  onToggle,
  className = '',
}) => {
  const isDark = theme === 'dark';

  return (
    <motion.button
      type="button"
      whileTap={{scale: 0.92}}
      onClick={onToggle}
      aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={isDark ? 'Modo claro' : 'Modo oscuro'}
      className={`w-8 h-8 rounded-full border border-slate-200 dark:border-white/[0.1] bg-slate-100/90 dark:bg-white/[0.05] hover:bg-slate-200/80 dark:hover:bg-white/[0.1] text-slate-700 dark:text-amber-300 flex items-center justify-center transition-colors shrink-0 ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="sun"
            initial={{opacity: 0, rotate: -60, scale: 0.7}}
            animate={{opacity: 1, rotate: 0, scale: 1}}
            exit={{opacity: 0, rotate: 60, scale: 0.7}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="flex items-center justify-center"
          >
            <Sun className="w-3.5 h-3.5" />
          </motion.span>
        ) : (
          <motion.span
            key="moon"
            initial={{opacity: 0, rotate: 60, scale: 0.7}}
            animate={{opacity: 1, rotate: 0, scale: 1}}
            exit={{opacity: 0, rotate: -60, scale: 0.7}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="flex items-center justify-center text-slate-700"
          >
            <Moon className="w-3.5 h-3.5" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
};
