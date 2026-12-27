// TapeNAND, formerly Ryuu Circuit Lab. Logic gates built from NAND, TapeOut style.
// NAND is universal: every gate below is constructed from NAND only.

function bit(x, name) {
  if (x !== 0 && x !== 1) throw new Error(name + " must be 0 or 1");
  return x;
}
function NAND(a, b) { return (bit(a, "a") & bit(b, "b")) ? 0 : 1; }
function NOT(a) { return NAND(a, a); }
function AND(a, b) { return NOT(NAND(a, b)); }
function OR(a, b) { return NAND(NOT(a), NOT(b)); }
function XOR(a, b) { return AND(OR(a, b), NAND(a, b)); }

// Half adder: adds two bits. This code makes 8 NAND calls:
// XOR uses 6 and the separate carry AND uses 2.
function halfAdder(a, b) {
  return { sum: XOR(a, b), carry: AND(a, b) };
}

// Full adder: adds two bits plus carry-in. Two half adders + OR.
function fullAdder(a, b, cin) {
  const first = halfAdder(a, b);
  const second = halfAdder(first.sum, cin);
  return { sum: second.sum, carry: OR(first.carry, second.carry) };
}

// 4 bit adder: four full adders chained, carry ripples through.
function fourBitAdder(a, b, cin) {
  if (!Number.isInteger(a) || a < 0 || a > 15) throw new Error("a must be 0 to 15");
  if (!Number.isInteger(b) || b < 0 || b > 15) throw new Error("b must be 0 to 15");
  let carry = bit(cin === undefined ? 0 : cin, "cin");
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const r = fullAdder((a >> i) & 1, (b >> i) & 1, carry);
    if (r.sum) sum |= (1 << i);
    carry = r.carry;
  }
  return { sum, carry };
}

if (typeof module !== "undefined") {
  module.exports = { NAND, NOT, AND, OR, XOR, halfAdder, fullAdder, fourBitAdder };
}
