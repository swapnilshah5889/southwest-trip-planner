import React, { useState } from 'react';
import {
  X, Play, PlayCircle, Instagram, MapPin, Clock, Wallet, Sparkles, ExternalLink, Trash2, Film, CloudSun,
} from 'lucide-react';
import { getActivityCost, formatMoney, SPLIT_WAYS } from '../utils/budget';
import { extractInstagramEmbedUrl, getActivityPhotoSrc } from '../utils/routeHelpers';

export default function ActivityMediaModal({
  activity,
  weatherEval = null,
  initialTab = 'overview',
  passType,
  onToggleActive,
  onAddReel,
  onRemoveReel,
  onClose,
}) {
  const [tab, setTab] = useState(initialTab);
  const [reelUrl, setReelUrl] = useState('');

  if (!activity) return null;

  const photoSrc = getActivityPhotoSrc(activity);
  const cost = getActivityCost(activity, passType);
  const igTag = (activity.instagramTag || activity.name.toLowerCase().replace(/[^a-z0-9]/g, '')).replace(/^#/, '');
  const igExploreUrl = `https://www.instagram.com/explore/tags/${encodeURIComponent(igTag)}/`;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activity.mapsQuery || `${activity.name}, ${activity.location}`)}`;
  const ytStart = activity.youtubeStart ? Number(activity.youtubeStart) : 0;
  const ytEmbedUrl = activity.youtubeId
    ? `https://www.youtube.com/embed/${activity.youtubeId}?rel=0${ytStart ? `&start=${ytStart}` : ''}`
    : '';
  const ytWatchUrl = activity.youtubeId
    ? `https://www.youtube.com/watch?v=${activity.youtubeId}${ytStart ? `&t=${ytStart}s` : ''}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${activity.name} ${activity.location}`)}`;
  const reels = Array.isArray(activity.instagramReels) ? activity.instagramReels : [];

  const weatherBoxCls =
    weatherEval?.status === 'avoid'
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : weatherEval?.status === 'caution'
        ? 'bg-amber-50 border-amber-200 text-amber-950'
        : weatherEval?.status === 'indoor_bonus'
          ? 'bg-teal-50 border-teal-200 text-teal-900'
          : 'bg-sky-50 border-sky-200 text-sky-950';

  function handleSaveReel(e) {
    e.preventDefault();
    const cleaned = reelUrl.trim();
    if (!cleaned) return;
    onAddReel(activity.id, cleaned);
    setReelUrl('');
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Hero Banner */}
        <div className="relative h-44 sm:h-52 bg-slate-900 shrink-0">
          <img src={photoSrc} alt={activity.name} className="w-full h-full object-cover opacity-90" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/35 to-transparent" />
          {activity.photoCredit && (
            <a
              href={activity.photoPage}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="absolute top-3 left-3 max-w-[60%] truncate text-[9px] text-white/70 hover:text-white bg-slate-900/40 px-1.5 py-0.5 rounded"
              title={activity.photoCredit}
            >
              Photo: {activity.photoCredit}
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 p-2 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full text-white ${activity.category === 'free' ? 'bg-emerald-500/90' : 'bg-orange-500/90'}`}>
                  {activity.category}
                </span>
                {activity.coveredByATB && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/90 text-slate-900">
                    ATB Pass Eligible
                  </span>
                )}
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white leading-tight truncate">{activity.name}</h3>
              <p className="text-xs text-stone-200 font-medium mt-0.5">
                {activity.location} · Day {activity.day} · {activity.timeSlot} ({activity.durationHours}h)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleActive(activity.id)}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-sm ${
                activity.active
                  ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                  : 'bg-white hover:bg-stone-100 text-slate-900'
              }`}
            >
              {activity.active ? '✓ In Itinerary' : '+ Add to Day'}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-stone-200 bg-stone-50/80 px-4 pt-2 gap-1 shrink-0">
          {[
            { id: 'overview', label: 'Overview & Tips', icon: null },
            { id: 'video', label: 'YouTube Video', icon: <PlayCircle className="w-3.5 h-3.5 text-rose-600" /> },
            { id: 'instagram', label: `Instagram Reels${reels.length ? ` (${reels.length})` : ''}`, icon: <Instagram className="w-3.5 h-3.5 text-fuchsia-600" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-xs font-bold rounded-t-xl border-b-2 transition inline-flex items-center gap-1.5 ${
                tab === t.id
                  ? 'border-[#c85a32] text-[#c85a32] bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {tab === 'overview' && (
            <div className="space-y-4">
              {weatherEval && weatherEval.metrics && (
                <div className={`rounded-xl border p-3 space-y-1 ${weatherBoxCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                      <CloudSun className="w-3.5 h-3.5" /> Hourly Weather Check · {weatherEval.badge}
                    </div>
                    <div className="text-xs font-extrabold">
                      {weatherEval.metrics.icon} {weatherEval.metrics.avgTemp}°F (Feels {weatherEval.metrics.feelsLike}°F) · {weatherEval.metrics.maxPrecipProb}% rain · {weatherEval.metrics.maxWind} mph
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed">
                    {weatherEval.advice}
                    {weatherEval.betterWindow && (
                      <span className="font-extrabold"> · Better window: {weatherEval.betterWindow}</span>
                    )}
                  </p>
                </div>
              )}

              <p className="text-sm text-slate-700 leading-relaxed">{activity.description || activity.note}</p>
              {Array.isArray(activity.highlights) && activity.highlights.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activity.highlights.map((h, i) => (
                    <span key={i} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 text-slate-700 border border-stone-200">
                      <Sparkles className="w-3 h-3 text-[#c85a32]" /> {h}
                    </span>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 p-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Hours & Best Time
                  </div>
                  <p className="text-xs font-bold text-amber-950 mt-1">{activity.hoursLabel || 'Flexible hours'}</p>
                  <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">{activity.bestTime || activity.note}</p>
                </div>
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5" /> Cost & Equal 3-Way Split
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 mt-1">
                    {cost === 0 ? (
                      <span className="text-emerald-700">$0 Group (Free)</span>
                    ) : (
                      <>
                        {formatMoney(cost, 2)} group{' '}
                        <span className="text-[#c85a32]">({formatMoney(cost / SPLIT_WAYS, 2)}/share)</span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{activity.priceNote}</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTab('video')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
                >
                  <Play className="w-3.5 h-3.5" /> Watch Video Preview
                </button>
                <a
                  href={igExploreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 hover:opacity-95 text-white text-xs font-bold transition"
                >
                  <Instagram className="w-3.5 h-3.5" /> Explore Instagram Reels
                </a>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-slate-800 text-xs font-bold transition"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#c85a32]" /> Open in Maps
                </a>
              </div>
            </div>
          )}

          {tab === 'video' && (
            <div className="space-y-3">
              {ytEmbedUrl ? (
                <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-950 border border-stone-200 shadow-inner">
                  <iframe
                    className="w-full h-full"
                    src={ytEmbedUrl}
                    title={activity.youtubeTitle || activity.name}
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-6 text-center text-xs text-slate-500">
                  No YouTube video attached yet for this custom stop.
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Featured YouTube Preview</div>
                  <div className="text-xs font-bold text-slate-900 truncate">{activity.youtubeTitle || `${activity.name} Video Guide`}</div>
                </div>
                <a
                  href={ytWatchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                >
                  Open on YouTube <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {tab === 'instagram' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-gradient-to-br from-fuchsia-50 via-rose-50 to-amber-50 border border-fuchsia-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-fuchsia-950 flex items-center gap-1.5">
                    <Instagram className="w-4 h-4 text-fuchsia-600" /> Live Instagram Reels & Photos
                  </div>
                  <p className="text-xs text-fuchsia-900/80 mt-1">
                    Explore recent traveler Reels and winter photos under #{igTag} on Instagram.
                  </p>
                </div>
                <a
                  href={igExploreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 hover:opacity-95 text-white text-xs font-bold shadow-sm transition"
                >
                  Browse Reels <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-extrabold text-slate-800">Embed & Save Instagram Reels</div>
                <p className="text-[11px] text-slate-500">
                  Paste any public Instagram Reel or Post URL below to embed it live and save it into tripData.json.
                </p>
                <form onSubmit={handleSaveReel} className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={reelUrl}
                    onChange={(e) => setReelUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/..."
                    className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
                  >
                    Embed Reel
                  </button>
                </form>

                {reels.length === 0 ? (
                  <div className="text-xs text-slate-400 italic py-2">
                    No Instagram Reels embedded for this stop yet.
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    {reels.map((url, idx) => {
                      const embedUrl = extractInstagramEmbedUrl(url);
                      return (
                        <div key={`${url}-${idx}`} className="rounded-xl border border-stone-200 bg-stone-50 overflow-hidden">
                          {embedUrl && (
                            <div className="bg-white flex justify-center border-b border-stone-200">
                              <iframe
                                src={embedUrl}
                                title={`Instagram Reel ${idx + 1}`}
                                className="w-full max-w-[360px] h-[460px] border-0"
                                allowTransparency
                                allow="encrypted-media"
                              />
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-fuchsia-700 hover:underline truncate flex items-center gap-1.5 min-w-0"
                            >
                              <Film className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{url}</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => onRemoveReel(activity.id, idx)}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                              title="Remove Reel"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
