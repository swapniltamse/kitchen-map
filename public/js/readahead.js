// readahead.js — BROWSER: tiny Web SpeechSynthesis wrapper for read-aloud.
export function isSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}
export function speak(text) {
  if (!isSupported() || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    u.lang = 'en-US';
    u.rate = 1;
    window.speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}
export function cancel() {
  if (!isSupported()) return;
  try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
}
