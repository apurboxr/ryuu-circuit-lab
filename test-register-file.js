const { createRegisterFile4x8 } = require("./circuits.js");
let checks = 0, failed = 0;
function eq(got, want, label) { checks++; if (got !== want) { failed++; console.log("FAIL", label, got, want); } }

// Power up honesty: reading an unwritten register must throw.
try { createRegisterFile4x8().step(0, 0, 0); eq("no throw", "throw", "power up"); }
catch { eq("throw", "throw", "power up"); }

// Demo values: write four different values, then read each register back
// with write off and changing input data.
{
  const f = createRegisterFile4x8();
  const vals = [5, 254, 255, 0];
  vals.forEach((v, a) => eq(f.step(a, 1, v), v, "write addr " + a));
  vals.forEach((v, a) => eq(f.step(a, 0, 123), v, "hold read addr " + a));
}

// Every value in every register, read back with changing data and WE off.
for (let a = 0; a < 4; a++) {
  const f = createRegisterFile4x8();
  for (let r = 0; r < 4; r++) f.step(r, 1, 0);
  for (let v = 0; v < 256; v++) {
    eq(f.step(a, 1, v), v, "write all");
    eq(f.step(a, 0, 255 - v), v, "hold all");
  }
}

// Long deterministic sequence against a plain model, checking that writing
// one register never changes the other three.
{
  const f = createRegisterFile4x8();
  const model = [0, 0, 0, 0];
  for (let r = 0; r < 4; r++) f.step(r, 1, 0);
  let seed = 123456789;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
  for (let i = 0; i < 5000; i++) {
    const a = rnd() % 4, we = rnd() % 2, d = rnd() % 256;
    if (we) model[a] = d;
    eq(f.step(a, we, d), model[a], "model step " + i);
    for (let r = 0; r < 4; r++) eq(f.step(r, 0, d), model[r], "others unchanged " + i);
  }
}
eq(createRegisterFile4x8().gateCount, 314, "gate count");
console.log(`${checks - failed}/${checks} register file checks PASS, ${failed} fail`);
if (failed) process.exit(1);
