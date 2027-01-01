// TapeNAND TapeTape service account bot.
// Real TapeTape API (service.tapetape.org/docs): default export with
// onFriend(b, { user, now }), onText(b, { user, text, now }),
// onButton(b, { user, data, text, now }), b.reply(message), b.kv.
// Extra name/description/avatar/menu/onMessage/onFollow fields are harmless
// compatibility aliases for other bot shapes; TapeTape uses the handlers.

const TAPEGIT = 'https://tapegit.com/repo.html?r=36.2.101';
const GITHUB = 'https://github.com/apurboxr/ryuu-circuit-lab';

const MENU_BUTTONS = [
  [
    { label: 'Daily Challenge', data: 'menu:daily' },
    { label: 'Learn NAND', data: 'menu:learn' },
    { label: 'See Circuit', data: 'menu:circuit' },
  ],
];

const LEARN_BUTTONS = [
  [
    { label: 'Truth Table', data: 'learn:truth' },
    { label: 'Build NOT', data: 'learn:not' },
    { label: 'Build AND', data: 'learn:and' },
  ],
  [
    { label: 'Build OR', data: 'learn:or' },
    { label: 'Build XOR', data: 'learn:xor' },
    { label: 'Daily Challenge', data: 'menu:daily' },
  ],
];

// Each challenge: question (EN / 中文), options, correct index, explanation.
export const CHALLENGES = [
  {
    q: 'NAND with inputs 1 and 1 gives?\n两个输入都是 1，NAND 输出是？',
    options: ['0', '1'],
    answer: 0,
    why: 'NAND is NOT AND. 1 AND 1 = 1, then NOT gives 0.\nNAND 就是先 AND 再取反，所以结果是 0。',
  },
  {
    q: 'NAND with inputs 0 and 1 gives?\n输入 0 和 1，NAND 输出是？',
    options: ['0', '1'],
    answer: 1,
    why: '0 AND 1 = 0, then NOT gives 1. NAND is 0 only when both inputs are 1.\n只有两个输入都是 1 时 NAND 才是 0。',
  },
  {
    q: 'How many NAND gates make a NOT gate?\n用几个 NAND 可以做一个 NOT？',
    options: ['1', '2', '3'],
    answer: 0,
    why: 'Tie both NAND inputs together. NOT A = NAND(A, A). One gate.\n把 NAND 两个输入接在一起，一个门就够了。',
  },
  {
    q: 'How many NAND gates make an AND gate?\n用几个 NAND 可以做一个 AND？',
    options: ['1', '2', '4'],
    answer: 1,
    why: 'AND = NOT(NAND(A, B)). One NAND plus one NAND as NOT. Two gates.\n先 NAND，再取反，一共两个门。',
  },
  {
    q: 'How many NAND gates make an OR gate?\n用几个 NAND 可以做一个 OR？',
    options: ['2', '3', '5'],
    answer: 1,
    why: 'OR = NAND(NOT A, NOT B). Two NOTs plus one NAND. Three gates.\n两个取反加一个 NAND，一共三个门。',
  },
  {
    q: 'How many NAND gates make an XOR gate?\n用几个 NAND 可以做一个 XOR？',
    options: ['3', '4', '6'],
    answer: 1,
    why: 'The classic XOR construction from NAND uses four gates. This lesson teaches that classic form.\n经典 XOR 做法用四个 NAND 门。这一课讲的就是经典做法。',
  },
  {
    q: 'A half adder sum output is which gate?\n半加器的和输出是哪种门？',
    options: ['AND', 'XOR', 'OR'],
    answer: 1,
    why: 'Sum = A XOR B. Carry = A AND B.\n和是 XOR，进位是 AND。',
  },
  {
    q: 'A half adder carry output is which gate?\n半加器的进位输出是哪种门？',
    options: ['XOR', 'NAND', 'AND'],
    answer: 2,
    why: 'Carry is 1 only when both inputs are 1, so carry = A AND B.\n两个输入都是 1 才进位，所以进位是 AND。',
  },
  {
    q: 'NAND(0, 0) = ?',
    options: ['0', '1'],
    answer: 1,
    why: '0 AND 0 = 0, NOT gives 1.\n0 AND 0 是 0，取反后是 1。',
  },
  {
    q: 'Which single gate type can build every logic circuit?\n哪一种门可以搭出所有逻辑电路？',
    options: ['AND', 'NAND', 'OR'],
    answer: 1,
    why: 'NAND alone is universal. TapeNAND builds a 16 bit datapath from NAND gates.\nNAND 是万能门，TapeNAND 只用 NAND 搭了 16 位数据通路。',
  },
  {
    q: 'NOT A using NAND is written as?\n用 NAND 写 NOT A 是？',
    options: ['NAND(A, 0)', 'NAND(A, A)', 'NAND(1, 1)'],
    answer: 1,
    why: 'Feed A into both inputs: NAND(A, A) = NOT A.\n把 A 接到两个输入，就是 NOT A。',
  },
  {
    q: 'A full adder adds how many input bits?\n全加器加几个输入位？',
    options: ['2', '3', '4'],
    answer: 1,
    why: 'A full adder adds A, B and carry in. Three bits.\n全加器加 A、B 和进位输入，一共三位。',
  },
  {
    q: 'XOR with inputs 1 and 1 gives?\n输入 1 和 1，XOR 输出是？',
    options: ['0', '1'],
    answer: 0,
    why: 'XOR is 1 only when inputs differ. Same inputs give 0.\nXOR 只在输入不同时是 1。',
  },
  {
    q: 'TapeNAND Ryuu16 datapath width is?\nTapeNAND 的 Ryuu16 数据通路是几位？',
    options: ['8 bit', '16 bit', '32 bit'],
    answer: 1,
    why: 'Ryuu16 is a 16 bit pure NAND datapath with an EDA workbench.\nRyuu16 是 16 位纯 NAND 数据通路，带 EDA 工作台。',
  },
  {
    q: 'TapeNAND 8 bit register uses how many NAND gates?\nTapeNAND 8 位寄存器用了几个 NAND 门？',
    options: ['20', '40', '80'],
    answer: 1,
    why: 'Eight gated D latches share one EN signal. Each latch uses 5 NAND gates, so the register uses 40 NAND gates. Proof: 393217 checks pass, 0 fail.\n八个门控 D 锁存器共用一个 EN 信号。每个锁存器用 5 个 NAND 门，所以寄存器一共用 40 个 NAND 门。证明是 393217 次检查通过，0 失败。',
  },
  {
    q: 'When EN is 0 in the TapeNAND register, what happens?\nTapeNAND 寄存器的 EN 是 0 时会怎样？',
    options: ['It holds the old value', 'It clears to zero', 'It counts up'],
    answer: 0,
    why: 'EN 1 writes the new value. EN 0 holds the old value while the data input changes.\nEN 是 1 时写入新值。EN 是 0 时保持旧值，数据输入变化也不会改掉它。',
  },
  {
    q: 'TapeNAND 8 bit counter uses how many NAND gates?\nTapeNAND 8 位计数器用了几个 NAND 门？',
    options: ['64', '128', '164'],
    answer: 2,
    why: 'The counter uses 164 NAND gates in total. Register 40, incrementer 64, load mux 57, enable OR 3. Proof: 1283 checks pass, 0 fail.\n计数器一共用 164 个 NAND 门。寄存器 40 个，加一器 64 个，加载选择器 57 个，使能或门 3 个。证明是 1283 次检查通过，0 失败。',
  },
  {
    q: 'After 255, the TapeNAND 8 bit counter goes to?\nTapeNAND 8 位计数器到 255 后会变成几？',
    options: ['0', '256', '255 forever'],
    answer: 0,
    why: 'The full cycle was tested from 0 through 255 and back to 0. Power up state is unknown, so load once first.\n已经测试完整循环，从 0 到 255，再回到 0。上电状态未知，所以要先加载一次。',
  },
  {
    q: 'TapeNAND register file has how many 8 bit registers?\nTapeNAND 寄存器文件有几个 8 位寄存器？',
    options: ['2', '4', '8'],
    answer: 1,
    why: 'Four 8 bit registers share one 2 bit address. The register file uses 314 NAND gates. Proof: 27058 checks pass, 0 fail.\n四个 8 位寄存器共用一个 2 位地址。寄存器文件一共用 314 个 NAND 门。证明是 27058 次检查通过，0 失败。',
  },
  {
    q: 'Writing one TapeNAND register file register changes the other three?\n写入 TapeNAND 寄存器文件的一个寄存器，会改变另外三个吗？',
    options: ['Yes', 'No'],
    answer: 1,
    why: 'No. The address chooses one register to write. The other three keep their values, and the test reads them back after every step.\n不会。地址只选择一个寄存器写入，另外三个保持原值，测试每一步都会把它们读回来检查。',
  },
];

