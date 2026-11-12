// NoteField (07 §5.2; APP-CONCEPT's 200-character note; 05 §4.6's TextArea): AppTextField multiline with a
// limit of 200 and its live counter. The screen reader hears the count politely only when the note reaches
// 180 and 200 characters, not at every keystroke. The soft mask of phone numbers and links (07 §5.2,
// research 06 F-F) comes with the first screen that holds a note.
import { AccessibilityInfo } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppTextField, type AppTextFieldProps } from './AppTextField';

export const NOTE_MAX = 200;
const ANNOUNCED: ReadonlySet<number> = new Set([180, NOTE_MAX]);

export type NoteFieldProps = Omit<AppTextFieldProps, 'maxLength' | 'multiline'>;

export function NoteField({ value, onChangeText, ...props }: NoteFieldProps) {
  const { t } = useTranslation();
  return (
    <AppTextField
      {...props}
      value={value}
      maxLength={NOTE_MAX}
      multiline
      onChangeText={(text) => {
        const next = text.slice(0, NOTE_MAX);
        if (next.length !== value.length && ANNOUNCED.has(next.length)) {
          AccessibilityInfo.announceForAccessibilityWithOptions(
            t('common.field.counter.a11y', { count: next.length, max: NOTE_MAX }),
            { queue: true },
          );
        }
        onChangeText(next);
      }}
    />
  );
}
