// Three short clicks, made on the spot. No files.
let ctx = null;
export function unlock() { try { ctx ||= new AudioContext(); ctx.resume(); } catch { ctx = null; } }
export function click(kind = 'press') {
  if (!ctx || ctx.state !== 'running') return;
  const [from, to, loud, length] = { press: [900, 520, 0.16, 0.06], grab: [320, 420, 0.2, 0.07], drop: [380, 220, 0.16, 0.08] }[kind];
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + length + 0.02);
}
