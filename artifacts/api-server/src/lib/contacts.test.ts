import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanContact, contactHref, normalizeContacts, publicContacts } from "./contacts";
import { cleanLanding, cleanReferrer } from "./visit-sources";

test("contact handles become links", () => {
  assert.equal(cleanContact("telegram", "@lotbound"), "lotbound");
  assert.equal(contactHref("telegram", "lotbound"), "https://t.me/lotbound");
  assert.equal(contactHref("tiktok", "lotbound"), "https://www.tiktok.com/@lotbound");
  assert.equal(contactHref("email", "a@b.com"), "mailto:a@b.com");
  assert.equal(cleanContact("website", "burmalda.homes"), "https://burmalda.homes");
  assert.equal(cleanContact("discord", "https://discord.gg/abc"), "https://discord.gg/abc");
});

test("script and junk values are refused", () => {
  assert.equal(cleanContact("website", "javascript:alert(1)"), null);
  assert.equal(cleanContact("telegram", "<b>x</b>"), null);
  assert.equal(cleanContact("email", "not an email"), null);
  const { contacts, invalid } = normalizeContacts({ telegram: "@ok", instagram: "bad value!", note: " hi " });
  assert.deepEqual(invalid, ["instagram"]);
  assert.equal(contacts.note, "hi");
  assert.deepEqual(publicContacts(contacts).links.map((l) => l.kind), ["telegram"]);
});

test("visit sources keep no query secrets", () => {
  assert.equal(cleanReferrer("https://www.newgrounds.com/portal/view/1?token=x"), "https://www.newgrounds.com/portal/view/1");
  assert.equal(cleanReferrer("javascript:x"), null);
  assert.equal(cleanLanding("/?utm_source=tiktok&session=abc"), "/?utm_source=tiktok");
  assert.equal(cleanLanding("https://evil.example/"), null);
});
