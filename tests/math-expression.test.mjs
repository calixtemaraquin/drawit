import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { compileExpression } = await loadSource("../src/mathExpression.ts");

const value = (source, x = 0, y = 0) =>
  compileExpression(source, ["x", "y"])({ x, y });

test("follows operator precedence and right-associative powers", () => {
  assert.equal(value("1 + 2 * 3"), 7);
  assert.equal(value("(1 + 2) * 3"), 9);
  assert.equal(value("2^3^2"), 512);
  assert.equal(value("-x^2", 3), -9);
  assert.equal(value("2^-1"), 0.5);
  assert.equal(value("x ** 2 + y", 3, 1), 10);
  assert.equal(value("10 - 4 - 3"), 3);
  assert.equal(value("12 / 3 / 2"), 2);
});

test("reads the notation students type", () => {
  assert.equal(value("2x + 3y", 1, 2), 8);
  assert.equal(value("xy", 3, 4), 12);
  assert.equal(value("3(x + 1)", 1), 6);
  assert.equal(value("0,5x", 4), 2);
  assert.equal(value("x × y ÷ 2", 3, 4), 6);
  assert.ok(Math.abs(value("sin(pi/2)") - 1) < 1e-12);
  assert.ok(Math.abs(value("cos π") + 1) < 1e-12);
  assert.ok(Math.abs(value("2sin(x)cos(y)", Math.PI / 2, 0) - 2) < 1e-12);
  assert.equal(value("sqrt(x^2 + y^2)", 3, 4), 5);
  assert.equal(value("ln(e)"), 1);
  assert.equal(value("abs(-3) + log(100)"), 5);
  assert.ok(Math.abs(value("sin(x)^2 + cos(x)^2", 0.7) - 1) < 1e-12);
});

test("reports mistakes with their position and never runs code", () => {
  const error = (source) => {
    try {
      compileExpression(source, ["x", "y"]);
    } catch (reason) {
      return [reason.message, reason.at];
    }
    return null;
  };
  assert.deepEqual(error("sin(x"), ["A closing parenthesis is missing.", 5]);
  assert.deepEqual(error("x + z"), ["Unknown name “z”", 4]);
  assert.deepEqual(error("x +"), ["The formula ends too early.", 3]);
  assert.deepEqual(error("x $ 2"), ["Unexpected “$”", 1]);
  assert.deepEqual(error("alert(1)"), ["Unknown name “alert”", 0]);
  assert.deepEqual(error(""), ["Type a formula.", 0]);
  assert.deepEqual(error("2 )"), ["Unexpected “)”", 2]);
});
