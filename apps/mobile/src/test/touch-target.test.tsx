// The 48 dp helper itself (B05b part 3): it must pass a 48 dp target and fail a smaller one.
import { render, screen } from '@testing-library/react-native';
import { Pressable, View } from 'react-native';
import { expectTouchTarget, touchTarget } from './touch-target';

describe('touchTarget: the box a control fills', () => {
  it("reads the control's own minHeight and minWidth", async () => {
    await render(<Pressable accessibilityRole="button" style={{ minHeight: 56, minWidth: 48 }} />);
    expect(touchTarget(screen.getByRole('button'))).toEqual({ height: 56, width: 48 });
  });

  it('reads a box the control holds', async () => {
    await render(
      <Pressable accessibilityRole="button">
        <View style={[{ height: 20 }, { minHeight: 48, width: 64 }]} />
      </Pressable>,
    );
    expect(touchTarget(screen.getByRole('button'))).toEqual({ height: 48, width: 64 });
  });

  it('reads a parent the control alone fills, but not a parent it shares', async () => {
    await render(
      <View style={{ width: 200, height: 200 }}>
        <View style={{ width: 48, height: 48 }}>
          <Pressable accessibilityRole="button" />
        </View>
        <View />
      </View>,
    );
    expect(touchTarget(screen.getByRole('button'))).toEqual({ height: 48, width: 48 });
  });

  it('fails a 20 dp control centred in a 48 dp box it alone holds (a sized control does not fill its parent)', async () => {
    await render(
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Pressable accessibilityRole="button" style={{ width: 20, height: 20 }} />
        </View>
        <View />
      </View>,
    );
    expect(touchTarget(screen.getByRole('button'))).toEqual({ height: 20, width: 20 });
    expect(() => expectTouchTarget(screen.getByRole('button'))).toThrow();
  });

  it('adds the hitSlop, as a number or as insets (top and bottom here; the lint keeps left and right out)', async () => {
    await render(
      <>
        <Pressable accessibilityRole="button" hitSlop={8} style={{ height: 32, width: 32 }} />
        <Pressable
          accessibilityRole="link"
          hitSlop={{ top: 8, bottom: 8 }}
          style={{ height: 32, width: 48 }}
        />
      </>,
    );
    expect(touchTarget(screen.getByRole('button'))).toEqual({ height: 48, width: 48 });
    expect(touchTarget(screen.getByRole('link'))).toEqual({ height: 48, width: 48 });
  });
});

describe('expectTouchTarget', () => {
  it('passes a 48 dp target', async () => {
    await render(<Pressable accessibilityRole="button" style={{ minHeight: 48, minWidth: 48 }} />);
    expectTouchTarget(screen.getByRole('button'));
  });

  it('fails a target 47 dp high, and one with no size at all', async () => {
    await render(
      <>
        <Pressable accessibilityRole="button" style={{ minHeight: 47, minWidth: 48 }} />
        <Pressable accessibilityRole="link" />
      </>,
    );
    expect(() => expectTouchTarget(screen.getByRole('button'))).toThrow();
    expect(() => expectTouchTarget(screen.getByRole('link'))).toThrow();
  });
});

describe('touchTarget: a fixed size caps what a child adds', () => {
  it('reads a 20 x 20 control holding a 48 x 48 child as 20 x 20, and fails it', async () => {
    await render(
      <Pressable accessibilityRole="button" style={{ width: 20, height: 20 }}>
        <View style={{ width: 48, height: 48 }} />
      </Pressable>,
    );
    expect(touchTarget(screen.getByRole('button'))).toEqual({ height: 20, width: 20 });
    expect(() => expectTouchTarget(screen.getByRole('button'))).toThrow();
  });

  it('caps each axis on its own, and a minimum alone still lets a child grow the control', async () => {
    await render(
      <>
        <Pressable accessibilityRole="button" style={{ height: 20 }}>
          <View style={{ width: 64, height: 48 }} />
        </Pressable>
        <Pressable accessibilityRole="link" style={{ minHeight: 20, minWidth: 20 }}>
          <View style={{ width: 64, height: 48 }} />
        </Pressable>
      </>,
    );
    expect(touchTarget(screen.getByRole('button'))).toEqual({ height: 20, width: 64 });
    expect(touchTarget(screen.getByRole('link'))).toEqual({ height: 48, width: 64 });
  });
});
