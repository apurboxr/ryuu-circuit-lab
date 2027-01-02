const { createOneBitMemory, LESSON_1, runLesson1 } = require("./one-bit-memory-school.js");

let checks = 0;
let failed = 0;
function eq(got, want, label) {
  checks++;
  if (got !== want) {
    failed++;
    console.log("BROKEN", label, "got", got, "want", want);
  }
}
function ok(value, label) { eq(Boolean(value), true, label); }

// Lesson sequence: every taught step must match the real latch output.
{
  const results = runLesson1();
  eq(results.length, 6, "lesson step count");
  results.forEach((r, i) => {
    eq(r.q, r.expectedQ, "lesson step " + (i + 1) + " q");
    eq(r.qbar, r.expectedQ ^ 1, "lesson step " + (i + 1) + " qbar");
  });
  eq(LESSON_1.gateCount, 5, "lesson gate count field");
  eq(createOneBitMemory().gateCount, 5, "latch gate count");
}

// Bilingual completeness and honest limit wording.
for (const field of ["titleEn", "titleZh", "ideaEn", "ideaZh", "gateBreakdownEn", "gateBreakdownZh", "honestLimitEn", "honestLimitZh"]) {
  ok(typeof LESSON_1[field] === "string" && LESSON_1[field].length > 0, "lesson field " + field);
}
LESSON_1.steps.forEach((s, i) => {
  for (const field of ["titleEn", "titleZh", "explainEn", "explainZh"]) {
    ok(typeof s[field] === "string" && s[field].length > 0, "step " + (i + 1) + " field " + field);
  }
  ok(s.d === 0 || s.d === 1, "step " + (i + 1) + " d is a bit");
  ok(s.en === 0 || s.en === 1, "step " + (i + 1) + " en is a bit");
  ok(s.expectedQ === 0 || s.expectedQ === 1, "step " + (i + 1) + " expectedQ is a bit");
});
ok(LESSON_1.honestLimitEn.includes("Power up state is unknown"), "honest power up limit in English");
ok(LESSON_1.honestLimitEn.includes("simulator models"), "honest simulator limit in English");
ok(LESSON_1.honestLimitZh.includes("上电状态未知"), "honest power up limit in Chinese");
ok(LESSON_1.honestLimitZh.includes("模拟器模型"), "honest simulator limit in Chinese");

// Power up honesty: holding before the first write must be rejected.
{
  let threw = false;
  try { createOneBitMemory().step(1, 0); } catch { threw = true; }
  eq(threw, true, "hold before first write is rejected");
}

// Exhaustive short sequences. After writing a known start value, run every
// possible D and EN input sequence of length 5 and compare every step with
// the plain memory model: EN=1 copies D, EN=0 holds the old Q.
// Start values 2 x sequences 4^5=1024 x steps 5 = 10240 model checks.
for (const start of [0, 1]) {
  for (let code = 0; code < 1024; code++) {
    const memory = createOneBitMemory();
    eq(memory.step(start, 1).q, start, "write start value");
    let model = start;
    let rest = code;
    for (let i = 0; i < 5; i++) {
      const pair = rest % 4;
      rest = Math.floor(rest / 4);
      const d = pair & 1;
      const en = (pair >> 1) & 1;
      if (en === 1) model = d;
      const out = memory.step(d, en);
      eq(out.q, model, "exhaustive sequence model q");
      eq(out.qbar, model ^ 1, "exhaustive sequence model qbar");
    }
  }
}

console.log(`${checks - failed}/${checks} One Bit Memory School Lesson 1 checks PASS, ${failed} fail`);
process.exit(failed === 0 ? 0 : 1);