// Deterministic day key in UTC+8, matching the docs example timezone.
export function dayKey(now = Date.now()) {
  return new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
}

export function challengeForDay(key) {
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CHALLENGES[hash % CHALLENGES.length];
}

function welcomeText(user) {
  const name = (user && user.name) || 'friend';
  return [
    `Hi ${name}. I am TapeNAND. One tap is enough.`,
    '你好，我是 TapeNAND。点一个按钮就可以开始。',
    '',
    'Daily Challenge 每日挑战, one small NAND question every day, with register, counter and register file proof inside',
    'Learn NAND 学习 NAND',
    'See Circuit 看电路, 8 bit register, counter and register file proof included',
  ].join('\n');
}

function replyMenu(b, user) {
  b.reply({ title: 'TapeNAND', text: welcomeText(user), buttons: MENU_BUTTONS });
}

function replyLearn(b) {
  b.reply({
    title: 'Learn NAND 学习 NAND',
    text: [
      'NAND is NOT AND. It is 0 only when both inputs are 1.',
      'NAND 就是先 AND 再取反。只有两个输入都是 1 时，输出才是 0。',
      '',
      'Tap one lesson below. 点下面一个小课。',
    ].join('\n'),
    buttons: LEARN_BUTTONS,
  });
}

const LESSONS = {
  truth: [
    'NAND truth table 真值表',
    '',
    'A  B  ->  NAND(A, B)',
    '0  0  ->  1',
    '0  1  ->  1',
    '1  0  ->  1',
    '1  1  ->  0',
    '',
    'Only 1, 1 gives 0. 只有 1 和 1 时输出 0。',
  ].join('\n'),
  not: [
    'Build NOT from NAND 用 NAND 做 NOT',
    '',
    'NOT A = NAND(A, A)',
    'Tie both inputs together. One gate.',
    '把两个输入接在一起，一个门就够了。',
  ].join('\n'),
  and: [
    'Build AND from NAND 用 NAND 做 AND',
    '',
    'AND(A, B) = NOT(NAND(A, B))',
    'One NAND, then one NAND as NOT. Two gates.',
    '先 NAND，再取反，一共两个门。',
  ].join('\n'),
  or: [
    'Build OR from NAND 用 NAND 做 OR',
    '',
    'OR(A, B) = NAND(NOT A, NOT B)',
    'Two NOTs plus one NAND. Three gates.',
    '两个取反加一个 NAND，一共三个门。',
  ].join('\n'),
  xor: [
    'Build XOR from NAND 用 NAND 做 XOR',
    '',
    'Classic construction 经典做法:',
    'D = NAND(A, B)',
    'XOR = NAND(NAND(A, D), NAND(B, D))',
    'Four gates total in this classic form. 经典做法一共四个门。',
    'Note: the demo code in circuits.js uses an equivalent form with more NAND calls, so its half adder and counter gate counts count that code form, not this classic form.',
    '说明：circuits.js 演示代码用的是等价但调用更多的写法，所以半加器和计数器的门数按代码写法计算，不按经典写法计算。',
    '',
    'XOR is 1 only when A and B differ.',
    'XOR 只在 A 和 B 不同时是 1。',
  ].join('\n'),
};

