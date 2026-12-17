export const defaultPaperSearch = Object.freeze({
  subject: "",
  author: "",
  topic: "",
  institution: "",
  month: "",
  sort: "citations_desc",
  page: 1,
});

export const paperFilterKeys = ["subject", "author", "topic", "institution", "month", "sort"];

export const isPaperMonth = (value) => /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);

export function readPaperSearch(search) {
  const params = new URLSearchParams(search);
  const institution = params
    .get("institution")
    ?.match(/^(?:https:\/\/openalex\.org\/)?(I[1-9]\d*)$/)?.[1];
  const month = params.get("month") ?? "";
  const page = params.get("page") ?? "1";
  return {
    ...defaultPaperSearch,
    ...Object.fromEntries(
      ["subject", "author", "topic"].map((key) => [
        key,
        (params.get(key) ?? "").trim().slice(0, 120),
      ]),
    ),
    institution: institution ? `https://openalex.org/${institution}` : "",
    month: isPaperMonth(month) ? month : "",
    sort: params.get("sort") === "citations_asc" ? "citations_asc" : "citations_desc",
    page: /^[1-9]\d*$/.test(page) && Number.isSafeInteger(Number(page) * 20) ? Number(page) : 1,
  };
}

// The same applied values drive the request, the URL and the visible filter summary.
export function paperSearchParams(query) {
  const params = new URLSearchParams();
  for (const key of paperFilterKeys) {
    const value = query[key].trim();
    if (value) params.set(key, key === "institution" ? value.split("/").at(-1) : value);
  }
  params.set("page", String(query.page));
  return params;
}

export function hasPaperSearchChanges(draft, applied) {
  return paperFilterKeys.some((key) => draft[key].trim() !== applied[key]);
}
