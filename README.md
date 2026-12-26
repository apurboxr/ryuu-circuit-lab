# Ryuu Circuit Lab

A tiny open-source circuit playground for learning how digital circuits work, built for the TapeOut builder community.

## What it does

- Interactive **half adder**, **full adder** and **4 bit adder** built from basic logic gates
- A **NAND gate** explorer, NAND is one of TapeOut's two primitives (with LATCH), so every circuit here is shown the way it would be built from NANDs
- Live truth tables that update as you flip the inputs
- A "break it" challenge: try every input combination and verify the outputs yourself
- **Ryuu16**, an original 16-bit CPU whose combinational datapath is constructed only from NAND gates, with an assembler and simulator in the page

## Ryuu16 measured specs

All numbers below are measured by `node test16.js` on 2026-12-26:
**346,505 checks, 0 failures**, including exhaustive 8-bit ripple and CLA
adders (all 65,536 input pairs each), exhaustive 16-bit INC and NOT (all
65,536 values each), exhaustive 4-bit ALU over all 16 operations, and an
exhaustive 8-bit multiplier (all 65,536 products).

| Spec | Ryuu16 |
|---|---|
| Datapath width | 16 bit |
| Opcodes | 32 |
| Registers | 8 x 16 bit, plus PC, SP and Z N C V flags |
| RAM / ROM | 65,536 x 16-bit words each |
| ALU | 16 operations, 12,571 NAND gates measured |
| Ripple adder 16 | 160 NAND, depth 36 |
| Carry lookahead adder 16 | 2,200 NAND, depth 22 |
| Multiplier | 16x16 to 32 bit, 5,312 NAND, depth 88 |
| Divider | 16/16 quotient and remainder, 4,254 NAND, depth 613 including remainder |
| Barrel shifter | SHL SHR SAR ROL by 0 to 15, 256 NAND, depth 9 |
| Interrupts | one pending maskable IRQ, handler at vector base plus IRQ number, IRET |
| UART | IN/OUT ports for TX, RX and status, plus a timer port |
| Instruction cache | direct mapped, 256 lines, hit and miss counters |
| Extras | assembler with labels, execution trace, VCD export, netlist export, gate level stuck-at fault coverage in EDA workbench |

## Ryuu EDA Workbench

Original workbench in `src/eda.js`, tested by `node test_eda.js`:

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
```

## Why

TapeOut lets builders design real circuits on-chain and own them as Circuit NFTs (Proof of Design). This lab is my public learning ledger: one small circuit at a time, tested honestly, PASS or BROKEN.

Day 10/1000 building with TapeOut.

## License

MIT, free to fork, learn from, and build on.