function replyCircuit(b) {
  b.reply({
    title: 'TapeNAND Circuit',
    text: [
      'TapeNAND, formerly Ryuu Circuit Lab.',
      'A 16 bit pure NAND datapath, Ryuu16, with an EDA workbench.',
      '346562 checks, 0 failures. 389 EDA checks, 0 failures.',
      '8 bit register: eight gated D latches share one EN signal, 40 NAND gates, 393217 checks pass, 0 fail.',
      '8 bit counter: 164 NAND gates, 1283 checks pass, 0 fail. Load, count, hold, and wrap from 255 back to 0. Power up state is unknown, so load once first.',
      'Register file: four 8 bit registers share one 2 bit address, 314 NAND gates, 27058 checks pass, 0 fail. Writing one register does not change the other three. Power up state is unknown, so write each register once first.',
      'Honest limit: Ryuu16 program counter, registers, RAM, ROM and cache are still simulator models.',
      '',
      'TapeNAND，原 Ryuu Circuit Lab。',
      '16 位纯 NAND 数据通路 Ryuu16，带 EDA 工作台。',
      '346562 次检查，0 失败。389 次 EDA 检查，0 失败。',
      '8 位寄存器，八个门控 D 锁存器共用一个 EN 信号，一共 40 个 NAND 门，393217 次检查通过，0 失败。',
      '8 位计数器，一共 164 个 NAND 门，1283 次检查通过，0 失败。可以加载，计数，保持，并从 255 回到 0。上电状态未知，所以要先加载一次。',
      '寄存器文件，四个 8 位寄存器共用一个 2 位地址，一共 314 个 NAND 门，27058 次检查通过，0 失败。写入一个寄存器不会改变另外三个。上电状态未知，所以每个寄存器要先写入一次。',
      '诚实说明，Ryuu16 的程序计数器，寄存器，RAM，ROM 和缓存仍然是模拟器模型。',
      '',
      `TapeGit: ${TAPEGIT}`,
      `GitHub: ${GITHUB}`,
    ].join('\n'),
    fields: [
      ['Circuit', '36.2.101 on X Layer'],
      ['Datapath', '16 bit pure NAND'],
      ['Tests', '346562 checks, 0 failures'],
      ['Register', '8 bit, 40 NAND gates, 393217 checks pass'],
      ['Counter', '8 bit, 164 NAND gates, 1283 checks pass'],
      ['Register file', '4 x 8 bit, 314 NAND gates, 27058 checks pass'],
    ],
    buttons: [
      [
        { label: 'Open TapeGit', url: TAPEGIT },
        { label: 'Open GitHub', url: GITHUB },
      ],
      [
        { label: 'Daily Challenge', data: 'menu:daily' },
        { label: 'Learn NAND', data: 'menu:learn' },
      ],
    ],
  });
}

