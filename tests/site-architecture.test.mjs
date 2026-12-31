import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const read = (path) => readFile(resolve(root, path), "utf8");
const exists = async (path) => (await stat(resolve(root, path))).isFile();
const expectedNav = ["Home", "Builds", "Tools", "Deals", "Truth Files", "Traction", "Work With Me"];
const expectedRoutes = ["/", "/builds/", "/tools/", "/deals/", "/truth-files/", "/traction.html", "/work-with-me/"];

function primaryNav(html) {
  const nav = html.match(/<nav\b(?=[^>]*aria-label="Primary")[^>]*>([\s\S]*?)<\/nav>/i);
  assert.ok(nav, "primary navigation exists");
  return [...nav[1].matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => m[1].replace(/<[^>]*>/g, "").trim());
}
function attr(tag, name) {
  return tag.match(new RegExp("\\b" + name + '="([^"]*)"'))?.[1] ?? null;
}
function cards(html) {
  return html.match(/<article class="drop-card"[\s\S]*?<\/article>/g) ?? [];
}
function cardData(html) {
  return cards(html).map((card) => ({
    title: card.match(/<h3 class="drop-title">([\s\S]*?)<\/h3>/)?.[1]?.replace(/<[^>]+>/g, "").trim() ?? "",
    links: [...card.matchAll(/<a\b[^>]*>/g)].map((m) => attr(m[0], "href")).filter(Boolean),
    codes: [...card.matchAll(/<[^>]+\bdata-code="([^"]*)"/g)].map((m) => m[1]),
    urls: [...card.matchAll(/<[^>]+\bdata-url="([^"]*)"/g)].map((m) => m[1]),
    vendors: [...card.matchAll(/<[^>]+\bdata-vendor="([^"]*)"/g)].map((m) => m[1]),
    images: [...card.matchAll(/<img\b[^>]*>/g)].map((m) => attr(m[0], "src")).filter(Boolean),
  }));
}
function quickData(html) {
  return (html.match(/<a class="quick-card[\s\S]*?<\/a>/g) ?? []).map((card) => {
    const a = card.match(/<a\b[^>]*>/)?.[0] ?? "";
    const img = card.match(/<img\b[^>]*>/)?.[0] ?? "";
    return { href: attr(a, "href"), code: attr(a, "data-code"), vendor: attr(a, "data-vendor"), image: attr(img, "src") };
  });
}

test("all public pages use the exact seven-item global navigation", async () => {
  const pages = ["index.html", "deals/index.html", "builds/index.html", "tools/index.html",
    "tools/tiktok-background-editor/index.html", "tools/feddycam/index.html",
    "truth-files/index.html", "traction.html", "work-with-me/index.html", "404.html"];
  for (const path of pages) {
    const html = await read(path);
    assert.deepEqual(primaryNav(html), expectedNav, path);
  }
  const data = JSON.parse(await read("data/navigation.json"));
  assert.deepEqual(data.items.map((item) => item.label), expectedNav);
  assert.deepEqual(data.items.map((item) => item.path), expectedRoutes);
});

test("the original deal board is preserved byte-for-byte at the card data level", async () => {
  const html = await read("deals/index.html");
  const manifest = JSON.parse(await read("data/legacy-deals-integrity.json"));
  assert.equal(cards(html).length, manifest.card_count);
  assert.equal(quickData(html).length, manifest.quick_pick_count);
  assert.deepEqual(cardData(html), manifest.cards);
  assert.deepEqual(quickData(html), manifest.quick_picks);
  assert.ok(html.includes('<base href="/">'), "root-relative assets and scripts resolve from /");
  assert.ok(html.includes('src="app.js?v=45"'), "legacy offer behavior script retained");
  assert.ok(html.includes('href="styles.css?v=44"'), "legacy visual system retained");
  assert.ok(html.includes('id="disclosure"'), "legacy disclosure anchor retained");
  assert.equal((html.match(/gtag\(['"]config['"],\s*['"]G-0QTJTGFXY6['"]\)/g) ?? []).length, 1);
});

test("homepage leads with wellness, features the original three partners, and preserves legacy anchors", async () => {
  const html = await read("index.html");
  assert.ok(!html.includes('id="dropGrid"'));
  assert.ok(!html.includes('id="quickPicks"'));
  assert.match(html, /FIND YOUR/);
  assert.match(html, /Plant-Based Wellness/);
  assert.match(html, /Holistic Practices/);
  assert.match(html, /Medicine &amp; Evidence/);
  for (const partner of ["Revive Hemp Store", "The Delta Connect", "CannaClear"]) assert.ok(html.includes(partner), partner);
  assert.match(html, /10% off/);
  assert.match(html, /15% off/);
  assert.match(html, /affiliate links/);
  assert.match(html, /Nothing here diagnoses, treats, cures or prevents disease/);
  for (const id of ["how", "drops", "partner", "disclosure"]) assert.ok(html.includes('id="' + id + '"'), id);
  for (const id of ["what-i-build", "featured-builds", "featured-tools", "truth-files", "featured-deals", "traction", "work-with-me"]) {
    assert.ok(html.includes('id="' + id + '"'), id);
  }
});

test("routes, FeddyCam release gate and page-specific navigation are present", async () => {
  for (const path of ["index.html", "builds/index.html", "tools/index.html", "deals/index.html",
    "truth-files/index.html", "traction.html", "work-with-me/index.html", "tools/feddycam/index.html",
    "tools/tiktok-background-editor/index.html"]) assert.ok(await exists(path), path);
  const feddy = await read("tools/feddycam/index.html");
  assert.match(feddy, /disabled aria-disabled="true"/);
  const tools = await read("tools/index.html");
  assert.match(tools, /subject=CodeFEDDY%20tool%20request/);
  const editor = await read("tools/tiktok-background-editor/index.html");
  assert.ok(editor.includes('href="#editor"') && editor.includes('href="#png-verifier"'));
  const traction = await read("traction.html");
  assert.ok(traction.includes("https://codefeddy.lovable.app/#traction"));
  const notFound = await read("404.html");
  assert.match(notFound, /name="robots" content="noindex"/);
});

test("shared creator navigation includes responsive and reduced-motion rules", async () => {
  const css = await read("creator-platform.css");
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.equal((css.match(/{/g) ?? []).length, (css.match(/}/g) ?? []).length);
});
