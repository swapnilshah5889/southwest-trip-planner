import React, { useEffect, useState } from 'react';
import { BedDouble, Phone, MapPin, KeyRound, Ban } from 'lucide-react';
import { formatMoney } from '../utils/budget';

const CONF_KEY = 'sw_trip_hotel_conf_v1';

// The confirmation number is deliberately NOT stored in tripData.json (that file ships in the public
// repo and site). It lives only in this browser's localStorage once you type it in.
function useLocalConfirmation() {
  const [value, setValue] = useState(() => {
    try { return localStorage.getItem(CONF_KEY) || ''; } catch { return ''; }
  });
  useEffect(() => {
    try {
      if (value) localStorage.setItem(CONF_KEY, value);
      else localStorage.removeItem(CONF_KEY);
    } catch { /* storage unavailable */ }
  }, [value]);
  return [value, setValue];
}

export default function HotelStayCard({ hotel, dayISO }) {
  const [conf, setConf] = useLocalConfirmation();
  if (!hotel) return null;
  const isCheckInDay = dayISO === hotel.checkInDate;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hotel.mapsQuery)}`;

  return (
    <div className="mt-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-3 text-xs leading-snug space-y-1.5">
      <div className="flex items-start gap-2">
        <BedDouble className="w-4 h-4 text-indigo-700 mt-0.5 shrink-0" />
        <div className="min-w-0">
          <div className="font-extrabold text-indigo-950">
            {isCheckInDay ? 'Tonight' : 'Check out today'}: {hotel.name}
          </div>
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-indigo-900/90 hover:underline">
            <MapPin className="w-3 h-3" /> {hotel.address}
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-indigo-950 pl-6">
        <div><span className="text-indigo-900/70">Check-in</span> <strong>Thu Dec 24 · {hotel.checkInTime}</strong></div>
        <div><span className="text-indigo-900/70">Check-out</span> <strong>Fri Dec 25 · {hotel.checkOutTime}</strong></div>
        <div className="col-span-2"><span className="text-indigo-900/70">Room</span> <strong>{hotel.roomType}</strong> · sleeps {hotel.sleeps}</div>
        <div><span className="text-indigo-900/70">Paid</span> <strong>{formatMoney(hotel.bookedCost, 2)}</strong></div>
        <div className="inline-flex items-center gap-1 font-bold text-rose-700"><Ban className="w-3 h-3" /> {hotel.cancellation}</div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pl-6 pt-0.5">
        <a
          href={`tel:${hotel.phoneTel}`}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 font-bold text-indigo-900 hover:bg-indigo-100 transition"
        >
          <Phone className="w-3 h-3" /> {hotel.phone}
        </a>
        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-900">
          <KeyRound className="w-3 h-3 shrink-0" />
          <input
            type="text"
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            value={conf}
            onChange={(e) => setConf(e.target.value.trim())}
            placeholder="Confirmation # (saved on this device only)"
            className="bg-transparent outline-none font-bold w-52 placeholder:font-medium placeholder:text-indigo-900/50"
          />
        </label>
      </div>
    </div>
  );
}
