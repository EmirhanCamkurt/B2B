// Mirrors GarticClone.Server/Protocol/Opcodes/SessionOp.cs (0x20-0x2F).
export const SessionOp = Object.freeze({
  ROOM_CREATE: 0x20,      // C->S
  ROOM_JOIN: 0x21,        // C->S (Lobby only)
  ROOM_LEAVE: 0x22,       // C->S
  ROOM_STATE: 0x23,       // S->C roster, phase, seat order
  GAME_START: 0x24,       // C->S host only (Lobby or Reveal)
  PHASE_SUBMIT: 0x25,     // C->S text, or "done" while drawing
  PHASE_CHANGED: 0x26,    // S->C phase + remaining seconds
  SYNC_REQUEST: 0x27,     // C->S
  SYNC_SNAPSHOT: 0x28,    // S->C
  PLAYER_STATUS: 0x29,    // S->C JOINED / LEFT / DISCONNECTED / RECONNECTED / EVICTED
  ROUND_ASSIGNMENT: 0x2a, // S->C per player: kind, chain, input
  GAME_RESULT: 0x2b,      // S->C all chains, sent just before PHASE_CHANGED(Reveal)
});

const names = {};
for (const [k, v] of Object.entries(SessionOp)) names[v] = `session.${k}`;
export const sessionOpName = (op) => names[op];
