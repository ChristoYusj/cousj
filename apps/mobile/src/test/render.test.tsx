import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { visibleTexts } from './render';

const OUTER = 'Outer words';
const INNER = 'Inner words';

describe('visibleTexts: every string on screen (review round 1)', () => {
  it('sees the text of a Text nested inside another', async () => {
    await render(
      <Text>
        {OUTER}
        <Text>{INNER}</Text>
      </Text>,
    );
    expect(visibleTexts()).toEqual([OUTER, INNER]);
  });
});
