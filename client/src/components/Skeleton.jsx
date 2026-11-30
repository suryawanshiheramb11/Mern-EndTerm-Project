// YouTube-style loading placeholders: grey boxes with a moving shine (styles in index.css).
export const Skeleton = ({ className = '' }) => <div className={`skeleton ${className}`} aria-hidden="true" />;

const Busy = ({ children, className = '' }) => (
  <div role="status" aria-busy="true" aria-label="Loading" className={className}>{children}</div>
);

/** A stack of row-shaped blocks: tables, lists, tabs. */
export function SkeletonList({ rows = 5 }) {
  return (
    <Busy className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
          <Skeleton className="h-10 w-10 shrink-0 !rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="hidden h-6 w-16 sm:block" />
        </div>
      ))}
    </Busy>
  );
}

/** A whole page: heading, a row of stat cards, then list rows. Used while a page or route loads. */
export function SkeletonPage() {
  return (
    <Busy className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-7 w-2/3" />
          </div>
        ))}
      </div>
      <SkeletonList />
    </Busy>
  );
}

/** Full-screen version for the first load (route chunks, session check). */
export const SkeletonScreen = () => (
  <div className="min-h-screen bg-slate-50 p-4 md:p-8"><div className="mx-auto max-w-[1200px]"><SkeletonPage /></div></div>
);
