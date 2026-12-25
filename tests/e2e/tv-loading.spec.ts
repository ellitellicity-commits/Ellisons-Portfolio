// The loading screen (#125): the island on the room's TV is the house's main menu. It waits for "Let's go!", then the camera
// leaves the TV for the room; the TV in the room leads back to it.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const art = JSON.parse(readFileSync('src/generated/tv-loading.json', 'utf8')) as { region: number[] };
const html = (page: Page) => page.locator('html');
const gone = (page: Page) => expect(html(page)).not.toHaveAttribute('data-loading', /.*/, { timeout: 30000 });
/** The puzzle is put together, and what comes after it is there. */
const whole = (page: Page) => expect(page.locator('.tv-menu')).toHaveCSS('opacity', '1', { timeout: 15000 });
/** On the island, and kept there: the room's pictures take `ms`. */
async function onTheIsland(page: Page, ms = 6000) {
  await page.route('**/art/house2d/**', async (r) => {
    await new Promise((s) => setTimeout(s, ms));
    await r.continue().catch(() => undefined);
  });
  await page.goto('/?view=house');
  await expect(page.locator('#loading')).toBeVisible();
  await whole(page);
}
/** Every word and button on it is whole, inside the window, and none lies on another. */
async function checkFit(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const said = await page.evaluate(() => {
    const parts = ['.tv-name', '#loading-status', '#tv-go', '#tv-sound', '#tv-resume', '#tv-said'].map((s) => [s, document.querySelector<HTMLElement>(s)!] as const).filter(([, el]) => getComputedStyle(el).display !== 'none');
    const bad: string[] = [];
    const rects = parts.map(([s, el]) => {
      const r = el.getBoundingClientRect(), text = document.createRange();
      const words = [...el.querySelectorAll('.tv-word, .sr-only ~ span')]; // (the title's and the island's; before them stands what a screen reader says)
      if (words.length) text.setStartBefore(words[0]!), text.setEndAfter(words.at(-1)!);
      else text.selectNodeContents(el);
      const t = text.getBoundingClientRect();
      if (r.left < 4 || r.top < 4 || r.right > innerWidth - 4 || r.bottom > innerHeight - 4) bad.push(`${s} leaves the window or touches its edge: ${[r.left, r.top, r.right, r.bottom].map((v) => v.toFixed(1))} in ${innerWidth} x ${innerHeight}`);
      if (t.left < r.left - 1 || t.right > r.right + 1) bad.push(`${s} words leave their board`);
      if (el.matches('button, a') && (r.width < 44 || r.height < 44)) bad.push(`${s} is ${r.width} x ${r.height}`);
      return [s, r] as const;
    });
    rects.forEach(([s, a], i) => rects.slice(i + 1).forEach(([q, b]) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom && bad.push(`${s} on ${q}`)));
    return bad;
  });
  expect(said).toEqual([]);
}

