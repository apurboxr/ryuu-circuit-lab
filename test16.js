// Ryuu16 verification suite. Every check compares the NAND network or CPU
// against an independent arithmetic reference. Prints only the summary.
const R = require("./src/ryuu16.js");

let checks = 0;
let failures = 0;
function check(name, got, want) {
  checks++;
  if (got !== want) {
    failures++;
    if (failures <= 20) console.log(`FAIL ${name} got=${got} want=${want}`);
  }
}
function section(name, fn) {
  const before = checks;
  const t0 = Date.now();
  fn();
  console.log(`${name}: ${checks - before} checks (${Date.now() - t0} ms)`);
}

// Deterministic pseudo random generator for structured sampling.
let seed = 0x12345678;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed; }

// Exhaustive 8-bit ripple and CLA adders, all a and b.
section("exhaustive 8-bit ripple adder", () => {
  for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) {
    const r = R.rippleAdder(R.bits(a, 8), R.bits(b, 8), R.bits(0, 1)[0]);
    check(`ripple8 ${a}+${b}`, R.value(r.sum) + (r.carry.v << 8), a + b);
  }
});
section("exhaustive 8-bit CLA adder", () => {
  for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) {
    const r = R.claAdder(R.bits(a, 8), R.bits(b, 8), R.bits(0, 1)[0]);
    check(`cla8 ${a}+${b}`, R.value(r.sum) + (r.carry.v << 8), a + b);
  }
});
// Exhaustive 16-bit increment over every value, and NOT over every value.
section("exhaustive 16-bit INC and NOT", () => {
  const one = R.bits(1, 16);
  for (let a = 0; a < 65536; a++) {
    const inc = R.rippleAdder(R.bits(a, 16), one, R.bits(0, 1)[0]);
    check(`inc16 ${a}`, R.value(inc.sum), (a + 1) & 0xffff);
    check(`not16 ${a}`, R.value(R.bits(a, 16).map(R.NOT)), (~a) & 0xffff);
  }
});
// Exhaustive 4-bit ALU, every op, every a and b.
section("exhaustive 4-bit ALU all ops", () => {
  const ref = {
    ADD: (a, b) => (a + b) & 15, SUB: (a, b) => (a - b) & 15,
    AND: (a, b) => a & b, OR: (a, b) => a | b, XOR: (a, b) => a ^ b,
    NOT: (a) => (~a) & 15, INC: (a) => (a + 1) & 15, DEC: (a) => (a - 1) & 15,
    SHL: (a, b) => (a << (b & 3)) & 15, SHR: (a, b) => a >> (b & 3),
    SAR: (a, b) => ((a & 8 ? a - 16 : a) >> (b & 3)) & 15,
    ROL: (a, b) => { const s = b & 3; return ((a << s) | (a >> ((4 - s) & 3))) & 15; },
    MUL: (a, b) => (a * b) & 15,
    DIV: (a, b) => (b === 0 ? 15 : Math.floor(a / b)),
    MOD: (a, b) => (b === 0 ? a : a % b),
    PASS: (a) => a
  };
  for (const op of R.ALU_OPS) {
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
      check(`alu4 ${op} ${a} ${b}`, R.aluEval(a, b, op, 4).result, ref[op](a, b));
    }
  }
});
// Exhaustive 8-bit multiplier, all a and b, full 16-bit product.
section("exhaustive 8-bit multiplier", () => {
  for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) {
    check(`mul8 ${a}*${b}`, R.value(R.multiplier(R.bits(a, 8), R.bits(b, 8))), a * b);
  }
});
// Exhaustive 8-bit divider over all dividends and a divisor set incl. zero.
section("divider 8-bit structured exhaustive", () => {
  const divisors = [0, 1, 2, 3, 5, 7, 10, 16, 37, 64, 100, 127, 128, 200, 255];
  for (const b of divisors) for (let a = 0; a < 256; a++) {
    const d = R.divider(R.bits(a, 8), R.bits(b, 8));
    check(`div8 ${a}/${b}`, R.value(d.quotient), b === 0 ? 255 : Math.floor(a / b));
    check(`mod8 ${a}%${b}`, R.value(d.remainder), b === 0 ? a : a % b);
  }
});
// 16-bit units: corners plus deterministic random sampling.
section("16-bit multiplier and divider sampling", () => {
  const corners = [0, 1, 2, 255, 256, 4095, 32767, 32768, 65535, 0x1234, 0x8000];
  const pairs = [];
  for (const a of corners) for (const b of corners) pairs.push([a, b]);
  for (let i = 0; i < 300; i++) pairs.push([rnd() & 0xffff, rnd() & 0xffff]);
  for (const [a, b] of pairs) {
    check(`mul16 ${a}*${b}`, R.value(R.multiplier(R.bits(a, 16), R.bits(b, 16))), a * b);
    const d = R.divider(R.bits(a, 16), R.bits(b, 16));
    check(`div16 ${a}/${b}`, R.value(d.quotient), b === 0 ? 65535 : Math.floor(a / b));
    check(`mod16 ${a}%${b}`, R.value(d.remainder), b === 0 ? a : a % b);
  }
});
section("16-bit ALU sampling and flags", () => {
  const ref = {
    ADD: (a, b) => (a + b) & 0xffff, SUB: (a, b) => (a - b) & 0xffff,
    AND: (a, b) => a & b, OR: (a, b) => a | b, XOR: (a, b) => a ^ b,
    NOT: (a) => (~a) & 0xffff, INC: (a) => (a + 1) & 0xffff, DEC: (a) => (a - 1) & 0xffff,
    SHL: (a, b) => (a << (b & 15)) & 0xffff, SHR: (a, b) => a >> (b & 15),
    SAR: (a, b) => ((a & 0x8000 ? a - 65536 : a) >> (b & 15)) & 0xffff,
    ROL: (a, b) => { const s = b & 15; return ((a << s) | (a >> ((16 - s) & 15))) & 0xffff; },
    MUL: (a, b) => (a * b) & 0xffff,
    DIV: (a, b) => (b === 0 ? 65535 : Math.floor(a / b)),
    MOD: (a, b) => (b === 0 ? a : a % b),
    PASS: (a) => a
  };
  for (let i = 0; i < 120; i++) {
    const a = rnd() & 0xffff, b = rnd() & 0xffff;
    for (const op of R.ALU_OPS) {
      const r = R.aluEval(a, b, op, 16);
      check(`alu16 ${op} ${a} ${b}`, r.result, ref[op](a, b));
      check(`alu16 Z ${op} ${a} ${b}`, r.zero, r.result === 0 ? 1 : 0);
      check(`alu16 N ${op} ${a} ${b}`, r.negative, (r.result >> 15) & 1);
    }
  }
  // overflow corners
  check("ovf add pos", R.aluEval(32767, 1, "ADD").overflow, 1);
  check("ovf add neg", R.aluEval(0x8000, 0xffff, "ADD").overflow, 1);
  check("ovf sub", R.aluEval(0x8000, 1, "SUB").overflow, 1);
  check("no ovf", R.aluEval(100, 200, "ADD").overflow, 0);
  check("carry add", R.aluEval(65535, 1, "ADD").carry, 1);
  check("borrow sub", R.aluEval(0, 1, "SUB").carry, 0);
});

