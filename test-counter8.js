const { createCounter8 } = require("./circuits.js");
let checks = 0, failed = 0;
function eq(got, want, label) { checks++; if (got !== want) { failed++; console.log("FAIL", label, got, want); } }
eq(createCounter8().gateCount, 164, "gate count");
for (let start = 0; start < 256; start++) {
  const c = createCounter8();
  eq(c.step(1, 0, start), start, "load " + start);
  eq(c.step(0, 1, 0), (start + 1) % 256, "count " + start);
  eq(c.step(0, 0, 255), (start + 1) % 256, "hold " + start);
  eq(c.step(1, 1, start), start, "load priority " + start);
}
const c = createCounter8();
eq(c.step(1, 0, 0), 0, "cycle load");
for (let i = 1; i <= 256; i++) eq(c.step(0, 1, 0), i % 256, "cycle " + i);
let threw = false;
try { createCounter8().step(0, 1, 0); } catch { threw = true; }
eq(threw ? 1 : 0, 1, "power up rejection");
console.log(`${checks - failed}/${checks} counter8 checks PASS, ${failed} fail`);
if (failed) process.exit(1);
