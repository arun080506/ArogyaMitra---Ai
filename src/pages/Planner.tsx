import { useMemo, useState } from 'react';
import { BUCKET_LABELS, planVisits, type Bucket, type PlannedVisit } from '../core/priority';
import { groupNotesByHousehold, sortNotesNewestFirst } from '../core/notes';
import { EmptyState, ErrorBanner, PageHeader, PriorityBadge } from '../components/ui';
import { CompleteVisitForm, HouseholdVisitNotes, VisitNoteItem } from '../components/VisitNotes';
import { overdueText } from '../components/PlanFormatting';
import { WeightsEditor } from '../components/WeightsEditor';
import { useAppData } from '../state/AppContext';
import type { Household, VisitNote, VisitStatus } from '../types';
import { logger } from '../utils/logger';
import { downloadPlannerExcel } from '../utils/excelReport';

const BUCKETS: Bucket[] = [1, 2, 3, 4];
const UPCOMING_LIMIT = 15;

function VisitStatusButtons({
  status,
  disabled,
  completing = false,
  onChange,
}: {
  status: VisitStatus;
  disabled: boolean;
  completing?: boolean;
  onChange: (status: VisitStatus) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2" role="group" aria-label="Visit status">
      <button
        type="button"
        className={status === 'Completed' || completing ? 'btn-primary !min-h-[40px]' : 'btn-secondary !min-h-[40px]'}
        aria-pressed={status === 'Completed'}
        aria-expanded={status === 'Pending' ? completing : undefined}
        disabled={disabled || status === 'Completed'}
        onClick={() => onChange('Completed')}
      >
        Completed
      </button>
      <button
        type="button"
        className={status === 'Pending' && !completing ? 'btn-primary !min-h-[40px]' : 'btn-secondary !min-h-[40px]'}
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
  notes,
  saving,
  onComplete,
}: {
  visit: PlannedVisit;
  notes: VisitNote[];
  saving: boolean;
  onComplete: (household: Household, noteText: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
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
          <button type="button" className="text-xs font-semibold underline" aria-expanded={open} onClick={() => setOpen(!open)}>Score {visit.score}</button>
          <VisitStatusButtons
            status={h.status}
            disabled={saving}
            completing={completing}
            onChange={(status) => {
              if (status === 'Completed') setCompleting((prev) => !prev);
            }}
          />
        </div>
      </div>
      {completing && (
        <CompleteVisitForm
          householdId={h.id}
          disabled={saving}
          onComplete={async (noteText) => {
            await onComplete(h, noteText);
            setCompleting(false);
          }}
          onCancel={() => setCompleting(false)}
        />
      )}
      <HouseholdVisitNotes householdId={h.id} notes={notes} hideComposer={completing} />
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
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const plan = useMemo(() => planVisits(households, today, weights), [households, weights, today]);
  const completedHouseholds = useMemo(
    () => households.filter((household) => household.status === 'Completed')
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '') || a.id.localeCompare(b.id)),
    [households],
  );
  const notesByHousehold = useMemo(() => groupNotesByHousehold(notes), [notes]);
  const householdById = useMemo(() => new Map(households.map((h) => [h.id, h])), [households]);
  const recentNotes = useMemo(() => sortNotesNewestFirst(notes).slice(0, 8), [notes]);
  const exportPlan = () => {
    try {
      downloadPlannerExcel(plan, today);
      setExportMessage(`Downloaded Excel visit plan with ${plan.length} pending visit(s).`);
    } catch (exportError) {
      logger.error('Visit planner Excel export failed.', exportError);
      setExportMessage('Could not create the visit planner Excel file. Please try again.');
    }
  };

  const persistHouseholdStatus = async (household: Household, status: VisitStatus) => {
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
  };

  const completeVisit = async (household: Household, noteText: string) => {
    if (household.status === 'Completed' || savingHouseholdId) return;
    setSavingHouseholdId(household.id);
    setStatusError(null);
    try {
      const trimmed = noteText.trim();
      if (trimmed) {
        await saveNote(household.id, trimmed);
      }
      await persistHouseholdStatus(household, 'Completed');
    } catch (error) {
      logger.error('Visit completion failed.', error);
      throw error;
    } finally {
      setSavingHouseholdId(null);
    }
  };

  const updateVisitStatus = async (household: Household, status: VisitStatus) => {
    if (household.status === status || savingHouseholdId) return;
    setSavingHouseholdId(household.id);
    setStatusError(null);
    try {
      await persistHouseholdStatus(household, status);
    } catch (error) {
      logger.error('Visit status update failed.', error);
      setStatusError('Could not update the visit status. Please try again.');
    } finally {
      setSavingHouseholdId(null);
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
                    notes={notesByHousehold.get(v.household.id) ?? []}
                    saving={savingHouseholdId !== null}
                    onComplete={completeVisit}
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
              <li key={household.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong>{household.id}</strong> · {household.village} · {household.memberCategory}
                    <span className="block text-slate-700">
                      {household.visitType} · due {household.dueDate}
                      {household.completedAt && ` · completed ${household.completedAt}`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <PriorityBadge priority={household.priority} />
                    <VisitStatusButtons
                      status={household.status}
                      disabled={savingHouseholdId !== null}
                      onChange={(status) => void updateVisitStatus(household, status)}
                    />
                  </div>
                </div>
                <HouseholdVisitNotes householdId={household.id} notes={notesByHousehold.get(household.id) ?? []} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="notes-h">
        <h2 id="notes-h" className="font-display text-lg font-bold text-brand-900">Recent visit notes</h2>
        {recentNotes.length === 0 ? <EmptyState title="No notes yet" hint="Saved visit notes will appear here." /> : (
          <ul className="mt-2 space-y-2">
            {recentNotes.map((n) => {
              const household = householdById.get(n.householdId);
              const label = household ? `${n.householdId} · ${household.village}` : n.householdId;
              return (
                <li key={n.id}>
                  <VisitNoteItem note={n} householdLabel={label} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
