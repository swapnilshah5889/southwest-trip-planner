import React from 'react';
import { getActivityCost, formatMoney } from '../utils/budget';
import { simulateDaySchedule } from '../utils/routeHelpers';

export default function DaySelector({
  days,
  activities,
  selectedDay,
  passType,
  departureTimes = {},
  weatherByDay = {},
  onSelectDay,
}) {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-3">
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Select a Day to Plan Routes & Activities
        </span>
        <span className="text-xs font-medium text-slate-500">
          ~{days.reduce((s, d) => s + (Number(d.driveMiles) || 0), 0).toLocaleString()} mi total loop
        </span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1.5">
        {days.map((d) => {
          const isSelected = d.day === selectedDay;
          const activeActs = activities
            .filter((a) => a.day === d.day && a.active)
            .sort((a, b) => (a.order || 0) - (b.order || 0));
          const dayCost = activeActs.reduce((s, a) => s + getActivityCost(a, passType), 0);
          const sim = simulateDaySchedule(d, activeActs, departureTimes[d.day] || d.defaultDeparture);
          const w = weatherByDay[d.day];
          const dotColor =
            sim.level === 'conflict'
              ? 'bg-rose-500 ring-2 ring-rose-200'
              : d.direction === 'outbound'
                ? 'bg-[#c85a32]'
                : d.direction === 'base'
                  ? 'bg-amber-500'
                  : 'bg-[#0f766e]';

          return (
            <button
              key={d.day}
              type="button"
              onClick={() => onSelectDay(d.day)}
              className={`shrink-0 text-left rounded-xl border px-3 py-2 w-44 transition ${
                isSelected
                  ? 'border-[#c85a32] bg-[#fff5f0] ring-1 ring-[#c85a32] shadow-sm'
                  : 'border-stone-200 bg-stone-50/70 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`text-[11px] font-extrabold ${isSelected ? 'text-[#9a3412]' : 'text-slate-600'}`}>
                  Day {d.day} · {d.shortDate}
                </span>
                <span className={`w-2 h-2 rounded-full ${dotColor}`} />
              </div>
              <div className="text-xs font-bold text-slate-900 truncate mt-0.5">{d.overnight || d.destination}</div>
              {w && (
                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600 mt-1">
                  <span>{w.icon} {w.high}°/{w.low}°F</span>
                  {w.precipMax >= 25 && (
                    <span className="text-sky-700 font-bold">💧{w.precipMax}%</span>
                  )}
                </div>
              )}
              <div className="flex items-center justify-between text-[10px] text-slate-500 mt-0.5">
                <span>{d.driveMiles} mi · {activeActs.length} stops</span>
                <span className={`font-bold ${dayCost > 0 ? 'text-slate-800' : 'text-emerald-700'}`}>
                  {dayCost > 0 ? formatMoney(dayCost) : 'Free'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
