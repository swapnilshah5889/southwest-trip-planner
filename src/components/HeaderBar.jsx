import React from 'react';
import { Compass, Code2 } from 'lucide-react';
import { formatMoney } from '../utils/budget';

export default function HeaderBar({ meta, budget, onOpenJson }) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#c85a32] to-[#9a3412] text-white flex items-center justify-center shadow-sm shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 leading-tight">
              {meta.title}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Dec 24 – Jan 1 · {meta.totalDays} Days · {budget.paidHotelNights} Hotel Nights + {meta.freePhoenixNights} Free Nights in Phoenix
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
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
      </div>
    </header>
  );
}
