// TapeNAND EDA workbench, original logic simulator, waveform, schematic,
// netlist/VCD export, timing and gate-level fault tools for Ryuu16.
// No third-party code. Works in browser (window.RyuuEDA) and Node.
(function (global) {
  "use strict";
  const R = (typeof module !== "undefined" && module.exports)
    ? require("./ryuu16.js") : global.Ryuu16;
  if (!R) throw new Error("Ryuu16 must load before RyuuEDA");

  const SCHEMATIC_UNITS = ["fullAdder", "ripple8", "cla8", "multiplier4", "alu4"];

  function buildSchematic(unit) {
    R.resetStats(true);
    let inputs = [], outputs = [];
    const namedBits = (name, width, val) => {
      const bs = R.bits(val || 0, width);
      bs.forEach((s, i) => inputs.push({ name: name + i, id: s.id }));
      return bs;
    };
    const namedOut = (name, bs) => bs.forEach((s, i) => outputs.push({ name: name + i, id: s.id }));
    if (unit === "fullAdder") {
      const a = namedBits("a", 1, 1)[0], b = namedBits("b", 1, 0)[0], c = namedBits("cin", 1, 1)[0];
      const r = R.fullAdder(a, b, c);
      outputs = [{ name: "sum", id: r.sum.id }, { name: "carry", id: r.carry.id }];
    } else if (unit === "ripple8" || unit === "cla8") {
      const A = namedBits("a", 8, 0x5a), B = namedBits("b", 8, 0xa5);
      const cin = namedBits("cin", 1, 0)[0];
      const r = unit === "ripple8" ? R.rippleAdder(A, B, cin) : R.claAdder(A, B, cin);
      namedOut("sum", r.sum); outputs.push({ name: "carry", id: r.carry.id });
    } else if (unit === "multiplier4") {
      const A = namedBits("a", 4, 9), B = namedBits("b", 4, 7);
      namedOut("prod", R.multiplier(A, B));
    } else if (unit === "alu4") {
      const A = namedBits("a", 4, 9), B = namedBits("b", 4, 7), op = namedBits("op", 4, 0);
      const r = R.alu(A, B, op);
      namedOut("out", r.out);
      outputs.push({ name: "carry", id: r.carry.id }, { name: "zero", id: r.zero.id });
    } else throw new Error("unknown schematic unit " + unit);
    const gates = R.stats().netlist;
    const consts = R.stats().consts;
    R.resetStats(false);
    const maxDepth = gates.reduce((m, g) => Math.max(m, g.depth), 0);
    return { unit, gates, consts, inputs, outputs, gateCount: gates.length, maxDepth };
  }

  // Evaluate a recorded NAND netlist. inputValues: {signalId: 0|1}.
  // stuck: optional {gateId, value} forcing that gate output.
  function evalNetlist(schematic, inputValues, stuck) {
    if (stuck && stuck.value !== 0 && stuck.value !== 1)
      throw new Error("stuck value must be 0 or 1");
    const v = new Map();
    for (const inp of schematic.inputs) v.set(inp.id, inputValues[inp.id] ? 1 : 0);
    for (const c of (schematic.consts || [])) v.set(c.id, c.value);
    for (const g of schematic.gates) {
      if (!v.has(g.in[0]) || !v.has(g.in[1]))
        throw new Error("netlist gate " + g.id + " has an undefined input wire");
      let out = (v.get(g.in[0]) & v.get(g.in[1])) ? 0 : 1;
      if (stuck && stuck.gateId === g.id) out = stuck.value;
      v.set(g.id, out);
    }
    const out = {};
    for (const o of schematic.outputs) {
      if (!v.has(o.id)) throw new Error("netlist output " + o.name + " has an undefined wire");
      out[o.name] = v.get(o.id);
    }
    return out;
  }

  function inputValuesFor(schematic, a, b, extra) {
    const vals = {};
    for (const inp of schematic.inputs) {
      const m = inp.name.match(/^([a-z]+)(\d+)$/);
      const base = m ? m[1] : inp.name, idx = m ? +m[2] : 0;
      if (base === "a") vals[inp.id] = (a >> idx) & 1;
      else if (base === "b") vals[inp.id] = (b >> idx) & 1;
      else if (base === "op") vals[inp.id] = ((extra || 0) >> idx) & 1;
      else vals[inp.id] = extra ? 1 : 0; // cin
    }
    return vals;
  }

  // Deterministic vector set, seeded LCG so reports are reproducible.
  function makeVectors(count, width, seed) {
    if (!Number.isInteger(count) || count < 0) throw new Error("vector count must be a non-negative integer");
    if (!Number.isInteger(width) || width < 1 || width > 16) throw new Error("vector width must be 1 to 16");
    let s = seed || 0x2545f491;
    const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s; };
    const mask = (1 << width) - 1, out = [[0, 0], [mask, mask], [mask, 1], [1, mask]];
    while (out.length < count) out.push([rnd() & mask, rnd() & mask]);
    return out.slice(0, count);
  }

  // True gate-level stuck-at fault simulation on the recorded netlist.
  function gateFaultCoverage(unit, vectorCount) {
    const sch = buildSchematic(unit);
    const width = unit === "fullAdder" ? 1 : (unit === "ripple8" || unit === "cla8") ? 8 : 4;
    const vectors = makeVectors(vectorCount === undefined ? 48 : vectorCount, width);
    if (!vectors.length) throw new Error("fault coverage needs at least one vector");
    // alu4: cycle all 16 opcodes. Adders: alternate carry-in.
    const extraFor = (i) => unit === "alu4" ? (i % 16) : (i & 1);
    const good = vectors.map(([a, b], i) =>
      JSON.stringify(evalNetlist(sch, inputValuesFor(sch, a, b, extraFor(i)))));
    let detected = 0;
    const undetected = [];
    for (const g of sch.gates) {
      for (const stuckVal of [0, 1]) {
        let hit = false;
        for (let i = 0; i < vectors.length && !hit; i++) {
          const faulty = JSON.stringify(evalNetlist(
            sch, inputValuesFor(sch, vectors[i][0], vectors[i][1], extraFor(i)),
            { gateId: g.id, value: stuckVal }));
          if (faulty !== good[i]) hit = true;
        }
        if (hit) detected++; else undetected.push(g.id + ":sa" + stuckVal);
      }
    }
    const total = sch.gates.length * 2;
    return { unit, gates: sch.gates.length, vectors: vectors.length,
      detected, total, percent: +(100 * detected / total).toFixed(2),
      undetectedSample: undetected.slice(0, 10) };
  }

  function timingReport(gateDelayNs, clockMHz) {
    const delay = gateDelayNs === undefined ? 0.1 : gateDelayNs;
    if (typeof delay !== "number" || !(delay > 0) || !Number.isFinite(delay))
      throw new Error("gate delay must be positive");
    if (clockMHz !== undefined && clockMHz !== null &&
        (typeof clockMHz !== "number" || !(clockMHz > 0) || !Number.isFinite(clockMHz)))
      throw new Error("clock MHz must be positive");
    const periodNs = clockMHz ? 1000 / clockMHz : null;
    const units = R.unitStats();
    const rows = Object.keys(units).filter(k => typeof units[k] === "object").map(name => {
      const u = units[name];
      const critNs = +(u.depth * delay).toFixed(3);
      return { unit: name, gates: u.gates, depth: u.depth, criticalPathNs: critNs,
        fmaxMHz: +(1000 / critNs).toFixed(1),
        slackNs: periodNs === null ? null : +(periodNs - critNs).toFixed(3) };
    });
    return { assumedGateDelayNs: delay, clockMHz: clockMHz || null, rows };
  }

  function netlistJSON(sch) {
    return JSON.stringify({ unit: sch.unit, gateCount: sch.gateCount,
      maxDepth: sch.maxDepth, inputs: sch.inputs, outputs: sch.outputs,
      consts: sch.consts || [], gates: sch.gates }, null, 2);
  }
  function netlistVerilog(sch) {
    const ins = sch.inputs.map(i => "in_" + i.name).join(", ");
    const outs = sch.outputs.map(o => "out_" + o.name).join(", ");
    let s = "// Ryuu16 " + sch.unit + " gate netlist, " + sch.gateCount + " NAND gates\n";
    s += "module ryuu_" + sch.unit + "(" + ins + ", " + outs + ");\n";
    s += "  input " + ins + ";\n  output " + outs + ";\n";
    const nameOf = new Map();
    sch.inputs.forEach(i => nameOf.set(i.id, "in_" + i.name));
    sch.gates.forEach(g => nameOf.set(g.id, "n" + g.id));
    (sch.consts || []).forEach(c => nameOf.set(c.id, "n" + c.id));
    s += "  wire " + sch.gates.concat(sch.consts || []).map(g => "n" + g.id).join(", ") + ";\n";
    for (const c of (sch.consts || [])) s += "  assign n" + c.id + " = 1'b" + c.value + ";\n";
    for (const g of sch.gates)
      s += "  assign n" + g.id + " = ~(" + nameOf.get(g.in[0]) + " & " + nameOf.get(g.in[1]) + ");\n";
    for (const o of sch.outputs) s += "  assign out_" + o.name + " = " + nameOf.get(o.id) + ";\n";
    return s + "endmodule\n";
  }
  function netlistBLIF(sch) {
    const nameOf = new Map();
    sch.inputs.forEach(i => nameOf.set(i.id, "in_" + i.name));
    sch.gates.forEach(g => nameOf.set(g.id, "n" + g.id));
    (sch.consts || []).forEach(c => nameOf.set(c.id, "n" + c.id));
    let s = ".model ryuu_" + sch.unit + "\n";
    s += ".inputs " + sch.inputs.map(i => "in_" + i.name).join(" ") + "\n";
    s += ".outputs " + sch.outputs.map(o => "out_" + o.name).join(" ") + "\n";
    for (const c of (sch.consts || []))
      s += ".names n" + c.id + "\n" + (c.value ? "1\n" : "");
    for (const g of sch.gates) {
      s += ".names " + nameOf.get(g.in[0]) + " " + nameOf.get(g.in[1]) + " n" + g.id + "\n00 1\n01 1\n10 1\n";
    }
    for (const o of sch.outputs)
      s += ".names " + nameOf.get(o.id) + " out_" + o.name + "\n1 1\n";
    return s + ".end\n";
  }
  function exportNetlist(unit, format) {
    if (!["verilog", "blif", "json"].includes(format))
      throw new Error("unknown netlist format " + format);
    const sch = buildSchematic(unit);
    if (format === "verilog") return netlistVerilog(sch);
    if (format === "blif") return netlistBLIF(sch);
    return netlistJSON(sch);
  }

  // Rich VCD from a CPU trace: pc, rd value, flags.
  function vcdFromTrace(trace) {
    let s = "$timescale 1ns $end\n$scope module ryuu16 $end\n" +
      "$var wire 16 ! pc $end\n$var wire 16 \" rd_value $end\n" +
      "$var wire 1 # z $end\n$var wire 1 $ n $end\n$var wire 1 % c $end\n$var wire 1 & v $end\n" +
      "$upscope $end\n$enddefinitions $end\n$dumpvars\nb0 !\nb0 \"\n0#\n0$\n0%\n0&\n$end\n";
    for (const t of trace) {
      s += "#" + t.cycle + "\nb" + ((t.pc || 0) & 0xffff).toString(2).padStart(16, "0") + " !\n" +
        "b" + ((t.value || 0) & 0xffff).toString(2).padStart(16, "0") + " \"\n" +
        ((t.Z || 0) & 1) + "#\n" + ((t.N || 0) & 1) + "$\n" + ((t.C || 0) & 1) + "%\n" + ((t.V || 0) & 1) + "&\n";
    }
    return s;
  }

  // Waveform series for canvas rendering.
  function waveformSeries(trace) {
    return [
      { name: "pc", width: 16, values: trace.map(t => t.pc || 0) },
      { name: "rd", width: 16, values: trace.map(t => t.value || 0) },
      { name: "Z", width: 1, values: trace.map(t => t.Z || 0) },
      { name: "N", width: 1, values: trace.map(t => t.N || 0) },
      { name: "C", width: 1, values: trace.map(t => t.C || 0) },
      { name: "V", width: 1, values: trace.map(t => t.V || 0) }
    ];
  }

  // Logic simulator: evaluate one unit, or sweep vectors.
  const SIM_UNITS = ["alu16", "alu8", "alu4", "cla16", "ripple16", "cla8", "ripple8", "mul16", "div16"];
  function simulate(unit, a, b, op) {
    if (!SIM_UNITS.includes(unit)) throw new Error("unknown simulate unit " + unit);
    if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error("inputs must be integers");
    const inWidth = unit.endsWith("4") ? 4 : unit.endsWith("8") ? 8 : 16;
    const mask = (1 << inWidth) - 1;
    a &= mask; b &= mask; // inputs are width sized, echoed masked
    R.resetStats(false);
    let result, extra = {};
    if (unit === "alu16" || unit === "alu4" || unit === "alu8") {
      const width = unit === "alu16" ? 16 : unit === "alu8" ? 8 : 4;
      const r = R.aluEval(a, b, op || "ADD", width);
      result = r.result; extra = r;
    } else if (unit === "ripple16" || unit === "cla16" || unit === "ripple8" || unit === "cla8") {
      const width = unit.endsWith("16") ? 16 : 8;
      const fn = unit.startsWith("cla") ? R.claAdder : R.rippleAdder;
      const r = fn(R.bits(a, width), R.bits(b, width), R.bits(0, 1)[0]);
      result = R.value(r.sum); extra = { carry: r.carry.v, depth: Math.max(R.depthOf(r.sum), r.carry.d) };
    } else if (unit === "mul16") {
      const r = R.multiplier(R.bits(a, 16), R.bits(b, 16));
      result = R.value(r); extra = { depth: R.depthOf(r) };
    } else if (unit === "div16") {
      const r = R.divider(R.bits(a, 16), R.bits(b, 16));
      result = R.value(r.quotient);
      extra = { remainder: R.value(r.remainder), depth: Math.max(R.depthOf(r.quotient), R.depthOf(r.remainder)) };
    } else throw new Error("unknown simulate unit " + unit);
    return Object.assign({ unit, a, b, op: op || null, result,
      gates: R.stats().gates }, extra);
  }
  function simulateSweep(unit, op, count) {
    if (!SIM_UNITS.includes(unit)) throw new Error("unknown simulate unit " + unit);
    const width = unit.endsWith("4") ? 4 : unit.endsWith("8") ? 8 : 16;
    return makeVectors(count === undefined ? 16 : count, width).map(([a, b]) => simulate(unit, a, b, op));
  }

  // Schematic layout: x by logic depth, y by order within depth.
  function schematicLayout(sch) {
    const byDepth = new Map();
    for (const g of sch.gates) {
      if (!byDepth.has(g.depth)) byDepth.set(g.depth, []);
      byDepth.get(g.depth).push(g);
    }
    const nodes = [];
    for (const [depth, gs] of byDepth)
      gs.forEach((g, i) => nodes.push({ id: g.id, depth, row: i, rows: gs.length, inputs: g.in }));
    return { nodes, maxDepth: sch.maxDepth,
      maxRows: byDepth.size ? Math.max.apply(null, Array.from(byDepth.values()).map(g => g.length)) : 0 };
  }

  const api = { SCHEMATIC_UNITS, buildSchematic, evalNetlist, inputValuesFor,
    makeVectors, gateFaultCoverage, timingReport, exportNetlist,
    netlistJSON, netlistVerilog, netlistBLIF, vcdFromTrace, waveformSeries,
    simulate, simulateSweep, schematicLayout };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.RyuuEDA = api;
})(typeof window !== "undefined" ? window : globalThis);