test('the island shows the title and its buttons, no sign over it, on every size of window', async ({ page }) => {
  await onTheIsland(page, 20000);
  await expect(page.locator('.tv-name .sr-only')).toHaveText("Ellison's House");
  expect(await page.locator('.tv-word').allTextContents()).toEqual(["Ellison's", 'House']);
  await expect(page.locator('#loading')).not.toContainText('Co-Founder'); // no description under it (owner, 2026-12-23)
  await expect(page.locator('#loading')).not.toContainText('1.3KM'); // (owner, 2026-12-24)
  await expect(page.locator('#loading-status')).toHaveAttribute('role', 'status');
  await expect(page.locator('#loading a:visible, #loading button:visible')).toHaveCount(3);
  for (const [w, h] of [[1920, 1080], [1440, 900], [1280, 720], [1024, 768], [820, 1180], [700, 700], [844, 390], [667, 375]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await checkFit(page);
  }
  const results = await new AxeBuilder({ page }).include('#loading').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test('"I\'m busy, just the resume" opens it in its own tab, no question asked, and the island has its say', async ({ page, context }) => {
  await onTheIsland(page, 20000);
  const button = page.getByRole('link', { name: "I'm busy, just the resume" }), said = page.locator('#tv-said');
  await expect(said).toBeHidden();
  for (const how of ['click', 'keyboard'] as const) {
    const [tab] = await Promise.all([context.waitForEvent('page'), how === 'click' ? button.click() : button.press('Enter')]);
    await tab.close();
    await expect(page.locator('#leave-dialog')).toBeHidden();
    await expect(said.locator('.sr-only')).toHaveText("Days and days of work... but sure, here's the resume.");
    await expect(said).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)'); // (no box round it: owner, 2026-12-24)
    expect(await said.evaluate((e) => e.getAnimations({ subtree: true }).length)).toBeGreaterThan(30); // (letter by letter)
    await said.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
    await expect(html(page)).toHaveAttribute('data-loading', ''); // (still on the island)
    await expect(page.locator('#loading')).not.toHaveClass(/is-going/);
  }
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [820, 1180], [844, 390], [667, 375], [390, 844], [360, 640]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await checkFit(page);
  }
  const results = await new AxeBuilder({ page }).include('#loading').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  // the resume's tab lies over the island: the letters wait until the visitor is back
  await said.evaluate((e) => e.replaceChildren());
  const hide = (hidden: boolean) => page.evaluate((h) => (Object.defineProperty(document, 'hidden', { value: h, configurable: true }), void document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))), hidden);
  await hide(true);
  await (await Promise.all([context.waitForEvent('page'), button.click()]))[0].close();
  await page.waitForTimeout(800);
  await expect(said).toBeHidden();
  await hide(false);
  await expect(said).toBeVisible();
  const file = await page.request.get((await button.getAttribute('href'))!);
  expect(file.status()).toBe(200);
  expect(file.headers()['content-type']).toBe('application/pdf');
});

/** "Let's go!", once it is there to be pressed. */
const letsGo = (page: Page) => page.locator('#tv-go').click();
const ready = async (page: Page) => {
  await expect(page.locator('#loading')).toHaveClass(/is-ready/, { timeout: 30000 });
  await whole(page);
};

test('it stays for as long as the visitor likes, and only the button or a key for it leaves', async ({ page }) => {
  test.setTimeout(120_000); // (four times in and out)
  await page.goto('/?view=house');
  await ready(page);
  await page.mouse.click(300, 300);
  for (const k of ['Tab', 'Shift', 'ArrowDown', 'a']) await page.keyboard.press(k);
  await page.waitForTimeout(8000); // (it used to go by itself after six seconds)
  await expect(html(page)).toHaveAttribute('data-loading', '');
  await expect(page.locator('#house-root')).toHaveJSProperty('inert', true); // the room behind it can't be reached yet
  for (const key of ['Enter', 'Space', 'Escape', '']) {
    if (key !== 'Enter') await page.goto('/?view=house').then(() => ready(page));
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    if (key) await page.keyboard.press(key);
    else await letsGo(page);
    await expect(html(page)).toHaveAttribute('data-loading', 'out', { timeout: 15000 });
    await page.mouse.click(300, 400); // and on the way: quicker
    await gone(page);
    await expect(page.locator('#house-root')).toHaveJSProperty('inert', false);
  }
});

test('the letters of the title ride one wave', async ({ page }) => {
  const refused: string[] = [];
  page.on('console', (m) => m.text().includes('Content Security Policy') && refused.push(m.text()));
  await page.goto('/?view=house');
  await ready(page);
  const at = () => page.locator('.tv-word > span').evaluateAll((all) => all.map((e) => new DOMMatrix(getComputedStyle(e).transform).m42));
  const delays = await page.locator('.tv-word > span').evaluateAll((all) => all.map((e) => parseFloat(getComputedStyle(e).animationDelay)));
  expect(delays).toHaveLength(14);
  delays.slice(1).forEach((d, i) => expect(d).toBeGreaterThan(delays[i]!)); // each a little after the one before
  const [a] = [await at(), await page.waitForTimeout(400)], b = await at();
  expect(new Set(a.map((v) => v.toFixed(1))).size).toBeGreaterThan(5);
  expect(a.some((v, i) => Math.abs(v - b[i]!) > 2)).toBe(true);
  expect(refused).toEqual([]);
});

