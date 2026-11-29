const key = (chain, step) => `${chain}:${step}`;

/**
 * Holds decoded draw messages per (chain, step), keyed by journal seq.
 * Relayed strokes from other players and fetched dumps end up here; the client's own live strokes do not.
 */
export class DrawStore {
  #journals = new Map(); // key -> { map: Map<seq,msg>, clearSeq }
  #subs = new Map();     // key -> Set<fn>
  #acks = new Map();     // key -> own highest acked seq
  #fetched = new Set();

  addMany(chain, step, msgs) {
    const k = key(chain, step);
    let j = this.#journals.get(k);
    if (!j) { j = { map: new Map(), clearSeq: 0 }; this.#journals.set(k, j); }
    let changed = false;
    for (const m of msgs) {
      if (!m.seq || j.map.has(m.seq) || m.seq < j.clearSeq) continue;
      j.map.set(m.seq, m);
      changed = true;
      if (m.type === 'clear') {
        j.clearSeq = m.seq;
        for (const s of [...j.map.keys()]) if (s < m.seq) j.map.delete(s);
      }
    }
    if (changed) this.#subs.get(k)?.forEach((fn) => fn());
  }

  add(chain, step, msg) { this.addMany(chain, step, [msg]); }

  /** Messages in seq order, starting at the most recent clear. */
  messages(chain, step) {
    const j = this.#journals.get(key(chain, step));
    return j ? [...j.map.values()].sort((a, b) => a.seq - b.seq) : [];
  }

  /** Returns the afterSeq to fetch from if entries up to lastSeq are incomplete, else null. */
  missingFrom(chain, step, lastSeq) {
    if (!lastSeq) return null;
    const j = this.#journals.get(key(chain, step));
    if (!j) return 0;
    for (let s = Math.max(1, j.clearSeq); s <= lastSeq; s++) if (!j.map.has(s)) return s - 1;
    return null;
  }

  needsFetch(chain, step, lastSeq) {
    return this.#fetched.has(key(chain, step)) ? null : this.missingFrom(chain, step, lastSeq);
  }
  markFetched(chain, step) { this.#fetched.add(key(chain, step)); }

  ack(chain, step, seq) {
    const k = key(chain, step);
    if (seq > (this.#acks.get(k) ?? 0)) this.#acks.set(k, seq);
  }
  ackSeq(chain, step) { return this.#acks.get(key(chain, step)) ?? 0; }

  subscribe(chain, step, fn) {
    const k = key(chain, step);
    if (!this.#subs.has(k)) this.#subs.set(k, new Set());
    this.#subs.get(k).add(fn);
    return () => this.#subs.get(k)?.delete(fn);
  }

  clearAll() {
    const subs = [...this.#subs.values()].flatMap((s) => [...s]);
    this.#journals.clear();
    this.#acks.clear();
    this.#fetched.clear();
    subs.forEach((fn) => fn());
  }
}
