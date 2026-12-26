/**
 * Small helpers used everywhere.
 */
const byId = (i) => document.getElementById(i),
  escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt() + ';');

const prefs = {
  get: (k) => {
    try {
      return localStorage[k];
    } catch {}
  },
  set: (k, v) => {
    try {
      localStorage[k] = v;
    } catch {}
  },
};