test("Let's go! draws back out of the TV and stops on the real room exactly; the house starts at its sign", async ({ page }) => {
  await page.goto('/?view=house');
  await ready(page);
  // where the corner round the TV lies in each frame of the way out
  await page.evaluate(() => {
    const w = window as unknown as { seen: number[][] };
    w.seen = [];
    const look = () => {
      const el = document.querySelector('.tv-room');
      if (el) {
        const r = el.getBoundingClientRect();
        w.seen.push([r.left, r.top, r.right, r.bottom]);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await letsGo(page);
  await gone(page);
  await expect(page.locator('#loading-status')).toHaveText('Loaded');
  await expect(page.locator('#house-title')).toBeFocused();
  await expect(page.locator('.house-topbar')).toHaveCSS('opacity', '1');
  await expect(page.locator('.house-note-pop')).toBeVisible();
  const { seen, stage, transform } = await page.evaluate(() => {
    const s = document.querySelector<HTMLElement>('.house-stage')!, r = s.getBoundingClientRect();
    return { ...(window as unknown as { seen: number[][] }), stage: [r.left, r.top, r.width, r.height], transform: getComputedStyle(s).transform };
  });
  expect(transform).toBe('none');
  const [x0, y0, x1, y1] = art.region as [number, number, number, number], [l, t, w, h] = stage as [number, number, number, number];
  [l + x0 * w, t + y0 * h, l + x1 * w, t + y1 * h].forEach((v, i) => expect(Math.abs(seen.at(-1)![i]! - v)).toBeLessThan(0.6));
  expect(seen[0]![2]! - seen[0]![0]!).toBeGreaterThan(seen.at(-1)![2]! - seen.at(-1)![0]!); // from close by
  await expect(page.locator('.tv-room')).toHaveCount(0);
  await expect(html(page)).toHaveAttribute('data-fanfare', 'played');
});

test('a computer that draws two frames a second is in the room in seconds, not twenty', async ({ page }) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 500);
  });
  await page.goto('/?view=house');
  await letsGo(page);
  await expect(html(page)).toHaveAttribute('data-loading', 'out', { timeout: 15000 });
  const t0 = Date.now();
  await gone(page);
  expect(Date.now() - t0).toBeLessThan(9000);
  expect(await page.locator('.house-stage').evaluate((e) => (e as HTMLElement).style.transform)).toBe('');
});

test('pressed early, it still waits for a slow house', async ({ page }) => {
  await onTheIsland(page, 8000);
  await letsGo(page);
  await page.waitForTimeout(800);
  await expect(html(page)).toHaveAttribute('data-loading', '');
  await gone(page);
});

/** Browsers let a page make no sound before the visitor's first press. The one these tests run in does, so the page is held
 *  to it here (the tests' own looks at the page would count as a press, so only real ones do). */
const strict = (page: Page) =>
  page.addInitScript(() => {
    let pressed = false;
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => (pressed = true), true);
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor() {
        super();
        if (!pressed) void this.suspend();
      }
      override resume() {
        return pressed ? super.resume() : new Promise<void>(() => {});
      }
    };
  });

test('it waits for the first press, whatever it is, and is heard from that moment on', async ({ page }) => {
  test.setTimeout(90_000);
  await strict(page);
  const button = page.locator('#tv-sound'), start = page.getByRole('button', { name: 'Press anywhere to start' });
  for (const first of ['click', 'key', 'button'] as const) {
    await page.goto('/?view=house');
    await expect(start).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#tv-go')).toBeHidden();
    await page.waitForTimeout(500);
    await expect(html(page)).not.toHaveAttribute('data-play', /.*/);
    await expect(html(page)).not.toHaveAttribute('data-puzzle', /.*/);
    if (first === 'click') await page.mouse.click(300, 300);
    else if (first === 'key') await page.keyboard.press('a');
    else await start.press('Enter');
    await expect(html(page), first).toHaveAttribute('data-puzzle', 'heard', { timeout: 2000 }); // (the pieces are heard at once)
    await expect(start).toBeHidden();
    await expect(html(page)).not.toHaveAttribute('data-music', /.*/); // not before it is whole
    await whole(page);
    await expect(html(page), first).toHaveAttribute('data-music', 'on', { timeout: 5000 });
    await expect(button).toHaveText('Sound on');
    await expect(html(page)).toHaveAttribute('data-loading', ''); // (the press started it, and nothing more)
  }
  await expect(page.locator('#tv-go')).toBeFocused(); // by the keyboard: the next one to press
  await button.press('Enter'); // it is heard now: the button turns it off
  await expect(button).toHaveText('Sound off');
  await expect(html(page)).not.toHaveAttribute('data-music', /.*/);
  await page.mouse.click(300, 300); // the visitor chose silence: a click on the island doesn't undo it
  await page.waitForTimeout(300);
  await expect(html(page)).not.toHaveAttribute('data-music', /.*/);
  await button.press('Space');
  await expect(button).toHaveText('Sound on');
  await expect(html(page)).toHaveAttribute('data-music', 'on');
  await expect(html(page)).toHaveAttribute('data-loading', '');
  await expect(html(page)).not.toHaveAttribute('data-fanfare', /.*/); // not before the press
  await letsGo(page);
  await expect(html(page)).toHaveAttribute('data-fanfare', 'played', { timeout: 15000 });
  await expect(html(page)).not.toHaveAttribute('data-music', /.*/);
  await gone(page);
  await expect(page.locator('.house-topbar').getByRole('button', { name: 'Sound on' })).toBeVisible();
});

