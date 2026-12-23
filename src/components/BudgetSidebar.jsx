import React from 'react';
import Collapsible from './Collapsible';
import { Calculator, Copy, Ticket } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { formatMoney } from '../utils/budget';

const COLORS = ['#1e293b', '#0f766e', '#c85a32', '#f59e0b', '#94a3b8'];

export default function BudgetSidebar({ budget, settings, onUpdateSettings, onCopySplit }) {
  const chartData = [
    { name: 'Hotels', value: Math.round(budget.lodgingTotal) },
    { name: 'Food', value: Math.round(budget.foodTotal) },
    { name: 'Activities & Pass', value: Math.round(budget.activitiesCost + budget.passCost) },
    { name: 'Fuel', value: Math.round(budget.fuelTotal) },
    { name: 'Misc', value: Math.round(budget.miscTotal) },
  ];

  return (
    <Collapsible
      className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 sm:p-5"
      title="Budget & 3-Way Split"
      titleClassName="text-sm font-bold text-slate-900"
      icon={<Calculator className="w-4 h-4 text-[#c85a32] shrink-0" />}
      summary={`${formatMoney(budget.perShare, 2)} each`}
      bodyClassName="space-y-4 mt-3"
      actions={
        <button
          type="button"
          onClick={onCopySplit}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-slate-700 transition"
        >
          <Copy className="w-3.5 h-3.5" /> Copy Split
        </button>
      }
    >

      {/* Equal 3-Way Split Highlight */}
      <div className="rounded-xl bg-gradient-to-br from-slate-900 to-slate-800 text-white p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-medium text-slate-300">Per Share (÷ 3)</span>
          <span className="text-[11px] bg-white/10 text-emerald-300 px-2 py-0.5 rounded-full font-semibold">
            Equal 3-Way Split
          </span>
        </div>
        <div className="text-3xl font-extrabold tracking-tight mt-1">{formatMoney(budget.perShare, 2)}</div>
        <div className="mt-3 pt-3 border-t border-white/15 grid grid-cols-3 gap-2 text-center">
          {['Share 1', 'Share 2', 'Share 3'].map((lbl) => (
            <div key={lbl} className="bg-white/5 rounded-lg py-1.5 px-1">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">{lbl}</div>
              <div className="text-xs font-bold text-white mt-0.5">{formatMoney(budget.perShare, 2)}</div>
            </div>
          ))}
        </div>
      </div>

      <Collapsible
        title="Pass & cost settings"
        defaultOpen={false}
        summary={settings.passType === 'none' ? 'No pass' : 'Pass on'}
        bodyClassName="space-y-4 mt-2"
      >
      {/* National Parks Pass */}
      <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
            <Ticket className="w-3.5 h-3.5 text-amber-700" /> National Parks Pass
          </span>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
            {settings.passType === 'none'
              ? 'Pay-per-park'
              : budget.passSavings >= 0
                ? `Saves ${formatMoney(budget.passSavings)}!`
                : `+${formatMoney(Math.abs(budget.passSavings))}`}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1 bg-white/80 p-1 rounded-lg border border-amber-200/60 text-[11px] font-semibold">
          {[
            { id: 'none', label: 'No Pass' },
            { id: 'us', label: 'US Res ($80)' },
            { id: 'nonres', label: 'Non-Res ($250)' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onUpdateSettings({ passType: p.id })}
              className={`py-1.5 rounded-md transition ${
                settings.passType === p.id ? 'bg-[#c85a32] text-white shadow-sm' : 'text-slate-600 hover:bg-amber-100/50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Editable Shared Cost Sliders */}
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-700">Hotels ({budget.paidHotelNights} paid nights)</span>
            <span className="text-slate-900">
              {budget.bookedNights > 0 ? `${formatMoney(budget.bookedLodging, 2)} booked + ` : ''}
              {formatMoney(settings.lodgingRate)}/nt{budget.bookedNights > 0 ? ` × ${budget.unbookedNights}` : ''} · <strong>{formatMoney(budget.lodgingTotal, 2)}</strong>
            </span>
          </div>
          <input
            type="range"
            min="80"
            max="400"
            step="10"
            value={settings.lodgingRate}
            onChange={(e) => onUpdateSettings({ lodgingRate: Number(e.target.value) })}
            className="w-full accent-[#c85a32] cursor-pointer"
          />
          <div className="text-[11px] text-emerald-700 font-medium">
            5 nights in Phoenix at friend's place ($0)
            {budget.bookedNights > 0 && ` · slider applies to the ${budget.unbookedNights} unbooked night${budget.unbookedNights === 1 ? '' : 's'}`}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-700">Food & Groceries (9 days)</span>
            <span className="text-slate-900">{formatMoney(settings.foodRate)}/day · <strong>{formatMoney(budget.foodTotal)}</strong></span>
          </div>
          <input
            type="range"
            min="50"
            max="300"
            step="10"
            value={settings.foodRate}
            onChange={(e) => onUpdateSettings({ foodRate: Number(e.target.value) })}
            className="w-full accent-[#c85a32] cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-700">MPG</span>
              <span className="text-slate-900">{settings.mpg}</span>
            </div>
            <input
              type="range"
              min="15"
              max="45"
              step="1"
              value={settings.mpg}
              onChange={(e) => onUpdateSettings({ mpg: Number(e.target.value) })}
              className="w-full accent-[#c85a32] cursor-pointer"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-700">Gas $/gal</span>
              <span className="text-slate-900">${settings.gasPrice.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="2.5"
              max="4.75"
              step="0.05"
              value={settings.gasPrice}
              onChange={(e) => onUpdateSettings({ gasPrice: Number(e.target.value) })}
              className="w-full accent-[#c85a32] cursor-pointer"
            />
          </div>
        </div>
        <div className="flex justify-between text-[11px] text-slate-500 bg-stone-50 px-2.5 py-1.5 rounded-lg">
          <span>Est. Fuel ({budget.totalMiles.toLocaleString()} mi)</span>
          <strong className="text-slate-800">{formatMoney(budget.fuelTotal)}</strong>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-700">Misc / Sleds / Parking</span>
            <strong className="text-slate-900">{formatMoney(budget.miscTotal)}</strong>
          </div>
          <input
            type="range"
            min="0"
            max="300"
            step="10"
            value={settings.miscCost}
            onChange={(e) => onUpdateSettings({ miscCost: Number(e.target.value) })}
            className="w-full accent-[#c85a32] cursor-pointer"
          />
        </div>
      </div>

      </Collapsible>

      {/* Recharts Cost Breakdown */}
      <Collapsible className="pt-2 border-t border-stone-100" title="Cost Breakdown" defaultOpen={false} bodyClassName="mt-1">
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={68} paddingAngle={2}>
                {chartData.map((entry, idx) => (
                  <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(val) => `$${Number(val).toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-slate-600 mt-1">
          {chartData.map((d, idx) => (
            <span key={d.name} className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
              {d.name}
            </span>
          ))}
        </div>
      </Collapsible>
    </Collapsible>
  );
}
