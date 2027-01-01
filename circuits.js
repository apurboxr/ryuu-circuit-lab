// TapeNAND, formerly Ryuu Circuit Lab. Logic gates built from NAND, TapeOut style.
// NAND is universal: every gate below is constructed from NAND only.

function bit(x, name) {
  if (x !== 0 && x !== 1) throw new Error(name + " must be 0 or 1");
  return x;
}
function NAND(a, b) { return (bit(a, "a") & bit(b, "b")) ? 0 : 1; }
function NOT(a) { return NAND(a, a); }
function AND(a, b) { return NOT(NAND(a, b)); }
function OR(a, b) { return NAND(NOT(a), NOT(b)); }
// Equivalent XOR form used by this demo code: 6 NAND calls in total.
// The classic textbook construction taught in the bot lesson uses 4 NAND
// gates. Gate counts in this file count this code form, so changing XOR to
// the classic form would also change the half adder and counter counts.
function XOR(a, b) { return AND(OR(a, b), NAND(a, b)); }

// Half adder: adds two bits. This code makes 8 NAND calls:
// XOR uses 6 and the separate carry AND uses 2.
function halfAdder(a, b) {
  return { sum: XOR(a, b), carry: AND(a, b) };
}

// Full adder: adds two bits plus carry-in. Two half adders + OR.
function fullAdder(a, b, cin) {
  const first = halfAdder(a, b);
  const second = halfAdder(first.sum, cin);
  return { sum: second.sum, carry: OR(first.carry, second.carry) };
}

// 4 bit adder: four full adders chained, carry ripples through.
function fourBitAdder(a, b, cin) {
  if (!Number.isInteger(a) || a < 0 || a > 15) throw new Error("a must be 0 to 15");
  if (!Number.isInteger(b) || b < 0 || b > 15) throw new Error("b must be 0 to 15");
  let carry = bit(cin === undefined ? 0 : cin, "cin");
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const r = fullAdder((a >> i) & 1, (b >> i) & 1, carry);
    if (r.sum) sum |= (1 << i);
    carry = r.carry;
  }
  return { sum, carry };
}

// Gated D latch from NAND only: NOT(D) is 1 NAND, then Sbar, Rbar, Q and
// Qbar are 4 NAND gates. Total structural gate count: 5 NAND gates.
// Power up state is honestly unknown, so write once with EN=1 before holding.
// This is one step toward latch level storage. It does not make the present
// Ryuu16 registers, RAM or ROM NAND circuits.
function createDLatch() {
  let q = null;
  let qbar = null;
  function step(d, en) {
    bit(d, "d");
    bit(en, "en");
    const sbar = NAND(d, en);
    const rbar = NAND(NOT(d), en);
    if (q === null) {
      if (en === 0) throw new Error("write once with EN=1 before holding, power up state is unknown");
      q = d;
      qbar = NOT(d);
    }
    for (let i = 0; i < 10; i++) {
      const nextQ = NAND(sbar, qbar);
      const nextQbar = NAND(rbar, nextQ);
      if (nextQ === q && nextQbar === qbar) break;
      q = nextQ;
      qbar = nextQbar;
      if (i === 9) throw new Error("latch did not settle");
    }
    return { q, qbar };
  }
  return { step, gateCount: 5 };
}

// 4 bit register from NAND only: four gated D latches share one enable.
// Each latch is 5 NAND gates, so the register is 20 NAND gates.
// Power up state is honestly unknown, so write once with EN=1 before holding.
// This is latch level storage for 4 bits. It does not make the present
// Ryuu16 registers, RAM, ROM or cache NAND circuits, they stay simulator models.
function createRegister4() {
  const bits = [createDLatch(), createDLatch(), createDLatch(), createDLatch()];
  function step(data, en) {
    if (!Number.isInteger(data) || data < 0 || data > 15) throw new Error("data must be 0 to 15");
    bit(en, "en");
    let q = 0;
    for (let i = 0; i < 4; i++) {
      const out = bits[i].step((data >> i) & 1, en);
      q |= out.q << i;
    }
    return q;
  }
  return { step, gateCount: bits.reduce((sum, latch) => sum + latch.gateCount, 0) };
}

