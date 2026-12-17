import PropTypes from "prop-types";
import { listedPaper } from "./propTypes.js";
import { useEffect, useState } from "react";
import PaperDetails from "./PaperDetails.jsx";
import PaperSaveButton from "./PaperSaveButton.jsx";
import { useReader } from "./ReaderContext.js";
import { savedPaperRequest } from "./savedPaperRequest.js";
import { publicationLink } from "./publicationLink.js";
import "./PaperList.css";

const dateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const numberFormat = new Intl.NumberFormat("en");

// Returns a valid Date, or null when the record has no usable date.
function parseDate(value) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

export default function PaperList({ papers, start, showPublicationLinks = false }) {
  const { user, sessionExpired } = useReader();
  const userId = user?.id;
  const [selectedPaper, setSelectedPaper] = useState(null);
  const [savedState, setSavedState] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const ids = papers.map(({ openAlexId }) => openAlexId.split("/").at(-1)).join(",");
  const statusKey = `${userId}:${ids}:${attempt}`;

  useEffect(() => {
    if (!userId || !ids) return;
    const controller = new AbortController();
    savedPaperRequest(`/status?${new URLSearchParams({ ids })}`, { signal: controller.signal })
      .then(({ savedIds }) => {
        if (!controller.signal.aborted)
          setSavedState({ key: statusKey, savedIds: new Set(savedIds) });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setSavedState({ key: statusKey, error: error.message });
        if (error.status === 401) sessionExpired();
      });
    return () => controller.abort();
  }, [userId, ids, statusKey, sessionExpired]);

  const current = savedState?.key === statusKey ? savedState : null;
  function markSaved(openAlexId, owner) {
    if (owner !== userId) return;
    setSavedState((previous) =>
      previous?.key === statusKey && previous.savedIds
        ? {
            ...previous,
            savedIds: new Set([...previous.savedIds, openAlexId]),
          }
        : previous,
    );
  }

  return (
    <>
      {user && current?.error && (
        <p role="alert">
          Could not check saved papers. {current.error}{" "}
          <button type="button" onClick={() => setAttempt((value) => value + 1)}>
            Retry saved status
          </button>
        </p>
      )}
      <ol className="paper-list" start={start}>
        {papers.map((paper) => {
          const authorList = paper.authors ?? [];
          const authors = authorList
            .slice(0, 3)
            .map((author) => author?.name)
            .filter(Boolean);
          const institutions = (paper.institutions ?? [])
            .map((institution) => institution?.name)
            .filter(Boolean);
          const date = parseDate(paper.publicationDate);
          const publication = showPublicationLinks ? publicationLink(paper) : null;

          return (
            <li key={paper.openAlexId}>
              <article>
                <h3>
                  <button
                    className="paper-title-button"
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setSelectedPaper(paper)}
                  >
                    {paper.title}
                  </button>
                </h3>
                {authors.length > 0 && (
                  <p>
                    {authors.join(", ")}
                    {authorList.length > 3 && ", et al."}
                  </p>
                )}
                {institutions.length > 0 && <p>{institutions.join(" · ")}</p>}
                <p className="paper-metadata">
                  {date ? (
                    <time dateTime={date.toISOString().slice(0, 10)}>
                      {dateFormat.format(date)}
                    </time>
                  ) : (
                    <span>Date not recorded</span>
                  )}
                  <span>
                    {numberFormat.format(paper.citedByCount ?? 0)}{" "}
                    {paper.citedByCount === 1 ? "citation" : "citations"}
                  </span>
                  {showPublicationLinks &&
                    (publication ? (
                      <a
                        href={publication.href}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${publication.label}: ${paper.title} (opens in a new tab)`}
                      >
                        {publication.label}
                      </a>
                    ) : (
                      <span>Publication link unavailable</span>
                    ))}
                  <PaperSaveButton
                    key={userId ?? "guest"}
                    paper={paper}
                    saved={Boolean(user && current?.savedIds?.has(paper.openAlexId))}
                    loading={Boolean(user && !current)}
                    unavailable={Boolean(user && current?.error)}
                    onSaved={markSaved}
                  />
                </p>
              </article>
            </li>
          );
        })}
      </ol>
      {selectedPaper && (
        <PaperDetails
          key={selectedPaper.openAlexId}
          selectedPaper={selectedPaper}
          onClose={() => setSelectedPaper(null)}
          onSavedChange={() => setAttempt((value) => value + 1)}
        />
      )}
    </>
  );
}

PaperList.propTypes = {
  papers: PropTypes.arrayOf(listedPaper.isRequired).isRequired,
  start: PropTypes.number.isRequired,
  showPublicationLinks: PropTypes.bool,
};
