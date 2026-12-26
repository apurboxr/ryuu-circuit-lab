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
| Divider | 16/16 quotient and remainder, 4,254 NAND, depth 610 |
| Barrel shifter | SHL SHR SAR ROL by 0 to 15, 256 NAND, depth 9 |
| Interrupts | maskable IRQ, vector table, IRET |
| UART | IN/OUT ports for TX, RX and status, plus a timer port |
| Instruction cache | direct mapped, 256 lines, hit and miss counters |
| Extras | assembler with labels, execution trace, VCD export, netlist export, stuck-at fault coverage |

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
```

## Why

TapeOut lets builders design real circuits on-chain and own them as Circuit NFTs (Proof of Design). This lab is my public learning ledger: one small circuit at a time, tested honestly, PASS or BROKEN.

Day 10/1000 building with TapeOut.

## License

MIT, free to fork, learn from, and build on.
