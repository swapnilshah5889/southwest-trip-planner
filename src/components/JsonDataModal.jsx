import React, { useState } from 'react';
import { X, Download, Check, AlertCircle } from 'lucide-react';

export default function JsonDataModal({ tripState, onApplyJson, onClose }) {
  const [text, setText] = useState(() => JSON.stringify(tripState, null, 2));
  const [error, setError] = useState('');

  function handleApply() {
    try {
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed.days) || !Array.isArray(parsed.activities)) {
        setError('JSON must contain "days" and "activities" arrays.');
        return;
      }
      setError('');
      onApplyJson(parsed);
      onClose();
    } catch (e) {
      setError('Invalid JSON syntax: ' + e.message);
    }
  }

  function handleDownload() {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tripData.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xl max-w-2xl w-full p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Dynamic Trip JSON (tripData.json)</h3>
            <p className="text-xs text-slate-500">Edit days, routes, or activities directly in JSON and apply live.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-stone-100 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={14}
          className="w-full font-mono text-xs bg-slate-950 text-emerald-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-[#c85a32]"
        />

        {error && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 px-3 py-2 rounded-lg">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 text-xs font-bold text-slate-700 hover:bg-stone-100"
          >
            <Download className="w-3.5 h-3.5" /> Download JSON
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-stone-100">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c85a32] hover:bg-[#b04b26] text-white text-xs font-bold"
            >
              <Check className="w-3.5 h-3.5" /> Apply JSON Live
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