test('the waiting screen fits every window and passes axe', async ({ page }) => {
  await strict(page);
  await page.goto('/?view=house');
  const start = page.locator('#tv-start');
  await expect(start).toBeVisible({ timeout: 15000 });
  for (const [w, h] of [[1920, 1080], [1024, 768], [844, 390], [390, 844], [320, 568]] as const) {
    await page.setViewportSize({ width: w, height: h });
    const r = (await start.locator('span').boundingBox())!, all = (await start.boundingBox())!;
    expect([r.x > 4, r.y > 4, r.x + r.width < w - 4, r.y + r.height < h - 4]).toEqual([true, true, true, true]);
    expect([Math.round(all.width), Math.round(all.height)]).toEqual([w, h]);
  }
  const results = await new AxeBuilder({ page }).include('#loading').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press('Escape'); // straight in, for whoever is in a hurry
  await gone(page);
  await expect(html(page)).not.toHaveAttribute('data-gate', /.*/);
});

test('the island comes as a puzzle: every piece ends in its place, then the title, the buttons and the music', async ({ page }) => {
  await strict(page);
  await page.goto('/?view=house');
  await expect(page.locator('#tv-start')).toBeVisible({ timeout: 15000 });
  const { pieces, moved, together } = await page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>('.tv-piece')], moves = all.flatMap((e) => e.getAnimations());
    // how far each is from its own place, turned and all
    const off = () => all.map((e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return Math.hypot(m.e, m.f) + Math.abs(m.b) * 100; });
    const moved = off();
    moves.forEach((a) => (a.currentTime = 4299));
    const together = off();
    moves.forEach((a) => (a.currentTime = 0));
    return { pieces: all.length, moved: moved.filter((d) => d > 60).length, together: Math.max(...together) };
  });
  expect(pieces).toBeGreaterThan(30);
  expect(moved).toBeGreaterThan(pieces - 4);
  expect(together).toBeLessThan(1);
  await page.mouse.click(300, 300);
  await whole(page);
  await expect(page.locator('.tv-puzzle')).toBeHidden();
  await expect(page.locator('.tv-day')).toHaveCSS('opacity', '1');
});

test('the puzzle comes every time the site is opened, but the TV in the room leads to the menu alone', async ({ page }) => {
  await strict(page);
  const start = page.locator('#tv-start');
  for (const visit of ['first', 'second']) {
    await page.goto('/?view=house');
    await start.click({ timeout: 15000 });
    await expect(html(page), visit).toHaveAttribute('data-puzzle', 'heard');
    await expect(page.locator('.tv-puzzle')).toBeVisible();
  }
  await letsGo(page);
  await gone(page);
  await page.keyboard.press('Escape'); // the welcome note
  await page.locator('.house-objects').getByRole('button', { name: 'TV · Main menu' }).click();
  await expect(html(page)).toHaveAttribute('data-loading', '', { timeout: 15000 });
  await expect(page.locator('#tv-go')).toBeVisible();
  await expect(start).toBeHidden();
  await expect(page.locator('.tv-puzzle')).toBeHidden();
  await expect(html(page)).toHaveAttribute('data-music', 'on');
});

