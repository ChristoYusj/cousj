// shadcn/ui's input and textarea (design 06 AC-1, §3.1), themed only through the token variables.
import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

const FIELD =
  'w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(FIELD, 'min-h-12', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(FIELD, 'min-h-24', className)} {...props} />;
}
