// Never more than three texts. Every text has a holder, a group with nothing of its own. Each frame the first three that
// want to be seen are, in the order of the list, and the others wait. A text that waits is not closed: it comes back by
// itself when there is room again. No ray ends on a text that waits.
export const MOST = 3;

export class Desk {
  constructor(texts) { this.texts = texts; }                      // { holder, wants }: the most important first
  settle() { let room = MOST; for (const t of this.texts) t.holder.visible = !t.wants() || room-- > 0; }
  waits(holder) { return !holder.visible; }
}
