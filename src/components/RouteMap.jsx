import Collapsible from './Collapsible';
import React, { useState } from 'react';
import { Map as MapIcon } from 'lucide-react';

// Pure-React SVG Southwest Route Map (zero extra npm dependencies)
const MIN_LON = -113.4;
const MAX_LON = -95.8;
const MIN_LAT = 31.0;
const MAX_LAT = 37.2;
const WIDTH = 760;
const HEIGHT = 320;
const PAD_X = 44;
const PAD_Y = 28;

function project([lat, lon]) {
  const x = PAD_X + ((lon - MIN_LON) / (MAX_LON - MIN_LON)) * (WIDTH - PAD_X * 2);
  const y = PAD_Y + ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * (HEIGHT - PAD_Y * 2);
  return [x, y];
}

// Simplified Southwest state border polylines (TX, NM, AZ context)
const STATE_BORDERS = [
  // AZ / NM border (lon -109.045)
  [[31.33, -109.045], [37.0, -109.045]],
  // NM / TX vertical border (lon -103.04) & southern jog
  [[36.5, -103.04], [32.0, -103.04], [32.0, -106.62], [31.78, -106.62]],
  // CO / NM & UT / AZ northern border (lat 37.0)
  [[37.0, -114.0], [37.0, -102.0]],
  // OK Panhandle / TX Panhandle north border (lat 36.5)
  [[36.5, -103.04], [36.5, -100.0], [34.56, -100.0]],
  // US-Mexico approximate southern border
  [[32.5, -114.0], [31.33, -111.0], [31.33, -108.2], [31.78, -108.2], [31.78, -106.5], [29.5, -104.2]],
];

const MAP_NODES = [
  { id: 'dallas', label: 'Dallas/Irving', days: [1, 10], dir: 'outbound', coords: [32.7938, -96.7659], dy: -13 },
  { id: 'amarillo', label: 'Amarillo', days: [1], dir: 'outbound', coords: [35.2220, -101.8313], dy: -12 },
  { id: 'santafe', label: 'Santa Fe', days: [1], dir: 'outbound', coords: [35.6667, -105.9667], dy: -12 },
  { id: 'abq', label: 'Albuquerque', days: [2], dir: 'outbound', coords: [35.1167, -106.6167], dy: 17 },
  { id: 'grandcanyon', label: 'Grand Canyon', days: [4], dir: 'base', coords: [36.0544, -112.1401], dy: -12 },
  { id: 'page', label: 'Page (Antelope)', days: [5], dir: 'base', coords: [36.9147, -111.4558], dy: -12 },
  { id: 'sedona', label: 'Sedona', days: [4], dir: 'base', coords: [34.8697, -111.7610], dy: 17 },
  { id: 'phoenix', label: 'Phoenix (Base)', days: [2, 3, 6, 7], dir: 'base', coords: [33.4484, -112.0740], dy: 17 },
  { id: 'tucson', label: 'Saguaro NP', days: [8], dir: 'return', coords: [32.1558, -110.8777], dy: 17 },
  { id: 'whitesands', label: 'White Sands', days: [8], dir: 'return', coords: [32.7800, -106.1700], dy: 17 },
  { id: 'carlsbad', label: 'Carlsbad', days: [9], dir: 'return', coords: [32.1754, -104.4440], dy: 17 },
];

