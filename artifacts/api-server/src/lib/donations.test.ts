import { test } from "node:test";
import assert from "node:assert/strict";
import { codesInComment, donationConfig, newDonationCode, payUrl, uahPrice } from "./donation-codes";

test("donation prices round up to 5 hryvnias", () => {
  assert.equal(uahPrice(2.99, 42), 130);
  assert.equal(uahPrice(4.99, 42), 210);
  assert.equal(uahPrice(7.99, 42), 340);
  assert.equal(uahPrice(0, 42), 0);
});

test("codes are six digits", () => {
  for (let i = 0; i < 200; i++) assert.match(newDonationCode(), /^[1-9]\d{5}$/);
});

test("codes are found in payment comments", () => {
  assert.deepEqual(codesInComment("481537"), ["481537"]);
  assert.deepEqual(codesInComment("Код 481 537, дякую!"), ["481537"]);
  assert.deepEqual(codesInComment("lotbound-481-537"), ["481537"]);
  assert.deepEqual(codesInComment("за сервер 100 грн"), []);
  assert.deepEqual(codesInComment("1234567"), []);
  assert.deepEqual(codesInComment(""), []);
});

test("jar link carries amount and code", () => {
  assert.equal(payUrl("https://send.monobank.ua/jar/AbC123", 130, "481537"), "https://send.monobank.ua/jar/AbC123?a=130&t=481537");
});

test("donations stay off without a valid jar link", () => {
  const before = { url: process.env["MONO_JAR_URL"], token: process.env["MONO_TOKEN"] };
  process.env["MONO_JAR_URL"] = "https://evil.example/jar/x";
  assert.equal(donationConfig().enabled, false);
  process.env["MONO_JAR_URL"] = "https://send.monobank.ua/jar/AbC123/";
  delete process.env["MONO_TOKEN"];
  const cfg = donationConfig();
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.auto, false);
  assert.equal(cfg.jarUrl, "https://send.monobank.ua/jar/AbC123");
  for (const pasted of ["send.monobank.ua/jar/AbC123", " https://send.monobank.ua/jar/AbC123?ref=share ", "Поповнити банку: https://send.monobank.ua/jar/AbC123"]) {
    process.env["MONO_JAR_URL"] = pasted;
    assert.equal(donationConfig().jarUrl, "https://send.monobank.ua/jar/AbC123", pasted);
  }
  if (before.url === undefined) delete process.env["MONO_JAR_URL"]; else process.env["MONO_JAR_URL"] = before.url;
  if (before.token !== undefined) process.env["MONO_TOKEN"] = before.token;
});
