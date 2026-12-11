/**
 * Sample numbers for the offline-download screens (Downloads, Renew, the download sheet and
 * Profile's device row). They become real with the website's downloads and check-in
 * endpoints (Phase 3 of the mobile API plan). Everything else comes from the website.
 */
export const stats = {
  offlineCheckIn: { daysLeft: 2, lastCheckIn: '13 Nov', daysAgo: 28, playableUntil: '10 Jan' },
  storage: { freeGb: 6.2, otherAppsPct: 58 },
  devices: { used: 1, max: 2 },
};
