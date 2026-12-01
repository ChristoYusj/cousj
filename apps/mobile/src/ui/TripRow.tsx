// TripRow (07 §5.5, S0-69 "R2", amended by S0-71; 05 §4.6): a trip in the Trips list (M12), each its own
// white card at radius 16. A row of at least 72 dp: the 44 dp icon tile of the member's side (the seat when
// they ride, the car when they drive), where the trip goes (cardTitle), then two secondary lines 4 apart:
// the time over the other person (their full name, S0-34, with the Verified check kept with its last word
// when earned; a name too long for two lines ends in "…" and the check sits after the cut text, so it is
// always seen, TripCard's way, B30) or over the passengers, and a weekly trip's muted "Every Monday" with
// the repeat icon (S0-106, B36); a chevron at the end. Under a 1 dp line, the state, centred (StatusChip).
// The whole card is one button whose name reads the row as one ("To CST Mar Roukoz, pickup 07:39 to 07:43,
// Karim Haddad, Verified, Confirmed"). It takes preformatted strings: M12 (B36) formats the times and the
// counts and maps the status enums.
import { tokens } from '@cousj/design-tokens';
import { useState } from 'react';
import { View, type NativeSyntheticEvent, type TextLayoutEventData } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';
import { AppText } from './AppText';
import { Card } from './Card';
import { IconTile } from './IconTile';
import { hiddenFromAccessibility } from './state';
import { StatusChip, type StatusVisual } from './StatusChip';
import { VerifiedBadge } from './VerifiedBadge';

/** 07 §5.5: "at least 72 dp", the two-line list row (layout.listRowTwoLine). */
const ROW_MIN = tokens.layout.listRowTwoLine;
// A no-break space: keeps the check with the name's last word (§5.5).
const NBSP = String.fromCharCode(0xa0);
// The name as drawn: a zero-width space after each hyphen (U+002D, U+2010), so a line may end there.
// Android's line breaker never breaks after a hyphen (React Native turns hyphenation off), so the device
// broke "Christophe-Antoine" inside the word (TripCard, B30, Wed 2 Dec); the cut layout's name box, beside
// the check, is narrower still (review B36). TripCard's rule, copied while B30 is not on main. Only the
// drawn text: the row's spoken name keeps the name as typed.
const ZWSP = String.fromCharCode(0x200b);
const breakAfterHyphens = (name: string) => name.replace(/[-\u2010]/g, `$&${ZWSP}`);

interface TripRowBase {
  /** Where the trip goes, "To CST Mar Roukoz" (the campus from the campuses table). */
  place: string;
  /** The time line as shown, "Pickup 07:39 – 07:43" or "Leaves 17:30". */
  time: string;
  /** The time line as read, when it differs ("pickup 07:39 to 07:43"). */
  timeSpoken?: string;
  /** A weekly trip or seat's muted line with the repeat icon, "Every Monday" (05 M12, S0-106). */
  repeat?: string;
  status: StatusVisual;
  onPress: () => void;
  testID?: string;
}

export type TripRowProps = TripRowBase &
  (
    | {
        side: 'riding';
        /** The driver's full name. */
        person: string;
        /** The driver's `verified` from the read model. */
        verified: boolean;
      }
    | {
        side: 'driving';
        /** "2 passengers, 1 seat left". */
        passengers: string;
      }
  );

