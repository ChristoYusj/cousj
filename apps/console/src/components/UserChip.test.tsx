// The member chip (design 06 §8.2, AC-20): the display name only, "Deleted member" for a pseudonymised
// account (its id set null, 02 §5), and a link to /users/:id only when the viewer may open it. It has no
// role, faculty or badge to show. Queried by role and name (09 §4.10).
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { consoleI18n } from '../i18n';
import { UserChip } from './UserChip';

// A fictitious persona (CLAUDE.md: fictitious data only).
const MAYA = { id: '0b5f1c2e-7a4d-4c1b-9e2f-3d6a8b9c0d1e', displayName: 'Maya Khoury' };

function renderChip(chip: ReactNode): void {
  render(
    <I18nextProvider i18n={consoleI18n}>
      <MemoryRouter>{chip}</MemoryRouter>
    </I18nextProvider>,
  );
}

describe('UserChip (design 06 §8.2)', () => {
  afterEach(() => {
    cleanup();
  });

  it('links the display name to the member page when the viewer may open it', () => {
    renderChip(<UserChip member={MAYA} canOpen />);
    const link = screen.getByRole('link', { name: MAYA.displayName });
    expect(link.getAttribute('href')).toBe(`/users/${MAYA.id}`);
  });

  it('shows the display name as plain text when the viewer may not open it', () => {
    renderChip(<UserChip member={MAYA} />);
    expect(screen.getByText(MAYA.displayName)).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows "Deleted member", never a link, for a pseudonymised account', () => {
    renderChip(<UserChip member={null} canOpen />);
    expect(screen.getByText('Deleted member')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('keeps an odd id inside the /users/ path', () => {
    const odd = { id: '../settings?x=1#y', displayName: MAYA.displayName };
    renderChip(<UserChip member={odd} canOpen />);
    const href = screen.getByRole('link', { name: MAYA.displayName }).getAttribute('href');
    expect(href).toBe('/users/..%2Fsettings%3Fx%3D1%23y');
  });

  it('gives the link a 48 px target', () => {
    renderChip(<UserChip member={MAYA} canOpen />);
    expect(screen.getByRole('link').classList.contains('min-h-12')).toBe(true);
  });

  it('shows nothing but the display name, whatever else the row carries (AC-20)', () => {
    // A DTO row with more keys than the chip takes: the chip reads the two it needs.
    const row = { ...MAYA, badge: 'teacher', faculty: 'ESIB', verified: true };
    renderChip(<UserChip member={row} canOpen />);
    const link = screen.getByRole('link');
    expect(link.textContent).toBe(MAYA.displayName);
    expect(document.body.textContent).toBe(MAYA.displayName);
  });
});
