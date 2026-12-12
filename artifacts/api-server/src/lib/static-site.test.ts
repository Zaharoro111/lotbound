import { test } from "node:test";
import assert from "node:assert/strict";
import { withPageMeta } from "./static-site";

const html = `<title>Lotbound</title>
<meta name="description" content="site" />
<meta name="robots" content="index, follow" />
<meta property="og:url" content="https://burmalda.homes/" />
<meta property="og:title" content="site" />
<meta property="og:description" content="site" />
<meta name="twitter:title" content="site" />
<meta name="twitter:description" content="site" />`;

test("table invite links get their own preview, escaped and kept out of search", () => {
  const out = withPageMeta(html, { title: `Стіл «<b>"x"</b>»`, description: "2/4 гравців", url: "https://burmalda.homes/game/5", noindex: true });
  assert.match(out, /<title>Стіл «&lt;b&gt;&quot;x&quot;&lt;\/b&gt;»<\/title>/);
  assert.match(out, /og:title" content="Стіл «&lt;b&gt;&quot;x&quot;/);
  assert.match(out, /og:url" content="https:\/\/burmalda.homes\/game\/5"/);
  assert.match(out, /twitter:description" content="2\/4 гравців"/);
  assert.match(out, /robots" content="noindex, follow"/);
  assert.doesNotMatch(out, /<b>/);
});
