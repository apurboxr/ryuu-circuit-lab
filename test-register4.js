const { createRegister4 } = require("./circuits.js");

let checks = 0;
let failed = 0;
function check(name, got, want) {
  checks++;
  if (got !== want) {
    failed++;
    console.log(`BROKEN ${name} got=${got} want=${want}`);
  }
}

// Every written starting value, then every data value and EN combination.
for (let start = 0; start < 16; start++) {
  for (let data = 0; data < 16; data++) {
    for (const en of [0, 1]) {
      const reg = createRegister4();
      check(`write start ${start}`, reg.step(start, 1), start);
      check(`start=${start} data=${data} en=${en}`, reg.step(data, en), en ? data : start);
      check("gate count", reg.gateCount, 20);
    }
  }
}

// Honest power up behaviour.
let threw = false;
try { createRegister4().step(7, 0); } catch { threw = true; }
check("hold before first write is rejected", threw, true);

console.log(`${checks - failed}/${checks} register checks PASS, ${failed} fail`);
process.exit(failed === 0 ? 0 : 1);
