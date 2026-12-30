const { createRegister8 } = require("./circuits.js");

let checks = 0;
let failed = 0;
function check(name, got, want) {
  checks++;
  if (got !== want) {
    failed++;
    if (failed <= 20) console.log(`BROKEN ${name} got=${got} want=${want}`);
  }
}

// Exhaustive: every written starting value (256), then every data value
// (256) with both EN values. That is 256 x 256 x 2 = 131,072 scenarios.
// Each scenario checks the first write, the second step and the gate count,
// so 393,216 checks, plus the honest power up check below.
for (let start = 0; start < 256; start++) {
  for (let data = 0; data < 256; data++) {
    for (const en of [0, 1]) {
      const reg = createRegister8();
      check(`write start ${start}`, reg.step(start, 1), start);
      check(`start=${start} data=${data} en=${en}`, reg.step(data, en), en ? data : start);
      check("gate count", reg.gateCount, 40);
    }
  }
}

// Honest power up behaviour.
let threw = false;
try { createRegister8().step(7, 0); } catch { threw = true; }
check("hold before first write is rejected", threw, true);

console.log(`${checks - failed}/${checks} register8 checks PASS, ${failed} fail`);
process.exit(failed === 0 ? 0 : 1);
