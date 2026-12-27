// TapeNAND EDA workbench tests. Run: node test_eda.js
"use strict";
const E = require("./src/eda.js");
const R = require("./src/ryuu16.js");
let checks = 0, failures = 0;
function eq(got, want, label) {
  checks++;
  if (got !== want) { failures++; console.log("FAIL", label, "got", got, "want", want); }
}
function ok(cond, label) { eq(!!cond, true, label); }

// Schematic netlists evaluate correctly against arithmetic.
for (const unit of E.SCHEMATIC_UNITS) {
  const sch = E.buildSchematic(unit);
  ok(sch.gateCount > 0, unit + " gates");
  eq(sch.gates.length, sch.gateCount, unit + " count");
  ok(sch.gates.every(g => g.type === "NAND"), unit + " pure NAND");
}
{
  const sch = E.buildSchematic("cla8");
  for (const [a, b] of E.makeVectors(64, 8)) {
    const out = E.evalNetlist(sch, E.inputValuesFor(sch, a, b, 0));
    let sum = 0; for (let i = 0; i < 8; i++) sum += (out["sum" + i] || 0) << i;
    eq(sum + (out.carry << 8), a + b, "cla8 netlist " + a + "+" + b);
  }
  const mul = E.buildSchematic("multiplier4");
  for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
    const out = E.evalNetlist(mul, E.inputValuesFor(mul, a, b, 0));
    let p = 0; for (let i = 0; i < 8; i++) p += (out["prod" + i] || 0) << i;
    eq(p, a * b, "mul4 netlist " + a + "x" + b);
  }
}
// Netlist exports.
for (const fmt of ["json", "verilog", "blif"]) {
  const text = E.exportNetlist("cla8", fmt);
  ok(text.length > 500, fmt + " length");
  if (fmt === "verilog") {
    ok(text.includes("module ryuu_cla8"), "verilog module");
    eq((text.match(/assign n\d+ = ~\(/g) || []).length,
       E.buildSchematic("cla8").gateCount, "verilog gate assigns");
  }
  if (fmt === "blif") ok(text.includes(".model ryuu_cla8") && text.includes(".end"), "blif model");
  if (fmt === "json") eq(JSON.parse(text).unit, "cla8", "json unit");
}
// Timing report.
{
  const t = E.timingReport(0.1, 100);
  eq(t.rows.length, 6, "timing rows");
  const cla = t.rows.find(r => r.unit === "claAdder16");
  eq(cla.depth, 22, "cla depth");
  ok(cla.fmaxMHz > 400, "cla fmax");
  ok(t.rows.every(r => r.slackNs !== null), "slack present");
}
// Gate level fault coverage, real stuck at simulation.
for (const unit of ["fullAdder", "multiplier4", "cla8"]) {
  const f = E.gateFaultCoverage(unit, 48);
  console.log(unit, "fault coverage", f.detected + "/" + f.total, f.percent + "%");
  eq(f.total, f.gates * 2, unit + " fault total");
  ok(f.percent >= 70, unit + " fault percent " + f.percent);
}
// Logic simulator.
eq(E.simulate("cla16", 40000, 30000).result, (70000) & 0xffff, "sim cla16");
eq(E.simulate("cla16", 40000, 30000).carry, 1, "sim cla carry");
eq(E.simulate("alu16", 9, 7, "MUL").result, 63, "sim alu mul");
eq(E.simulate("div16", 100, 7).result, 14, "sim div");
eq(E.simulate("div16", 100, 7).remainder, 2, "sim mod");
eq(E.simulateSweep("alu8", "ADD", 16).length, 16, "sweep length");
ok(E.simulateSweep("alu8", "ADD", 32).every(r => r.result === ((r.a + r.b) & 0xff)), "sweep add");
// VCD and waveform from a real CPU run.
{
  const cpu = new R.CPU();
  cpu.loadProgram(R.assemble("LDI r1, 40\nLDI r2, 2\nADD r3, r1, r2\nHALT").image, 0);
  cpu.run(1000);
  eq(cpu.regs[3], 42, "cpu for vcd");
  const vcd = E.vcdFromTrace(cpu.trace);
  ok(vcd.includes("$timescale") && vcd.includes("rd_value"), "vcd header");
  ok((vcd.match(/^#\d+$/gm) || []).length >= 4, "vcd timestamps");
  const series = E.waveformSeries(cpu.trace);
  eq(series.length, 6, "waveform signals");
  ok(series.every(s => s.values.length === cpu.trace.length), "waveform lengths");
}
// Schematic layout.
{
  const sch = E.buildSchematic("alu4");
  const layout = E.schematicLayout(sch);
  eq(layout.nodes.length, sch.gateCount, "layout nodes");
  eq(layout.maxDepth, sch.maxDepth, "layout depth");
}
// Regression: constants are declared, alu4 netlist matches ALU, cache reload.
{
  for (const unit of E.SCHEMATIC_UNITS) {
    const sch = E.buildSchematic(unit);
    const ids = new Set([...sch.inputs.map(i=>i.id), ...sch.gates.map(g=>g.id), ...sch.consts.map(c=>c.id)]);
    ok(sch.gates.every(g=>g.in.every(i=>ids.has(i))), unit + " no undefined wires");
  }
  const sch = E.buildSchematic("alu4");
  let bad = 0;
  for (let op=0;op<16;op++) for (let x=0;x<16;x++) for (let y=0;y<16;y++) {
    const o = E.evalNetlist(sch, E.inputValuesFor(sch,x,y,op));
    let v=0; for(let i=0;i<4;i++) v+=(o["out"+i]||0)<<i;
    if (v !== R.aluEval(x,y,R.ALU_OPS[op],4).result) bad++;
  }
  eq(bad, 0, "alu4 netlist exhaustive");
  const cpu = new R.CPU();
  cpu.loadProgram(R.assemble("LDI r1, 7\nHALT").image); cpu.run();
  cpu.loadProgram(R.assemble("LDI r1, 9\nHALT").image); cpu.halted=false; cpu.run();
  eq(cpu.regs[1], 9, "cache invalidated on reload");
}

// Audit regressions: masking, depth includes carry/remainder, undefined wires.
{
  eq(E.simulate("alu8", 0x1ff, 1, "ADD").a, 0xff, "sim input masked");
  eq(E.simulate("cla16", 40000, 30000).depth, 22, "sim cla depth");
  eq(E.simulate("div16", 100, 7).depth, 613, "sim div depth incl remainder");
  let threw = 0;
  try { E.simulate("alu16", 1.5, 2, "ADD"); } catch (e) { threw = 1; }
  eq(threw, 1, "sim rejects non integer");
  threw = 0;
  const sch = E.buildSchematic("fullAdder");
  sch.gates[0].in[0] = 999999;
  try { E.evalNetlist(sch, E.inputValuesFor(sch, 1, 0, 0)); } catch (e) { threw = 1; }
  eq(threw, 1, "evalNetlist rejects undefined wire");
  threw = 0;
  try { E.timingReport(0, 100); } catch (e) { threw = 1; }
  eq(threw, 1, "timing rejects zero delay");
  const f = E.gateFaultCoverage("alu4", 48);
  ok(f.total > 0 && f.percent > 0, "alu4 fault coverage runs all opcodes");
  console.log("alu4 fault coverage", f.detected + "/" + f.total, f.percent + "%");
}
// Fresh audit 2026-12-27 regressions.
{
  let threw = 0;
  try { E.exportNetlist("cla8", "bogus"); } catch (e) { threw = 1; }
  eq(threw, 1, "unknown netlist format rejected");
  threw = 0;
  try { E.timingReport(0.1, Infinity); } catch (e) { threw = 1; }
  eq(threw, 1, "infinite clock rejected");
  threw = 0;
  try { E.timingReport(0.1, "100"); } catch (e) { threw = 1; }
  eq(threw, 1, "string clock rejected");
  threw = 0;
  try { E.evalNetlist({inputs:[],consts:[],gates:[],outputs:[{name:"x",id:99}]}, {}); } catch (e) { threw = 1; }
  eq(threw, 1, "undefined output wire rejected");
  threw = 0;
  const sch2 = E.buildSchematic("fullAdder");
  try { E.evalNetlist(sch2, E.inputValuesFor(sch2, 1, 1, 0), {gateId: sch2.gates[0].id, value: 5}); } catch (e) { threw = 1; }
  eq(threw, 1, "bad stuck value rejected");
  threw = 0;
  try { E.makeVectors(-1, 8); } catch (e) { threw = 1; }
  eq(threw, 1, "negative vector count rejected");
  eq(E.simulateSweep("alu8", "ADD", 0).length, 0, "sweep count 0 is empty");
  threw = 0;
  try { E.simulate("bogus", 1, 1); } catch (e) { threw = 1; }
  eq(threw, 1, "unknown simulate unit rejected");
  ok(!E.vcdFromTrace([{cycle:1,pc:-1,value:-2,Z:2,N:0,C:0,V:0}]).includes("-"), "vcd values masked");
}
console.log("TOTAL: " + checks + " checks, " + failures + " failures");
console.log(failures ? "FAIL" : "ALL PASS");
process.exit(failures ? 1 : 0);
