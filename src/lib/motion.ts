export const ease = [0.22, 1, 0.36, 1] as const;

export const springSoft = {
  type: 'spring' as const,
  stiffness: 350,
  damping: 28,
};

export const springSnappy = {
  type: 'spring' as const,
  stiffness: 450,
  damping: 32,
};

export const rise = (delay = 0, reduced = false) =>
  reduced
    ? {
        initial: { opacity: 1, y: 0, scale: 1 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: { duration: 0 },
      }
    : {
        initial: { opacity: 0, y: 16, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: { duration: 0.55, ease, delay },
      };

export const stagger = {
  animate: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

export const lift = (reduced = false) =>
  reduced
    ? {}
    : {
        whileHover: { y: -4 },
        whileTap: { scale: 0.97 },
        transition: springSoft,
      };
