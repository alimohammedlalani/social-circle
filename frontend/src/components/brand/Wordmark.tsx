import type { HTMLAttributes } from 'react';

/** Product name. Single source for the brand name; change here to swap the lockup. */
export const PRODUCT_NAME = 'Social Circles';

export function Wordmark({ className = '', ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={`font-display text-[20px] font-bold leading-none tracking-[-0.03em] ${className}`} {...props}>
      {PRODUCT_NAME}
    </span>
  );
}
