import React from 'react';
import { Mountain, ArrowRight, MapPin } from 'lucide-react';

/**
 * A scenic stretch of road inside a day's drive: where it starts, where it
 * ends, how long it is, and a photo when one is available.
 */
export default function ScenicDriveCard({ drive }) {
  const hasPhoto = Boolean(drive.photo);

  return (
    <div className="relative rounded-xl border border-teal-200 bg-teal-50/50 overflow-hidden flex">
      <span className="absolute -left-[18px] top-4 w-3 h-3 rounded-full bg-teal-600 border-2 border-white" />

      {hasPhoto && (
        <div className="relative w-28 sm:w-40 shrink-0 bg-slate-900">
          <img
            src={`/media/scenic/${drive.photo}`}
            alt={drive.name}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover"
          />
        </div>
      )}

      <div className="min-w-0 p-3 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-teal-600 text-white">
            <Mountain className="w-3 h-3" /> Scenic Drive
          </span>
          <span className="text-[11px] font-bold text-teal-900">~{drive.miles} mi</span>
          <span className="text-[11px] text-teal-800/70">· {drive.road}</span>
        </div>

        <div className="text-xs sm:text-sm font-bold text-slate-900">{drive.name}</div>

        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3 h-3 text-teal-700" /> Starts: {drive.from}
          </span>
          <ArrowRight className="w-3 h-3 text-slate-400" />
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3 h-3 text-rose-600" /> Ends: {drive.to}
          </span>
        </div>

        <p className="text-[11px] leading-snug text-slate-600">{drive.blurb}</p>

        {drive.photoCredit && (
          <a
            href={drive.photoPage}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-[9px] text-slate-400 hover:text-slate-600 truncate"
            title={drive.photoCredit}
          >
            Photo: {drive.photoCredit}
          </a>
        )}
      </div>
    </div>
  );
}
