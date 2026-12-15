// DetailSheet (design 06 §8.2): a right-hand sheet for a row's details. Radix closes it with Esc and gives
// focus back to the element that had it when the sheet opened (the row): Radix's own return goes to a
// Dialog.Trigger, and a row opens the sheet without one.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/Button';
import { Dialog, DialogClose, DialogDescription, DialogTitle, SheetContent } from './ui/Dialog';

export interface DetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** A short line under the title; without one the sheet has no description (Radix's aria-describedby off). */
  description?: string;
  children: ReactNode;
}

export function DetailSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: DetailSheetProps) {
  const { t } = useTranslation();
  const opener = useRef<HTMLElement | null>(null);
  // Runs before Radix moves focus into the sheet (its focus scope does that in a passive effect).
  useLayoutEffect(() => {
    // A mouse click in Safari focuses no button, so the body is not kept: Radix's own return applies.
    const active = document.activeElement;
    if (open && active instanceof HTMLElement && active !== document.body) opener.current = active;
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent
        {...(description === undefined ? { 'aria-describedby': undefined } : {})}
        onCloseAutoFocus={(event) => {
          const target = opener.current;
          opener.current = null;
          if (target?.isConnected === true) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <DialogTitle>{title}</DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost">{t('console.sheet.close')}</Button>
          </DialogClose>
        </div>
        {description === undefined ? null : <DialogDescription>{description}</DialogDescription>}
        {children}
      </SheetContent>
    </Dialog>
  );
}
