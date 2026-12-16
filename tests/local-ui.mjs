// One phone, headless: a 4-player game to a win, then an 8-player round, at iPhone size (WebKit) and laptop (Chromium).
// node tests/local-ui.mjs <url> [outDir]
import { createRequire } from "node:module"; import path from "node:path"; import os from "node:os"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), ".claude/tools/node_modules/playwright"));
const url = process.argv[2] || "http://127.0.0.1:8127/", out = process.argv[3] || null;
if (out) fs.mkdirSync(out, { recursive: true });
const bad = [], ok = (c, t) => { console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad.push(t); };

async function run(tag, engine, ctxOpt) {
  const b = await pw[engine].launch(), ctx = await b.newContext({ ...ctxOpt, serviceWorkers: "block" }), page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  const shot = (n) => (out ? page.screenshot({ path: path.join(out, `${tag}-${n}.png`) }) : null);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1);
  const onScreen = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.width > 0; }, sel);
  const word = async (w) => {
    await page.click("[data-act=uncover]");
    ok(await onScreen("#word"), `${tag}: the word box is on screen`);
    await page.fill("#word", w); await page.click("[data-act=lock]");
  };
  try {
    await page.goto(url); await page.waitForFunction(() => window.SameWord);
    await page.evaluate(() => { localStorage.clear(); }); await page.reload(); await page.waitForFunction(() => window.SameWord);
    await shot("0-home"); ok(await fits(), `${tag}: home fits, no scroll`);
    ok(/3 of 4 must say the same word/.test(await page.textContent("#v-play")), `${tag}: home says 3 of 4 by default`);
    for (const [i, n] of ["Ana", "Ben", "Cy", "Di"].entries()) await page.fill(`[data-name="${i}"]`, n);
    await page.click("[data-act=local]");
    ok(!(await page.$("#word")), `${tag}: covered until a player taps`);
    ok(/Pass to Ana/.test(await page.textContent(".cover")), `${tag}: pass to the first player`);
    await shot("1-cover");
    await word("beach");
    ok(!/beach/.test(await page.textContent("#v-play")), `${tag}: Ana's word is hidden from Ben`);
    await word("winter"); await word("snow");
    await page.click("[data-act=uncover]"); await page.fill("#word", "sand"); await shot("2-typing"); await page.click("[data-act=lock]");
    await page.waitForSelector(".stage .count"); await shot("3-count");
    ok(true, `${tag}: 3-2-1 before the reveal`);
    ok((await page.textContent(".rnd b")) === "1", `${tag}: the top bar still says round 1 during the 3-2-1 (no spoiler)`);
    await page.waitForSelector(".stage .grp");
    ok(!(await page.$(".trail .tr")), `${tag}: the trail waits until the cards are turned`);
    await page.waitForSelector("[data-act=uncover]"); await page.waitForTimeout(200);
    ok((await page.locator(".stage .grp").count()) === 4, `${tag}: four words shown`);
    await shot("4-reveal"); ok(await fits(), `${tag}: reveal fits, no scroll`);
    await page.reload(); await page.waitForFunction(() => window.SameWord);
    ok((await page.locator(".stage .grp").count()) === 4 && !(await page.$(".stage .count")), `${tag}: a reload keeps the game and doesn't count again`);
    await page.click("[data-act=uncover]"); await page.fill("#word", "Beaches"); await page.click("[data-act=lock]");
    ok(/Already said/.test(await page.textContent(".say-err")), `${tag}: Beaches refused (beach was said)`);
    await page.fill("#word", "Snowman"); await page.click("[data-act=lock]");
    await word("snow man"); await word("sandcastle"); await word("ice");
    await page.waitForSelector(".stage .near", { timeout: 8000 });
    ok(/So close! 2 of 3/.test(await page.textContent(".stage")), `${tag}: 2 of the 3 needed: "So close! 2 of 3"`);
    await shot("4b-close");
    await word("frosty"); await word("Frosty"); await word("melt"); await word("FROSTY!");
    await page.waitForSelector(".stage .count");
    ok((await page.textContent(".rnd b")) === "3", `${tag}: counting the winning round shows round 3`);
    ok(!(await page.$("[data-act=again]")), `${tag}: no Play again until the cards are turned`);
    await page.waitForSelector(".stage .result.win", { timeout: 8000 });
    ok(/Same word in 3 rounds/.test(await page.textContent(".stage")), `${tag}: 3 of 4 said frosty: win in 3 rounds`);
    ok(/×3/.test(await page.textContent(".trail")), `${tag}: the trail marks the match`);
    ok(!(await page.$(".newbest")), `${tag}: the first win isn't a "New best"`);
    await page.waitForTimeout(900); await shot("5-win"); ok(await fits(), `${tag}: win fits, no scroll`);
    await page.evaluate(() => { window.__shared = null; navigator.share = (d) => { window.__shared = d.text; return Promise.resolve(); }; });
    await page.click("[data-act=share]");
    const sh = await page.evaluate(() => window.__shared);
    ok(/^Same Word: 3 of 4 matched in 3 rounds\n1\. beach/.test(sh || "") && /3\. frosty ×3 · melt/.test(sh || ""), `${tag}: Share sends the trail ${JSON.stringify(sh)}`);
    const rec = await page.evaluate(() => Profile.log().at(-1));
    ok(rec && rec.r === "w" && rec.sc === 3 && rec.m === "friends", `${tag}: game log has the win ${JSON.stringify(rec)}`);
    await page.click("[data-act=again]");
    ok(/Best: 3 rounds/.test(await page.textContent(".trail-wrap")), `${tag}: play again keeps the best`);
    await word("apple"); await word("Apples"); await word("apple"); await word("pear");
    await page.waitForSelector(".stage .result.win", { timeout: 8000 });
    ok(/New best!/.test(await page.textContent(".stage")), `${tag}: 1 round beats 3: "New best!"`);
    await page.waitForTimeout(900); await shot("5b-newbest");
    await page.click("#tabs [data-tab=settings]"); await page.click("#v-settings [data-act=quit]");
    // 8 players, long names
    for (let k = 0; k < 4; k++) await page.click("[data-step=players][data-d='1']");
    ok(/7 of 8 must/.test(await page.textContent("#v-play")), `${tag}: 8 players: 7 must match`);
    await page.click("[data-step=need][data-d='-1']"); await page.click("[data-step=need][data-d='-1']");
    ok(/5 of 8 must/.test(await page.textContent("#v-play")), `${tag}: the match count can be lowered`);
    for (let i = 0; i < 8; i++) await page.fill(`[data-name="${i}"]`, "Longname" + i + "xyz");
    await shot("6-home8"); ok(await fits(), `${tag}: 8-player home fits`);
    await page.click("[data-act=local]");
    const long = ["supercalifragilistic", "antidisestablishment", "pneumonoultramicrosc", "a b c d e f g h i j k", "hippopotomonstrosesq", "floccinaucinihilipil", "honorificabilitudini", "x"];
    for (const w of long) await word(w);
    await page.waitForSelector(".stage .grp"); await page.waitForSelector("[data-act=uncover]", { timeout: 8000 }); await page.waitForTimeout(200);
    await shot("7-reveal8"); ok(await fits(), `${tag}: 8 long words fit, no scroll`);
    ok(await onScreen("[data-act=uncover]"), `${tag}: the next button is still on screen with 8 players`);
  } catch (e) { ok(false, `${tag}: ${String(e.message).split("\n").slice(0, 9).join(" | ")}`); await shot("x-fail"); }
  ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await b.close();
}
await run("393", "webkit", { ...pw.devices["iPhone 15"], viewport: { width: 393, height: 659 } });
await run("1280", "chromium", { viewport: { width: 1280, height: 800 } });
console.log(bad.length ? `\n${bad.length} FAILED` : "\nall ok"); process.exitCode = bad.length ? 1 : 0;
