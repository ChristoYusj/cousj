// The status badge (design 06 §8.2): one colour per state and the caller's translated label, so a state
// is never told by colour alone (09 DoD X2). The colours are the token variables of tokens.css (07 §10):
// success and warning take --chart-2 and --chart-4 (the tertiary green and ext.warning's amber) until the
// tokens give the console its own success and warning variables (Q44; decisions log, B18b).

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'error';

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'border-border bg-muted text-muted-foreground',
  info: 'border-secondary bg-secondary text-secondary-foreground',
  success: 'border-chart-2 bg-card text-chart-2',
  warning: 'border-chart-4 bg-card text-chart-4',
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
