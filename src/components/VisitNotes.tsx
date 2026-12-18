import { useState, type FormEvent } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import { validateText } from '../core/validation';
import { useAppData } from '../state/AppContext';
import type { VisitNote } from '../types';
import { ErrorBanner } from './ui';

const INLINE_NOTES_PREVIEW = 2;

function NoteEditorForm({
  initialText = '',
  label,
  placeholder = 'Record observations or follow-up details',
  submitLabel,
  emptySubmitLabel,
  savingLabel,
  errorFallback,
  allowEmpty = false,
  highlight = false,
  disabled = false,
  onSave,
  onCancel,
}: {
  initialText?: string;
  label: string;
  placeholder?: string;
  submitLabel: string;
  emptySubmitLabel?: string;
  savingLabel: string;
  errorFallback: string;
  allowEmpty?: boolean;
  highlight?: boolean;
  disabled?: boolean;
  onSave: (text: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initialText);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = text.trim();
  const activeSubmitLabel = emptySubmitLabel && trimmed === '' ? emptySubmitLabel : submitLabel;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validationError = allowEmpty && trimmed === ''
      ? null
      : validateText(text, APP_CONFIG.limits.noteChars, 'Visit note');
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(trimmed);
    } catch {
      setError(errorFallback);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className={
        highlight
          ? 'rounded-lg border border-brand-300 bg-brand-50/40 p-3'
          : 'rounded-lg border border-slate-200 bg-white p-3'
      }
      onSubmit={submit}
    >
      {error && <ErrorBanner message={error} />}
      <label className="block">
        <span className="label">{label}</span>
        <textarea
          className="field min-h-[88px]"
          value={text}
          maxLength={APP_CONFIG.limits.noteChars}
          placeholder={placeholder}
          onChange={(event) => setText(event.target.value)}
          disabled={saving || disabled}
          autoFocus
        />
      </label>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-slate-600">{text.length}/{APP_CONFIG.limits.noteChars}</span>
        <div className="flex gap-2">
          <button className="btn-secondary !min-h-[40px]" type="button" disabled={saving || disabled} onClick={onCancel}>
            Cancel
          </button>
          <button className="btn-primary !min-h-[40px]" type="submit" disabled={saving || disabled}>
            {saving ? savingLabel : activeSubmitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Renders a single visit note with inline edit and delete confirmation controls. */
export function VisitNoteItem({
  note,
  householdLabel,
}: {
  note: VisitNote;
  householdLabel?: string;
}) {
  const { updateNote, deleteNote } = useAppData();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (editing) {
    return (
      <div className="py-1">
        <NoteEditorForm
          initialText={note.text}
          label={householdLabel ? `Edit note for ${householdLabel}` : 'Edit visit note'}
          submitLabel="Save changes"
          savingLabel="Saving..."
          errorFallback="Could not update the visit note."
          onSave={async (trimmed) => {
            await updateNote(note.id, trimmed);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteNote(note.id);
    } catch {
      setDeleteError('Could not delete the visit note.');
      setDeleting(false);
    }
  };

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
      {deleteError && <ErrorBanner message={deleteError} onDismiss={() => setDeleteError(null)} />}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-xs text-slate-600">
          {householdLabel && <><strong className="text-slate-900">{householdLabel}</strong> · </>}
          <span>{new Date(note.createdAt).toLocaleString()}</span>
          {note.updatedAt && (
            <span className="ml-1.5 text-slate-500" title={`Edited ${new Date(note.updatedAt).toLocaleString()}`}>
              (edited)
            </span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {!confirmingDelete ? (
            <>
              <button
                type="button"
                className="font-semibold text-brand-700 underline"
                onClick={() => { setEditing(true); setDeleteError(null); }}
              >
                Edit
              </button>
              <button
                type="button"
                className="font-semibold text-alert-700 underline"
                onClick={() => { setConfirmingDelete(true); setDeleteError(null); }}
              >
                Delete
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn-danger !min-h-[32px] !px-2.5 !py-1 text-xs"
                disabled={deleting}
                onClick={() => void handleDelete()}
              >
                {deleting ? 'Deleting...' : 'Confirm delete'}
              </button>
              <button
                type="button"
                className="btn-secondary !min-h-[32px] !px-2.5 !py-1 text-xs"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
      <p className="mt-1 whitespace-pre-wrap break-words text-slate-800">{note.text}</p>
    </div>
  );
}

/** Inline form shown when marking a visit completed so the worker can type patient notes first. */
export function CompleteVisitForm({
  householdId,
  disabled = false,
  onComplete,
  onCancel,
}: {
  householdId: string;
  disabled?: boolean;
  onComplete: (noteText: string) => Promise<void>;
  onCancel: () => void;
}) {
  return (
    <div className="mt-2.5 w-full">
      <NoteEditorForm
        label={`Visit notes regarding patient (${householdId})`}
        placeholder="Type notes regarding patient, observations, or follow-up details (optional)"
        submitLabel="Save note & mark completed"
        emptySubmitLabel="Mark as completed"
        savingLabel="Completing..."
        errorFallback="Could not save the note and mark as completed. Please try again."
        allowEmpty
        highlight
        disabled={disabled}
        onSave={onComplete}
        onCancel={onCancel}
      />
    </div>
  );
}

/** Inline visit notes panel for a single household row in the Visit Planner. */
export function HouseholdVisitNotes({
  householdId,
  notes,
  hideComposer = false,
}: {
  householdId: string;
  notes: VisitNote[];
  hideComposer?: boolean;
}) {
  const { saveNote } = useAppData();
  const [adding, setAdding] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const visibleNotes = expanded ? notes : notes.slice(0, INLINE_NOTES_PREVIEW);
  const hasMore = notes.length > INLINE_NOTES_PREVIEW;

  return (
    <div className="mt-2.5 w-full space-y-2">
      {(!hideComposer || notes.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {!hideComposer && !adding && (
            <button className="btn-secondary !min-h-[40px]" type="button" onClick={() => setAdding(true)}>
              Add note
            </button>
          )}
          {notes.length > 0 && (
            <span className="text-xs font-semibold text-slate-600">
              {notes.length} {notes.length === 1 ? 'note' : 'notes'}
            </span>
          )}
          {hasMore && (
            <button
              type="button"
              className="text-xs font-semibold text-brand-700 underline"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? 'Show fewer notes' : `Show all ${notes.length} notes`}
            </button>
          )}
        </div>
      )}

      {!hideComposer && adding && (
        <NoteEditorForm
          label="Visit note"
          submitLabel="Save note"
          savingLabel="Saving..."
          errorFallback="Could not save the visit note."
          onSave={async (trimmed) => {
            await saveNote(householdId, trimmed);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      )}

      {visibleNotes.length > 0 && (
        <ul className="space-y-1.5" aria-label={`Visit notes for ${householdId}`}>
          {visibleNotes.map((note) => (
            <li key={note.id}>
              <VisitNoteItem note={note} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
