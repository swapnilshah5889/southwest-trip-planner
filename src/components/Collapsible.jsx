import React, { useEffect, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

const isMobileViewport = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches;

/**
 * A section with a clickable header that expands / collapses its body.
 * - `defaultOpenMobile` overrides `defaultOpen` on phones (< 768px) so heavy sections can start closed.
 * - `summary` is shown beside the title only while collapsed.
 * - `actions` render to the right of the header and are NOT part of the toggle button.
 * The body stays mounted (just hidden) so child state, like a selected hour, survives.
 */
export default function Collapsible({
  id,
  title,
  icon = null,
  summary = null,
  actions = null,
  hint = null,
  defaultOpen = true,
  defaultOpenMobile,
  className = '',
  headerClassName = '',
  titleClassName = 'text-xs font-extrabold uppercase tracking-wider text-slate-600',
  bodyClassName = '',
  children,
}) {
  const [open, setOpen] = useState(() =>
    defaultOpenMobile !== undefined && isMobileViewport() ? defaultOpenMobile : defaultOpen
  );
  const bodyId = useId();

  // Lets the jump bar open a collapsed section before scrolling to it.
  useEffect(() => {
    if (!id) return undefined;
    const onOpen = (e) => { if (e.detail === id) setOpen(true); };
    window.addEventListener('trip:open-section', onOpen);
    return () => window.removeEventListener('trip:open-section', onOpen);
  }, [id]);

  return (
    <div id={id} className={`${className} ${id ? 'scroll-mt-44' : ''}`}>
      <div className={`flex items-center justify-between gap-2 ${headerClassName}`}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left py-1 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c85a32]/50"
        >
          {icon}
          <span className={`${titleClassName} min-w-0`}>{title}</span>
          {hint && <span className="text-xs text-slate-500 hidden sm:inline">{hint}</span>}
          {!open && summary && <span className="text-[11px] font-semibold text-slate-500 truncate">{summary}</span>}
          <ChevronDown
            className={`ml-auto w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
        {actions}
      </div>
      <div id={bodyId} className={open ? bodyClassName : 'hidden'}>
        {children}
      </div>
    </div>
  );
}
