# TapeNAND, Plan to exceed TapeForge v2.0

Formerly Ryuu Circuit Lab. Same project, same circuit, new name chosen 2026-12-27. Ryuu16 stays as the inner datapath name.

Date: 2026-12-26, updated 2026-12-29. Status: Ryuu16, EDA workbench, the first audit fixes and the second full end-to-end audit pass (EXT ops, far branches, IRQ queue and mask, UART status, stack bounds, assembler errors) were pushed to TapeGit and synced to GitHub on 2026-12-26 with Apurbo approval. A fresh audit on 2026-12-27 fixed run(0), negative binary numbers, IRQ reset and overflow state, large UART text, EDA input validation and stale day and count text. That pass was pushed to TapeGit as commit 7642247 and synced to GitHub on 2026-12-27. The project was renamed TapeNAND on 2026-12-27, formerly Ryuu Circuit Lab, same project and same circuit.
Provenance: Circuit 36, Genesis CPU X #101, X Layer, tape://36.2.101.tape. The 0.08 OKB container fee was paid once on 2026-12-25 and must never be paid again for this circuit.
Original design. No TapeForge code copied; only its published headline specs are
used as the bar to beat.

## The bar (verified 2026-12-26 by running its public test suite)

- Claimed pure NAND 8-bit CPU, dual ALU (ripple 913 NAND / depth 50, CLA 955 / depth 46)
- 16 opcodes, 256-byte RAM and ROM, assembler, waveform, netlist, timing, fault
- 5,735 checks passing

## TapeNAND target specs (every number below must be test backed before it is claimed)

| Spec | TapeForge v2.0 | TapeNAND target |
|---|---|---|
| Datapath width | 8 bit | 16 bit |
| Opcodes | 16 | 32 |
| RAM | 256 B | 65,536 x 16-bit words |
| ROM | 256 B | 65,536 x 16-bit words |
| Hardware multiply | in ALU | 16x16 to 32-bit unit |
| Hardware divide | not headline | 16/16 quotient + remainder unit |
| Barrel shifter | not headline | SHL / SHR / SAR / ROL by 0 to 15 |
| Interrupts | not headline | maskable IRQ + vector + IRET |
| UART | not headline | port IN/OUT, TX/RX/status |
| Instruction cache | not headline | direct mapped, 256 lines, hit/miss stats |
| Tests | 5,735 checks | exhaustive subcircuit tests, target over 100,000 checks |

## Honesty rules

- Combinational datapath (ALU, multiplier, divider, shifter, adders) is built
  only from NAND gates, with gate count and logic depth measured from the
  constructed gate network, not estimated.
- Registers, RAM, ROM and cache storage are behavioural models in the
  simulator. They are not claimed as NAND latch circuits. A latch level
  register file is future work.
- Control decode in the simulator is behavioural. The datapath units it
  selects are NAND networks.
- No spec is written into README until a test in test16.js proves it.

## Phases

1. NAND core with gate counting, depth tracking and optional netlist recording.
2. Adders: ripple and carry lookahead, both widths, exhaustive tests.
3. 16-bit ALU: 16 operations, flags Z N C V.
4. Multiplier and divider units, exhaustive small width plus structured
   16-bit tests.
5. CPU: 8 registers, PC, SP, flags, stack, call/return, interrupts, UART,
   timer port, instruction cache with stats, execution trace and VCD export.
6. Assembler: labels, comments, hex immediates, memory operands.
7. Fault injection: gate level stuck-at coverage in EDA workbench. The older output bit sample in test16.js is not gate level coverage.
8. UI panel in index.html: assemble, run, step, registers, UART output, specs.
9. README update with measured numbers only.

## Remaining after this pass

- Latch level register file and RAM from NAND/LATCH primitives. First step done Day 12: gated D latch from 5 NAND gates, 29 checks pass. Second step done Day 13: 4 bit register from four gated D latches sharing one enable, 20 NAND gates, 1537 checks pass, power up unknown, write once with EN=1 before holding. Present Ryuu16 registers, RAM, ROM and cache remain behavioural simulator models. Next step is a wider register and then a small register file, each test backed before claiming.
- Pipelined variant with hazard handling.
- Formal equivalence proof against a reference model.
- Post with big detailed caption: full details, specs, proof links and test results, never a short caption. Day count and video choice need Apurbo confirmation.
- Caption must say pure NAND datapath, not pure NAND CPU, unless the behavioural storage limit is stated in the same post.
