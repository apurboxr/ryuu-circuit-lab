# TapeNAND

Formerly Ryuu Circuit Lab. Same project, same circuit, new name. Ryuu16 stays as the inner datapath name.

An open source NAND circuit project for learning how digital circuits work, built for the TapeOut builder community.

## What it does

- Interactive **half adder**, **full adder** and **4 bit adder** built from basic logic gates
- A **NAND based adder** explorer, NAND is one of TapeOut's two primitives (with LATCH), the combinational datapath units are NAND networks, while registers, RAM, ROM and cache storage are behavioural simulator models, stated openly below
- A full adder live truth table that updates as you flip the inputs
- A gated **D latch** built from 5 NAND gates, with 29 checks in `test-d-latch.js`. Power up state is unknown, so write once with EN=1 before holding. This is one step toward latch level storage, it does not make the present registers, RAM or ROM NAND circuits
- A **4 bit register** built from four gated D latches sharing one enable, 20 NAND gates in total, with 1,537 checks in `test-register4.js`. Power up state is unknown, so write once with EN=1 before holding, then EN=0 holds the value while data changes. This is latch level storage for 4 bits, it does not make the present Ryuu16 registers, RAM, ROM or cache NAND circuits, they stay simulator models
- An **8 bit register** built from eight gated D latches sharing one enable, 40 NAND gates in total, with 393,217 exhaustive checks in `test-register8.js`. Every start value, every data value and both EN values are tested. Power up state is unknown, so write once with EN=1 before holding, then EN=0 holds the value while data changes. This is latch level storage for 8 bits, it does not make the present Ryuu16 registers, RAM, ROM or cache NAND circuits, they stay simulator models
- An **8 bit counter** built on that register, 164 NAND gates in total, with 1,283 checks in `test-counter8.js`. Load any value, count up by one, hold, and wrap from 255 back to 0. Load has priority over count. Power up state is unknown, so load once first. This is latch level counting for 8 bits, it does not make the present Ryuu16 program counter, registers, RAM, ROM or cache NAND circuits
- A **register file** with four 8 bit registers sharing one 2 bit address, 314 NAND gates in total, with 27,058 checks in `test-register-file.js`. The address chooses which register to write and read, and writing one register does not change the other three. Power up state is unknown, so write each register once first. This is latch level storage for four 8 bit registers, it does not make the present Ryuu16 registers, RAM, ROM or cache NAND circuits, they stay simulator models
- **One Bit Memory School, Lesson 1**, a simple guided lesson where D is the new bit outside, EN is the door and Q is the bit remembered inside. Six steps show write 1, hold while D changes, write 0 and hold again, with 22,598 checks in `test-one-bit-memory-school.js`. Power up state is unknown, so write once first. This is latch level storage for one bit, present Ryuu16 registers, RAM, ROM and cache are still simulator models
- Flip the inputs and verify the outputs yourself against the truth table, including the 8 bit register data toggles and EN hold in the live demo page
- **Ryuu16**, an original 16 bit pure NAND datapath with an assembler and simulator in the page. It is not a pure NAND CPU, because registers, RAM, ROM, cache storage and control decode are behavioural simulator models

## Proof, not promises

Every number below comes from a test file in this repository. Run the
commands in the Run it section and compare the output yourself.

