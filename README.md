# TapeNAND

Formerly Ryuu Circuit Lab. Same project, same circuit, new name. Ryuu16 stays as the inner datapath name.

An open source NAND circuit project for learning how digital circuits work, built for the TapeOut builder community.

## What it does

- Interactive **half adder**, **full adder** and **4 bit adder** built from basic logic gates
- A **NAND gate** explorer, NAND is one of TapeOut's two primitives (with LATCH), the combinational datapath units are NAND networks, while registers, RAM, ROM and cache storage are behavioural simulator models, stated openly below
- Live truth tables that update as you flip the inputs
- A gated **D latch** built from 5 NAND gates, with 29 checks in `test-d-latch.js`. Power up state is unknown, so write once with EN=1 before holding. This is one step toward latch level storage, it does not make the present registers, RAM or ROM NAND circuits
- A **4 bit register** built from four gated D latches sharing one enable, 20 NAND gates in total, with 1537 checks in `test-register4.js`. Day 13 update. Power up state is unknown, so write once with EN=1 before holding, then EN=0 holds the value while data changes. This is latch level storage for 4 bits, it does not make the present Ryuu16 registers, RAM, ROM or cache NAND circuits, they stay simulator models
- Flip the inputs and verify the outputs yourself against the truth table
- **Ryuu16**, an original 16-bit CPU whose combinational datapath is constructed only from NAND gates, with an assembler and simulator in the page

## Ryuu16 measured specs

All numbers below are measured by `node test16.js` on 2026-12-27:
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
| Semantics notes | CPU MUL keeps the low 16 bits, shift amount is the low 4 bits, divide by zero gives quotient 0xffff and remainder = dividend. Carry and overflow flags are set by ADD, SUB and CMP only; other ALU ops clear them |

## TapeNAND EDA Workbench

Original workbench in `src/eda.js`, tested by `node test_eda.js` (**389 checks, 0 failures**):

- Logic simulator for ALU, ripple and CLA adders, multiplier and divider, plus 16 vector sweeps
- Live waveform viewer canvas for PC, destination register value and Z N C V flags, updated on run and step
- Gate level schematic canvas drawn from the recorded NAND netlist, laid out by logic depth, for full adder, ripple8, cla8, multiplier4 and alu4
- Assembler editor with run, step, reset, hex listing with opcode names, labels and RAM peek
- Netlist export in Verilog, BLIF and JSON. The cla8 Verilog export contains one assign per recorded NAND gate
- VCD export with PC, register value and all four flags
- Timing depth report with gates, depth, critical path, fmax and slack at a stated assumed NAND delay
- True gate level stuck-at fault simulation on the recorded netlist, not output bit flipping. Measured with 48 vectors: fullAdder 19/20 = 95 percent, multiplier4 416/544 = 76.47 percent, cla8 631/856 = 73.71 percent, carry-in alternated across vectors. Undetected faults are mostly redundant gates tied to constants, stated openly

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
```

## On-chain provenance

- TapeGit: https://tapegit.com/repo.html?r=36.2.101
- GitHub mirror: https://github.com/apurboxr/ryuu-circuit-lab
- Circuit 36, Genesis CPU X #101, X Layer, tape address `tape://36.2.101.tape`
- The one-time container fee was paid once on 2026-12-25. It must not be paid again for Circuit 36. Later pushes use only small gas from the authorised computer key.

## Why

TapeOut lets builders design real circuits on-chain and own them as Circuit NFTs (Proof of Design). TapeNAND is my public learning ledger: one small circuit at a time, tested honestly, PASS or BROKEN.

Building for 1000 days with TapeOut.

## License

MIT, free to fork, learn from, and build on.
