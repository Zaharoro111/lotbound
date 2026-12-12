import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { cleanChatMessage, isSwear, maskSwears } from "./chat-filter";

describe("chat filter", () => {
  test("catches swearing in its usual disguises", () => {
    for (const w of ["хуй", "ХУЙ", "нахуй", "пиздец", "ебать", "заебал", "блядь", "сука", "xyй", "x у й", "п1зда", "сyка", "pizdec", "blyad", "nahuy", "fuck", "f.u.c.k", "Shit", "asshole", "курва", "пидор", "ёбаный", "хуууй"]) {
      assert.equal(maskSwears(w).masked, true, w);
    }
  });
  test("leaves ordinary words alone", () => {
    for (const w of ["небо", "хлеб", "страх", "употреблять", "мандарин", "сукно", "колебаться", "оскорблять", "психология", "Scunthorpe", "ebay", "hello", "привіт", "застрахуй", "рубль", "дорога", "хутор", "huge", "Ukraine", "компьютер", "команда"]) {
      assert.equal(isSwear(w), false, w);
    }
  });
  test("masks only the bad word", () => {
    assert.equal(maskSwears("ну ты и сука конечно").text, "ну ты и **** конечно");
    assert.equal(maskSwears("x у й тебе").text, "* * * тебе");
    assert.equal(maskSwears("я в д о м е").masked, false);
  });
  test("spam rules", () => {
    assert.deepEqual(cleanChatMessage("заходите на site.com"), { ok: false, reason: "link" });
    assert.deepEqual(cleanChatMessage("https://x.ru"), { ok: false, reason: "link" });
    assert.equal(cleanChatMessage("https://x.ru", { allowLinks: true }).ok, true);
    assert.deepEqual(cleanChatMessage("   "), { ok: false, reason: "empty" });
    const shout = cleanChatMessage("ВСЕМ ПРИВЕТ ИГРАЕМ СЕГОДНЯ");
    assert.equal(shout.ok && shout.text, "всем привет играем сегодня");
    const stretched = cleanChatMessage("приииииивет!!!!!!!");
    assert.equal(stretched.ok && stretched.text, "прииивет!!!");
  });
});
