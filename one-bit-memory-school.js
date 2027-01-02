// One Bit Memory School, Lesson 1: one bit that can hold its value.
// Standalone lesson module for the TapeNAND update package.
// It teaches the gated D latch idea in simple steps. The latch structure is
// 5 NAND gates: NOT(D) is 1, then Sbar, Rbar, Q and Qbar are 4 more.
// Honest limit: this is latch level storage for one bit. It does not make
// the present Ryuu16 registers, RAM, ROM or cache NAND circuits. Those stay
// simulator models. Power up state is unknown, so write once first.
(function (root) {
  "use strict";

  function bit(x, name) {
    if (x !== 0 && x !== 1) throw new Error(name + " must be 0 or 1");
    return x;
  }
  function NAND(a, b) { return (bit(a, "a") & bit(b, "b")) ? 0 : 1; }
  function NOT(a) { return NAND(a, a); }

  function createOneBitMemory() {
    let q = null;
    let qbar = null;
    function step(d, en) {
      bit(d, "d");
      bit(en, "en");
      const sbar = NAND(d, en);
      const rbar = NAND(NOT(d), en);
      if (q === null) {
        if (en === 0) {
          throw new Error("write once with EN=1 before holding, power up state is unknown");
        }
        q = d;
        qbar = NOT(d);
      }
      for (let i = 0; i < 10; i++) {
        const nextQ = NAND(sbar, qbar);
        const nextQbar = NAND(rbar, nextQ);
        if (nextQ === q && nextQbar === qbar) break;
        q = nextQ;
        qbar = nextQbar;
        if (i === 9) throw new Error("latch did not settle");
      }
      return { q: q, qbar: qbar };
    }
    return { step: step, gateCount: 5 };
  }

  const LESSON_1 = {
    id: "one-bit-memory-lesson-1",
    titleEn: "One Bit Memory School, Lesson 1",
    titleZh: "一位记忆学校，第 1 课",
    ideaEn: "D is the new bit waiting outside. EN is the door. Q is the bit remembered inside. Door open, Q copies D. Door closed, Q holds its old value even when D changes.",
    ideaZh: "D 是在外面等待的新比特。EN 是门。Q 是里面记住的比特。门打开时，Q 跟随 D。门关上时，就算 D 改变，Q 也保持旧值。",
    gateCount: 5,
    gateBreakdownEn: "5 NAND gates in total. NOT(D) uses 1, then Sbar, Rbar, Q and Qbar use 4 more.",
    gateBreakdownZh: "一共 5 个 NAND 门。NOT(D) 用 1 个，Sbar，Rbar，Q 和 Qbar 再用 4 个。",
    honestLimitEn: "Power up state is unknown, so write once first. This is latch level storage for one bit. Present Ryuu16 registers, RAM, ROM and cache are still simulator models.",
    honestLimitZh: "上电状态未知，所以要先写入一次。这是一位锁存级存储。现在 Ryuu16 的寄存器，RAM，ROM 和缓存仍然是模拟器模型。",
    steps: [
      {
        d: 1, en: 1, expectedQ: 1,
        titleEn: "Write 1",
        titleZh: "写入 1",
        explainEn: "Door open. D is 1, so Q becomes 1.",
        explainZh: "门打开。D 是 1，所以 Q 变成 1。"
      },
      {
        d: 1, en: 0, expectedQ: 1,
        titleEn: "Close the door",
        titleZh: "关上门",
        explainEn: "Door closed. Q holds 1.",
        explainZh: "门关上。Q 保持 1。"
      },
      {
        d: 0, en: 0, expectedQ: 1,
        titleEn: "Outside changes, inside holds",
        titleZh: "外面变了，里面不变",
        explainEn: "D changed to 0, but the door is closed, so Q still holds 1. This is the memory proof.",
        explainZh: "D 变成了 0，但门是关着的，所以 Q 仍然保持 1。这就是记忆的证明。"
      },
      {
        d: 0, en: 1, expectedQ: 0,
        titleEn: "Open the door and write 0",
        titleZh: "打开门，写入 0",
        explainEn: "Door open again. D is 0, so Q becomes 0.",
        explainZh: "门再次打开。D 是 0，所以 Q 变成 0。"
      },
      {
        d: 0, en: 0, expectedQ: 0,
        titleEn: "Close the door again",
        titleZh: "再次关上门",
        explainEn: "Door closed. Q holds 0.",
        explainZh: "门关上。Q 保持 0。"
      },
      {
        d: 1, en: 0, expectedQ: 0,
        titleEn: "Outside changes again, inside holds",
        titleZh: "外面再次改变，里面仍然不变",
        explainEn: "D changed to 1, but the door is closed, so Q still holds 0.",
        explainZh: "D 变成了 1，但门是关着的，所以 Q 仍然保持 0。"
      }
    ]
  };

  function runLesson1() {
    const memory = createOneBitMemory();
    return LESSON_1.steps.map(function (step) {
      const out = memory.step(step.d, step.en);
      return { d: step.d, en: step.en, q: out.q, qbar: out.qbar, expectedQ: step.expectedQ };
    });
  }

  const api = {
    NAND: NAND,
    NOT: NOT,
    createOneBitMemory: createOneBitMemory,
    LESSON_1: LESSON_1,
    runLesson1: runLesson1
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.TapeNANDOneBitMemorySchool = api;
})(typeof window !== "undefined" ? window : globalThis);
