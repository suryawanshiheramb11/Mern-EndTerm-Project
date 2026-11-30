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

const Bar = ({ w = 'w-24' }) => <Skeleton className={`h-3.5 ${w}`} />;

/** Mirrors the data tables: same border, header strip, and px-4 py-2 rows. */
export function SkeletonTable({ cols = 5, rows = 6 }) {
  const widths = ['w-32', 'w-24', 'w-36', 'w-16', 'w-20', 'w-24'];
  return (
    <Busy className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex gap-4 bg-slate-50 px-4 py-2.5">
        {Array.from({ length: cols }, (_, c) => <Bar key={c} w={c === 0 ? 'w-16' : 'w-12'} />)}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="flex gap-4 px-4 py-3">
            {Array.from({ length: cols }, (_, c) => <div key={c} className="flex-1"><Bar w={widths[(r + c) % widths.length]} /></div>)}
          </div>
        ))}
      </div>
    </Busy>
  );
}

/** Mirrors the property card grid. */
export function SkeletonCards({ count = 6 }) {
  return (
    <Busy className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2"><Skeleton className="h-5 w-2/5" /><Skeleton className="h-5 w-12" /></div>
          <Skeleton className="mt-2 h-3.5 w-4/5" />
          <Skeleton className="mt-3 h-3 w-3/5" />
        </div>
      ))}
    </Busy>
  );
}

const Kpi = () => (
  <div className="card space-y-3 p-4">
    <Skeleton className="h-3 w-1/2" />
    <Skeleton className="h-8 w-2/3" />
    <Skeleton className="h-3 w-4/5" />
  </div>
);

/** Mirrors the dashboard: two rows of four KPI cards, then a row of three. */
export function SkeletonKpis() {
  return (
    <Busy className="space-y-6">
      {[4, 4].map((n, i) => <div key={i} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: n }, (_, k) => <Kpi key={k} />)}</div>)}
      <div className="space-y-3">
        <Skeleton className="h-5 w-28" />
        <div className="grid gap-4 sm:grid-cols-3">{Array.from({ length: 3 }, (_, k) => <Kpi key={k} />)}</div>
      </div>
    </Busy>
  );
}

/** Mirrors the notification list: bordered, divided rows with a badge, title, body and date. */
export function SkeletonRows({ rows = 5 }) {
  return (
    <Busy className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2 px-4 py-3">
          <div className="flex items-center gap-2"><Skeleton className="h-5 w-16" /><Skeleton className="h-4 w-1/3" /></div>
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </Busy>
  );
}

/** Mirrors a titled page of stacked cards (profile, resident, property, student home). */
export function SkeletonDetail({ cards = 3 }) {
  return (
    <Busy className="space-y-4">
      <Skeleton className="h-8 w-48" />
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
          <Skeleton className="h-4 w-28" />
          {[0, 1, 2].map((r) => <div key={r} className="flex justify-between gap-4"><Skeleton className="h-3.5 w-24" /><Skeleton className="h-3.5 w-32" /></div>)}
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
