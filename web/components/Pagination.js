"use client";

export default function Pagination({ page, pages, total, limit, onPage }) {
  if (!total || pages <= 1) return null;
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="mt-5 flex flex-col gap-3 border-t border-stone-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-center text-sm text-stone-600 sm:text-left tabular-nums">
        Showing <span className="font-semibold text-stone-900">{start.toLocaleString("en-IN")}</span>–
        <span className="font-semibold text-stone-900">{end.toLocaleString("en-IN")}</span> of{" "}
        <span className="font-semibold text-stone-900">{total.toLocaleString("en-IN")}</span>
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          className="btn-ghost !px-2.5 !py-1 text-xs"
          disabled={page <= 1}
          onClick={() => onPage(1)}
        >
          First
        </button>
        <button
          type="button"
          className="btn-ghost !px-2.5 !py-1 text-xs"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </button>
        <span className="px-2 text-sm font-semibold tabular-nums text-stone-700">
          Page {page} of {pages}
        </span>
        <button
          type="button"
          className="btn-ghost !px-2.5 !py-1 text-xs"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
        <button
          type="button"
          className="btn-ghost !px-2.5 !py-1 text-xs"
          disabled={page >= pages}
          onClick={() => onPage(pages)}
        >
          Last
        </button>
      </div>
    </div>
  );
}