test('during the puzzle: a click makes it whole at once and stays, Enter goes on into the house', async ({ page }) => {
  await page.goto('/?view=house');
  await expect(html(page)).toHaveAttribute('data-play', '', { timeout: 15000 });
  await page.waitForTimeout(900);
  await page.mouse.click(300, 300);
  await expect(page.locator('.tv-puzzle')).toBeHidden({ timeout: 1000 });
  await expect(page.locator('#tv-go')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(html(page)).toHaveAttribute('data-loading', '');
  await page.goto('/?view=house');
  await expect(html(page)).toHaveAttribute('data-play', '', { timeout: 15000 });
  await page.keyboard.press('Enter');
  await expect(page.locator('.tv-puzzle')).toBeHidden();
  await gone(page);
  await expect(page.locator('#house-title')).toBeFocused();
});

test('the music is asked for before the house', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(new URL(r.url()).pathname));
  await page.goto('/?view=house');
  await ready(page);
  const music = asked.findIndex((u) => u.includes('intro-music')), room = asked.findIndex((u) => u.includes('/art/house2d/'));
  expect(music).toBeGreaterThan(-1);
  expect(music).toBeLessThan(room); // (it came ten seconds after the press, behind the whole house: owner, 2026-12-24)
});

test('turned off, it stays silent into the room; the next visit opens with the sound on', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pf:muted', 'true')); // (kept by an earlier version: it no longer counts)
  await page.goto('/?view=house');
  await expect(page.locator('#tv-sound')).toHaveText('Sound on');
  await whole(page);
  await expect(html(page)).toHaveAttribute('data-music', 'on');
  await page.locator('#tv-sound').click();
  await expect(html(page)).not.toHaveAttribute('data-music', /.*/);
  await letsGo(page);
  await gone(page);
  await expect(page.locator('.house-topbar').getByRole('button', { name: 'Sound off' })).toBeVisible();
  await expect(html(page)).not.toHaveAttribute('data-fanfare', /.*/);
  await page.reload();
  await expect(page.locator('#tv-sound')).toHaveText('Sound on');
});

test('the TV in the room leads back to the menu, and the menu back to the TV', async ({ page }) => {
  await page.goto('/?view=house');
  await letsGo(page);
  await gone(page);
  await page.keyboard.press('Escape'); // the welcome note
  const tv = page.locator('.house-objects').getByRole('button', { name: 'TV · Main menu' });
  for (const how of ['click', 'keyboard'] as const) {
    if (how === 'click') await tv.click();
    else await tv.press('Enter');
    await expect(html(page)).toHaveAttribute('data-loading', '', { timeout: 15000 });
    await expect(page.locator('#tv-go')).toBeFocused();
    await expect(page.locator('.tv-room')).toHaveCount(0);
    await expect(page.locator('#house-root')).toHaveJSProperty('inert', true);
    await checkFit(page);
    await page.keyboard.press('Enter');
    await gone(page);
    await expect(tv).toBeFocused();
    expect(await page.locator('.house-stage').evaluate((e) => getComputedStyle(e).transform)).toBe('none');
  }
});

test('Lamplit ends in the evening, Daylight stays day and fetches no evening', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/?view=house');
  await expect(page.locator('.tv-night')).toHaveCSS('opacity', '1', { timeout: 20000 });
  await page.evaluate(() => localStorage.setItem('pf:theme', 'daylight'));
  asked.length = 0;
  await page.goto('/?view=house');
  await letsGo(page);
  await gone(page);
  expect(asked.filter((u) => /tv\/(dusk|night|room_lamplit)/.test(u))).toEqual([]);
  expect(asked.some((u) => /tv\/room_daylight/.test(u))).toBe(true);
});

test('without the corner round the TV the island blurs into the house, as it used to', async ({ page }) => {
  await page.route('**/art/loading/tv/room_*', (r) => r.abort());
  await page.goto('/?view=house');
  await letsGo(page);
  await expect(page.locator('#loading')).toHaveClass(/leaving/, { timeout: 8000 });
  await gone(page);
  await expect(page.locator('#house-title')).toBeFocused();
});

