import React, { useEffect, useRef } from 'react';
import { Compass, Code2 } from 'lucide-react';
import { formatMoney } from '../utils/budget';

const JUMPS = [
  ['sec-map', 'Map'],
  ['sec-plan', 'Today'],
  ['sec-stops', 'Stops'],
  ['sec-events', 'Events'],
  ['sec-adv', 'Things to do'],
];

function jumpTo(id) {
  window.dispatchEvent(new CustomEvent('trip:open-section', { detail: id }));
  setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
}

const DOT = { outbound: 'bg-[#c85a32]', base: 'bg-amber-500', return: 'bg-[#0f766e]' };

export default function HeaderBar({ meta, budget, onOpenJson, days = [], selectedDay, onSelectDay, weatherByDay = {} }) {
  const stripRef = useRef(null);

  // Keep the selected day pill in view on the phone day switcher.
  useEffect(() => {
    const el = stripRef.current?.querySelector('[aria-current="true"]');
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedDay]);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 md:py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-gradient-to-br from-[#c85a32] to-[#9a3412] text-white flex items-center justify-center shadow-sm shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 leading-tight truncate">
              {meta.title}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              {meta.dateRangeLabel || 'Dec 24 – Jan 2'} · {meta.totalDays} Days
              <span className="hidden md:inline">
                {' '}· {budget.paidHotelNights} Hotel Nights + {meta.freePhoenixNights} Free Nights in Phoenix
              </span>
            </p>
          </div>
        </div>

        {/* Money split + JSON: desktop / tablet only */}
        <div className="hidden md:flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Trip</div>
            <div className="text-sm sm:text-base font-extrabold text-slate-900">{formatMoney(budget.grandTotal)}</div>
          </div>
          <div className="bg-[#fff5f0] border border-[#f5c7b4] rounded-xl px-3 py-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9a3412]">Per Share (÷3)</div>
            <div className="text-sm sm:text-base font-extrabold text-[#c85a32]">{formatMoney(budget.perShare, 2)}</div>
          </div>
          <button
            type="button"
            onClick={onOpenJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-xs font-bold text-slate-700 transition"
          >
            <Code2 className="w-4 h-4 text-[#c85a32]" />
            JSON Data
          </button>
        </div>

        {/* Day switcher: phones only */}
        <nav
          ref={stripRef}
          aria-label="Trip days"
          className="md:hidden -mx-4 px-4 flex gap-1.5 overflow-x-auto pb-0.5 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {days.map((d) => {
            const isSel = d.day === selectedDay;
            const w = weatherByDay[d.day];
            return (
              <button
                key={d.day}
                type="button"
                aria-current={isSel ? 'true' : undefined}
                onClick={() => onSelectDay?.(d.day)}
                className={`snap-center shrink-0 w-[58px] rounded-xl border px-1 py-1.5 text-center transition ${
                  isSel
                    ? 'border-[#c85a32] bg-[#c85a32] text-white shadow-sm'
                    : 'border-stone-200 bg-stone-50 text-slate-700'
                }`}
              >
                <div className={`text-[9px] font-bold uppercase tracking-wide ${isSel ? 'text-white/80' : 'text-slate-500'}`}>
                  Day {d.day}
                </div>
                <div className="text-xs font-extrabold leading-tight">{d.shortDate}</div>
                <div className="text-[10px] leading-tight mt-0.5 h-3.5 flex items-center justify-center gap-0.5">
                  {w ? (
                    <>
                      <span>{w.icon}</span>
                      <span className="font-bold">{w.high}°</span>
                    </>
                  ) : (
                    <span className={`w-1.5 h-1.5 rounded-full ${DOT[d.direction] || 'bg-stone-300'} ${isSel ? 'bg-white' : ''}`} />
                  )}
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Jump bar: one tap to any section, opening it if it is collapsed */}
      <nav aria-label="Jump to section" className="border-t border-stone-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">Jump to</span>
          {JUMPS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => jumpTo(id)}
              className="shrink-0 px-3 py-1 rounded-full text-[11px] font-bold border border-stone-200 bg-stone-50 text-slate-700 hover:bg-[#fff5f0] hover:border-[#f5c7b4] hover:text-[#9a3412] transition"
            >
              {label}
            </button>
          ))}
        </div>
      </nav>
    </header>
  );
}
