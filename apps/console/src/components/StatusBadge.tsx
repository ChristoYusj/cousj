// The status badge (design 06 §8.2): one colour per state and the caller's translated label, so a state
// is never told by colour alone (09 DoD X2). The colours are the token variables of tokens.css (07 §10):
// success and warning take the console's own --success (teal) and --warning (amber) variables (Q44, B18b).

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'error';

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'border-border bg-muted text-muted-foreground',
  info: 'border-secondary bg-secondary text-secondary-foreground',
  success: 'border-success bg-card text-success',
  warning: 'border-warning bg-card text-warning',
  error: 'border-destructive bg-card text-destructive',
};

export function StatusBadge({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <span
      data-tone={tone}
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  );
}
