// Launch offer in Australian cents. Stripe IDs are server configuration only.
export const launchPricing=Object.freeze({monthly:999,annual:4699});
export const aud=cents=>"A$"+(cents/100).toFixed(2);
