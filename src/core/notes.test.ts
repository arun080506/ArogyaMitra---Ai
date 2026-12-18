import { describe, expect, it } from 'vitest';
import { APP_CONFIG } from '../config/appConfig';
import type { VisitNote } from '../types';
import {
  createVisitNote,
  groupNotesByHousehold,
  normalizeNoteText,
  removeNote,
  replaceNote,
  sortNotesNewestFirst,
  updateVisitNote,
} from './notes';

const makeNote = (id: string, householdId: string, createdAt: string, text = `Note ${id}`): VisitNote => ({
  id,
  householdId,
  text,
  createdAt,
});

describe('visit notes helpers', () => {
  it('trims valid note text and rejects empty or oversized text', () => {
    expect(normalizeNoteText('  BP normal, follow-up next week  ')).toBe('BP normal, follow-up next week');
    expect(() => normalizeNoteText('   ')).toThrow();
    expect(() => normalizeNoteText('a'.repeat(APP_CONFIG.limits.noteChars + 1))).toThrow();
  });

  it('creates a trimmed visit note and updates it with an updatedAt timestamp', () => {
    const created = createVisitNote('HH-001', '  Checked iron tablets  ', '2026-12-17T10:00:00.000Z', 'n-1');
    expect(created).toEqual({
      id: 'n-1',
      householdId: 'HH-001',
      text: 'Checked iron tablets',
      createdAt: '2026-12-17T10:00:00.000Z',
    });

    const updated = updateVisitNote(created, '  Checked iron & calcium tablets  ', '2026-12-17T11:00:00.000Z');
    expect(updated).toEqual({
      id: 'n-1',
      householdId: 'HH-001',
      text: 'Checked iron & calcium tablets',
      createdAt: '2026-12-17T10:00:00.000Z',
      updatedAt: '2026-12-17T11:00:00.000Z',
    });
  });

  it('sorts notes newest-first and groups them by household', () => {
    const notes = [
      makeNote('n-1', 'HH-001', '2026-12-15T08:00:00.000Z'),
      makeNote('n-2', 'HH-002', '2026-12-17T09:00:00.000Z'),
      makeNote('n-3', 'HH-001', '2026-12-16T12:00:00.000Z'),
    ];

    expect(sortNotesNewestFirst(notes).map((n) => n.id)).toEqual(['n-2', 'n-3', 'n-1']);

    const grouped = groupNotesByHousehold(notes);
    expect(grouped.get('HH-001')?.map((n) => n.id)).toEqual(['n-3', 'n-1']);
    expect(grouped.get('HH-002')?.map((n) => n.id)).toEqual(['n-2']);
  });

  it('replaces and removes notes by id without mutating the input array', () => {
    const initial = [
      makeNote('n-1', 'HH-001', '2026-12-15T08:00:00.000Z', 'First'),
      makeNote('n-2', 'HH-002', '2026-12-16T08:00:00.000Z', 'Second'),
    ];

    const updated = updateVisitNote(initial[0], 'Updated first', '2026-12-17T08:00:00.000Z');
    const replaced = replaceNote(initial, updated);
    expect(replaced[0].text).toBe('Updated first');
    expect(replaced[1].text).toBe('Second');
    expect(initial[0].text).toBe('First');

    const removed = removeNote(replaced, 'n-1');
    expect(removed.map((n) => n.id)).toEqual(['n-2']);
  });
});