async function loadProgress(b, user) {
  try {
    const raw = b && b.kv ? await b.kv.get(`u/${user.id}/progress`) : null;
    if (!raw) return { lastSolved: '', streak: 0, total: 0 };
    const parsed = JSON.parse(raw);
    return {
      lastSolved: String(parsed.lastSolved || ''),
      streak: Number(parsed.streak) || 0,
      total: Number(parsed.total) || 0,
    };
  } catch {
    return { lastSolved: '', streak: 0, total: 0 };
  }
}

function saveProgress(b, user, progress) {
  try {
    if (b && b.kv) b.kv.put(`u/${user.id}/progress`, JSON.stringify(progress));
  } catch {
    // Storage failure must never break the reply.
  }
}

function previousDayKey(key) {
  const ms = Date.parse(`${key}T00:00:00Z`) - 24 * 3600_000;
  return new Date(ms).toISOString().slice(0, 10);
}

async function replyDaily(b, user, now) {
  const key = dayKey(now);
  const challenge = challengeForDay(key);
  const progress = await loadProgress(b, user);
  const solved = progress.lastSolved === key;
  const lines = [
    `Daily Challenge ${key}`,
    `每日挑战 ${key}`,
    '',
    challenge.q,
    '',
    ...challenge.options.map((option, i) => `${i + 1}. ${option}`),
  ];
  if (solved) {
    lines.push('', `Already solved today. Streak ${progress.streak}. 今天已完成，连胜 ${progress.streak} 天。`);
  } else {
    lines.push('', 'Tap an answer, or send its number. 点答案，或发送编号。');
    try {
      if (b && b.kv) b.kv.put(`u/${user.id}/pending`, key);
    } catch {
      // Pending marker is only a convenience for typed answers.
    }
  }
  b.reply({
    title: 'Daily Challenge 每日挑战',
    text: lines.join('\n'),
    buttons: [
      challenge.options.map((option, i) => ({
        label: option.slice(0, 20),
        data: `answer:${key}:${i}`,
      })),
      [
        { label: 'Learn NAND', data: 'menu:learn' },
        { label: 'See Circuit', data: 'menu:circuit' },
      ],
    ],
  });
}

