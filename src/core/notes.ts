import { APP_CONFIG } from '../config/appConfig';
import type { VisitNote } from '../types';
import { validateText } from './validation';

/** Validates and normalizes visit note text, throwing an error if invalid. */
export function normalizeNoteText(text: string): string {
  const error = validateText(text, APP_CONFIG.limits.noteChars, 'Visit note');
  if (error) throw new Error(error);
  return text.trim();
}

/** Sorts visit notes newest-first by creation timestamp, then id for deterministic order. */
export function sortNotesNewestFirst(notes: VisitNote[]): VisitNote[] {
  return [...notes].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
  );
}

/** Groups visit notes by householdId with each household's notes sorted newest-first. */
export function groupNotesByHousehold(notes: VisitNote[]): Map<string, VisitNote[]> {
  const grouped = new Map<string, VisitNote[]>();
  for (const note of sortNotesNewestFirst(notes)) {
    const existing = grouped.get(note.householdId);
    if (existing) existing.push(note);
    else grouped.set(note.householdId, [note]);
  }
  return grouped;
}

/** Builds a validated new VisitNote record. */
export function createVisitNote(
  householdId: string,
  text: string,
  createdAt = new Date().toISOString(),
  id: string = crypto.randomUUID(),
): VisitNote {
  return {
    id,
    householdId,
    text: normalizeNoteText(text),
    createdAt,
  };
}

/** Returns a validated updated copy of an existing VisitNote record. */
export function updateVisitNote(
  existing: VisitNote,
  text: string,
  updatedAt = new Date().toISOString(),
): VisitNote {
  return {
    ...existing,
    text: normalizeNoteText(text),
    updatedAt,
  };
}

/** Replaces the matching note in a list while preserving order. */
export function replaceNote(notes: VisitNote[], updated: VisitNote): VisitNote[] {
  return notes.map((note) => (note.id === updated.id ? updated : note));
}

/** Removes the matching note by id from a list. */
export function removeNote(notes: VisitNote[], noteId: string): VisitNote[] {
  return notes.filter((note) => note.id !== noteId);
}
