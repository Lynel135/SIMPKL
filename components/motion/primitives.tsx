'use client';

import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/**
 * Versi motion dari komponen shadcn/ui yang umum dianimasikan.
 * motion.create mempertahankan ref & props asli komponen sumber.
 */
export const MotionButton = motion.create(Button);
export const MotionCard = motion.create(Card);
