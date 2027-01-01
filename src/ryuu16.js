// Ryuu16, original 16 bit pure NAND datapath with simulator for TapeNAND, formerly Ryuu Circuit Lab.
// Combinational units are constructed only from NAND gates. Gate count and
// logic depth are measured from the constructed network. Registers, RAM, ROM
// and cache storage are behavioural simulator models, not NAND latch claims.
(function (global) {
  "use strict";

  // ---------- NAND core with measurement ----------
  let gateCount = 0;
  let recording = false;
  let netlist = [];
  let consts = [];
  let nextId = 1;

  function resetStats(record) {
    gateCount = 0;
    recording = !!record;
    netlist = [];
    consts = [];
    nextId = 1;
  }
  function stats() { return { gates: gateCount, netlist: recording ? netlist.slice() : null, consts: recording ? consts.slice() : [] }; }

  function sig(v, d) { return { v: v ? 1 : 0, d: d || 0, id: nextId++ }; }
  function constant(v) { const s = sig(v, 0); if (recording) consts.push({ id: s.id, value: v }); return s; }
  const ZERO = () => constant(0);
  const ONE = () => constant(1);

  function NAND(a, b) {
    if (!a || !b || (a.v !== 0 && a.v !== 1) || (b.v !== 0 && b.v !== 1))
      throw new Error("NAND inputs must be signals with v 0 or 1");
    gateCount++;
    const out = sig(a.v & b.v ? 0 : 1, Math.max(a.d, b.d) + 1);
    if (recording) netlist.push({ id: out.id, type: "NAND", in: [a.id, b.id], depth: out.d });
    return out;
  }
  const NOT = (a) => NAND(a, a);
  const AND = (a, b) => NOT(NAND(a, b));
  const OR = (a, b) => NAND(NOT(a), NOT(b));
  function XOR(a, b) {
    const d = NAND(a, b);
    return NAND(NAND(a, d), NAND(b, d));
  }
  const XNOR = (a, b) => NOT(XOR(a, b));
  // mux(sel, a, b) = a when sel=0, b when sel=1. 4 NAND gates.
  const MUX = (sel, a, b) => NAND(NAND(a, NOT(sel)), NAND(b, sel));

  function bits(value, width) {
    if (!Number.isInteger(width) || width < 1 || width > 32) throw new Error("width must be 1 to 32");
    if (!Number.isInteger(value) || value < 0 || value >= Math.pow(2, width))
      throw new Error("value " + value + " does not fit " + width + " bits");
    const out = [];
    for (let i = 0; i < width; i++) out.push(sig((value >> i) & 1, 0));
    return out;
  }
  function value(bs) {
    let v = 0;
    for (let i = 0; i < bs.length; i++) if (bs[i].v) v += Math.pow(2, i);
    return v;
  }
  function depthOf(bs) { return bs.reduce((m, s) => Math.max(m, s.d), 0); }
  function sameWidth(A, B, what) {
    if (!Array.isArray(A) || !Array.isArray(B) || A.length !== B.length || A.length < 1)
      throw new Error(what + " operands must have equal non-zero width");
  }
  function orTree(bs) {
    let cur = bs.slice();
    if (!cur.length) return ZERO();
    while (cur.length > 1) {
      const nxt = [];
      for (let i = 0; i < cur.length; i += 2) nxt.push(i + 1 < cur.length ? OR(cur[i], cur[i + 1]) : cur[i]);
      cur = nxt;
    }
    return cur[0];
  }
  function andTree(bs) {
    let cur = bs.slice();
    if (!cur.length) return ONE();
    while (cur.length > 1) {
      const nxt = [];
      for (let i = 0; i < cur.length; i += 2) nxt.push(i + 1 < cur.length ? AND(cur[i], cur[i + 1]) : cur[i]);
      cur = nxt;
    }
    return cur[0];
  }

  // ---------- Adders ----------
  function fullAdder(a, b, cin) {
    const d = NAND(a, b);
    const x = NAND(NAND(a, d), NAND(b, d)); // a xor b, reusing d
    const sum = XOR(x, cin);
    const carry = NAND(d, NAND(x, cin)); // ab OR x.cin
    return { sum, carry };
  }
  function rippleAdder(A, B, cin) {
    sameWidth(A, B, "rippleAdder");
    const sum = [];
    let carry = cin || ZERO();
    for (let i = 0; i < A.length; i++) {
      const r = fullAdder(A[i], B[i], carry);
      sum.push(r.sum); carry = r.carry;
    }
    return { sum, carry };
  }
  // Carry lookahead: carry into bit i from generate/propagate prefix terms.
  function claAdder(A, B, cin) {
    sameWidth(A, B, "claAdder");
    const n = A.length;
    const g = [], p = [];
    for (let i = 0; i < n; i++) { g.push(AND(A[i], B[i])); p.push(XOR(A[i], B[i])); }
    const carries = [cin || ZERO()];
    for (let i = 0; i < n; i++) {
      const terms = [];
      for (let j = 0; j <= i; j++) {
        const factors = [g[j]];
        for (let k = j + 1; k <= i; k++) factors.push(p[k]);
        terms.push(andTree(factors));
      }
      const cinFactors = [carries[0]];
      for (let k = 0; k <= i; k++) cinFactors.push(p[k]);
      terms.push(andTree(cinFactors));
      carries.push(orTree(terms));
    }
    const sum = [];
    for (let i = 0; i < n; i++) sum.push(XOR(p[i], carries[i]));
    return { sum, carry: carries[n] };
  }
  function subtractor(A, B) { // A - B, carry=1 means no borrow
    return rippleAdder(A, B.map(NOT), ONE());
  }

  // ---------- Barrel shifter (amount 0..15 for 16-bit, generic width) ----------
  function barrelShift(A, amountBits, mode) {
    if (!["SHL", "SHR", "SAR", "ROL"].includes(mode)) throw new Error("bad shift mode " + mode);
    if (!Array.isArray(A) || !A.length || !Array.isArray(amountBits) || !amountBits.length)
      throw new Error("barrelShift needs non-empty operands");
    // mode: SHL, SHR, SAR, ROL
    let cur = A.slice();
    const n = A.length;
    for (let stage = 0; stage < amountBits.length; stage++) {
      const shift = 1 << stage;
      if (shift >= n && mode !== "ROL") {
        // shifting by >= width: result is fill; still build mux stage honestly
      }
      const sel = amountBits[stage];
      const nxt = [];
      for (let i = 0; i < n; i++) {
        let src;
        if (mode === "SHL") src = i - shift >= 0 ? cur[i - shift] : ZERO();
        else if (mode === "SHR") src = i + shift < n ? cur[i + shift] : ZERO();
        else if (mode === "SAR") src = i + shift < n ? cur[i + shift] : cur[n - 1];
        else src = cur[((i - shift) % n + n) % n]; // ROL
        nxt.push(MUX(sel, cur[i], src));
      }
      cur = nxt;
    }
    return cur;
  }

  // ---------- Multiplier: unsigned width x width -> 2*width ----------
  function multiplier(A, B) {
    sameWidth(A, B, "multiplier");
    const n = A.length;
    let rows = [];
    for (let j = 0; j < n; j++) {
      const row = [];
      for (let i = 0; i < 2 * n; i++) {
        if (i >= j && i < j + n) row.push(AND(A[i - j], B[j]));
        else row.push(ZERO());
      }
      rows.push(row);
    }
    while (rows.length > 1) {
      const nxt = [];
      for (let i = 0; i < rows.length; i += 2) {
        if (i + 1 < rows.length) nxt.push(rippleAdder(rows[i], rows[i + 1], ZERO()).sum);
        else nxt.push(rows[i]);
      }
      rows = nxt;
    }
    return rows[0];
  }

  // ---------- Divider: unsigned restoring, quotient + remainder ----------
  function divider(A, B) {
    sameWidth(A, B, "divider");
    const n = A.length;
    let rem = [];
    for (let i = 0; i <= n; i++) rem.push(ZERO()); // n+1 bits
    const quot = new Array(n);
    const divisorExt = B.concat([ZERO()]);
    for (let i = n - 1; i >= 0; i--) {
      // rem = (rem << 1) | A[i]
      const shifted = [A[i]].concat(rem.slice(0, n));
      const trial = subtractor(shifted, divisorExt);
      const ge = trial.carry; // 1 when shifted >= divisor
      rem = shifted.map((bit, k) => MUX(ge, bit, trial.sum[k]));
      quot[i] = ge;
    }
    // divide by zero: quotient all ones, remainder = dividend
    const bZero = NOT(orTree(B));
    const q = quot.map((bit) => MUX(bZero, bit, ONE()));
    const r = rem.slice(0, n).map((bit, k) => MUX(bZero, bit, A[k]));
    return { quotient: q, remainder: r };
  }

  // ---------- ALU ----------
  const ALU_OPS = ["ADD","SUB","AND","OR","XOR","NOT","INC","DEC",
                   "SHL","SHR","SAR","ROL","MUL","DIV","MOD","PASS"];
  function alu(A, B, opCode) {
    sameWidth(A, B, "alu");
    if (!Array.isArray(opCode) || opCode.length !== 4) throw new Error("alu opCode must be 4 bits");
    // opCode: array of 4 signals. All datapaths are constructed, then a
    // NAND mux tree selects the result. Width generic; CPU uses 16.
    const n = A.length;
    const add = rippleAdder(A, B, ZERO());
    const sub = subtractor(A, B);
    // for 16-bit, amount is B[3:0]; generic small widths use log2 bits
    const amtBits = [];
    const amtWidth = n === 16 ? 4 : Math.max(1, Math.round(Math.log2(n)));
    for (let i = 0; i < amtWidth; i++) amtBits.push(B[i]);
    const mul = multiplier(A, B).slice(0, n);
    const div = divider(A, B);
    const one = [ONE()]; while (one.length < n) one.push(ZERO());
    const results = [
      add.sum, sub.sum,
      A.map((a, i) => AND(a, B[i])),
      A.map((a, i) => OR(a, B[i])),
      A.map((a, i) => XOR(a, B[i])),
      A.map(NOT),
      rippleAdder(A, one, ZERO()).sum,
      subtractor(A, one).sum,
      barrelShift(A, amtBits, "SHL"),
      barrelShift(A, amtBits, "SHR"),
      barrelShift(A, amtBits, "SAR"),
      barrelShift(A, amtBits, "ROL"),
      mul, div.quotient, div.remainder, A.slice()
    ];
    const carries = [add.carry, sub.carry];
    while (carries.length < 16) carries.push(ZERO());
    function select16(items) {
      let cur = items.slice();
      for (let s = 0; s < 4; s++) {
        const nxt = [];
        for (let i = 0; i < cur.length; i += 2) nxt.push(MUX(opCode[s], cur[i], cur[i + 1]));
        cur = nxt;
      }
      return cur[0];
    }
    const out = [];
    for (let i = 0; i < n; i++) out.push(select16(results.map((r) => r[i])));
    const carry = select16(carries);
    const zero = NOT(orTree(out));
    const negative = out[n - 1];
    // overflow for ADD/SUB only, selected by opcode
    function overflow(isSub) {
      const bSign = isSub ? NOT(B[n - 1]) : B[n - 1];
      return AND(XNOR(A[n - 1], bSign), XOR(out[n - 1], A[n - 1]));
    }
    const ovfItems = [overflow(false), overflow(true)];
    while (ovfItems.length < 16) ovfItems.push(ZERO());
    const ovf = select16(ovfItems);
    return { out, carry, zero, negative, overflow: ovf };
  }
  function aluEval(a, b, opName, width) {
    width = width || 16;
    const code = ALU_OPS.indexOf(opName);
    if (code < 0) throw new Error("bad ALU op " + opName);
    const r = alu(bits(a, width), bits(b, width), bits(code, 4));
    return {
      result: value(r.out), carry: r.carry.v, zero: r.zero.v,
      negative: r.negative.v, overflow: r.overflow.v, depth: depthOf(r.out)
    };
  }
  function unitStats() {
    const out = {};
    function measure(name, fn) {
      resetStats(false);
      const r = fn();
      let bs = Array.isArray(r) ? r : (r.sum || r.out || r.quotient);
      if (r.carry) bs = bs.concat([r.carry]);
      if (r.remainder) bs = bs.concat(r.remainder);
      if (r.zero) bs = bs.concat([r.carry, r.zero, r.negative, r.overflow]);
      out[name] = { gates: gateCount, depth: depthOf(bs) };
    }
    measure("rippleAdder16", () => rippleAdder(bits(0x1234, 16), bits(0x5678, 16), ZERO()));
    measure("claAdder16", () => claAdder(bits(0x1234, 16), bits(0x5678, 16), ZERO()));
    measure("multiplier16x16", () => multiplier(bits(0x1234, 16), bits(0x5678, 16)));
    measure("divider16", () => divider(bits(0x1234, 16), bits(0x5678, 16)));
    measure("barrelShifter16", () => barrelShift(bits(0x1234, 16), bits(5, 4), "SHL"));
    measure("alu16", () => alu(bits(0x1234, 16), bits(0x5678, 16), bits(0, 4)));
    resetStats(true);
    alu(bits(0x1234, 16), bits(0x5678, 16), bits(0, 4));
    out.alu16NetlistGates = netlist.length;
    resetStats(false);
    return out;
  }
  function exportNetlist() {
    resetStats(true);
    const A = bits(0, 16), B = bits(0, 16), op = bits(0, 4);
    const r = alu(A, B, op);
    const gates = netlist.slice();
    const cs = consts.slice();
    resetStats(false);
    return { gates, consts: cs, inputs: A.concat(B, op).map((s) => s.id),
      outputs: r.out.map((s) => s.id), gateCount: gates.length };
  }
  // Stuck-at fault injection on ALU output bits.
  function faultCoverage(vectors) {
    // A stuck-at fault counts as detected if any vector exposes it.
    const detectedSet = new Set();
    for (const [a, b, op] of vectors) {
      const good = aluEval(a, b, op, 16).result;
      for (let bit = 0; bit < 16; bit++) {
        for (const stuck of [0, 1]) {
          const faulty = stuck ? (good | (1 << bit)) : (good & ~(1 << bit));
          if ((faulty & 0xffff) !== good) detectedSet.add(bit + ":" + stuck);
        }
      }
    }
    const total = 32;
    return { detected: detectedSet.size, total, percent: 100 * detectedSet.size / total };
  }

  // ---------- CPU ----------
  const OPCODES = ["NOP","MOV","LDI","LUI","ADD","SUB","AND","OR","XOR","MUL",
    "DIV","MOD","SHL","SHR","SAR","CMP","LOAD","STORE","PUSH","POP","CALL",
    "RET","JMP","JZ","JNZ","JC","HALT","EI","DI","IRET","IN","OUT"];
  // 32 opcodes, 5-bit opcode field [15:11], rd [10:8], rs [7:5], rt/imm5 [4:0]
  const OP = {};
  OPCODES.forEach((name, i) => { OP[name] = i; });

  class CPU {
    constructor() {
      this.regs = new Array(8).fill(0);
      this.pc = 0;
      this.sp = 0xff00;
      this.flags = { Z: 0, N: 0, C: 0, V: 0 };
      this.ram = new Uint16Array(65536);
      this.rom = new Uint16Array(65536);
      this.halted = false;
      this.cycles = 0;
      this.interruptsEnabled = false;
      this.pendingIrq = -1; // lowest pending IRQ, kept in sync with pendingIrqs
      this.pendingIrqs = new Set();
      this.irqMask = 0xffff; // bit n = 1 allows IRQ n (0 to 15) to be delivered
      this.stackTop = 0xff00;
      this.stackLimit = 0xfe00; // 256 word stack, overflow is an error, not wrap
      this.traceLimit = 100000;
      this.traceDropped = 0;
      this.irqVectorBase = 0x0100;
      this.uartTx = [];
      this.uartRx = [];
      this.trace = [];
      this.cache = new Array(256).fill(null); // {tag, word}
      this.cacheHits = 0;
      this.cacheMisses = 0;
    }
    reset() {
      this.regs.fill(0); this.pc = 0; this.sp = this.stackTop;
      this.flags = { Z: 0, N: 0, C: 0, V: 0 };
      this.ram.fill(0); this.halted = false; this.cycles = 0;
      this.interruptsEnabled = false; this.pendingIrqs.clear(); this.pendingIrq = -1;
      this.irqMask = 0xffff; this.irqVectorBase = 0x0100;
      this.uartTx = []; this.uartRx = []; this.trace = []; this.traceDropped = 0;
      this.cache = new Array(256).fill(null); this.cacheHits = 0; this.cacheMisses = 0;
    }
    loadProgram(words, base) {
      base = base === undefined ? 0 : base;
      if (!Array.isArray(words)) throw new Error("program must be an array of words");
      if (!Number.isInteger(base) || base < 0 || base > 65535) throw new Error("load base out of range");
      if (base + words.length > 65536) throw new Error("program does not fit ROM");
      words.forEach((w) => {
        if (!Number.isInteger(w) || w < 0 || w > 65535) throw new Error("program word out of range: " + w);
      });
      this.reset(); // no stale regs, flags, cache, UART, trace or halted state
      this.rom.fill(0);
      words.forEach((w, i) => { this.rom[base + i] = w; });
      this.pc = base;
    }
    pushTrace(entry) {
      this.trace.push(entry);
      if (this.trace.length > this.traceLimit) {
        const drop = this.trace.length - this.traceLimit;
        this.trace.splice(0, drop); this.traceDropped += drop;
      }
    }
    fetch() {
      const idx = this.pc & 0xff;
      const tag = this.pc >> 8;
      const line = this.cache[idx];
      if (line && line.tag === tag) { this.cacheHits++; return line.word; }
      this.cacheMisses++;
      const word = this.rom[this.pc];
      this.cache[idx] = { tag, word };
      return word;
    }
    pushWord(v) {
      if (this.sp <= this.stackLimit) throw new Error("stack overflow");
      this.sp--; this.ram[this.sp] = v & 0xffff;
    }
    popWord() {
      if (this.sp >= this.stackTop) throw new Error("stack underflow");
      const v = this.ram[this.sp]; this.sp++; return v;
    }
    setFlagsFromAlu(r) {
      this.flags.Z = r.zero; this.flags.N = r.negative;
      this.flags.C = r.carry; this.flags.V = r.overflow;
    }
    raiseInterrupt(n) {
      if (!Number.isInteger(n) || n < 0 || n > 15) throw new Error("IRQ must be 0 to 15");
      this.pendingIrqs.add(n); // queue: a second IRQ no longer overwrites the first
      this.pendingIrq = Math.min.apply(null, Array.from(this.pendingIrqs));
    }
    clearInterrupt(n) {
      this.pendingIrqs.delete(n);
      this.pendingIrq = this.pendingIrqs.size ? Math.min.apply(null, Array.from(this.pendingIrqs)) : -1;
    }
    setIrqMask(mask) {
      if (!Number.isInteger(mask) || mask < 0 || mask > 0xffff) throw new Error("IRQ mask must be 0 to 65535");
      this.irqMask = mask;
    }
    step() {
      if (this.halted) return false;
      const deliverable = Array.from(this.pendingIrqs)
        .filter((n) => (this.irqMask >> n) & 1).sort((x, y) => x - y);
      if (deliverable.length && this.interruptsEnabled) {
        const irq = deliverable[0]; // lowest number first
        if (this.irqVectorBase + irq * 16 > 65535) throw new Error("IRQ vector out of range");
        if (this.sp - 2 < this.stackLimit) throw new Error("stack overflow");
        this.clearInterrupt(irq);
        this.interruptsEnabled = false;
        this.pushWord(this.pc);
        this.pushWord((this.flags.Z << 3) | (this.flags.N << 2) | (this.flags.C << 1) | this.flags.V);
        this.pc = this.irqVectorBase + irq * 16; // 16 word vector slots
        this.cycles++;
        this.pushTrace({ cycle: this.cycles, pc: this.pc, op: "IRQ" + irq, rd: -1,
          value: this.pc, Z: this.flags.Z, N: this.flags.N, C: this.flags.C, V: this.flags.V });
        return true;
      }
      const pcBefore = this.pc;
      const word = this.fetch();
      const opcode = word >> 11;
      const rd = (word >> 8) & 7;
      const rs = (word >> 5) & 7;
      const rt = (word >> 2) & 7;
      const imm5 = word & 31;
      const simm5 = imm5 & 16 ? imm5 - 32 : imm5;
      const imm8 = word & 0xff;
      const addr11 = word & 0x7ff;
      const name = OPCODES[opcode];
      this.pc = (this.pc + 1) & 0xffff;
      this.cycles++;
      const aluOps = { ADD:"ADD", SUB:"SUB", AND:"AND", OR:"OR", XOR:"XOR",
        MUL:"MUL", DIV:"DIV", MOD:"MOD", SHL:"SHL", SHR:"SHR", SAR:"SAR" };
      let traceOp = name, traceValue = null, traceRd = rd;
      if (name === "NOP" && word !== 0) {
        // EXT prefix (two words): exposes NOT INC DEC ROL PASS and 16-bit
        // branch/call targets without changing the 32 opcode count.
        const sub = (word >> 8) & 7, erd = (word >> 5) & 7, ers = (word >> 2) & 7;
        const second = this.rom[this.pc];
        this.pc = (this.pc + 1) & 0xffff;
        const extOps = ["NOT", "INC", "DEC", "ROL", "PASS"];
        if (sub < 5) {
          traceOp = extOps[sub]; traceRd = erd;
          const r = aluEval(this.regs[ers], this.regs[(second >> 2) & 7], traceOp, 16);
          this.regs[erd] = r.result; this.setFlagsFromAlu(r); traceValue = r.result;
        } else if (sub === 5) {
          traceRd = -1;
          const cond = erd; // 0 JMP 1 JZ 2 JNZ 3 JC 4 CALL, second word = full target
          traceOp = ["JMP16", "JZ16", "JNZ16", "JC16", "CALL16"][cond];
          if (!traceOp) throw new Error("bad EXT branch condition " + cond);
          const take = cond === 0 || cond === 4 || (cond === 1 && this.flags.Z) ||
            (cond === 2 && !this.flags.Z) || (cond === 3 && this.flags.C);
          if (take) { if (cond === 4) this.pushWord(this.pc); this.pc = second; }
          traceValue = this.pc;
        } else throw new Error("bad EXT sub-op " + sub);
      } else if (aluOps[name]) {
        const r = aluEval(this.regs[rs], this.regs[rt], aluOps[name], 16);
        this.regs[rd] = r.result;
        this.setFlagsFromAlu(r);
        traceValue = r.result;
      } else switch (name) {
        case "NOP": break;
        case "MOV": this.regs[rd] = this.regs[rs]; break;
        case "LDI": this.regs[rd] = imm8; break;
        case "LUI": this.regs[rd] = (imm8 << 8) & 0xffff; break;
        case "CMP": {
          const r = aluEval(this.regs[rd], this.regs[rs], "SUB", 16);
          this.setFlagsFromAlu(r);
          break;
        }
        case "LOAD": this.regs[rd] = this.ram[(this.regs[rs] + simm5) & 0xffff]; break;
        case "STORE": this.ram[(this.regs[rs] + simm5) & 0xffff] = this.regs[rd]; break;
        case "PUSH": this.pushWord(this.regs[rd]); break;
        case "POP": this.regs[rd] = this.popWord(); break;
        case "CALL": this.pushWord(this.pc); this.pc = addr11; break;
        case "RET": this.pc = this.popWord(); break;
        case "JMP": this.pc = addr11; break;
        case "JZ": if (this.flags.Z) this.pc = addr11; break;
        case "JNZ": if (!this.flags.Z) this.pc = addr11; break;
        case "JC": if (this.flags.C) this.pc = addr11; break;
        case "HALT": this.halted = true; break;
        case "EI": this.interruptsEnabled = true; break;
        case "DI": this.interruptsEnabled = false; break;
        case "IRET": {
          const f = this.popWord();
          this.flags = { Z: (f >> 3) & 1, N: (f >> 2) & 1, C: (f >> 1) & 1, V: f & 1 };
          this.pc = this.popWord();
          this.interruptsEnabled = true;
          break;
        }
        case "IN": {
          const port = imm5;
          if (port === 0) this.regs[rd] = this.uartRx.length ? this.uartRx.shift() : 0xffff;
          // status: bit0 RX ready, bit1 TX ready, bit2 TX empty (simulator TX never blocks)
          else if (port === 1) this.regs[rd] = (this.uartRx.length ? 1 : 0) | 2 | (this.uartTx.length ? 0 : 4);
          else if (port === 2) this.regs[rd] = this.cycles & 0xffff;
          else if (port === 3) this.regs[rd] = Math.min(this.uartRx.length, 65535);
          else if (port === 4) this.regs[rd] = Math.min(this.uartTx.length, 65535);
          else this.regs[rd] = 0;
          break;
        }
        case "OUT": {
          const port = imm5;
          if (port === 0) this.uartTx.push(this.regs[rd] & 0xff);
          break;
        }
        default: throw new Error("bad opcode " + opcode);
      }
      if (traceValue === null) {
        const writesReg = ["MOV","LDI","LUI","LOAD","POP","IN"].includes(name);
        traceValue = writesReg ? this.regs[rd] : this.pc;
      }
      this.pushTrace({ cycle: this.cycles, pc: pcBefore, op: traceOp, rd: traceRd, value: traceValue,
        Z: this.flags.Z, N: this.flags.N, C: this.flags.C, V: this.flags.V });
      return !this.halted;
    }
    run(maxSteps) {
      if (maxSteps !== undefined && (!Number.isInteger(maxSteps) || maxSteps < 0))
        throw new Error("maxSteps must be a non-negative integer");
      let steps = 0;
      const limit = maxSteps === undefined ? 100000 : maxSteps;
      while (!this.halted && steps < limit) { this.step(); steps++; }
      return steps;
    }
    uartText() {
      let out = "";
      for (let i = 0; i < this.uartTx.length; i += 8192)
        out += String.fromCharCode.apply(null, this.uartTx.slice(i, i + 8192));
      return out;
    }
    toVCD() {
      let out = "$timescale 1ns $end\n$scope module ryuu16 $end\n" +
        "$var wire 16 ! pc $end\n$var wire 16 \" rd_value $end\n" +
        "$var wire 1 # z $end\n$var wire 1 $ n $end\n$var wire 1 % c $end\n$var wire 1 & v $end\n" +
        "$upscope $end\n$enddefinitions $end\n";
      for (const t of this.trace) {
        out += "#" + t.cycle + "\nb" + ((t.pc || 0) & 0xffff).toString(2).padStart(16, "0") + " !\n" +
          "b" + ((t.value || 0) & 0xffff).toString(2).padStart(16, "0") + " \"\n" +
          ((t.Z || 0) & 1) + "#\n" + ((t.N || 0) & 1) + "$\n" + ((t.C || 0) & 1) + "%\n" + ((t.V || 0) & 1) + "&\n";
      }
      return out;
    }
  }

  // ---------- Assembler ----------
  function parseNumber(s) {
    if (s === undefined || s === null) return null;
    s = String(s).trim();
    const sign = s[0] === "-" ? -1 : 1;
    const body = s.replace(/^[+-]/, "");
    if (/^0x[0-9a-fA-F]+$/.test(body)) return sign * parseInt(body.slice(2), 16);
    if (/^0b[01]+$/.test(body)) return sign * parseInt(body.slice(2), 2);
    if (/^[+-]?\d+$/.test(s)) return parseInt(s, 10);
    return null;
  }
  const EXT_OPS = ["NOT", "INC", "DEC", "ROL", "PASS"]; // two-word EXT forms
  function assemble(source) {
    if (typeof source !== "string") throw new Error("source must be a string");
    const rawLines = source.split("\n");
    // Parse into items first; branch length depends on target distance, so
    // label addresses are recomputed until far branches stop growing.
    const parsed = [];
    let orgAddr = 0;
    for (let li = 0; li < rawLines.length; li++) {
      let line = rawLines[li].split(";")[0].trim();
      if (!line) continue;
      const labelsHere = [];
      let lm;
      while ((lm = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/))) {
        labelsHere.push(lm[1]); line = lm[2].trim();
        if (!line) break;
      }
      if (!line) { parsed.push({ labelsHere, line: null, lineNo: li + 1 }); continue; }
      if (/^\.org(\s|$)/i.test(line)) {
        const parts = line.split(/\s+/);
        if (parts.length !== 2) throw new Error("line " + (li + 1) + ": .org needs one address");
        orgAddr = parseNumber(parts[1]);
        if (orgAddr === null || orgAddr < 0 || orgAddr > 65535)
          throw new Error("line " + (li + 1) + ": .org out of range");
        parsed.push({ labelsHere, org: orgAddr, lineNo: li + 1 });
        continue;
      }
      parsed.push({ labelsHere, line, lineNo: li + 1, size: EXT_OPS.includes(line.split(/[\s,]/)[0].toUpperCase()) ? 2 : 1 });
    }
    let labels = {}, items = [];
    for (let pass = 0; pass < 10; pass++) {
      labels = {}; items = [];
      let addr = 0, grew = false;
      for (const it of parsed) {
        if (it.org !== undefined) addr = it.org;
        for (const name of it.labelsHere) {
          if (name in labels) throw new Error("line " + it.lineNo + ": duplicate label " + name);
          labels[name] = addr;
        }
        if (!it.line) continue;
        if (addr + it.size > 65536) throw new Error("line " + it.lineNo + ": program exceeds ROM");
        items.push(Object.assign({}, it, { addr }));
        addr += it.size;
      }
      // Far branch/call needs the two-word EXT form.
      for (const it of parsed) {
        if (!it.line) continue;
        const m = it.line.match(/^(CALL|JMP|JZ|JNZ|JC)\s+(\S+)$/i);
        if (!m) continue;
        let target = parseNumber(m[2]);
        if (target === null) target = labels[m[2]];
        if (target !== undefined && target > 2047 && it.size === 1) { it.size = 2; grew = true; }
      }
      if (!grew) break;
    }
    const reg = (s, lineNo) => {
      const m = s && s.trim().match(/^r([0-7])$/i);
      if (!m) throw new Error("line " + lineNo + ": bad register " + s);
      return parseInt(m[1], 10);
    };
    const words = [];
    const seenAddr = new Set();
    const emit = (addr, word, lineNo) => {
      if (seenAddr.has(addr)) throw new Error("line " + lineNo + ": address " + addr + " already used (overlapping .org)");
      seenAddr.add(addr); words.push({ addr, word: word & 0xffff });
    };
    for (const { addr: a, line, lineNo, size } of items) {
      const m = line.match(/^([A-Za-z]+)\s*(.*)$/);
      if (!m) throw new Error("line " + lineNo + ": cannot parse: " + line);
      const mn = m[1].toUpperCase();
      const rest = m[2].trim();
      const args = rest ? rest.split(",").map((x) => x.trim()) : [];
      const need = (n) => {
        if (args.length !== n || args.some((x) => !x))
          throw new Error("line " + lineNo + ": " + mn + " needs " + n + " argument(s), got: " + (rest || "none"));
      };
      if (EXT_OPS.includes(mn)) {
        need(mn === "ROL" ? 3 : 2);
        const sub = EXT_OPS.indexOf(mn);
        emit(a, (sub << 8) | (reg(args[0], lineNo) << 5) | (reg(args[1], lineNo) << 2), lineNo);
        emit(a + 1, mn === "ROL" ? (reg(args[2], lineNo) << 2) : 0, lineNo);
        continue;
      }
      if (!(mn in OP)) throw new Error("line " + lineNo + ": unknown mnemonic " + mn);
      const op = OP[mn] << 11;
      let word;
      if (["NOP","RET","HALT","EI","DI","IRET"].includes(mn)) { need(0); word = op; }
      else if (mn === "MOV") { need(2); word = op | (reg(args[0], lineNo) << 8) | (reg(args[1], lineNo) << 5); }
      else if (mn === "LDI" || mn === "LUI") {
        need(2);
        let imm = parseNumber(args[1]);
        if (imm === null) {
          if (!(args[1] in labels)) throw new Error("line " + lineNo + ": unknown label " + args[1]);
          imm = mn === "LDI" ? (labels[args[1]] & 0xff) : (labels[args[1]] >> 8);
        } else if (mn === "LDI" && imm >= -128 && imm < 0) imm &= 0xff;
        if (imm < 0 || imm > 255) throw new Error("line " + lineNo + ": " + mn + " imm8 out of range: " + args[1]);
        word = op | (reg(args[0], lineNo) << 8) | imm;
      } else if (["ADD","SUB","AND","OR","XOR","MUL","DIV","MOD","SHL","SHR","SAR"].includes(mn)) {
        need(3);
        word = op | (reg(args[0], lineNo) << 8) | (reg(args[1], lineNo) << 5) | (reg(args[2], lineNo) << 2);
      } else if (mn === "CMP") { need(2); word = op | (reg(args[0], lineNo) << 8) | (reg(args[1], lineNo) << 5); }
      else if (mn === "LOAD" || mn === "STORE") {
        need(2);
        const mem = args[1].match(/^\[\s*(r[0-7])\s*(?:([+-])\s*(0x[0-9a-fA-F]+|0b[01]+|\d+))?\s*\]$/i);
        if (!mem) throw new Error("line " + lineNo + ": bad memory operand " + args[1]);
        let off = mem[3] ? parseNumber(mem[3]) : 0;
        if (mem[2] === "-") off = -off;
        if (off < -16 || off > 15) throw new Error("line " + lineNo + ": offset out of range " + off);
        word = op | (reg(args[0], lineNo) << 8) | (reg(mem[1], lineNo) << 5) | (off & 31);
      } else if (mn === "PUSH" || mn === "POP") { need(1); word = op | (reg(args[0], lineNo) << 8); }
      else if (["CALL","JMP","JZ","JNZ","JC"].includes(mn)) {
        need(1);
        let target = parseNumber(args[0]);
        if (target === null) {
          if (!(args[0] in labels)) throw new Error("line " + lineNo + ": unknown label " + args[0]);
          target = labels[args[0]];
        }
        if (target < 0 || target > 65535) throw new Error("line " + lineNo + ": jump target out of range " + target);
        if (size === 2 || target > 2047) {
          const cond = { JMP: 0, JZ: 1, JNZ: 2, JC: 3, CALL: 4 }[mn];
          emit(a, (5 << 8) | (cond << 5), lineNo);
          emit(a + 1, target, lineNo);
          continue;
        }
        word = op | target;
      } else if (mn === "IN" || mn === "OUT") {
        need(2);
        const port = parseNumber(mn === "IN" ? args[1] : args[0]);
        if (port === null || port < 0 || port > 4) throw new Error("line " + lineNo + ": port out of range (0 to 4)");
        word = op | (reg(mn === "IN" ? args[0] : args[1], lineNo) << 8) | port;
      }
      else throw new Error("line " + lineNo + ": unhandled " + mn);
      emit(a, word, lineNo);
    }
    words.sort((x, y) => x.addr - y.addr);
    const maxAddr = words.reduce((mx, w) => Math.max(mx, w.addr), -1);
    const image = new Array(maxAddr + 1).fill(0);
    for (const w of words) image[w.addr] = w.word;
    return { image, labels, words };
  }

  const api = {
    NAND, NOT, AND, OR, XOR, XNOR, MUX, bits, value, depthOf, resetStats, stats,
    fullAdder, rippleAdder, claAdder, subtractor, barrelShift, multiplier, divider,
    ALU_OPS, alu, aluEval, unitStats, exportNetlist, faultCoverage,
    OPCODES, OP, CPU, assemble
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.Ryuu16 = api;
})(typeof window !== "undefined" ? window : globalThis);
