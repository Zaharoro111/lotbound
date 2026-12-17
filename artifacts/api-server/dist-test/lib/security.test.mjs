// src/lib/security.test.ts
import { describe, test } from "node:test";
import assert from "node:assert/strict";

// src/lib/security-rules.ts
var DEFAULT_ORIGINS = ["https://burmalda.homes", "https://www.burmalda.homes"];
function isAllowedOrigin(origin, env = process.env) {
  if (!origin) return true;
  const extra = (env["ALLOWED_ORIGINS"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if ([...DEFAULT_ORIGINS, ...extra].includes(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin)) return true;
  if (env["NODE_ENV"] !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}
var PORTAL_ANCESTORS = [
  "https://itch.io",
  "https://*.itch.io",
  "https://*.itch.zone",
  "https://*.hwcdn.net",
  "https://gamejolt.com",
  "https://*.gamejolt.com",
  "https://gamejolt.net",
  "https://*.gamejolt.net",
  "https://newgrounds.com",
  "https://*.newgrounds.com",
  "https://*.ungrounded.net",
  "https://crazygames.com",
  "https://*.crazygames.com",
  "https://poki.com",
  "https://*.poki.com",
  "https://*.poki-gdn.com"
];
function frameAncestors(env = process.env) {
  const extra = (env["FRAME_ANCESTORS"] ?? "").split(/\s+/).filter((s) => /^https:\/\/[a-z0-9.*-]+$/i.test(s));
  const local = env["NODE_ENV"] !== "production" ? ["http://localhost:*", "http://127.0.0.1:*"] : [];
  return ["'self'", ...PORTAL_ANCESTORS, ...extra, ...local].join(" ");
}
var RateLimiter = class {
  constructor(max, windowMs) {
    this.max = max;
    this.windowMs = windowMs;
  }
  max;
  windowMs;
  hits = /* @__PURE__ */ new Map();
  /** Records a hit; returns 0 when allowed, otherwise the seconds to wait. */
  hit(key, now = Date.now()) {
    if (this.hits.size > 5e4) {
      for (const [k, v] of this.hits) if (v.resetAt <= now) this.hits.delete(k);
    }
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return 0;
    }
    entry.count += 1;
    return entry.count > this.max ? Math.max(1, Math.ceil((entry.resetAt - now) / 1e3)) : 0;
  }
};

// src/lib/security.test.ts
describe("security", () => {
  test("only the game's own sites may call the API with cookies", () => {
    const prod = { NODE_ENV: "production" };
    assert.equal(isAllowedOrigin(void 0, prod), true);
    assert.equal(isAllowedOrigin("https://burmalda.homes", prod), true);
    assert.equal(isAllowedOrigin("https://www.burmalda.homes", prod), true);
    assert.equal(isAllowedOrigin("https://lotbound.onrender.com", prod), true);
    assert.equal(isAllowedOrigin("https://evil.example", prod), false);
    assert.equal(isAllowedOrigin("https://burmalda.homes.evil.example", prod), false);
    assert.equal(isAllowedOrigin("http://localhost:5180", prod), false);
    assert.equal(isAllowedOrigin("http://localhost:5180", { NODE_ENV: "development" }), true);
    assert.equal(isAllowedOrigin("https://my.site", { NODE_ENV: "production", ALLOWED_ORIGINS: "https://my.site, https://x.y" }), true);
  });
  test("rate limiter allows max hits per window, then asks to wait", () => {
    const rl = new RateLimiter(3, 1e4);
    assert.equal(rl.hit("a", 0), 0);
    assert.equal(rl.hit("a", 1), 0);
    assert.equal(rl.hit("a", 2), 0);
    assert.equal(rl.hit("a", 3e3), 7);
    assert.equal(rl.hit("b", 3e3), 0, "other keys are separate");
    assert.equal(rl.hit("a", 1e4), 0, "a new window starts");
  });
  test("only the game and known portals may frame it", () => {
    const prod = frameAncestors({ NODE_ENV: "production" });
    assert.ok(prod.startsWith("'self' "));
    for (const host of ["https://gamejolt.net", "https://*.itch.zone", "https://*.ungrounded.net", "https://*.gamejolt.net", "https://*.crazygames.com", "https://*.poki.com"]) {
      assert.ok(prod.split(" ").includes(host), host);
    }
    assert.ok(!prod.includes("localhost"), "no local pages in production");
    assert.ok(!prod.includes(" * ") && !prod.endsWith(" *"), "never any site");
    const extra = frameAncestors({ NODE_ENV: "production", FRAME_ANCESTORS: "https://y8.com bad;value https://*.x.io" });
    assert.ok(extra.includes("https://y8.com") && extra.includes("https://*.x.io") && !extra.includes("bad"));
    assert.ok(frameAncestors({ NODE_ENV: "development" }).includes("http://localhost:*"));
  });
});
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vc3JjL2xpYi9zZWN1cml0eS50ZXN0LnRzIiwgIi4uLy4uL3NyYy9saWIvc2VjdXJpdHktcnVsZXMudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImltcG9ydCB7IGRlc2NyaWJlLCB0ZXN0IH0gZnJvbSBcIm5vZGU6dGVzdFwiO1xyXG5pbXBvcnQgYXNzZXJ0IGZyb20gXCJub2RlOmFzc2VydC9zdHJpY3RcIjtcclxuaW1wb3J0IHsgUmF0ZUxpbWl0ZXIsIGZyYW1lQW5jZXN0b3JzLCBpc0FsbG93ZWRPcmlnaW4gfSBmcm9tIFwiLi9zZWN1cml0eS1ydWxlc1wiO1xyXG5cclxuZGVzY3JpYmUoXCJzZWN1cml0eVwiLCAoKSA9PiB7XHJcbiAgdGVzdChcIm9ubHkgdGhlIGdhbWUncyBvd24gc2l0ZXMgbWF5IGNhbGwgdGhlIEFQSSB3aXRoIGNvb2tpZXNcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcHJvZCA9IHsgTk9ERV9FTlY6IFwicHJvZHVjdGlvblwiIH0gYXMgTm9kZUpTLlByb2Nlc3NFbnY7XHJcbiAgICBhc3NlcnQuZXF1YWwoaXNBbGxvd2VkT3JpZ2luKHVuZGVmaW5lZCwgcHJvZCksIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGlzQWxsb3dlZE9yaWdpbihcImh0dHBzOi8vYnVybWFsZGEuaG9tZXNcIiwgcHJvZCksIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGlzQWxsb3dlZE9yaWdpbihcImh0dHBzOi8vd3d3LmJ1cm1hbGRhLmhvbWVzXCIsIHByb2QpLCB0cnVlKTtcclxuICAgIGFzc2VydC5lcXVhbChpc0FsbG93ZWRPcmlnaW4oXCJodHRwczovL2xvdGJvdW5kLm9ucmVuZGVyLmNvbVwiLCBwcm9kKSwgdHJ1ZSk7XHJcbiAgICBhc3NlcnQuZXF1YWwoaXNBbGxvd2VkT3JpZ2luKFwiaHR0cHM6Ly9ldmlsLmV4YW1wbGVcIiwgcHJvZCksIGZhbHNlKTtcclxuICAgIGFzc2VydC5lcXVhbChpc0FsbG93ZWRPcmlnaW4oXCJodHRwczovL2J1cm1hbGRhLmhvbWVzLmV2aWwuZXhhbXBsZVwiLCBwcm9kKSwgZmFsc2UpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGlzQWxsb3dlZE9yaWdpbihcImh0dHA6Ly9sb2NhbGhvc3Q6NTE4MFwiLCBwcm9kKSwgZmFsc2UpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGlzQWxsb3dlZE9yaWdpbihcImh0dHA6Ly9sb2NhbGhvc3Q6NTE4MFwiLCB7IE5PREVfRU5WOiBcImRldmVsb3BtZW50XCIgfSBhcyBOb2RlSlMuUHJvY2Vzc0VudiksIHRydWUpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKGlzQWxsb3dlZE9yaWdpbihcImh0dHBzOi8vbXkuc2l0ZVwiLCB7IE5PREVfRU5WOiBcInByb2R1Y3Rpb25cIiwgQUxMT1dFRF9PUklHSU5TOiBcImh0dHBzOi8vbXkuc2l0ZSwgaHR0cHM6Ly94LnlcIiB9IGFzIE5vZGVKUy5Qcm9jZXNzRW52KSwgdHJ1ZSk7XHJcbiAgfSk7XHJcblxyXG4gIHRlc3QoXCJyYXRlIGxpbWl0ZXIgYWxsb3dzIG1heCBoaXRzIHBlciB3aW5kb3csIHRoZW4gYXNrcyB0byB3YWl0XCIsICgpID0+IHtcclxuICAgIGNvbnN0IHJsID0gbmV3IFJhdGVMaW1pdGVyKDMsIDEwXzAwMCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocmwuaGl0KFwiYVwiLCAwKSwgMCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocmwuaGl0KFwiYVwiLCAxKSwgMCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocmwuaGl0KFwiYVwiLCAyKSwgMCk7XHJcbiAgICBhc3NlcnQuZXF1YWwocmwuaGl0KFwiYVwiLCAzXzAwMCksIDcpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHJsLmhpdChcImJcIiwgM18wMDApLCAwLCBcIm90aGVyIGtleXMgYXJlIHNlcGFyYXRlXCIpO1xyXG4gICAgYXNzZXJ0LmVxdWFsKHJsLmhpdChcImFcIiwgMTBfMDAwKSwgMCwgXCJhIG5ldyB3aW5kb3cgc3RhcnRzXCIpO1xyXG4gIH0pO1xyXG5cclxuICB0ZXN0KFwib25seSB0aGUgZ2FtZSBhbmQga25vd24gcG9ydGFscyBtYXkgZnJhbWUgaXRcIiwgKCkgPT4ge1xyXG4gICAgY29uc3QgcHJvZCA9IGZyYW1lQW5jZXN0b3JzKHsgTk9ERV9FTlY6IFwicHJvZHVjdGlvblwiIH0gYXMgTm9kZUpTLlByb2Nlc3NFbnYpO1xyXG4gICAgYXNzZXJ0Lm9rKHByb2Quc3RhcnRzV2l0aChcIidzZWxmJyBcIikpO1xyXG4gICAgZm9yIChjb25zdCBob3N0IG9mIFtcImh0dHBzOi8vZ2FtZWpvbHQubmV0XCIsIFwiaHR0cHM6Ly8qLml0Y2guem9uZVwiLCBcImh0dHBzOi8vKi51bmdyb3VuZGVkLm5ldFwiLCBcImh0dHBzOi8vKi5nYW1lam9sdC5uZXRcIiwgXCJodHRwczovLyouY3JhenlnYW1lcy5jb21cIiwgXCJodHRwczovLyoucG9raS5jb21cIl0pIHtcclxuICAgICAgYXNzZXJ0Lm9rKHByb2Quc3BsaXQoXCIgXCIpLmluY2x1ZGVzKGhvc3QpLCBob3N0KTtcclxuICAgIH1cclxuICAgIGFzc2VydC5vayghcHJvZC5pbmNsdWRlcyhcImxvY2FsaG9zdFwiKSwgXCJubyBsb2NhbCBwYWdlcyBpbiBwcm9kdWN0aW9uXCIpO1xyXG4gICAgYXNzZXJ0Lm9rKCFwcm9kLmluY2x1ZGVzKFwiICogXCIpICYmICFwcm9kLmVuZHNXaXRoKFwiICpcIiksIFwibmV2ZXIgYW55IHNpdGVcIik7XHJcbiAgICBjb25zdCBleHRyYSA9IGZyYW1lQW5jZXN0b3JzKHsgTk9ERV9FTlY6IFwicHJvZHVjdGlvblwiLCBGUkFNRV9BTkNFU1RPUlM6IFwiaHR0cHM6Ly95OC5jb20gYmFkO3ZhbHVlIGh0dHBzOi8vKi54LmlvXCIgfSBhcyBOb2RlSlMuUHJvY2Vzc0Vudik7XHJcbiAgICBhc3NlcnQub2soZXh0cmEuaW5jbHVkZXMoXCJodHRwczovL3k4LmNvbVwiKSAmJiBleHRyYS5pbmNsdWRlcyhcImh0dHBzOi8vKi54LmlvXCIpICYmICFleHRyYS5pbmNsdWRlcyhcImJhZFwiKSk7XHJcbiAgICBhc3NlcnQub2soZnJhbWVBbmNlc3RvcnMoeyBOT0RFX0VOVjogXCJkZXZlbG9wbWVudFwiIH0gYXMgTm9kZUpTLlByb2Nlc3NFbnYpLmluY2x1ZGVzKFwiaHR0cDovL2xvY2FsaG9zdDoqXCIpKTtcclxuICB9KTtcclxufSk7XHJcbiIsICIvLyBQdXJlIHNlY3VyaXR5IHJ1bGVzIChubyBkYXRhYmFzZSBpbXBvcnRzLCBzbyB0ZXN0cyBjYW4gbG9hZCB0aGVtKS5cclxuXHJcbi8qKlxyXG4gKiBTaXRlcyBhbGxvd2VkIHRvIGNhbGwgdGhlIEFQSSB3aXRoIHRoZSBwbGF5ZXIncyBjb29raWUgKENPUlMpLiBUaGUgZ2FtZSBpdHNlbGYgaXMgc2VydmVkXHJcbiAqIGZyb20gdGhlIHNhbWUgb3JpZ2luLCBzbyB0aGlzIG9ubHkgbWF0dGVycyBmb3Igb3RoZXIgc2l0ZXMuIEV4dHJhIG9yaWdpbnM6IEFMTE9XRURfT1JJR0lOU1xyXG4gKiAoY29tbWEtc2VwYXJhdGVkKS4gT3V0c2lkZSBwcm9kdWN0aW9uLCBsb2NhbCBkZXYgc2VydmVycyBhcmUgYWxsb3dlZCB0b28uXHJcbiAqL1xyXG5jb25zdCBERUZBVUxUX09SSUdJTlMgPSBbXCJodHRwczovL2J1cm1hbGRhLmhvbWVzXCIsIFwiaHR0cHM6Ly93d3cuYnVybWFsZGEuaG9tZXNcIl07XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gaXNBbGxvd2VkT3JpZ2luKG9yaWdpbjogc3RyaW5nIHwgdW5kZWZpbmVkLCBlbnY6IE5vZGVKUy5Qcm9jZXNzRW52ID0gcHJvY2Vzcy5lbnYpOiBib29sZWFuIHtcclxuICBpZiAoIW9yaWdpbikgcmV0dXJuIHRydWU7IC8vIHNhbWUtb3JpZ2luIHJlcXVlc3RzLCBjdXJsLCBzZXJ2ZXItdG8tc2VydmVyXHJcbiAgY29uc3QgZXh0cmEgPSAoZW52W1wiQUxMT1dFRF9PUklHSU5TXCJdID8/IFwiXCIpLnNwbGl0KFwiLFwiKS5tYXAoKHMpID0+IHMudHJpbSgpKS5maWx0ZXIoQm9vbGVhbik7XHJcbiAgaWYgKFsuLi5ERUZBVUxUX09SSUdJTlMsIC4uLmV4dHJhXS5pbmNsdWRlcyhvcmlnaW4pKSByZXR1cm4gdHJ1ZTtcclxuICBpZiAoL15odHRwczpcXC9cXC9bYS16MC05LV0rXFwub25yZW5kZXJcXC5jb20kL2kudGVzdChvcmlnaW4pKSByZXR1cm4gdHJ1ZTtcclxuICBpZiAoZW52W1wiTk9ERV9FTlZcIl0gIT09IFwicHJvZHVjdGlvblwiICYmIC9eaHR0cHM/OlxcL1xcLyhsb2NhbGhvc3R8MTI3XFwuMFxcLjBcXC4xKSg6XFxkKyk/JC9pLnRlc3Qob3JpZ2luKSkgcmV0dXJuIHRydWU7XHJcbiAgcmV0dXJuIGZhbHNlO1xyXG59XHJcblxyXG4vKipcclxuICogR2FtZSBwb3J0YWxzIHRoYXQgbWF5IHNob3cgdGhlIGdhbWUgaW5zaWRlIHRoZWlyIHBhZ2VzIChDU1AgZnJhbWUtYW5jZXN0b3JzKS4gRWFjaCBwb3J0YWxcclxuICogcHV0cyB0aGUgZ2FtZSBpbiBhIGZyYW1lIG9uIGl0cyBvd24gZmlsZSBob3N0LCBpbnNpZGUgYSBmcmFtZSBvbiBpdHMgbWFpbiBzaXRlLCBzbyBib3RoIGFyZVxyXG4gKiBsaXN0ZWQuIEV4dHJhIGhvc3RzOiBGUkFNRV9BTkNFU1RPUlMgKHNwYWNlLXNlcGFyYXRlZCkuIE91dHNpZGUgcHJvZHVjdGlvbiwgbG9jYWwgcGFnZXMgdG9vLlxyXG4gKi9cclxuY29uc3QgUE9SVEFMX0FOQ0VTVE9SUyA9IFtcclxuICBcImh0dHBzOi8vaXRjaC5pb1wiLCBcImh0dHBzOi8vKi5pdGNoLmlvXCIsIFwiaHR0cHM6Ly8qLml0Y2guem9uZVwiLCBcImh0dHBzOi8vKi5od2Nkbi5uZXRcIixcclxuICBcImh0dHBzOi8vZ2FtZWpvbHQuY29tXCIsIFwiaHR0cHM6Ly8qLmdhbWVqb2x0LmNvbVwiLCBcImh0dHBzOi8vZ2FtZWpvbHQubmV0XCIsIFwiaHR0cHM6Ly8qLmdhbWVqb2x0Lm5ldFwiLFxyXG4gIFwiaHR0cHM6Ly9uZXdncm91bmRzLmNvbVwiLCBcImh0dHBzOi8vKi5uZXdncm91bmRzLmNvbVwiLCBcImh0dHBzOi8vKi51bmdyb3VuZGVkLm5ldFwiLFxyXG4gIFwiaHR0cHM6Ly9jcmF6eWdhbWVzLmNvbVwiLCBcImh0dHBzOi8vKi5jcmF6eWdhbWVzLmNvbVwiLCBcImh0dHBzOi8vcG9raS5jb21cIiwgXCJodHRwczovLyoucG9raS5jb21cIiwgXCJodHRwczovLyoucG9raS1nZG4uY29tXCIsXHJcbl07XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gZnJhbWVBbmNlc3RvcnMoZW52OiBOb2RlSlMuUHJvY2Vzc0VudiA9IHByb2Nlc3MuZW52KTogc3RyaW5nIHtcclxuICBjb25zdCBleHRyYSA9IChlbnZbXCJGUkFNRV9BTkNFU1RPUlNcIl0gPz8gXCJcIikuc3BsaXQoL1xccysvKS5maWx0ZXIoKHMpID0+IC9eaHR0cHM6XFwvXFwvW2EtejAtOS4qLV0rJC9pLnRlc3QocykpO1xyXG4gIGNvbnN0IGxvY2FsID0gZW52W1wiTk9ERV9FTlZcIl0gIT09IFwicHJvZHVjdGlvblwiID8gW1wiaHR0cDovL2xvY2FsaG9zdDoqXCIsIFwiaHR0cDovLzEyNy4wLjAuMToqXCJdIDogW107XHJcbiAgcmV0dXJuIFtcIidzZWxmJ1wiLCAuLi5QT1JUQUxfQU5DRVNUT1JTLCAuLi5leHRyYSwgLi4ubG9jYWxdLmpvaW4oXCIgXCIpO1xyXG59XHJcblxyXG4vKiogRml4ZWQtd2luZG93IGNvdW50ZXI6IGF0IG1vc3QgYG1heGAgaGl0cyBwZXIga2V5IGluIGVhY2ggYHdpbmRvd01zYC4gKi9cclxuZXhwb3J0IGNsYXNzIFJhdGVMaW1pdGVyIHtcclxuICBwcml2YXRlIGhpdHMgPSBuZXcgTWFwPHN0cmluZywgeyBjb3VudDogbnVtYmVyOyByZXNldEF0OiBudW1iZXIgfT4oKTtcclxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIG1heDogbnVtYmVyLCBwcml2YXRlIHdpbmRvd01zOiBudW1iZXIpIHt9XHJcblxyXG4gIC8qKiBSZWNvcmRzIGEgaGl0OyByZXR1cm5zIDAgd2hlbiBhbGxvd2VkLCBvdGhlcndpc2UgdGhlIHNlY29uZHMgdG8gd2FpdC4gKi9cclxuICBoaXQoa2V5OiBzdHJpbmcsIG5vdyA9IERhdGUubm93KCkpOiBudW1iZXIge1xyXG4gICAgaWYgKHRoaXMuaGl0cy5zaXplID4gNTBfMDAwKSB7XHJcbiAgICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIHRoaXMuaGl0cykgaWYgKHYucmVzZXRBdCA8PSBub3cpIHRoaXMuaGl0cy5kZWxldGUoayk7XHJcbiAgICB9XHJcbiAgICBjb25zdCBlbnRyeSA9IHRoaXMuaGl0cy5nZXQoa2V5KTtcclxuICAgIGlmICghZW50cnkgfHwgZW50cnkucmVzZXRBdCA8PSBub3cpIHtcclxuICAgICAgdGhpcy5oaXRzLnNldChrZXksIHsgY291bnQ6IDEsIHJlc2V0QXQ6IG5vdyArIHRoaXMud2luZG93TXMgfSk7XHJcbiAgICAgIHJldHVybiAwO1xyXG4gICAgfVxyXG4gICAgZW50cnkuY291bnQgKz0gMTtcclxuICAgIHJldHVybiBlbnRyeS5jb3VudCA+IHRoaXMubWF4ID8gTWF0aC5tYXgoMSwgTWF0aC5jZWlsKChlbnRyeS5yZXNldEF0IC0gbm93KSAvIDEwMDApKSA6IDA7XHJcbiAgfVxyXG59XHJcbiJdLAogICJtYXBwaW5ncyI6ICI7QUFBQSxTQUFTLFVBQVUsWUFBWTtBQUMvQixPQUFPLFlBQVk7OztBQ01uQixJQUFNLGtCQUFrQixDQUFDLDBCQUEwQiw0QkFBNEI7QUFFeEUsU0FBUyxnQkFBZ0IsUUFBNEIsTUFBeUIsUUFBUSxLQUFjO0FBQ3pHLE1BQUksQ0FBQyxPQUFRLFFBQU87QUFDcEIsUUFBTSxTQUFTLElBQUksaUJBQWlCLEtBQUssSUFBSSxNQUFNLEdBQUcsRUFBRSxJQUFJLENBQUMsTUFBTSxFQUFFLEtBQUssQ0FBQyxFQUFFLE9BQU8sT0FBTztBQUMzRixNQUFJLENBQUMsR0FBRyxpQkFBaUIsR0FBRyxLQUFLLEVBQUUsU0FBUyxNQUFNLEVBQUcsUUFBTztBQUM1RCxNQUFJLHlDQUF5QyxLQUFLLE1BQU0sRUFBRyxRQUFPO0FBQ2xFLE1BQUksSUFBSSxVQUFVLE1BQU0sZ0JBQWdCLGdEQUFnRCxLQUFLLE1BQU0sRUFBRyxRQUFPO0FBQzdHLFNBQU87QUFDVDtBQU9BLElBQU0sbUJBQW1CO0FBQUEsRUFDdkI7QUFBQSxFQUFtQjtBQUFBLEVBQXFCO0FBQUEsRUFBdUI7QUFBQSxFQUMvRDtBQUFBLEVBQXdCO0FBQUEsRUFBMEI7QUFBQSxFQUF3QjtBQUFBLEVBQzFFO0FBQUEsRUFBMEI7QUFBQSxFQUE0QjtBQUFBLEVBQ3REO0FBQUEsRUFBMEI7QUFBQSxFQUE0QjtBQUFBLEVBQW9CO0FBQUEsRUFBc0I7QUFDbEc7QUFFTyxTQUFTLGVBQWUsTUFBeUIsUUFBUSxLQUFhO0FBQzNFLFFBQU0sU0FBUyxJQUFJLGlCQUFpQixLQUFLLElBQUksTUFBTSxLQUFLLEVBQUUsT0FBTyxDQUFDLE1BQU0sNEJBQTRCLEtBQUssQ0FBQyxDQUFDO0FBQzNHLFFBQU0sUUFBUSxJQUFJLFVBQVUsTUFBTSxlQUFlLENBQUMsc0JBQXNCLG9CQUFvQixJQUFJLENBQUM7QUFDakcsU0FBTyxDQUFDLFVBQVUsR0FBRyxrQkFBa0IsR0FBRyxPQUFPLEdBQUcsS0FBSyxFQUFFLEtBQUssR0FBRztBQUNyRTtBQUdPLElBQU0sY0FBTixNQUFrQjtBQUFBLEVBRXZCLFlBQW9CLEtBQXFCLFVBQWtCO0FBQXZDO0FBQXFCO0FBQUEsRUFBbUI7QUFBQSxFQUF4QztBQUFBLEVBQXFCO0FBQUEsRUFEakMsT0FBTyxvQkFBSSxJQUFnRDtBQUFBO0FBQUEsRUFJbkUsSUFBSSxLQUFhLE1BQU0sS0FBSyxJQUFJLEdBQVc7QUFDekMsUUFBSSxLQUFLLEtBQUssT0FBTyxLQUFRO0FBQzNCLGlCQUFXLENBQUMsR0FBRyxDQUFDLEtBQUssS0FBSyxLQUFNLEtBQUksRUFBRSxXQUFXLElBQUssTUFBSyxLQUFLLE9BQU8sQ0FBQztBQUFBLElBQzFFO0FBQ0EsVUFBTSxRQUFRLEtBQUssS0FBSyxJQUFJLEdBQUc7QUFDL0IsUUFBSSxDQUFDLFNBQVMsTUFBTSxXQUFXLEtBQUs7QUFDbEMsV0FBSyxLQUFLLElBQUksS0FBSyxFQUFFLE9BQU8sR0FBRyxTQUFTLE1BQU0sS0FBSyxTQUFTLENBQUM7QUFDN0QsYUFBTztBQUFBLElBQ1Q7QUFDQSxVQUFNLFNBQVM7QUFDZixXQUFPLE1BQU0sUUFBUSxLQUFLLE1BQU0sS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLE1BQU0sVUFBVSxPQUFPLEdBQUksQ0FBQyxJQUFJO0FBQUEsRUFDekY7QUFDRjs7O0FEbERBLFNBQVMsWUFBWSxNQUFNO0FBQ3pCLE9BQUssMkRBQTJELE1BQU07QUFDcEUsVUFBTSxPQUFPLEVBQUUsVUFBVSxhQUFhO0FBQ3RDLFdBQU8sTUFBTSxnQkFBZ0IsUUFBVyxJQUFJLEdBQUcsSUFBSTtBQUNuRCxXQUFPLE1BQU0sZ0JBQWdCLDBCQUEwQixJQUFJLEdBQUcsSUFBSTtBQUNsRSxXQUFPLE1BQU0sZ0JBQWdCLDhCQUE4QixJQUFJLEdBQUcsSUFBSTtBQUN0RSxXQUFPLE1BQU0sZ0JBQWdCLGlDQUFpQyxJQUFJLEdBQUcsSUFBSTtBQUN6RSxXQUFPLE1BQU0sZ0JBQWdCLHdCQUF3QixJQUFJLEdBQUcsS0FBSztBQUNqRSxXQUFPLE1BQU0sZ0JBQWdCLHVDQUF1QyxJQUFJLEdBQUcsS0FBSztBQUNoRixXQUFPLE1BQU0sZ0JBQWdCLHlCQUF5QixJQUFJLEdBQUcsS0FBSztBQUNsRSxXQUFPLE1BQU0sZ0JBQWdCLHlCQUF5QixFQUFFLFVBQVUsY0FBYyxDQUFzQixHQUFHLElBQUk7QUFDN0csV0FBTyxNQUFNLGdCQUFnQixtQkFBbUIsRUFBRSxVQUFVLGNBQWMsaUJBQWlCLCtCQUErQixDQUFzQixHQUFHLElBQUk7QUFBQSxFQUN6SixDQUFDO0FBRUQsT0FBSyw4REFBOEQsTUFBTTtBQUN2RSxVQUFNLEtBQUssSUFBSSxZQUFZLEdBQUcsR0FBTTtBQUNwQyxXQUFPLE1BQU0sR0FBRyxJQUFJLEtBQUssQ0FBQyxHQUFHLENBQUM7QUFDOUIsV0FBTyxNQUFNLEdBQUcsSUFBSSxLQUFLLENBQUMsR0FBRyxDQUFDO0FBQzlCLFdBQU8sTUFBTSxHQUFHLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQztBQUM5QixXQUFPLE1BQU0sR0FBRyxJQUFJLEtBQUssR0FBSyxHQUFHLENBQUM7QUFDbEMsV0FBTyxNQUFNLEdBQUcsSUFBSSxLQUFLLEdBQUssR0FBRyxHQUFHLHlCQUF5QjtBQUM3RCxXQUFPLE1BQU0sR0FBRyxJQUFJLEtBQUssR0FBTSxHQUFHLEdBQUcscUJBQXFCO0FBQUEsRUFDNUQsQ0FBQztBQUVELE9BQUssZ0RBQWdELE1BQU07QUFDekQsVUFBTSxPQUFPLGVBQWUsRUFBRSxVQUFVLGFBQWEsQ0FBc0I7QUFDM0UsV0FBTyxHQUFHLEtBQUssV0FBVyxTQUFTLENBQUM7QUFDcEMsZUFBVyxRQUFRLENBQUMsd0JBQXdCLHVCQUF1Qiw0QkFBNEIsMEJBQTBCLDRCQUE0QixvQkFBb0IsR0FBRztBQUMxSyxhQUFPLEdBQUcsS0FBSyxNQUFNLEdBQUcsRUFBRSxTQUFTLElBQUksR0FBRyxJQUFJO0FBQUEsSUFDaEQ7QUFDQSxXQUFPLEdBQUcsQ0FBQyxLQUFLLFNBQVMsV0FBVyxHQUFHLDhCQUE4QjtBQUNyRSxXQUFPLEdBQUcsQ0FBQyxLQUFLLFNBQVMsS0FBSyxLQUFLLENBQUMsS0FBSyxTQUFTLElBQUksR0FBRyxnQkFBZ0I7QUFDekUsVUFBTSxRQUFRLGVBQWUsRUFBRSxVQUFVLGNBQWMsaUJBQWlCLDBDQUEwQyxDQUFzQjtBQUN4SSxXQUFPLEdBQUcsTUFBTSxTQUFTLGdCQUFnQixLQUFLLE1BQU0sU0FBUyxnQkFBZ0IsS0FBSyxDQUFDLE1BQU0sU0FBUyxLQUFLLENBQUM7QUFDeEcsV0FBTyxHQUFHLGVBQWUsRUFBRSxVQUFVLGNBQWMsQ0FBc0IsRUFBRSxTQUFTLG9CQUFvQixDQUFDO0FBQUEsRUFDM0csQ0FBQztBQUNILENBQUM7IiwKICAibmFtZXMiOiBbXQp9Cg==
