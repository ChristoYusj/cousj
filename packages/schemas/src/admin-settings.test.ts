// admin_list_settings() and admin_update_settings() answers (B45 part 2; 06 §9.9, §9.10, §11), and the client-side
// check of a value against its key's value_schema. The console draws what is parsed here, so a malformed answer is
// null, and a key the page does not name is dropped. The server checks every value again.
import { describe, expect, it } from 'vitest';
import { parseAdminSettings, parseSettingsSaved, settingValueIssue } from './admin-settings.ts';

const AT = '2026-12-18T08:00:00+00:00';
const row = {
  key: 'cancel.passenger_late_before',
  value: 2,
  value_schema: { type: 'integer', unit: 'hours', minimum: 0, maximum: 8760 },
  editable: true,
  group: 'cancel',
  phase: 'Core',
  description_key: 'settings.cancel.passenger_late_before.help',
  version: 3,
  updated_at: AT,
  reason: null,
};

describe('parseAdminSettings', () => {
  it('reads the registry rows and drops a key it does not name', () => {
    const parsed = parseAdminSettings([{ ...row, updated_by: 'someone' }]);
    expect(parsed).toEqual([row]);
  });

  it('is null for a row without a version, a malformed schema or a list that is not a list', () => {
    expect(parseAdminSettings([{ ...row, version: undefined }])).toBeNull();
    expect(parseAdminSettings([{ ...row, value_schema: 'integer' }])).toBeNull();
    expect(parseAdminSettings({ rows: [row] })).toBeNull();
  });

  it('keeps an object or list value as it came', () => {
    const list = { ...row, key: 'moderation.suspend_days', value: [7, 30], editable: false };
    expect(parseAdminSettings([list])?.[0]?.value).toEqual([7, 30]);
  });
});

describe('parseSettingsSaved', () => {
  it('reads the new versions of a save', () => {
    const saved = [{ key: row.key, value: 3, version: 4, updated_at: AT }];
    expect(parseSettingsSaved(saved)).toEqual(saved);
  });

  it('is null for a version that is not a whole number', () => {
    expect(
      parseSettingsSaved([{ key: row.key, value: 3, version: '4', updated_at: AT }]),
    ).toBeNull();
  });
});

describe('settingValueIssue', () => {
  const integer = { type: 'integer', minimum: 1, maximum: 10 };

  it('accepts a value inside the schema', () => {
    expect(settingValueIssue(integer, 5)).toBeNull();
    expect(settingValueIssue({ type: 'boolean' }, false)).toBeNull();
    expect(settingValueIssue({ type: 'string', enum: ['a', 'b'] }, 'b')).toBeNull();
    expect(settingValueIssue({ type: 'number', minimum: 0, maximum: 1 }, 0.5)).toBeNull();
  });

  it('names the rule a value breaks, with its bound', () => {
    expect(settingValueIssue(integer, 0)).toEqual({ rule: 'minimum', bound: 1 });
    expect(settingValueIssue(integer, 11)).toEqual({ rule: 'maximum', bound: 10 });
    expect(settingValueIssue(integer, 1.5)).toEqual({ rule: 'integer' });
    expect(settingValueIssue(integer, '5')).toEqual({ rule: 'type' });
    expect(settingValueIssue({ type: 'string', enum: ['a'] }, 'z')).toEqual({ rule: 'enum' });
  });

  it('matches a list or object choice by content, as the server does', () => {
    expect(settingValueIssue({ type: 'array', enum: [[1]] }, [1])).toBeNull();
    expect(settingValueIssue({ type: 'object', enum: [{ a: 1 }] }, { a: 1 })).toBeNull();
    expect(settingValueIssue({ enum: [1, 2] }, 3)).toEqual({ rule: 'enum' });
  });

  it('checks the items of a list', () => {
    const list = { type: 'array', items: { type: 'integer', minimum: 1 } };
    expect(settingValueIssue(list, [1, 2])).toBeNull();
    expect(settingValueIssue(list, [1, 0])).toEqual({ rule: 'minimum', bound: 1 });
    expect(settingValueIssue(list, 3)).toEqual({ rule: 'type' });
  });
});
