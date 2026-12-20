import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { SplitText } from 'gsap/SplitText';
import { Draggable } from 'gsap/Draggable';

// Registered once for the whole app.
gsap.registerPlugin(ScrollTrigger, Flip, SplitText, Draggable);

export { gsap, ScrollTrigger, Flip, SplitText, Draggable };

export const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
export const FULL_QUERY = '(prefers-reduced-motion: no-preference)';

export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(REDUCED_QUERY).matches;
}

/** Standard eases from the design spec. */
export const EASE = {
  enter: 'expo.out',
  enterSoft: 'power3.out',
  exit: 'power2.in',
  move: 'power3.inOut',
  celebrate: 'back.out(1.6)', // only used in the unlock moment
} as const;