async function checkAnswer(b, user, now, choice) {
  const key = dayKey(now);
  const challenge = challengeForDay(key);
  const progress = await loadProgress(b, user);

  if (progress.lastSolved === key) {
    b.reply({
      title: 'Daily Challenge 每日挑战',
      text: `Already solved today. Streak ${progress.streak}, total ${progress.total}.\n今天已经完成了。连胜 ${progress.streak} 天，一共 ${progress.total} 题。`,
      buttons: MENU_BUTTONS,
    });
    return;
  }

  if (choice !== challenge.answer) {
    b.reply({
      title: 'Try again 再试一次',
      text: 'Not yet. Think about NAND once more, then tap another answer.\n还不对。再想一想 NAND，然后点另一个答案。',
      buttons: [
        challenge.options.map((option, i) => ({
          label: option.slice(0, 20),
          data: `answer:${key}:${i}`,
        })),
        [{ label: 'Learn NAND', data: 'menu:learn' }],
      ],
    });
    return;
  }

  const streak = progress.lastSolved === previousDayKey(key) ? progress.streak + 1 : 1;
  const next = { lastSolved: key, streak, total: progress.total + 1 };
  saveProgress(b, user, next);
  try {
    if (b && b.kv) b.kv.delete(`u/${user.id}/pending`);
  } catch {
    // Ignore storage cleanup failure.
  }
  b.reply({
    title: 'Correct 答对了',
    text: [
      challenge.why,
      '',
      `Streak ${next.streak} day(s). Total solved ${next.total}.`,
      `连胜 ${next.streak} 天，一共答对 ${next.total} 题。`,
      'Come back tomorrow for a new one. 明天再来新题。',
    ].join('\n'),
    buttons: MENU_BUTTONS,
  });
}