| Circuit | Built from | NAND gates | Proof |
|---|---|---:|---|
| Gated D latch | NAND only | 5 | 29 checks, 0 fail, `node test-d-latch.js` |
| 4 bit register | 4 gated D latches, one shared EN | 20 | 1,537 checks, 0 fail, exhaustive start, data and EN, `node test-register4.js` |
| 8 bit register | 8 gated D latches, one shared EN | 40 | 393,217 checks, 0 fail, exhaustive 256 start values x 256 data values x 2 EN values, plus power up rejection, `node test-register8.js` |
| 8 bit counter | 8 bit register, incrementer, load mux, enable OR | 164 | 1,283 checks, 0 fail, every load value, count, hold, load priority, full 0 to 255 to 0 cycle, plus power up rejection, `node test-counter8.js` |
| Register file, separate from Ryuu16 | 4 x 8 bit registers, one shared 2 bit address, latch level storage | 314 | 27,058 checks, 0 fail, every value in every register plus 5,000 step model check, `node test-register-file.js` |
| One Bit Memory School Lesson 1 | Guided D latch lesson, live proof stepper | 5 | 22,598 checks, 0 fail, every D and EN sequence of length 5 after a known start write, plus lesson and bilingual checks, `node test-one-bit-memory-school.js` |
| Ripple adder 16 | NAND network | 160, depth 36 | included in 346,562 checks, 0 failures, `node test16.js` |
| Carry lookahead adder 16 | NAND network | 2,200, depth 22 | included in 346,562 checks, 0 failures, `node test16.js` |
| Multiplier 16x16 | NAND network | 5,312, depth 88 | exhaustive 8 bit multiplier, all 65,536 products, inside `node test16.js` |
| Divider 16/16 | NAND network | 4,254, depth 613 | included in 346,562 checks, 0 failures, `node test16.js` |
| Barrel shifter | NAND network | 256, depth 9 | included in 346,562 checks, 0 failures, `node test16.js` |
| ALU, 16 operations | NAND network | 12,571 measured | exhaustive 4 bit ALU over all 16 operations, inside `node test16.js` |
| EDA workbench | simulator, schematic, exports, fault simulation | measured per unit | 389 checks, 0 failures, `node test_eda.js` |

Exhaustive means every input combination in the stated space is run, not
sampled. For the 8 bit register that space is 131,072 scenarios, and each
scenario checks the first write, the write or hold step and the 40 gate
count, which gives 393,216 checks, plus one power up rejection check.

Honest limits, stated plainly. The 8 bit register and the register file
are latch level storage, not edge triggered flip flop storage. Power up state is unknown,
so write once with EN=1 before holding. Present Ryuu16 registers, RAM, ROM
and cache storage are behavioural simulator models, not NAND latch
circuits. Control decode in the simulator is behavioural, the datapath
units it selects are NAND networks. Timing uses an assumed NAND delay,
not silicon measurement. There is no pipelined variant and no formal
equivalence proof.

## Architecture

```text
NAND primitive
  |
  +-- NOT, AND, OR, XOR
  |     |
  |     +-- half adder, full adder, 4 bit adder
  |     +-- Ryuu16 combinational datapath
  |           ALU, ripple and CLA adders, multiplier, divider, shifter
  |
  +-- gated D latch, 5 NAND gates
        |
        +-- 4 bit register, 20 NAND gates, one shared EN
        +-- 8 bit register, 40 NAND gates, one shared EN
              +-- 8 bit counter, 164 NAND gates, load count hold wrap
        +-- register file, 4 x 8 bit, 314 NAND gates, address write and read

Ryuu16 simulator around the datapath
  assembler, 32 opcodes plus EXT forms, interrupts, UART model,
  instruction cache model, trace, VCD export

EDA workbench around Ryuu16
  logic simulator, waveform, gate schematic from recorded netlist,
  Verilog, BLIF and JSON netlist export, timing depth report,
  gate level stuck at fault simulation

Live demo page, index.html
  toggle half adder, full adder, 4 bit adder, D latch,
  4 bit register, 8 bit register, 8 bit counter and register file inputs, flip EN to see hold,
  One Bit Memory School Lesson 1 live proof stepper with proof numbers beside it,
  then run Ryuu16 and the EDA workbench in the same page
```

## Ryuu16 measured specs

All numbers below are measured by `node test16.js`:
**346,562 checks, 0 failures**, including exhaustive 8-bit ripple and CLA
adders (all 65,536 input pairs each), exhaustive 16-bit INC and NOT (all
65,536 values each), exhaustive 4-bit ALU over all 16 operations, and an
exhaustive 8-bit multiplier (all 65,536 products).

