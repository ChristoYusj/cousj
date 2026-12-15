// DetailSheet (design 06 §8.2): a right-hand sheet for a row's details. Radix closes it with Esc, and
// useReturnFocus gives focus back to the row that opened it (06 §8.3).
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/Button';
import { Dialog, DialogClose, DialogDescription, DialogTitle, SheetContent } from './ui/Dialog';
import { useReturnFocus } from './ui/useReturnFocus';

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
  const returnFocus = useReturnFocus(open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent
        {...(description === undefined ? { 'aria-describedby': undefined } : {})}
        onCloseAutoFocus={returnFocus}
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
