import { useEffect, useState } from "react";
import PaperList from "./PaperList.jsx";
import UniversityFilter from "./UniversityFilter.jsx";
import {
  defaultPaperSearch,
  hasPaperSearchChanges,
  isPaperMonth,
  paperSearchParams,
  readPaperSearch,
} from "./paperSearchState.js";
import "./PaperIndex.css";

async function fetchJson(path, signal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`Request failed (HTTP ${response.status}).`);
  return response.json();
}

export default function PaperIndex() {
  const [query, setQuery] = useState(() => readPaperSearch(window.location.search));
  const [search, setSearch] = useState(query);
  const [result, setResult] = useState(null);
  const [universities, setUniversities] = useState([]);
  const [universityError, setUniversityError] = useState(false);
  const [monthError, setMonthError] = useState("");

  useEffect(() => {
    function restoreSearch() {
      const restored = readPaperSearch(window.location.search);
      setQuery(restored);
      setSearch(restored);
    }
    window.addEventListener("popstate", restoreSearch);
    return () => window.removeEventListener("popstate", restoreSearch);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchJson("/api/papers/institutions", controller.signal)
      .then(({ institutions }) => setUniversities(institutions))
      .catch(() => {
        if (!controller.signal.aborted) setUniversityError(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = paperSearchParams(query);

    fetchJson(`/api/papers?${params}`, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ query, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ query, error: true });
      });
    return () => controller.abort();
  }, [query]);

  const current = result?.query === query ? result : null;
  const data = current?.data;
  const loading = current === null;
  const dirty = hasPaperSearchChanges(search, query);
  const selectedUniversity = universities.find((item) => item.id === query.institution);
  const appliedFilters = [
    ["subject", "Paper title", query.subject],
    ["author", "Author", query.author],
    ["topic", "Research topic", query.topic],
    ["institution", "University", selectedUniversity?.name ?? query.institution.split("/").at(-1)],
    ["month", "Publication month", query.month],
  ].filter(([key]) => query[key]);

  function applyQuery(next, keepDraft = false) {
    const url = `${window.location.pathname}?${paperSearchParams(next)}`;
    if (url !== `${window.location.pathname}${window.location.search}`)
      window.history.pushState(null, "", url);
    setQuery(next);
    if (!keepDraft) setSearch(next);
  }

  function changeFilter(event) {
    const { name, value } = event.target;
    if (name === "month") setMonthError("");
    setSearch((previous) => ({ ...previous, [name]: value }));
  }

  function changePage(offset) {
    applyQuery({ ...query, page: query.page + offset });
  }

  function submitSearch(event) {
    event.preventDefault();
    const month = search.month.trim();
    // Browsers without a native month picker accept free text; reject it visibly
    // instead of silently dropping it from the search.
    if (month && !isPaperMonth(month)) {
      setMonthError("Enter the publication month as YYYY-MM, for example 2026-04.");
      document.getElementById("paper-month")?.focus();
      return;
    }
    setMonthError("");
    applyQuery(readPaperSearch(paperSearchParams({ ...search, page: 1 })));
  }

  function resetFilters() {
    setMonthError("");
    applyQuery({ ...defaultPaperSearch });
  }

  function removeFilter(key) {
    if (key === "month") setMonthError("");
    applyQuery({ ...query, [key]: defaultPaperSearch[key], page: 1 }, true);
    setSearch((previous) => ({ ...previous, [key]: defaultPaperSearch[key] }));
  }

  return (
    <section className="research-index" id="papers" aria-labelledby="papers-heading">
      <div className="index-heading">
        <h1 id="papers-heading">Research index</h1>
        <p>
          Data from <a href="https://openalex.org/">OpenAlex</a>
        </p>
      </div>
      <form
        className="paper-search"
        onSubmit={submitSearch}
        role="search"
        aria-label="Search papers"
      >
        <div className="paper-search-fields">
          <label>
            Paper title
            <input
              type="search"
              name="subject"
              maxLength={120}
              placeholder="e.g. large language models"
              value={search.subject}
              onChange={(event) =>
                setSearch((previous) => ({ ...previous, subject: event.target.value }))
              }
              aria-describedby="paper-search-hint"
            />
          </label>
          <label>
            Author
            <input
              type="search"
              name="author"
              maxLength={120}
              placeholder="e.g. Wayne Xin Zhao"
              value={search.author}
              onChange={(event) =>
                setSearch((previous) => ({ ...previous, author: event.target.value }))
              }
              aria-describedby="paper-search-hint"
            />
          </label>
          <label>
            Research topic
            <input
              type="search"
              name="topic"
              maxLength={120}
              placeholder="e.g. natural language processing"
              value={search.topic}
              onChange={(event) =>
                setSearch((previous) => ({ ...previous, topic: event.target.value }))
              }
              aria-describedby="paper-search-hint"
            />
          </label>
        </div>
        <p id="paper-search-hint">
          Paper title searches title text; Research topic searches topic names. All filled fields
          must match. Select Search to apply your changes.
        </p>
        <fieldset className="paper-filters">
          <legend>Filter papers</legend>
          <UniversityFilter
            universities={universities}
            value={search.institution}
            failed={universityError}
            onChange={(institution) => setSearch((previous) => ({ ...previous, institution }))}
          />
          <label>
            Publication month
            <input
              id="paper-month"
              type="month"
              name="month"
              value={search.month}
              onChange={changeFilter}
              placeholder="YYYY-MM"
              aria-invalid={monthError ? true : undefined}
              aria-describedby={monthError ? "paper-month-error" : undefined}
            />
          </label>
          <label>
            Sort by citations
            <select name="sort" value={search.sort} onChange={changeFilter}>
              <option value="citations_desc">Most cited</option>
              <option value="citations_asc">Least cited</option>
            </select>
          </label>
        </fieldset>
        <div className="paper-search-actions">
          <button type="submit">Search</button>
          <button type="button" onClick={resetFilters}>
            Clear all
          </button>
        </div>
        {monthError && (
          <p id="paper-month-error" role="alert">
            {monthError}
          </p>
        )}
        {dirty && <p role="status">Changes not applied. Select Search to update results.</p>}
      </form>

      <section className="applied-paper-filters" aria-label="Applied search conditions">
        <h2>Applied search</h2>
        {appliedFilters.length ? (
          <ul>
            {appliedFilters.map(([key, label, value]) => (
              <li key={key}>
                <span>
                  {label}: {value}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${label.toLowerCase()} filter`}
                  onClick={() => removeFilter(key)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>All papers in the index.</p>
        )}
        <p>Order: {query.sort === "citations_asc" ? "Least cited first" : "Most cited first"}.</p>
      </section>

      <section aria-label="Paper results" aria-busy={loading}>
        {loading && <p role="status">Loading papers…</p>}
        {current?.error && (
          <p role="alert">
            Could not load papers.{" "}
            <button type="button" onClick={() => setQuery({ ...query })}>
              Retry
            </button>
          </p>
        )}
        {data?.papers.length === 0 && <p role="status">No papers match these filters.</p>}
        {data?.papers.length > 0 && (
          <PaperList papers={data.papers} start={(data.page - 1) * data.pageSize + 1} />
        )}
      </section>

      <nav className="paper-pagination" aria-label="Paper pages">
        <button
          type="button"
          onClick={() => changePage(-1)}
          disabled={loading || dirty || query.page === 1}
        >
          Previous
        </button>
        <span aria-live="polite">Page {query.page}</span>
        <button type="button" onClick={() => changePage(1)} disabled={dirty || !data?.hasNext}>
          Next
        </button>
      </nav>
    </section>
  );
}

PaperIndex.propTypes = {};
