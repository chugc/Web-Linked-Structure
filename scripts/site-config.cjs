// Public web origin only. Native apps retain their existing offline storage origin.
// chugc.bond is the canonical public address; the Worker also answers on
// https://web.chugc.workers.dev, which stays reachable for the shipped desktop and Android
// builds whose auto-update checks pin that exact origin.
const SITE_ORIGIN = 'https://chugc.bond';
module.exports = {SITE_ORIGIN};
