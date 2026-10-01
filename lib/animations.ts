import type { Variants } from 'framer-motion';

/**
 * Variants animasi bersama untuk seluruh aplikasi.
 * Hanya memakai opacity/transform agar aman untuk dark mode dan ringan dirender.
 */

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: 'easeOut' }
  }
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.4, ease: 'easeOut' }
  }
};

/**
 * Container yang menyelaraskan kemunculan anak-anak motion secara berurutan.
 * Pemakaian: <motion.div initial="hidden" animate="visible" variants={staggerContainer(0.12)}>
 */
export const staggerContainer = (staggerChildren = 0.1, delayChildren = 0): Variants => ({
  hidden: {},
  visible: {
    transition: { staggerChildren, delayChildren }
  }
});

/** Feedback sentuhan standar untuk tombol. */
export const tapScale = { scale: 0.96 } as const;
