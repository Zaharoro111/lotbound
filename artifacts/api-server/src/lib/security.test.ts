import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { RateLimiter, frameAncestors, isAllowedOrigin } from "./security-rules";

describe("security", () => {
  test("only the game's own sites may call the API with cookies", () => {
    const prod = { NODE_ENV: "production" } as NodeJS.ProcessEnv;
    assert.equal(isAllowedOrigin(undefined, prod), true);
    assert.equal(isAllowedOrigin("https://burmalda.homes", prod), true);
    assert.equal(isAllowedOrigin("https://www.burmalda.homes", prod), true);
    assert.equal(isAllowedOrigin("https://lotbound.onrender.com", prod), true);
    assert.equal(isAllowedOrigin("https://evil.example", prod), false);
    assert.equal(isAllowedOrigin("https://burmalda.homes.evil.example", prod), false);
    assert.equal(isAllowedOrigin("http://localhost:5180", prod), false);
    assert.equal(isAllowedOrigin("http://localhost:5180", { NODE_ENV: "development" } as NodeJS.ProcessEnv), true);
    assert.equal(isAllowedOrigin("https://my.site", { NODE_ENV: "production", ALLOWED_ORIGINS: "https://my.site, https://x.y" } as NodeJS.ProcessEnv), true);
  });

  test("rate limiter allows max hits per window, then asks to wait", () => {
    const rl = new RateLimiter(3, 10_000);
    assert.equal(rl.hit("a", 0), 0);
    assert.equal(rl.hit("a", 1), 0);
    assert.equal(rl.hit("a", 2), 0);
    assert.equal(rl.hit("a", 3_000), 7);
    assert.equal(rl.hit("b", 3_000), 0, "other keys are separate");
    assert.equal(rl.hit("a", 10_000), 0, "a new window starts");
  });

  test("only the game and known portals may frame it", () => {
    const prod = frameAncestors({ NODE_ENV: "production" } as NodeJS.ProcessEnv);
    assert.ok(prod.startsWith("'self' "));
    for (const host of ["https://*.itch.zone", "https://*.ungrounded.net", "https://*.gamejolt.net", "https://*.crazygames.com", "https://*.poki.com"]) {
      assert.ok(prod.split(" ").includes(host), host);
    }
    assert.ok(!prod.includes("localhost"), "no local pages in production");
    assert.ok(!prod.includes(" * ") && !prod.endsWith(" *"), "never any site");
    const extra = frameAncestors({ NODE_ENV: "production", FRAME_ANCESTORS: "https://y8.com bad;value https://*.x.io" } as NodeJS.ProcessEnv);
    assert.ok(extra.includes("https://y8.com") && extra.includes("https://*.x.io") && !extra.includes("bad"));
    assert.ok(frameAncestors({ NODE_ENV: "development" } as NodeJS.ProcessEnv).includes("http://localhost:*"));
  });
});