export default function RouteMap({ days, selectedDay, onSelectDay }) {
  const [mode, setMode] = useState('all');
  const [hovered, setHovered] = useState(null);

  const legs = days.map((d, i) => {
    const from = i === 0 ? (d.startCoords || d.originCoords || [32.7938, -96.7659]) : days[i - 1].coords;
    const p1 = project(from);
    const p2 = project(d.coords);
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const mx = (p1[0] + p2[0]) / 2;
    const my = (p1[1] + p2[1]) / 2;
    const off = d.direction === 'outbound' ? -14 : 14;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const qx = mx - (dy / len) * off;
    const qy = my + (dx / len) * off;
    return {
      day: d.day,
      dir: d.direction,
      dPath: `M${p1[0].toFixed(1)},${p1[1].toFixed(1)} Q${qx.toFixed(1)},${qy.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`,
    };
  });

  const gridLons = [-112, -110, -108, -106, -104, -102, -100, -98, -96];
  const gridLats = [32, 34, 36];

  return (
    <Collapsible
      id="sec-map"
      className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden"
      headerClassName="px-4 py-2 bg-stone-50/60"
      title="Southwest Route Map"
      titleClassName="text-sm font-bold text-slate-800"
      icon={<MapIcon className="w-4 h-4 text-[#c85a32] shrink-0" />}
      hint="· Click any city pin to switch days"
      summary={`Day ${selectedDay} highlighted`}
      defaultOpenMobile={false}
      bodyClassName="border-t border-stone-100"
      actions={
        <div className="inline-flex rounded-lg bg-stone-200/70 p-0.5 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setMode('all')}
            className={`px-2.5 py-1 rounded-md transition ${mode === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Full Loop
          </button>
          <button
            type="button"
            onClick={() => setMode('focus')}
            className={`px-2.5 py-1 rounded-md transition ${mode === 'focus' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Focus Day
          </button>
        </div>
      }
    >
      <div className="relative w-full h-[290px] sm:h-[330px] bg-[#f4efe6] overflow-hidden">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full h-full block" preserveAspectRatio="xMidYMid meet">
          {/* Subtle graticule */}
          {gridLons.map((lon) => {
            const [x] = project([33, lon]);
            return <line key={`lon-${lon}`} x1={x} y1={0} x2={x} y2={HEIGHT} stroke="#e3dacb" strokeWidth="0.75" strokeDasharray="3 3" />;
          })}
          {gridLats.map((lat) => {
            const [, y] = project([lat, -105]);
            return <line key={`lat-${lat}`} x1={0} y1={y} x2={WIDTH} y2={y} stroke="#e3dacb" strokeWidth="0.75" strokeDasharray="3 3" />;
          })}

          {/* State borders */}
          {STATE_BORDERS.map((line, i) => {
            const pts = line.map((c) => project(c).join(',')).join(' ');
            return <polyline key={`b-${i}`} points={pts} fill="none" stroke="#c5b9a5" strokeWidth="1.4" />;
          })}

          {/* State watermarks */}
          {[
            { name: 'TEXAS', c: [31.9, -99.5] },
            { name: 'NEW MEXICO', c: [34.1, -106.0] },
            { name: 'ARIZONA', c: [33.8, -111.7] },
          ].map((s) => {
            const [x, y] = project(s.c);
            return (
              <text key={s.name} x={x} y={y} textAnchor="middle" fill="#b4a690" fontSize="11" fontWeight="800" letterSpacing="2">
                {s.name}
              </text>
            );
          })}

          {/* Route legs */}
          {legs.map((leg) => {
            const isSel = leg.day === selectedDay;
            const opacity = mode === 'focus' ? (isSel ? 1 : 0.16) : isSel ? 1 : 0.78;
            return (
              <path
                key={`leg-${leg.day}`}
                d={leg.dPath}
                fill="none"
                stroke={isSel ? '#d97706' : leg.dir === 'outbound' ? '#c85a32' : '#0f766e'}
                strokeWidth={isSel ? 4.2 : 2.5}
                strokeDasharray="8 5"
                opacity={opacity}
                className="cursor-pointer transition-opacity"
                onClick={() => onSelectDay(leg.day)}
              />
            );
          })}

          {/* City pins */}
          {MAP_NODES.map((n) => {
            const [x, y] = project(n.coords);
            const isSel = n.days.includes(selectedDay);
            return (
              <g
                key={n.id}
                transform={`translate(${x},${y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHovered({ ...n, x, y })}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectDay(n.days[0])}
              >
                {isSel && <circle r="13" fill="#f59e0b" opacity="0.28" />}
                <circle
                  r={isSel ? 7.5 : 5.5}
                  fill={isSel ? '#f59e0b' : n.dir === 'outbound' ? '#c85a32' : '#0f766e'}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <text
                  y={n.dy}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#1e293b"
                  stroke="#faf7f2"
                  strokeWidth="3.5"
                  paintOrder="stroke"
                >
                  {n.label}
                </text>
              </g>
            );
          })}
        </svg>

        {hovered && (
          <div className="pointer-events-none absolute top-3 right-3 z-20 bg-slate-900/95 text-white text-xs rounded-xl px-3 py-2 shadow-lg">
            <div className="font-bold text-amber-300">{hovered.label}</div>
            <div className="text-slate-300 text-[11px]">Days: {hovered.days.map((x) => `D${x}`).join(', ')}</div>
          </div>
        )}

        <div className="absolute bottom-2.5 left-2.5 bg-white/90 backdrop-blur border border-stone-200 rounded-xl px-3 py-1.5 text-[11px] shadow-sm flex flex-wrap gap-x-3 gap-y-1">
          <span className="flex items-center gap-1.5 font-semibold text-slate-700">
            <span className="w-3 h-1 rounded-full bg-[#c85a32] inline-block" /> Outbound (Dec 24–25)
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-slate-700">
            <span className="w-3 h-1 rounded-full bg-[#0f766e] inline-block" /> Phoenix Base & Return
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-amber-700 inline-block" /> Selected Day
          </span>
        </div>
      </div>
    </Collapsible>
  );
}
