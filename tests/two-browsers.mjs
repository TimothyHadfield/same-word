// Two phones in one room, on the REAL shared Firestore project (like _online/test/two-browsers.mjs).
// node tests/two-browsers.mjs <url> [outDir] [--engine webkit|chromium]
// Host makes a room, a friend joins with the code, the host sets "2 of 2", starts; round 1 two different
// words (checks the friend's word is not on the host's screen before the reveal), round 2 the same word
// -> both phones show the win; "Play again" starts a fresh game on both; the host then leaves (the kit's expiry sweeps the room).
import { createRequire } from "node:module"; import path from "node:path"; import os from "node:os"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), ".claude/tools/node_modules/playwright"));
const url = process.argv[2] || "http://127.0.0.1:8127/", out = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : null;
const engine = process.argv.includes("--engine") ? process.argv[process.argv.indexOf("--engine") + 1] : "webkit";
if (out) fs.mkdirSync(out, { recursive: true });
const bad = [], ok = (c, t) => { console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad.push(t); };
const b = await pw[engine].launch();
const dev = { ...pw.devices["iPhone 15"], viewport: { width: 393, height: 659 } };
if (engine !== "webkit") delete dev.isMobile;
const mk = async (tag) => { const ctx = await b.newContext(dev), page = await ctx.newPage(); page.setDefaultTimeout(30000); const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); }); await page.goto(url); await page.waitForFunction(() => window.SameWord); return { page, errs, tag }; };
const shot = (p, n) => (out ? p.page.screenshot({ path: path.join(out, `${p.tag}-${n}.png`) }) : null);
const say = async (p, w) => { await p.page.locator("#word").fill(w); await p.page.locator("[data-act=lock]").click(); };
const H = await mk("host"), F = await mk("friend");
let code = "";
try {
  await H.page.click("[data-act=online]"); await H.page.fill("#netName", "Hosty"); await H.page.click("[data-act=netcreate]");
  await H.page.waitForSelector("#netCodeShow"); code = (await H.page.textContent("#netCodeShow")).trim();
  ok(/^(\d{2}|[A-Z2-9]{5})$/.test(code), "room made, code " + code);
  await F.page.click("[data-act=online]"); await F.page.fill("#netName", "Frendo"); await F.page.fill("#netCode", code.toLowerCase()); await F.page.click("[data-act=netjoin]");
  await H.page.waitForFunction(() => /Frendo/.test(document.querySelector(".net-people").textContent));
  ok(true, "the friend shows in the host's lobby");
  ok(/2 of 2/.test(await H.page.textContent(".setup")), "lobby says 2 of 2 must match");
  await shot(H, "1-lobby"); await shot(F, "1-lobby");
  await H.page.click("[data-act=netstart]");
  await Promise.all([H.page.waitForSelector("#word"), F.page.waitForSelector("#word")]);
  ok(true, "both phones get the word box");
  await say(F, "Winter");
  await H.page.waitForFunction(() => document.querySelectorAll(".pchip.in").length === 1);
  const hostText = await H.page.textContent("#v-play");
  ok(!/winter/i.test(hostText), "the friend's word is not on the host's screen before the reveal");
  ok(await F.page.waitForFunction(() => /You said Winter/.test(document.querySelector(".say").textContent)).then(() => true, () => false), "the friend sees their own locked word");
  await shot(H, "2-waiting"); await shot(F, "2-locked");
  await say(H, "Beach");
  for (const p of [H, F]) await p.page.waitForFunction(() => document.querySelectorAll(".stage .grp").length === 2, null, { timeout: 30000 });
  ok(/beach/i.test(await F.page.textContent(".stage")) && /winter/i.test(await H.page.textContent(".stage")), "both see both words after the 3-2-1");
  await shot(H, "3-reveal");
  await say(H, "winter");
  ok(/Already said/.test(await H.page.textContent(".say-err")), "a word already said is refused");
  await say(H, "Snowman"); await say(F, "snow-men");
  for (const p of [H, F]) await p.page.waitForFunction(() => document.querySelectorAll(".stage .grp").length === 2 && /Round\s*3/.test(document.querySelector(".rnd").textContent), null, { timeout: 30000 });
  ok(true, "snowman / snowmen do not match (round 3)");
  await say(F, "Frosty"); await say(H, "frosty!");
  for (const p of [H, F]) await p.page.waitForSelector(".stage .result.win", { timeout: 30000 });
  ok(/3 rounds/.test(await H.page.textContent(".stage .result")) && /3 rounds/.test(await F.page.textContent(".stage .result")), "both phones: same word in 3 rounds");
  ok((await H.page.locator(".trail .tr").count()) === 3, "the trail has 3 rounds");
  await shot(H, "4-win"); await shot(F, "4-win");
  const rec = await H.page.evaluate(() => Profile.log().at(-1));
  ok(rec && rec.r === "w" && rec.sc === 3, "the win is in the host's game log " + JSON.stringify(rec));
  await F.page.click("[data-act=again]");
  for (const p of [H, F]) await p.page.waitForFunction(() => /Round\s*1/.test(document.querySelector(".rnd").textContent) && document.querySelector("#word"), null, { timeout: 30000 });
  ok(/Best: 3 rounds/.test(await H.page.textContent(".trail-wrap")), "play again: fresh game on both, best kept");
  for (const p of [H, F]) ok(await p.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), p.tag + ": no sideways scroll");
} catch (e) { ok(false, String(e.message).split("\n")[0]); if (out) { await shot(H, "x"); await shot(F, "x"); } }
try { await H.page.evaluate(async () => { const s = window.SameWord.snap; }); await H.page.click("#tabs [data-tab=settings]"); await H.page.click("[data-act=netleave]"); } catch (e) { /* ignore */ }
for (const p of [H, F]) ok(!p.errs.length, p.tag + ": no page errors " + p.errs.slice(0, 2).join(" | "));
await b.close();
console.log(bad.length ? `\n${bad.length} FAILED` : "\nall ok"); process.exitCode = bad.length ? 1 : 0;