// 8 bit register from NAND only: eight gated D latches share one enable.
// Each latch is 5 NAND gates, so the register is 40 NAND gates.
// Power up state is honestly unknown, so write once with EN=1 before holding.
// This is latch level storage for 8 bits. It does not make the present
// Ryuu16 registers, RAM, ROM or cache NAND circuits, they stay simulator models.
function createRegister8() {
  const bits = Array.from({ length: 8 }, () => createDLatch());
  function step(data, en) {
    if (!Number.isInteger(data) || data < 0 || data > 255) throw new Error("data must be 0 to 255");
    bit(en, "en");
    let q = 0;
    for (let i = 0; i < 8; i++) {
      const out = bits[i].step((data >> i) & 1, en);
      q |= out.q << i;
    }
    return q;
  }
  return { step, gateCount: bits.reduce((sum, latch) => sum + latch.gateCount, 0) };
}

// 8 bit counter from NAND only: the 8 bit register (40 NAND) holds Q, an
// incrementer adds one with XOR and carry AND per bit (64 NAND), a load mux
// chooses load data or Q plus one (57 NAND including one shared NOT), and
// one OR gate (3 NAND) enables the register on load or count.
// Total structural gate count: 164 NAND gates. Load has priority over count.
// Power up state is unknown, so load once before counting or holding.
// This is latch level counting for 8 bits. It does not make the present
// Ryuu16 program counter, registers, RAM, ROM or cache NAND circuits.
function createCounter8() {
  const reg = createRegister8();
  let q = null;
  function step(load, count, data) {
    bit(load, "load");
    bit(count, "count");
    if (!Number.isInteger(data) || data < 0 || data > 255) throw new Error("data must be 0 to 255");
    if (q === null && load !== 1) throw new Error("load once first, power up state is unknown");
    let inc = 0;
    let carry = 1;
    for (let i = 0; i < 8; i++) {
      const qb = q === null ? 0 : (q >> i) & 1;
      if (XOR(qb, carry)) inc |= 1 << i;
      carry = AND(qb, carry);
    }
    const notLoad = NOT(load);
    let nextData = 0;
    for (let i = 0; i < 8; i++) {
      const bitOut = OR(AND((data >> i) & 1, load), AND((inc >> i) & 1, notLoad));
      if (bitOut) nextData |= 1 << i;
    }
    q = reg.step(nextData, OR(load, count));
    return q;
  }
  return { step, gateCount: 164 };
}

// Register file from NAND only: four 8 bit registers share one 2 bit address.
// Register storage is 4 x 40 = 160 NAND. Address decode is 2 NOT plus 4 AND,
// which is 10 NAND. Write enable is 4 AND, which is 8 NAND. The read mux is
// 4 AND plus 3 OR per bit, which is 17 NAND per bit and 136 NAND for 8 bits.
// Total structural gate count: 314 NAND gates.
// Power up state is unknown, so write each register once before reading it.
// This is latch level storage for four 8 bit registers. It does not make the
// present Ryuu16 registers, RAM, ROM or cache NAND circuits.
function createRegisterFile4x8() {
  const regs = [createRegister8(), createRegister8(), createRegister8(), createRegister8()];
  const written = [false, false, false, false];
  function decode(addr) {
    const a0 = addr & 1, a1 = (addr >> 1) & 1;
    const n0 = NOT(a0), n1 = NOT(a1);
    return [AND(n1, n0), AND(n1, a0), AND(a1, n0), AND(a1, a0)];
  }
  function step(addr, we, data) {
    if (!Number.isInteger(addr) || addr < 0 || addr > 3) throw new Error("addr must be 0 to 3");
    bit(we, "we");
    if (!Number.isInteger(data) || data < 0 || data > 255) throw new Error("data must be 0 to 255");
    const sel = decode(addr);
    const q = [0, 0, 0, 0];
    for (let r = 0; r < 4; r++) {
      const en = AND(sel[r], we);
      if (!written[r] && en !== 1) {
        q[r] = null;
        continue;
      }
      q[r] = regs[r].step(data, en);
      if (en === 1) written[r] = true;
    }
    if (q[addr] === null) throw new Error("write this register once first, power up state is unknown");
    let out = 0;
    for (let b = 0; b < 8; b++) {
      const terms = q.map((v, r) => AND(v === null ? 0 : (v >> b) & 1, sel[r]));
      const bitOut = OR(OR(terms[0], terms[1]), OR(terms[2], terms[3]));
      if (bitOut) out |= 1 << b;
    }
    return out;
  }
  return { step, gateCount: 314 };
}

if (typeof module !== "undefined") {
  module.exports = { NAND, NOT, AND, OR, XOR, halfAdder, fullAdder, fourBitAdder, createDLatch, createRegister4, createRegister8, createCounter8, createRegisterFile4x8 };
}