export function TripRow(props: TripRowProps) {
  const { place, time, timeSpoken, repeat, status, onPress, testID = 'trip-row' } = props;
  const theme = useAppTheme();
  const { t } = useTranslation();
  const riding = props.side === 'riding';
  const verified = props.side === 'riding' && props.verified;
  const name = [
    place,
    timeSpoken ?? time,
    props.side === 'riding' ? props.person : props.passengers,
    verified ? t('common.verified') : undefined,
    repeat,
    status.label,
  ]
    .filter((part) => part !== undefined)
    .join(', ');
  const secondary = { color: theme.colors.onSurfaceVariant };
  const shownPerson = props.side === 'riding' ? breakAfterHyphens(props.person) : undefined;
  // Whether the name and its check need more than the two lines shown: read from a hidden copy laid out
  // with no line limit, since a two-line text reports two lines at most, and on Android its last line
  // holds the rest of the name even when cut (TripCard, B30).
  const [cut, setCut] = useState(false);
  const onPersonLayout = (event: NativeSyntheticEvent<TextLayoutEventData>) => {
    setCut(event.nativeEvent.lines.length > 2);
  };

  return (
    <Card accessibilityLabel={name} onPress={onPress} minHeight={ROW_MIN} testID={testID}>
      <View
        style={{
          // The row is 72 with the card's padding of 16 above and below it.
          minHeight: ROW_MIN - 2 * theme.space['4'],
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.space['3'],
        }}
      >
        <IconTile name={riding ? 'seats' : 'pin.driver'} inRow testID={`${testID}-tile`} />
        <View style={{ flex: 1, gap: theme.space['1'] }}>
          <AppText role="cardTitle" numberOfLines={2} style={{ color: theme.colors.onSurface }}>
            {place}
          </AppText>
          {/* Times use tabular figures (07 §3.3). */}
          <AppText role="secondary" style={[secondary, { fontVariant: ['tabular-nums'] }]}>
            {time}
          </AppText>
          {props.side === 'riding' ? (
            <View
              testID={`${testID}-person`}
              style={verified && cut ? { flexDirection: 'row', alignItems: 'flex-end' } : null}
            >
              {verified && cut ? (
                <>
                  {/* Cut to "…": the check leaves the text, right after it, and never shrinks (device
                      proof, B36), so the earned mark is always seen. It stays inside a text of the
                      line's role, as the inline check does, so it grows with the text alike. */}
                  <AppText
                    role="secondary"
                    numberOfLines={2}
                    style={[secondary, { flexShrink: 1 }]}
                  >
                    {shownPerson}
                  </AppText>
                  <View
                    testID={`${testID}-verified`}
                    style={{ flexShrink: 0, marginStart: theme.space['1'] }}
                  >
                    <AppText role="secondary" {...hiddenFromAccessibility}>
                      <VerifiedBadge verified variant="inline" decorative />
                    </AppText>
                  </View>
                </>
              ) : (
                <AppText role="secondary" numberOfLines={2} style={secondary}>
                  {shownPerson}
                  {verified ? (
                    <>
                      {NBSP}
                      <VerifiedBadge verified variant="inline" decorative />
                    </>
                  ) : null}
                </AppText>
              )}
              {verified ? (
                <AppText
                  testID={`${testID}-person-measure`}
                  role="secondary"
                  onTextLayout={onPersonLayout}
                  {...hiddenFromAccessibility}
                  style={{ position: 'absolute', top: 0, start: 0, end: 0, opacity: 0 }}
                >
                  {shownPerson}
                  {NBSP}
                  <VerifiedBadge verified variant="inline" decorative />
                </AppText>
              ) : null}
            </View>
          ) : (
            <AppText role="secondary" style={secondary}>
              {props.passengers}
            </AppText>
          )}
          {repeat === undefined ? null : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['1'] }}>
              <AppIcon name="repeat" size="sm" color="onSurfaceVariant" />
              <AppText role="secondary" style={[secondary, { flexShrink: 1 }]}>
                {repeat}
              </AppText>
            </View>
          )}
        </View>
        <AppIcon name="chevron.next" />
      </View>
      <View
        testID={`${testID}-footer`}
        style={{
          marginTop: theme.space['3'],
          paddingTop: theme.space['3'],
          borderTopWidth: 1,
          // Drawn #ECECF2, which is no token: outlineVariant (07 §5.5's note of Thu 12 Nov 2026).
          borderTopColor: theme.colors.outlineVariant,
          alignItems: 'center',
        }}
      >
        <StatusChip {...status} testID={`${testID}-status`} />
      </View>
    </Card>
  );
}
