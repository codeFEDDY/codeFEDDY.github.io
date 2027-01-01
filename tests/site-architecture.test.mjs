import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const read = (path) => readFile(resolve(root, path), "utf8");
const exists = async (path) => (await stat(resolve(root, path))).isFile();
const expectedNav = ["GAME", "UNIVERSE", "CHARACTERS", "MEDIA", "UPDATES", "SECRET LIBRARY", "COMMUNITY"];
const expectedRoutes = ["/", "/universe/", "/characters/", "/media/", "/updates/", "/library/", "/community/"];

function primaryNav(html) {
  const nav = html.match(/<nav\b(?=[^>]*aria-label="Primary")[^>]*>([\s\S]*?)<\/nav>/i);
  assert.ok(nav, "primary navigation exists");
  const topLevel = nav[1].replace(/<details class="cf-more">[\s\S]*?<\/details>/i, "");
  return [...topLevel.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => m[1].replace(/<[^>]*>/g, "").trim());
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

test("all public pages use the seven-item game-first primary navigation", async () => {
  const pages = ["index.html", "game/index.html", "universe/index.html", "characters/index.html", "media/index.html",
    "updates/index.html", "library/index.html", "community/index.html", "lipbalm/index.html", "deals/index.html",
    "builds/index.html", "tools/index.html", "tools/tiktok-background-editor/index.html", "tools/feddycam/index.html",
    "truth-files/index.html", "traction.html", "work-with-me/index.html", "404.html"];
  for (const path of pages) assert.deepEqual(primaryNav(await read(path)), expectedNav, path);
  const data = JSON.parse(await read("data/navigation.json"));
  assert.deepEqual(data.items.map((item) => item.label.toUpperCase()), expectedNav);
  assert.deepEqual(data.items.map((item) => item.path), expectedRoutes);
  assert.equal(data.more.find((item) => item.path === "/lipbalm/").status, "implemented");
  const sitemap = await read("sitemap.xml");
  for (const path of [...expectedRoutes, "/game/", "/lipbalm/", "/deals/", "/builds/", "/tools/", "/truth-files/"]) assert.ok(sitemap.includes("https://codefeddy.com" + path), path);
  assert.match(await read("robots.txt"), /Sitemap: https:\/\/codefeddy.com\/sitemap.xml/);
});

test("the original deal board is preserved at the card data level", async () => {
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

test("homepage leads with CODE FEDDY game and keeps existing verticals accessible", async () => {
  const html = await read("index.html");
  assert.match(html, /CODE: FEDDY/);
  assert.match(html, /Adam/);
  assert.match(html, /Toast/);
  assert.match(html, /ROBLOX-FIRST/);
  assert.ok((await read("game/index.html")).includes("Lay’s potato-chip stash"));
  for (const path of ["/game/", "/universe/", "/characters/", "/media/", "/updates/", "/library/", "/community/",
    "/lipbalm/", "/deals/", "/builds/", "/tools/", "/truth-files/"]) assert.ok(html.includes('href="' + path + '"'), path);
  assert.ok(!html.includes("MAKE IT<br><span>WORK BETTER.</span>"));
  assert.ok(!/\b(hemp|cannabis|marijuana|420)\b/i.test(html), "drug/commercial branding stays off the game homepage");
  assert.ok(html.includes("G-0QTJTGFXY6"), "GA4 retained");
});

test("all routes, FeddyCam release gate and page-specific tools remain present", async () => {
  const routes = ["index.html", "game/index.html", "universe/index.html", "characters/index.html", "media/index.html",
    "updates/index.html", "library/index.html", "community/index.html", "lipbalm/index.html", "builds/index.html",
    "tools/index.html", "deals/index.html", "truth-files/index.html", "traction.html", "work-with-me/index.html",
    "tools/feddycam/index.html", "tools/tiktok-background-editor/index.html"];
  for (const path of routes) assert.ok(await exists(path), path);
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

test("shared game navigation is responsive and respects reduced motion", async () => {
  const gameCss = await read("game-site.css");
  assert.match(gameCss, /@media\(max-width:900px\)/);
  assert.match(gameCss, /@media\(max-width:600px\)/);
  assert.match(gameCss, /\.cf-cabinet-drawer/);
  assert.match(gameCss, /prefers-reduced-motion:\s*reduce/);
  assert.equal((gameCss.match(/{/g) ?? []).length, (gameCss.match(/}/g) ?? []).length);
});

test("Secret Library pins research leads without inventing corroboration", async () => {
  const html = await read("library/index.html");
  const index = JSON.parse(await read("data/library-index.json"));
  assert.match(html, /Donald Marshall — source documents/);
  assert.match(html, /Army of Light — where the phrase appears/);
  assert.match(html, /do not independently establish the alleged events/);
  assert.ok(html.includes('id="library-search"'));
  assert.ok(html.includes('id="library-class"'));
  assert.ok((await read("library/library.js")).includes('addEventListener("input"'));
  assert.ok(index.pinned.find((x) => x.id === "donald-marshall-disclosure-documents").url.startsWith("https://"));
  assert.equal(index.pinned.find((x) => x.id === "army-of-light-passage").status, "passage-located-claim-unverified");
});
