// The ONLY place the plan price lives on the client. Display-only: the server bills from its own setting
// (PLAN_PRICE_PER_BED_RUPEES) and counts the owner's beds itself.
export const PRICING = Object.freeze({
  perBedPerMonthRupees: 19,
  trialDays: 14,
  // StayOS's commission on rent paid online through the payment gateway. Display only; the server sets the real figure.
  onlineCommissionPercent: 3,
});
