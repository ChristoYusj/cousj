// What a typed draft means for a registry key (design 06 §11): the JSON value it stands for, or the rule it breaks.
import type { SettingRow } from '@cousj/schemas';
import { describe, expect, it } from 'vitest';
import { draftOf, parseDraft, showValue } from './draft';

const row = (value: SettingRow['value'], value_schema: SettingRow['value_schema']): SettingRow => ({
  key: 'k',
  value,
  value_schema,
  editable: true,
  group: 'g',
  phase: 'Core',
  description_key: null,
  version: 1,
  updated_at: '2026-12-18T08:00:00+00:00',
  reason: null,
});

describe('parseDraft', () => {
  it('turns text into the number a numeric key holds, and refuses text that is not one', () => {
    const integer = row(2, { type: 'integer', minimum: 0 });
    expect(parseDraft(integer, '12')).toEqual({ value: 12, issue: null });
    expect(parseDraft(integer, '')).toEqual({ value: null, issue: { rule: 'type' } });
    expect(parseDraft(integer, '1e3')).toEqual({ value: null, issue: { rule: 'type' } });
    expect(parseDraft(integer, '2.5')).toEqual({ value: null, issue: { rule: 'integer' } });
    expect(parseDraft(row(0.5, { type: 'number', maximum: 1 }), '0.75').issue).toBeNull();
  });

  it('reads a list or object key as JSON and says when it is not JSON', () => {
    const list = row([7, 30], { type: 'array', items: { type: 'integer', minimum: 1 } });
    expect(parseDraft(list, '[7, 14]')).toEqual({ value: [7, 14], issue: null });
    expect(parseDraft(list, '[7,')).toEqual({ value: null, issue: { rule: 'json' } });
    expect(parseDraft(list, '[0]')).toEqual({ value: null, issue: { rule: 'minimum', bound: 1 } });
  });

  it('keeps a string as typed, inside its choices', () => {
    const choice = row('self', { type: 'string', enum: ['self', 'openfreemap'] });
    expect(parseDraft(choice, 'openfreemap')).toEqual({ value: 'openfreemap', issue: null });
    expect(parseDraft(choice, 'other')).toEqual({ value: null, issue: { rule: 'enum' } });
  });
});

describe('draftOf and showValue', () => {
  it('starts a field from the stored value and prints values as JSON', () => {
    expect(draftOf(row(false, { type: 'boolean' }))).toBe(false);
    expect(draftOf(row(300, { type: 'integer' }))).toBe('300');
    expect(draftOf(row('keycloak', { type: 'string' }))).toBe('keycloak');
    expect(JSON.parse(draftOf(row({ ios: '1.0.0' }, { type: 'object' })) as string)).toEqual({
      ios: '1.0.0',
    });
    expect(showValue('keycloak')).toBe('"keycloak"');
    expect(showValue(2)).toBe('2');
  });
});