// CPU programs through the assembler.
function runProgram(src, setup) {
  const cpu = new R.CPU();
  const { image } = R.assemble(src);
  cpu.loadProgram(image, 0);
  if (setup) setup(cpu);
  cpu.run(200000);
  return cpu;
}
section("CPU programs", () => {
  check("opcode count", R.OPCODES.length, 32);
  let cpu = runProgram(`
    LDI r1, 0
    LDI r2, 1
    LDI r3, 10
    LDI r4, 0
    LDI r5, 1
  loop:
    ADD r6, r1, r2
    MOV r1, r2
    MOV r2, r6
    ADD r4, r4, r5
    CMP r4, r3
    JNZ loop
    HALT`);
  check("fib(10)", cpu.regs[1], 55);
  check("fib halted", cpu.halted ? 1 : 0, 1);
  check("cache hits positive", cpu.cacheHits > 0 ? 1 : 0, 1);

  cpu = runProgram(`
    LDI r1, 0x2f
    LDI r2, 0x1e
  gcd:
    LDI r3, 0
    CMP r2, r3
    JZ done
    MOD r4, r1, r2
    MOV r1, r2
    MOV r2, r4
    JMP gcd
  done:
    HALT`);
  check("gcd(47,30)", cpu.regs[1], 1);

  cpu = runProgram(`
    LDI r1, 200
    LDI r2, 150
    MUL r3, r1, r2
    DIV r4, r3, r2
    HALT`);
  check("mul low", cpu.regs[3], 30000);
  check("div back", cpu.regs[4], 200);

  // bubble sort 6 words in RAM at 0x100, using LUI to form the base
  cpu = runProgram(`
    LDI r7, 0
    LUI r7, 1
    LDI r1, 6
    LDI r2, 0
    LDI r3, 1
  outer:
    LDI r4, 0
  inner:
    ADD r5, r7, r4
    LOAD r6, [r5+0]
    LOAD r0, [r5+1]
    CMP r0, r6
    JC noswap
    STORE r0, [r5+0]
    STORE r6, [r5+1]
  noswap:
    ADD r4, r4, r3
    LDI r6, 5
    CMP r4, r6
    JNZ inner
    ADD r2, r2, r3
    CMP r2, r1
    JNZ outer
    HALT`, (c) => {
    [42, 7, 99, 3, 58, 21].forEach((v, i) => { c.ram[0x100 + i] = v; });
  });
  check("sorted ram", [0,1,2,3,4,5].map((i) => cpu.ram[0x100 + i]).join(","), "3,7,21,42,58,99");

  // call, stack, UART out
  cpu = runProgram(`
    LDI r1, 82
    CALL emit
    LDI r1, 121
    CALL emit
    HALT
  emit:
    PUSH r2
    OUT 0, r1
    POP r2
    RET`);
  check("uart text", cpu.uartText(), "Ry");

  // interrupt: handler at vector base 0x100 increments r6
  const irqSrc = `
    EI
    LDI r1, 0
    LDI r2, 1
    LDI r3, 5
  spin:
    ADD r1, r1, r2
    CMP r1, r3
    JNZ spin
    HALT
    .org 256
    LDI r5, 1
    ADD r6, r6, r5
    IRET`;
  cpu = new R.CPU();
  cpu.loadProgram(R.assemble(irqSrc).image, 0);
  cpu.step(); cpu.step();
  cpu.raiseInterrupt(0);
  cpu.run(1000);
  check("irq handled", cpu.regs[6], 1);
  check("irq resumed and halted", cpu.halted ? 1 : 0, 1);

  // shifts and memory offset addressing
  cpu = runProgram(`
    LDI r1, 0x81
    LDI r2, 4
    SHL r3, r1, r2
    SHR r4, r3, r2
    LDI r5, 0
    LUI r5, 2
    STORE r3, [r5+3]
    LOAD r6, [r5+3]
    HALT`);
  check("shl", cpu.regs[3], 0x810);
  check("shr", cpu.regs[4], 0x81);
  check("load store offset", cpu.regs[6], 0x810);
  check("vcd has header", cpu.toVCD().includes("$timescale") ? 1 : 0, 1);
});

// Measured structural stats and netlist consistency.
section("structural stats", () => {
  const s = R.unitStats();
  console.log(JSON.stringify(s, null, 2));
  check("alu gates equals netlist gates", s.alu16.gates, s.alu16NetlistGates);
  check("cla depth beats ripple depth", s.claAdder16.depth < s.rippleAdder16.depth ? 1 : 0, 1);
  const nl = R.exportNetlist();
  check("netlist gate count", nl.gateCount, s.alu16.gates);
  check("netlist all NAND", nl.gates.every((g) => g.type === "NAND") ? 1 : 0, 1);
  const fc = R.faultCoverage([[0x1234, 0x5678, "ADD"], [1000, 37, "DIV"], [300, 400, "MUL"], [0x8001, 4, "SAR"]]);
  console.log(`fault coverage sample: ${fc.detected}/${fc.total} = ${fc.percent.toFixed(1)}%`);
  check("fault coverage measured", fc.total, 32);
});

console.log(`\nTOTAL: ${checks} checks, ${failures} failures`);
console.log(failures === 0 ? "ALL PASS" : "BROKEN");
process.exit(failures === 0 ? 0 : 1);
