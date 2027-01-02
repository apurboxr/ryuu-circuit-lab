# TapeNAND plan

Formerly Ryuu Circuit Lab. Same project, same circuit. Ryuu16 stays as the
inner datapath name.

Building for 1000 days with TapeOut.

Provenance: Circuit 36, Genesis CPU X #101, X Layer, tape://36.2.101.tape.
The one time container fee was paid once and must never be paid again for
this circuit.

Original design. No outside project code copied and no outside project name
used as a target here. Every number claimed in public must be test backed
first.

## Current state

- Ryuu16 is a 16 bit pure NAND datapath with an EDA workbench and a
  simulator around it. It is not a pure NAND CPU.
- Combinational datapath units are NAND networks: ALU with 16 operations,
  ripple and carry lookahead adders, 16x16 multiplier, 16/16 divider and
  barrel shifter, with gate count and logic depth measured from the
  constructed gates.
- Simulator features: assembler, 32 opcodes plus EXT forms, queued maskable
  interrupts, UART model, timer port, direct mapped instruction cache model,
  execution trace, VCD export and netlist export.
- EDA workbench: logic simulator, waveform, gate schematic from the recorded
  netlist, Verilog, BLIF and JSON export, timing depth report and gate level
  stuck at fault simulation. Fault coverage includes the honest low alu4
  result, 990/2686 = 36.86 percent with 48 vectors.
- Latch level storage done and test backed: gated D latch, 5 NAND gates,
  29 checks. 4 bit register, 20 NAND gates, 1,537 checks. 8 bit register,
  40 NAND gates, 393,217 checks. 8 bit counter, 164 NAND gates, 1,283
  checks. Register file with four 8 bit registers and one shared 2 bit
  address, 314 NAND gates, 27,058 checks.
- One Bit Memory School Lesson 1 done: a guided six step lesson on the gated
  D latch, D outside, EN the door, Q inside, 5 NAND gates, 22,598 checks,
  with a live proof stepper and proof table on the demo page. Power up state
  is unknown, so write once first. Latch level storage for one bit only.
- Power up state for latch level storage is unknown, so write or load once
  first. This limit is stated in README, the demo page and the bot.
- TapeTape service bot is live on the official service list, code
  36.2.101.tape, with daily challenge, NAND lessons and circuit proof in
  English and Chinese.

## Honesty rules

- Combinational datapath is built only from NAND gates, with gate count and
  logic depth measured from the constructed gate network, not estimated.
- Registers, RAM, ROM and cache storage in Ryuu16 are behavioural simulator
  models. They are not claimed as NAND latch circuits. The separate latch
  level register file does not change that limit.
- Control decode in the simulator is behavioural. The datapath units it
  selects are NAND networks.
- Timing uses an assumed NAND delay, not silicon measurement.
- No spec is written into README until a test proves it.
- Public wording says pure NAND datapath, not pure NAND CPU.

## Next work, in serial order

1. One Bit Memory School Lesson 2 next: one simple lesson at a time, NAND,
   latch, register, counter, register file, each explained for a new viewer
   first and proof second. Lesson 1 is done, see current state above.
2. Live proof page improvements so a visitor can write, read, count and hold
   with their own hands and see the proof numbers beside the demo. The
   Lesson 1 stepper and proof table are the first step.
3. Wider latch level storage only when test backed, then a small RAM step
   from NAND and LATCH primitives if the proof stays clean.
4. Better fault vectors for alu4, with the coverage number updated honestly
   whether it rises or not.
5. Pipelined variant with hazard handling, only after the present simulator
   limits stay clear in public wording.
6. Formal equivalence proof against a reference model.
7. Public posts with big detailed captions: simple explanation first, then
   specs, proof links and test results, in TapeNAND own angle.
