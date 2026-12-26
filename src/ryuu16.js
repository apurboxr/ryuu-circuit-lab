// Ryuu16 — original 16-bit pure-NAND datapath CPU for Ryuu Circuit Lab.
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
      this.pendingIrq = -1;
      this.irqVectorBase = 0x0100;
      this.uartTx = [];
      this.uartRx = [];
      this.trace = [];
      this.cache = new Array(256).fill(null); // {tag, word}
      this.cacheHits = 0;
      this.cacheMisses = 0;
    }
    loadProgram(words, base) {
      base = base || 0;
      this.cache = new Array(256).fill(null); // ROM changed: no stale fetch
      words.forEach((w, i) => { this.rom[base + i] = w & 0xffff; });
      this.pc = base;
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
    pushWord(v) { this.sp = (this.sp - 1) & 0xffff; this.ram[this.sp] = v & 0xffff; }
    popWord() { const v = this.ram[this.sp]; this.sp = (this.sp + 1) & 0xffff; return v; }
    setFlagsFromAlu(r) {
      this.flags.Z = r.zero; this.flags.N = r.negative;
      this.flags.C = r.carry; this.flags.V = r.overflow;
    }
    raiseInterrupt(n) { this.pendingIrq = n; }
    step() {
      if (this.halted) return false;
      if (this.pendingIrq >= 0 && this.interruptsEnabled) {
        const irq = this.pendingIrq;
        this.pendingIrq = -1;
        this.interruptsEnabled = false;
        this.pushWord(this.pc);
        this.pushWord((this.flags.Z << 3) | (this.flags.N << 2) | (this.flags.C << 1) | this.flags.V);
        this.pc = this.irqVectorBase + irq;
        this.cycles++;
        this.trace.push({ cycle: this.cycles, pc: this.pc, op: "IRQ" + irq });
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
      if (aluOps[name]) {
        const r = aluEval(this.regs[rs], this.regs[rt], aluOps[name], 16);
        this.regs[rd] = r.result;
        this.setFlagsFromAlu(r);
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
          else if (port === 1) this.regs[rd] = this.uartRx.length ? 1 : 0;
          else if (port === 2) this.regs[rd] = this.cycles & 0xffff;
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
      this.trace.push({ cycle: this.cycles, pc: pcBefore, op: name, rd, value: this.regs[rd],
        Z: this.flags.Z, N: this.flags.N, C: this.flags.C, V: this.flags.V });
      return !this.halted;
    }
    run(maxSteps) {
      let steps = 0;
      while (!this.halted && steps < (maxSteps || 100000)) { this.step(); steps++; }
      return steps;
    }
    uartText() { return String.fromCharCode.apply(null, this.uartTx); }
    toVCD() {
      let out = "$timescale 1ns $end\n$scope module ryuu16 $end\n" +
        "$var wire 16 ! pc $end\n$var wire 1 \" z $end\n$upscope $end\n$enddefinitions $end\n";
      for (const t of this.trace) {
        out += "#" + t.cycle + "\nb" + (t.pc || 0).toString(2).padStart(16, "0") + " !\n" + (t.Z || 0) + "\"\n";
      }
      return out;
    }
  }

  // ---------- Assembler ----------
  function parseNumber(s) {
    s = s.trim();
    if (/^-?0x[0-9a-fA-F]+$/.test(s)) return parseInt(s, 16);
    if (/^-?\d+$/.test(s)) return parseInt(s, 10);
    return null;
  }
  function assemble(source) {
    const lines = source.split("\n");
    const labels = {};
    const items = [];
    let addr = 0;
    for (let raw of lines) {
      let line = raw.split(";")[0].trim();
      if (!line) continue;
      const labelMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
      if (labelMatch) {
        if (labelMatch[1] in labels) throw new Error("duplicate label " + labelMatch[1]);
        labels[labelMatch[1]] = addr;
        line = labelMatch[2].trim();
        if (!line) continue;
      }
      if (/^\.org\s+/i.test(line)) { addr = parseNumber(line.split(/\s+/)[1]);
        if (addr === null || addr < 0 || addr > 65535) throw new Error(".org out of range");
        continue; }
      items.push({ addr, line });
      addr++;
    }
    const words = [];
    const reg = (s) => {
      const m = s.trim().match(/^r([0-7])$/i);
      if (!m) throw new Error("bad register " + s);
      return parseInt(m[1], 10);
    };
    for (const { addr: a, line } of items) {
      const m = line.match(/^([A-Za-z]+)\s*(.*)$/);
      const mn = m[1].toUpperCase();
      const rest = m[2].trim();
      const args = rest ? rest.split(",").map((s) => s.trim()) : [];
      if (!(mn in OP)) throw new Error("unknown mnemonic " + mn);
      const op = OP[mn] << 11;
      let word;
      if (["NOP","RET","HALT","EI","DI","IRET"].includes(mn)) word = op;
      else if (mn === "MOV") word = op | (reg(args[0]) << 8) | (reg(args[1]) << 5);
      else if (mn === "LDI" || mn === "LUI") {
        const imm = parseNumber(args[1]);
        if (imm === null || imm < 0 || imm > 255) throw new Error(mn + " imm8 out of range: " + args[1]);
        word = op | (reg(args[0]) << 8) | imm;
      } else if (["ADD","SUB","AND","OR","XOR","MUL","DIV","MOD","SHL","SHR","SAR"].includes(mn)) {
        word = op | (reg(args[0]) << 8) | (reg(args[1]) << 5) | (reg(args[2]) << 2);
      } else if (mn === "CMP") word = op | (reg(args[0]) << 8) | (reg(args[1]) << 5);
      else if (mn === "LOAD" || mn === "STORE") {
        const mem = args[1].match(/^\[\s*(r[0-7])\s*(?:([+-])\s*(\d+))?\s*\]$/i);
        if (!mem) throw new Error("bad memory operand " + args[1]);
        let off = mem[3] ? parseInt(mem[3], 10) : 0;
        if (mem[2] === "-") off = -off;
        if (off < -16 || off > 15) throw new Error("offset out of range " + off);
        word = op | (reg(args[0]) << 8) | (reg(mem[1]) << 5) | (off & 31);
      } else if (mn === "PUSH" || mn === "POP") word = op | (reg(args[0]) << 8);
      else if (["CALL","JMP","JZ","JNZ","JC"].includes(mn)) {
        let target = parseNumber(args[0]);
        if (target === null) {
          if (!(args[0] in labels)) throw new Error("unknown label " + args[0]);
          target = labels[args[0]];
        }
        if (target < 0 || target > 2047) throw new Error("jump target out of range " + target);
        word = op | target;
      } else if (mn === "IN" || mn === "OUT") {
        const port = parseNumber(mn === "IN" ? args[1] : args[0]);
        if (port === null || port < 0 || port > 31) throw new Error("port out of range");
        word = op | (reg(mn === "IN" ? args[0] : args[1]) << 8) | port;
      }
      else throw new Error("unhandled " + mn);
      words.push({ addr: a, word: word & 0xffff });
    }
    const maxAddr = words.reduce((mx, w) => Math.max(mx, w.addr), -1);
    const image = new Array(maxAddr + 1).fill(0);
    for (const w of words) image[w.addr] = w.word;
    return { image, labels };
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
