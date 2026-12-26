// The narrator. One clip per step, named for the station and the step number.
export class Voice {
  constructor(app) {
    this.app = app; this.on = true; this.id = null;
    this.a = new Audio(); this.a.preload = 'auto';
    try { this.on = localStorage.getItem('journeyvoice') !== 'off'; } catch { }
  }
  say(id) {
    this.id = id;
    this.a.pause();
    if (!this.on) return;
    this.a.src = `snd/${id}.mp3${window.REV || ''}`;
    this.a.currentTime = 0;
    this.a.play().catch(() => { });     // a browser may refuse until the visitor has touched something; the next step will work
  }
  replay() { if (this.id) this.say(this.id); }
  stop() { this.a.pause(); }
  toggle() {
    this.on = !this.on;
    try { localStorage.setItem('journeyvoice', this.on ? 'on' : 'off'); } catch { }
    if (this.on) this.replay(); else this.stop();
    return this.on;
  }
}