| Spec | Ryuu16 |
|---|---|
| Datapath width | 16 bit |
| Opcodes | 32, plus two-word EXT forms for NOT INC DEC ROL PASS and 16-bit branch/call targets |
| Registers | 8 x 16 bit (r0 is writable, not a hardwired zero), plus PC, SP and Z N C V flags |
| RAM / ROM | 65,536 x 16-bit words each |
| ALU | 16 operations, 12,571 NAND gates measured |
| Ripple adder 16 | 160 NAND, depth 36 |
| Carry lookahead adder 16 | 2,200 NAND, depth 22 |
| Multiplier | 16x16 to 32 bit, 5,312 NAND, depth 88 |
| Divider | 16/16 quotient and remainder, 4,254 NAND, depth 613 including remainder |
| Barrel shifter | SHL SHR SAR ROL by 0 to 15, 256 NAND, depth 9 |
| Interrupts | queued maskable IRQs 0 to 15, lowest first, 16 word vector slots at base plus IRQ x 16, IRET |
| UART | IN/OUT ports: 0 TX/RX data, 1 status (bit0 RX ready, bit1 TX ready, bit2 TX empty), 2 timer, 3 RX count, 4 TX count. Simulator model, TX never blocks, no baud or framing |
| Instruction cache | direct mapped, 256 lines, hit and miss counters |
| Extras | assembler with labels, hex/binary numbers, label LDI/LUI, far branches, execution trace capped at 100,000 entries, VCD export, netlist export, gate level stuck-at fault coverage in EDA workbench |
| Stack | 256 words at 0xfe00 to 0xff00, overflow and underflow are errors, not silent wrap |
| Semantics notes | Simulator MUL keeps the low 16 bits, shift amount is the low 4 bits, divide by zero gives quotient 0xffff and remainder = dividend. Carry and overflow flags are set by ADD, SUB and CMP only; other ALU ops clear them |

## Separate latch level register file

This is separate from the Ryuu16 simulator registers above. Four 8 bit
registers share one 2 bit address, built from 314 NAND gates in total:
storage 160, address decode 10, write enable 8 and read mux 136. Proof is
27,058 checks, 0 fail, in `node test-register-file.js`, including every
value written and held in every register and a 5,000 step model check where
the other three registers are read back after every step. Power up state is
unknown, so write each register once first. Ryuu16 registers, RAM, ROM and
cache remain simulator models.

## TapeNAND EDA Workbench

Original workbench in `src/eda.js`, tested by `node test_eda.js` (**389 checks, 0 failures**):

- Logic simulator for ALU, ripple and CLA adders, multiplier and divider, plus 16 vector sweeps
- Live waveform viewer canvas for PC, destination register value and Z N C V flags, updated on run and step
- Gate level schematic canvas drawn from the recorded NAND netlist, laid out by logic depth, for full adder, ripple8, cla8, multiplier4 and alu4
- Assembler editor with run, step, reset, hex listing with opcode names, labels and RAM peek
- Netlist export in Verilog, BLIF and JSON. The cla8 Verilog export contains one assign per recorded NAND gate
- VCD export with PC, register value and all four flags
- Timing depth report with gates, depth, critical path, fmax and slack at a stated assumed NAND delay
- True gate level stuck-at fault simulation on the recorded netlist, not output bit flipping. Measured with 48 vectors: fullAdder 19/20 = 95 percent, multiplier4 416/544 = 76.47 percent, cla8 631/856 = 73.71 percent, alu4 990/2686 = 36.86 percent, carry-in alternated across vectors. The alu4 number is low and is stated honestly, it is not hidden behind the smaller units. Undetected faults are mostly redundant gates tied to constants, stated openly

Honest scope: the combinational datapath units are NAND networks with gate
count and depth measured from the constructed gates. Registers, RAM, ROM and
cache storage are behavioural simulator models, not NAND latch circuits yet.
Control decode in the simulator is behavioural; the datapath units it selects
are NAND networks. See `PLAN.md` for the roadmap and what remains.

## Run it

Open `index.html` in any browser. No build step, no dependencies.

Run the logic tests with Node:

```bash
node test.js
node test16.js
node test_eda.js
node test-d-latch.js
node test-register4.js
node test-register8.js
node test-counter8.js
node test-register-file.js
node test-one-bit-memory-school.js
```

## On-chain provenance

- TapeGit: https://tapegit.com/repo.html?r=36.2.101
- GitHub mirror: https://github.com/apurboxr/ryuu-circuit-lab
- Circuit 36, Genesis CPU X #101, X Layer, tape address `tape://36.2.101.tape`
- The one time container fee was paid once. It must not be paid again for Circuit 36. Later pushes use only small gas from the authorised computer key.

## Why

TapeOut lets builders design real circuits on-chain and own them as Circuit NFTs (Proof of Design). TapeNAND is my public learning ledger: one small circuit at a time, tested honestly, PASS or BROKEN.

Building for 1000 days with TapeOut.

## License

MIT, free to fork, learn from, and build on.