test('it shows again on every visit, and with reduced motion it is a still that fades', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  for (const visit of [1, 2]) {
    await page.goto('/?view=house');
    await expect(page.locator('#tv-go'), `visit ${visit}`).toBeVisible();
    await expect(page.locator('.tv-puzzle')).toBeHidden();
    await expect(page.locator('.tv-day')).toHaveCSS('opacity', '1');
    await expect(page.locator('.tv-night')).toHaveCSS('opacity', '1');
    await expect(page.locator('.tv-petals')).toBeHidden();
    expect(await page.evaluate(() => document.querySelector('#loading')!.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation).length)).toBe(0);
    await letsGo(page);
    await gone(page);
  }
  expect(asked.filter((u) => u.includes('room_'))).toEqual([]);
});

test('turning the window on the way out leaves the room where it belongs', async ({ page }) => {
  await page.goto('/?view=house');
  await letsGo(page);
  await expect(html(page)).toHaveAttribute('data-loading', 'out', { timeout: 8000 });
  await page.setViewportSize({ width: 1000, height: 700 });
  await gone(page);
  const [transform, r] = await page.locator('.house-stage').evaluate((el) => [getComputedStyle(el).transform, el.getBoundingClientRect().toJSON()] as const);
  expect(transform).toBe('none');
  expect(r.left).toBeLessThanOrEqual(0);
  expect(r.right).toBeGreaterThanOrEqual(1000);
});

test('on a phone the words fit, and it ends close to the TV before the room fades in @phone', async ({ page }) => {
  await onTheIsland(page, 12000); // (five sizes, on GitHub's slow machines too)
  for (const [w, h] of [[320, 568], [360, 640], [360, 800], [390, 844], [430, 932]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await checkFit(page);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#tv-go').tap();
  await expect(html(page)).toHaveAttribute('data-loading', 'near', { timeout: 30000 });
  await gone(page);
  await expect(page.locator('.house')).toHaveAttribute('data-artboard', 'phone');
  await expect(page.locator('.tv-room')).toHaveCount(0);
  // its room has no TV to press: the way back is in the room's settings
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Room settings' }).tap();
  await page.getByRole('button', { name: 'Main menu', exact: true }).tap();
  await expect(html(page)).toHaveAttribute('data-loading', '');
  await expect(page.locator('#tv-go')).toBeFocused();
});

// (owner, 2026-12-24: the intro came up as the plain page, while a new version was taking the old one's place)
for (const [what, gone_] of [['the house', /\/assets\/main-.*\.js/], ['the styles', /\/assets\/index-.*\.css/], ['the TV', /\/assets\/tv-.*\.js/], ['the page itself', /\/assets\/index-.*\.js/]] as const) {
  test(`a new version takes this one's place while it opens (${what} gone): it opens again as the new one`, async ({ page }) => {
    let opened = 0;
    await page.route(gone_, (r) => (opened < 2 ? r.fulfill({ status: 404, body: '' }) : r.continue()));
    await page.route((u) => u.pathname === '/', async (r) => {
      if (r.request().resourceType() !== 'fetch') return opened++, r.continue();
      const now = await r.fetch();
      await r.fulfill({ response: now, body: (await now.text()).replace(/\/assets\/index-[^"]+\.js/, '/assets/index-newer.js') });
    });
    await page.goto('/?view=house');
    await expect.poll(() => opened, { timeout: 20000 }).toBe(2); // (on a slow machine the old one's puzzle may have begun)
    await expect(html(page)).toHaveAttribute('data-puzzle', 'heard', { timeout: 15000 });
    await whole(page);
    await expect(page.locator('.fail-card')).toHaveCount(0);
  });
}

test('a file that is gone for good doesn\'t open it again and again: the plain page, once', async ({ page }) => {
  let opened = 0;
  await page.route(/\/assets\/main-.*\.js/, (r) => r.fulfill({ status: 404, body: '' }));
  await page.route((u) => u.pathname === '/', async (r) => {
    if (r.request().resourceType() !== 'fetch') return opened++, r.continue();
    await r.fulfill({ contentType: 'text/html', body: 'another version' });
  });
  await page.goto('/?view=house');
  await expect(page.locator('.fail-card')).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(1500);
  expect(opened).toBe(2);
});
