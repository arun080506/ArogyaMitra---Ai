import { useMemo, useState } from 'react';
import { DANGER_RULES } from '../core/dangerSigns';
import { searchProtocols } from '../core/retrieval';
import { PROTOCOL_SECTIONS, SSBSK_DOCUMENT, SSBSK_REVIEW_STATUS } from '../data/protocols';
import { EmptyState, PageHeader } from '../components/ui';

export function Protocols() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = useMemo(
    () => [...new Set(PROTOCOL_SECTIONS.map((section) => section.category ?? 'Other'))],
    [],
  );

  const results = useMemo(() => {
    const matches = query.trim()
      ? searchProtocols(query.trim(), PROTOCOL_SECTIONS)
      : PROTOCOL_SECTIONS.map((section) => ({
          section,
          score: 0,
          matchedTerms: [] as string[],
        }));

    return matches.filter(
      (item) =>
        selectedCategory === 'All' ||
        (item.section.category ?? 'Other') === selectedCategory,
    );
  }, [query, selectedCategory]);

  const isSearching = query.trim().length > 0;

  return (
    <>
      <PageHeader
        title="Protocol Library"
        subtitle="Offline search across source-linked SSBSK 2026 maternal, newborn and child-health guidance."
      />

      <div
        className="mb-4 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900"
        role="note"
      >
        <strong>Government-guideline-derived reference · clinical validation pending.</strong>
        <p className="mt-1">
          Summaries are paraphrased from {SSBSK_DOCUMENT}. They include printed page
          references for checking the original document. This library is not a
          substitute for the complete guideline, clinical training, local protocols
          or assessment by a qualified health professional.
        </p>
        <p className="mt-1 text-xs">{SSBSK_REVIEW_STATUS}</p>
      </div>

      <section className="card">
        <label htmlFor="protocol-search">
          <span className="label">Search protocols</span>
          <input
            id="protocol-search"
            className="field"
            type="search"
            placeholder="Search newborn, danger signs, breastfeeding, KMC, ASHA visits..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <label className="min-w-0 flex-1">
            <span className="label">Filter by category</span>
            <select
              className="field"
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
            >
              <option value="All">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
            }}
          >
            Reset filters
          </button>
        </div>
      </section>

      <div className="mb-3 mt-4 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-brand-900">
          {isSearching ? 'Search results' : 'Available reference sections'}
        </h2>
        <span className="text-sm text-slate-600">{results.length} section(s)</span>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="No matching protocols found"
          hint="Try another keyword or select All categories."
        />
      ) : (
        <div className="space-y-3">
          {results.map(({ section, score, matchedTerms }) => (
            <article key={section.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {section.category}
                  </p>
                  <h3 className="mt-1 font-display text-base font-bold text-brand-900">
                    {section.title}
                  </h3>
                </div>
                <span className="max-w-full rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
                  Clinical validation pending
                </span>
              </div>

              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
                {section.body.map((item, index) => (
                  <li key={`${section.id}-${index}`}>{item}</li>
                ))}
              </ul>

              {isSearching && matchedTerms.length > 0 && (
                <div className="mt-3 border-t border-slate-200 pt-2">
                  <p className="text-xs text-slate-500">Relevance score: {score}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Matched keywords: {matchedTerms.join(', ')}
                  </p>
                </div>
              )}

              <div className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-500">
                <p><strong>Source:</strong> {section.document}</p>
                {section.sourceSection && <p><strong>Reference:</strong> {section.sourceSection}</p>}
                {section.sourcePages && <p><strong>Printed page(s):</strong> {section.sourcePages}</p>}
                {section.sourceOrganization && <p>{section.sourceOrganization} · {section.sourceYear}</p>}
              </div>
            </article>
          ))}
        </div>
      )}

      <section className="card mt-5">
        <h2 className="font-display text-lg font-bold text-brand-900">
          Danger-sign detection rules
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          {DANGER_RULES.length} keyword rules are derived from the maternal, newborn
          and young-child danger-sign tables in SSBSK 2026. They are not a diagnostic
          classifier and may miss context, negation or language variations. A negative
          match does not mean a person is safe. Follow the guideline and seek qualified
          clinical assessment when a danger sign is suspected.
        </p>
        <div className="mt-3 space-y-2">
          {DANGER_RULES.map((rule) => (
            <div key={rule.id} className="rounded-md border border-slate-200 p-3">
              <p className="text-sm font-semibold text-slate-800">{rule.label}</p>
              <p className="mt-1 text-xs text-slate-500">Rule ID: {rule.id}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
