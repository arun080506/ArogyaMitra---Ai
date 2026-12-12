
import { useMemo, useState } from 'react';
import { DANGER_RULES } from '../core/dangerSigns';
import { searchProtocols } from '../core/retrieval';
import { PROTOCOL_SECTIONS } from '../data/protocols';
import { EmptyState, PageHeader } from '../components/ui';

export function Protocols() {
  const [query, setQuery] = useState('');
  const [selectedDocument, setSelectedDocument] = useState('All');

  const documents = useMemo(
    () => [...new Set(PROTOCOL_SECTIONS.map((s) => s.document))],
    [],
  );

  const results = useMemo(() => {
    const matches = query.trim()
      ? searchProtocols(query.trim(), PROTOCOL_SECTIONS).map((hit) => ({
          section: hit.section,
          score: hit.score,
          matchedTerms: hit.matchedTerms,
        }))
      : PROTOCOL_SECTIONS.map((section) => ({
          section,
          score: 0,
          matchedTerms: [] as string[],
        }));

    return matches.filter(
      (item) =>
        selectedDocument === 'All' ||
        item.section.document === selectedDocument,
    );
  }, [query, selectedDocument]);

  const isSearching = query.trim().length > 0;

  return (
    <>
      <PageHeader
        title="Protocol Library"
        subtitle="Search and access locally stored healthcare reference sections."
      />

      {/* Verification notice */}
      <div
        className="mb-4 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900"
        role="note"
      >
        <strong>Demonstration dataset – not clinical guidance.</strong>
        <p className="mt-1">
          The currently installed protocol sections have not been verified
          against official healthcare documents. Always follow approved
          government guidelines and consult qualified healthcare personnel.
        </p>
      </div>

      {/* Search */}
      <section className="card">
        <label htmlFor="protocol-search">
          <span className="label">Search healthcare protocols</span>
          <input
            id="protocol-search"
            className="field"
            type="search"
            placeholder="Search ORS, pregnancy, newborn, breastfeeding..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="flex-1">
            <span className="label">Filter by category</span>
            <select
              className="field"
              value={selectedDocument}
              onChange={(e) => setSelectedDocument(e.target.value)}
            >
              <option value="All">All categories</option>
              {documents.map((doc) => (
                <option key={doc} value={doc}>
                  {doc}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100"
            onClick={() => {
              setQuery('');
              setSelectedDocument('All');
            }}
          >
            Reset filters
          </button>
        </div>
      </section>

      {/* Results */}
      <div className="mb-3 mt-4 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-brand-900">
          {isSearching ? 'Search results' : 'Available protocols'}
        </h2>
        <span className="text-sm text-slate-600">
          {results.length} section(s)
        </span>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="No matching protocols found"
          hint="Try a different keyword or select another category."
        />
      ) : (
        <div className="space-y-3">
          {results.map(({ section, score, matchedTerms }) => (
            <article key={section.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {section.document}
                  </p>
                  <h3 className="mt-1 font-display text-base font-bold text-brand-900">
                    {section.title}
                  </h3>
                </div>

                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
                  Demo · Unverified
                </span>
              </div>

              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
                {section.body.map((item, index) => (
                  <li key={`${section.id}-${index}`}>{item}</li>
                ))}
              </ul>

              {isSearching && matchedTerms.length > 0 && (
                <div className="mt-3 border-t border-slate-200 pt-2">
                  <p className="text-xs text-slate-500">
                    Relevance score: {score}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Matched keywords: {matchedTerms.join(', ')}
                  </p>
                </div>
              )}

              <p className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-500">
                Source: {section.document}
              </p>
            </article>
          ))}
        </div>
      )}

      {/* Danger-sign engine transparency */}
      <section className="card mt-5">
        <h2 className="font-display text-lg font-bold text-brand-900">
          Danger-sign detection rules
        </h2>

        <p className="mt-2 text-sm text-slate-600">
          These are demonstration keyword-matching rules, not a clinically
          validated diagnostic system. They may miss symptoms or match
          incorrectly, including when symptoms are negated.
        </p>

        <div className="mt-3 space-y-2">
          {DANGER_RULES.map((rule) => (
            <div
              key={rule.id}
              className="rounded-md border border-slate-200 p-3"
            >
              <p className="text-sm font-semibold text-slate-800">
                {rule.label}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Rule ID: {rule.id}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Matching groups: {rule.groups.length}
              </p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
