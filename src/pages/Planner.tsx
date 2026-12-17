import { useMemo, useState, type FormEvent } from 'react';
import { BUCKET_LABELS, planVisits, type Bucket, type PlannedVisit } from '../core/priority';
import { EmptyState, ErrorBanner, Modal, PageHeader, PriorityBadge } from '../components/ui';
import { overdueText } from '../components/PlanFormatting';
import { WeightsEditor } from '../components/WeightsEditor';
import { useAppData } from '../state/AppContext';
import type { Household, VisitStatus } from '../types';
import { APP_CONFIG } from '../config/appConfig';
import { logger } from '../utils/logger';
import { downloadPlannerExcel } from '../utils/excelReport';

const BUCKETS: Bucket[] = [1, 2, 3, 4];
const UPCOMING_LIMIT = 15;

function VisitNoteForm({ householdId }: { householdId: string }) {
  const { saveNote } = useAppData();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Enter a note before saving.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveNote(householdId, trimmed);
      setText('');
      setOpen(false);
    } catch {
      setError('Could not save the visit note.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-2 w-full">
      {!open ? (
        <button className="btn-secondary !min-h-[40px]" type="button" onClick={() => setOpen(true)}>Add note</button>
      ) : (
        <form className="rounded-lg border border-slate-200 bg-white p-3" onSubmit={submit}>
          {error && <ErrorBanner message={error} />}
          <label className="block">
            <span className="label">Visit note</span>
            <textarea
              className="field min-h-[96px]"
              value={text}
              maxLength={APP_CONFIG.limits.noteChars}
              placeholder="Record observations or follow-up details"
              onChange={(event) => setText(event.target.value)}
              disabled={saving}
            />
          </label>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600">{text.length}/{APP_CONFIG.limits.noteChars}</span>
            <div className="flex gap-2">
              <button className="btn-secondary" type="button" disabled={saving} onClick={() => { setOpen(false); setError(null); }}>Cancel</button>
              <button className="btn-primary" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save note'}</button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

function VisitStatusButtons({
  status,
  disabled,
  onChange,
}: {
  status: VisitStatus;
  disabled: boolean;
  onChange: (status: VisitStatus) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2" role="group" aria-label="Visit status">
      <button
        className={status === 'Completed' ? 'btn-primary !min-h-[40px]' : 'btn-secondary !min-h-[40px]'}
        aria-pressed={status === 'Completed'}
        disabled={disabled || status === 'Completed'}
        onClick={() => onChange('Completed')}
      >
        Completed
      </button>
      <button
        className={status === 'Pending' ? 'btn-primary !min-h-[40px]' : 'btn-secondary !min-h-[40px]'}
        aria-pressed={status === 'Pending'}
        disabled={disabled || status === 'Pending'}
        onClick={() => onChange('Pending')}
      >
        Not completed
      </button>
    </div>
  );
}

function VisitRow({
  visit,
  saving,
  onStatusChange,
  onAddNote,
}: {
  visit: PlannedVisit;
  saving: boolean;
  onStatusChange: (household: Household, status: VisitStatus) => void;
  onAddNote: (household: Household) => void;
}) {
  const [open, setOpen] = useState(false);
  const h = visit.household;
  return (
    <li className="py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong>{h.id}</strong> · {h.village} · {h.memberCategory}
          <span className="block text-slate-700">{h.visitType} · due {h.dueDate} {overdueText(visit.overdueDays) && `· ${overdueText(visit.overdueDays)}`}</span>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <PriorityBadge priority={h.priority} />
          <button className="text-xs font-semibold underline" aria-expanded={open} onClick={() => setOpen(!open)}>Score {visit.score}</button>
          <button className="btn-secondary !min-h-[40px]" onClick={() => onAddNote(h)}>Add note</button>
          <VisitStatusButtons status={h.status} disabled={saving} onChange={(status) => onStatusChange(h, status)} />
        </div>
      </div>
      <VisitNoteForm householdId={h.id} />
      {open && (
        <ul className="mt-2 rounded bg-slate-100 p-2 text-xs">
          {visit.parts.map((p) => <li key={p.label}>{p.label}: <strong>+{p.points}</strong></li>)}
          <li className="mt-1 border-t border-slate-300 pt-1">Total score {visit.score} (orders visits inside this group)</li>
        </ul>
      )}
    </li>
  );
}

export function Planner() {
  const { households, weights, notes, saveHousehold, saveNote, today } = useAppData();
  const [savingHouseholdId, setSavingHouseholdId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [noteHousehold, setNoteHousehold] = useState<Household | null>(null);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const plan = useMemo(() => planVisits(households, today, weights), [households, weights, today]);
  const completedHouseholds = useMemo(
    () => households.filter((household) => household.status === 'Completed')
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '') || a.id.localeCompare(b.id)),
    [households],
  );
  const recentNotes = useMemo(() => [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8), [notes]);
  const exportPlan = () => {
    try {
      downloadPlannerExcel(plan, today);
      setExportMessage(`Downloaded Excel visit plan with ${plan.length} pending visit(s).`);
    } catch (exportError) {
      logger.error('Visit planner Excel export failed.', exportError);
      setExportMessage('Could not create the visit planner Excel file. Please try again.');
    }
  };

  const updateVisitStatus = async (household: Household, status: VisitStatus) => {
    if (household.status === status || savingHouseholdId) return;
    setSavingHouseholdId(household.id);
    setStatusError(null);
    try {
      await saveHousehold({
        id: household.id,
        village: household.village,
        memberCategory: household.memberCategory,
        visitType: household.visitType,
        dueDate: household.dueDate,
        priority: household.priority,
        status,
        completedAt: status === 'Completed' ? today : undefined,
      });
    } catch (error) {
      logger.error('Visit status update failed.', error);
      setStatusError('Could not update the visit status. Please try again.');
    } finally {
      setSavingHouseholdId(null);
    }
  };

  const resetNoteDialog = () => {
    setNoteHousehold(null);
    setNoteText('');
    setNoteError(null);
  };

  const closeNoteDialog = () => {
    if (!savingNote) resetNoteDialog();
  };

  const submitNote = async () => {
    if (!noteHousehold || savingNote) return;
    const text = noteText.trim();
    if (!text) {
      setNoteError('Enter a visit note before saving.');
      return;
    }
    setSavingNote(true);
    setNoteError(null);
    try {
      await saveNote(noteHousehold.id, text);
      resetNoteDialog();
    } catch (error) {
      logger.error('Visit note save failed.', error);
      setNoteError('Could not save the visit note. Please try again.');
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Daily Visit Planner"
        subtitle={`Plan for ${today}. Completed visits and notes are saved on this device.`}
        action={<button className="btn-secondary" onClick={exportPlan}>Download Excel</button>}
      />
      {exportMessage && <p className="mb-3 text-sm font-semibold text-brand-800" role="status" aria-live="polite">{exportMessage}</p>}
      {statusError && <ErrorBanner message={statusError} />}
      <details className="card mb-5">
        <summary className="cursor-pointer font-semibold text-brand-900">How priority is calculated (editable)</summary>
        <p className="my-3 text-sm text-slate-700">
          Visits fall into four fixed groups: 1) overdue high-risk, 2) high-priority due today, 3) other due today or overdue, 4) upcoming.
          Inside a group they are sorted by the score below, then by due date. Score = overdue points + priority points + due-today points.
        </p>
        <WeightsEditor />
      </details>

      {BUCKETS.map((b) => {
        const items = plan.filter((p) => p.bucket === b);
        const shown = b === 4 && !showAllUpcoming ? items.slice(0, UPCOMING_LIMIT) : items;
        return (
          <section key={b} className="card mb-4" aria-labelledby={`bucket-${b}`}>
            <h2 id={`bucket-${b}`} className="font-display text-lg font-bold text-brand-900">{b}. {BUCKET_LABELS[b]} <span className="text-sm font-normal text-slate-600">({items.length})</span></h2>
            {items.length === 0 ? <p className="mt-2 text-sm text-slate-600">Nothing in this group.</p> : (
              <ul className="divide-y divide-slate-200">
                {shown.map((v) => (
                  <VisitRow
                    key={v.household.id}
                    visit={v}
                    saving={savingHouseholdId !== null}
                    onStatusChange={(household, status) => void updateVisitStatus(household, status)}
                    onAddNote={setNoteHousehold}
                  />
                ))}
              </ul>
            )}
            {b === 4 && items.length > UPCOMING_LIMIT && (
              <button className="btn-secondary mt-2" onClick={() => setShowAllUpcoming(!showAllUpcoming)}>{showAllUpcoming ? 'Show fewer' : `Show all ${items.length}`}</button>
            )}
          </section>
        );
      })}

      <section className="card mb-4" aria-labelledby="completed-visits-h">
        <h2 id="completed-visits-h" className="font-display text-lg font-bold text-brand-900">
          Completed visits <span className="text-sm font-normal text-slate-600">({completedHouseholds.length})</span>
        </h2>
        {completedHouseholds.length === 0 ? <p className="mt-2 text-sm text-slate-600">No completed visits.</p> : (
          <ul className="divide-y divide-slate-200">
            {completedHouseholds.map((household) => (
              <li key={household.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <strong>{household.id}</strong> · {household.village} · {household.memberCategory}
                  <span className="block text-slate-700">{household.visitType} · due {household.dueDate}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={household.priority} />
                  <button className="btn-secondary !min-h-[40px]" onClick={() => setNoteHousehold(household)}>Add note</button>
                  <VisitStatusButtons
                    status={household.status}
                    disabled={savingHouseholdId !== null}
                    onChange={(status) => void updateVisitStatus(household, status)}
                  />
                  <VisitNoteForm householdId={household.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="notes-h">
        <h2 id="notes-h" className="font-display text-lg font-bold text-brand-900">Recent visit notes</h2>
        {recentNotes.length === 0 ? <EmptyState title="No notes yet" hint="Saved visit notes will appear here." /> : (
          <ul className="mt-2 divide-y divide-slate-200 text-sm">
            {recentNotes.map((n) => <li key={n.id} className="py-2"><strong>{n.householdId}</strong> · {new Date(n.createdAt).toLocaleString()}<br />{n.text}</li>)}
          </ul>
        )}
      </section>

      {noteHousehold && (
        <Modal title={`Add visit note for ${noteHousehold.id}`} onClose={closeNoteDialog}>
          <form onSubmit={(event) => { event.preventDefault(); void submitNote(); }}>
            <label htmlFor="visit-note" className="block text-sm font-semibold text-slate-800">Visit note</label>
            <textarea
              id="visit-note"
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
              rows={5}
              maxLength={2000}
              disabled={savingNote}
              autoFocus
              className="mt-2 w-full rounded-md border border-slate-400 p-3 text-sm"
              placeholder="Record observations, actions, or follow-up..."
            />
            <p className="mt-1 text-xs text-slate-600">{noteText.length}/2000 characters</p>
            {noteError && <ErrorBanner message={noteError} />}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-secondary" disabled={savingNote} onClick={closeNoteDialog}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={savingNote}>{savingNote ? 'Saving...' : 'Save note'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
