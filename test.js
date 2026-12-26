const { NAND, halfAdder, fullAdder, fourBitAdder } = require("./circuits.js");

let failed = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "PASS" : "BROKEN"}  ${name}  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
  if (!ok) failed++;
}

for (const a of [0, 1]) for (const b of [0, 1]) {
  check(`NAND(${a},${b})`, NAND(a, b), a & b ? 0 : 1);
  check(`halfAdder(${a},${b})`, halfAdder(a, b), { sum: a ^ b, carry: a & b });
}
for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) {
  const total = a + b + c;
  check(`fullAdder(${a},${b},${c})`, fullAdder(a, b, c), { sum: total & 1, carry: total >> 1 });
}

for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) for (const c of [0, 1]) {
  const total = a + b + c;
  check(`fourBitAdder(${a},${b},${c})`, fourBitAdder(a, b, c), { sum: total & 15, carry: total >> 4 });
}

console.log(failed === 0 ? "\nAll circuits PASS ✅" : `\n${failed} BROKEN ❌`);
process.exit(failed === 0 ? 0 : 1);
