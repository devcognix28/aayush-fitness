import type { ReactNode } from "react";

/** Collapsible card row: summary always visible, edit form / actions revealed on click. */
export default function EditableItem({ summary, actions, children }: { summary: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <details className="card group p-0">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0 flex-1">{summary}</div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {children && <span className="text-xs font-semibold text-brand-orange group-open:hidden">Edit ▾</span>}
          {children && <span className="hidden text-xs font-semibold text-brand-grey group-open:inline">Close ▴</span>}
        </div>
      </summary>
      {children && <div className="border-t border-white/5 px-5 py-4">{children}</div>}
    </details>
  );
}
