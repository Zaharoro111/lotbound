import { test } from "node:test";
import assert from "node:assert/strict";
import { commandOf, noticeText, shortDevice, startPayload } from "./telegram-text";

test("start link code is read only from /start <code>", () => {
  assert.equal(startPayload("/start abc_DEF-1"), "abc_DEF-1");
  assert.equal(startPayload("/start@lotbound_support_bot xyz"), "xyz");
  assert.equal(startPayload("/start"), null);
  assert.equal(startPayload("hello /start abc"), null);
});

test("commands and notices", () => {
  assert.equal(commandOf("/bug please"), "bug");
  assert.equal(commandOf("just text"), null);
  const text = noticeText({ id: 7, source: "game", username: "Гравець 1", text: "Кнопка зникла", roomId: 25, page: "/game/25", device: "Android · Chrome" });
  assert.match(text, /Скарга з гри #7/);
  assert.match(text, /Стіл: #25/);
  assert.match(noticeText({ id: 8, source: "telegram", username: "@a", text: "hi", roomId: null, page: null, device: null }), /Reply/);
  assert.equal(shortDevice("Mozilla/5.0 (Linux; Android 14) Chrome/120"), "Android · Chrome");
});
