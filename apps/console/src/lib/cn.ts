// shadcn/ui's class helper (design 06 AC-1): joins class names and lets a later Tailwind class win.
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
