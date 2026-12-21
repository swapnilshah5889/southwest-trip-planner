export const SPLIT_WAYS = 3;

export function getActivityCost(act, passType) {
  if (act.pricingType === 'free') return 0;
  const hasPass = passType !== 'none';

  if (act.pricingType === 'per_vehicle') {
    const base = hasPass && act.coveredByATB ? 0 : (act.vehiclePrice || 0);
    return base + (act.extraFee || 0);
  }
  const base = hasPass && act.coveredByATB
    ? 0
    : ((act.adultPrice || 0) * SPLIT_WAYS + (act.youthPrice || 0));
  return base + (act.extraFee || 0);
}

export function getPassCost(passType) {
  if (passType === 'us') return 80;
  if (passType === 'nonres') return 250;
  return 0;
}

export function computeTripBudget(days, activities, settings) {
  const activeActs = activities.filter((a) => a.active);
  const activitiesCost = activeActs.reduce((sum, a) => sum + getActivityCost(a, settings.passType), 0);
  const activitiesCostNoPass = activeActs.reduce((sum, a) => sum + getActivityCost(a, 'none'), 0);
  const passCost = getPassCost(settings.passType);
  const passSavings = activitiesCostNoPass - (activitiesCost + passCost);

  const paidHotelNights = days.filter((d) => d.lodgingType === 'hotel').length;
  const totalMiles = days.reduce((sum, d) => sum + (Number(d.driveMiles) || 0), 0);

  // Nights with a booked price (day.hotel.bookedCost) use that exact amount; the rest use the slider rate.
  const hotelDays = days.filter((d) => d.lodgingType === 'hotel');
  const bookedNights = hotelDays.filter((d) => d.hotel && d.hotel.bookedCost != null);
  const bookedLodging = bookedNights.reduce((sum, d) => sum + Number(d.hotel.bookedCost), 0);
  const unbookedNights = hotelDays.length - bookedNights.length;
  const lodgingTotal = bookedLodging + settings.lodgingRate * unbookedNights;
  const foodTotal = settings.foodRate * days.length;
  const fuelTotal = (totalMiles / Math.max(1, settings.mpg)) * settings.gasPrice;
  const miscTotal = settings.miscCost;

  const grandTotal = lodgingTotal + foodTotal + fuelTotal + miscTotal + activitiesCost + passCost;
  const perShare = grandTotal / SPLIT_WAYS;

  return {
    activeCount: activeActs.length,
    paidHotelNights,
    bookedNights: bookedNights.length,
    bookedLodging,
    unbookedNights,
    totalMiles,
    activitiesCost,
    passCost,
    passSavings,
    lodgingTotal,
    foodTotal,
    fuelTotal,
    miscTotal,
    grandTotal,
    perShare,
  };
}

export function formatMoney(n, decimals = 0) {
  return '$' + Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
