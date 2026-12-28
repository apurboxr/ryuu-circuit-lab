const { createDLatch } = require("./circuits.js");

let checks = 0;
let failed = 0;
function check(name, got, want) {
  checks++;
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) {
    failed++;
    console.log(`BROKEN ${name} got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
  }
}

// Every written starting state, then every D and EN combination.
for (const start of [0, 1]) {
  for (const d of [0, 1]) {
    for (const en of [0, 1]) {
      const latch = createDLatch();
      check(`write start ${start}`, latch.step(start, 1), { q: start, qbar: start ^ 1 });
      const want = en ? d : start;
      check(`start=${start} d=${d} en=${en}`, latch.step(d, en), { q: want, qbar: want ^ 1 });
      check("gate count", latch.gateCount, 5);
    }
  }
}

// Hold while D changes, then write the new value when EN opens.
const latch = createDLatch();
check("write 1", latch.step(1, 1), { q: 1, qbar: 0 });
check("hold 1 while d=0", latch.step(0, 0), { q: 1, qbar: 0 });
check("write 0", latch.step(0, 1), { q: 0, qbar: 1 });
check("hold 0 while d=1", latch.step(1, 0), { q: 0, qbar: 1 });

// Honest power up behaviour.
let threw = false;
try { createDLatch().step(1, 0); } catch { threw = true; }
check("hold before first write is rejected", threw, true);

console.log(`${checks - failed}/${checks} D latch checks PASS, ${failed} fail`);
process.exit(failed === 0 ? 0 : 1);
