// Ryuu Circuit Lab — logic gates built from NAND, TapeOut style.
// NAND is universal: every gate below is constructed from NAND only.

function NAND(a, b) { return (a & b) ? 0 : 1; }
function NOT(a) { return NAND(a, a); }
function AND(a, b) { return NOT(NAND(a, b)); }
function OR(a, b) { return NAND(NOT(a), NOT(b)); }
function XOR(a, b) { return AND(OR(a, b), NAND(a, b)); }

// Half adder: adds two bits. 5 NAND gates — matches TapeOut's
// half adder = 5 transistors.
function halfAdder(a, b) {
  return { sum: XOR(a, b), carry: AND(a, b) };
}

// Full adder: adds two bits plus carry-in. Two half adders + OR.
function fullAdder(a, b, cin) {
  const first = halfAdder(a, b);
  const second = halfAdder(first.sum, cin);
  return { sum: second.sum, carry: OR(first.carry, second.carry) };
}

if (typeof module !== "undefined") {
  module.exports = { NAND, NOT, AND, OR, XOR, halfAdder, fullAdder };
}