function normalize(text) {
  return String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

async function handleText(b, user, text, now) {
  const t = normalize(text);

  // Typed exact option counts as an answer only after today's challenge was
  // opened, so words like NAND still open lessons at other times.
  if (t && !t.startsWith('build ')) {
    let pending = null;
    try {
      pending = b && b.kv ? await b.kv.get(`u/${user.id}/pending`) : null;
    } catch {
      pending = null;
    }
    if (pending === dayKey(now)) {
      const challenge = challengeForDay(dayKey(now));
      const optionIndex = challenge.options.findIndex((option) => normalize(option) === t);
      if (optionIndex >= 0) {
        await checkAnswer(b, user, now, optionIndex);
        return;
      }
    }
  }

  if (!t || t === '/start' || t === 'start' || t === 'help' || t === '/help' || t === 'menu' || t === '菜单' || t === '开始') {
    replyMenu(b, user);
    return;
  }
  if (t === 'daily challenge' || t === 'daily' || t === 'challenge' || t === '每日挑战' || t === '挑战') {
    await replyDaily(b, user, now);
    return;
  }
  if (t === 'learn nand' || t === 'learn' || t === 'nand' || t === '学习 nand' || t === '学习') {
    replyLearn(b);
    return;
  }
  if (t === 'see circuit' || t === 'circuit' || t === '看电路' || t === '电路') {
    replyCircuit(b);
    return;
  }
  if (t === 'truth table' || t === 'truth' || t === '真值表') {
    b.reply({ title: 'Truth Table 真值表', text: LESSONS.truth, buttons: LEARN_BUTTONS });
    return;
  }
  const lessonMatch = t.match(/^(?:build\s+)?(not|and|or|xor)$/);
  if (lessonMatch) {
    const name = lessonMatch[1];
    b.reply({ title: `Build ${name.toUpperCase()}`, text: LESSONS[name], buttons: LEARN_BUTTONS });
    return;
  }

  // Answer by number: "1", "2", "3", or "answer 1" / "答案 1".
  const numberMatch = t.match(/^(?:answer\s*|答案\s*)?([1-3])$/);
  if (numberMatch) {
    await checkAnswer(b, user, now, Number(numberMatch[1]) - 1);
    return;
  }

  b.reply({
    title: 'TapeNAND',
    text: [
      'I keep it simple. Tap one button below.',
      '我这里很简单，点下面一个按钮就可以。',
      '',
      'Or send: daily, learn, circuit, truth table, build xor.',
      '也可以发送：每日挑战，学习，看电路，真值表。',
    ].join('\n'),
    buttons: MENU_BUTTONS,
  });
}

async function handleButton(b, user, data, text, now) {
  const value = String(data || '').trim();
  if (value === 'menu:daily') return replyDaily(b, user, now);
  if (value === 'menu:learn') return replyLearn(b);
  if (value === 'menu:circuit') return replyCircuit(b);
  if (value.startsWith('learn:')) {
    const name = value.slice('learn:'.length);
    if (LESSONS[name]) {
      b.reply({ title: 'Learn NAND 学习 NAND', text: LESSONS[name], buttons: LEARN_BUTTONS });
      return;
    }
  }
  if (value.startsWith('answer:')) {
    const parts = value.split(':');
    const choice = Number(parts[2]);
    // Button data can be edited by users, so validate before trusting it.
    if (parts[1] === dayKey(now) && Number.isInteger(choice) && choice >= 0 && choice < 3) {
      await checkAnswer(b, user, now, choice);
      return;
    }
    await replyDaily(b, user, now);
    return;
  }
  // Unknown button: fall back to its label text, then to the menu.
  if (text) return handleText(b, user, text, now);
  replyMenu(b, user);
}

const bot = {
  // Compatibility aliases. TapeTape itself reads name/about from
  // tapetape-service.json and calls the handlers below.
  name: 'TapeNAND',
  description: 'Daily NAND challenge, simple NAND lessons, and the TapeNAND circuit. 每日 NAND 挑战，简单课程，和 TapeNAND 电路。',
  avatar: '🔌',
  menu: [
    { label: 'Daily Challenge', data: 'menu:daily' },
    { label: 'Learn NAND', data: 'menu:learn' },
    { label: 'See Circuit', data: 'menu:circuit' },
  ],

  async onFriend(b, { user } = {}) {
    replyMenu(b, user || { id: 'unknown', name: '' });
  },

  async onText(b, { user, text, now } = {}) {
    await handleText(b, user || { id: 'unknown', name: '' }, text, now || Date.now());
  },

  async onButton(b, { user, data, text, now } = {}) {
    await handleButton(b, user || { id: 'unknown', name: '' }, data, text, now || Date.now());
  },

  // Aliases for the other documented bot shape.
  async onFollow(b, event = {}) {
    return bot.onFriend(b, event);
  },

  async onMessage(ctx = {}) {
    const b = ctx.b || ctx;
    const user = ctx.user || { id: ctx.userId || 'unknown', name: ctx.userName || '' };
    const text = ctx.text || (ctx.message && ctx.message.text) || '';
    const now = ctx.now || Date.now();
    if (ctx.data && typeof ctx.data === 'string' && ctx.data.includes(':')) {
      await handleButton(b, user, ctx.data, text, now);
    } else {
      await handleText(b, user, text, now);
    }
  },
};

export default bot;
