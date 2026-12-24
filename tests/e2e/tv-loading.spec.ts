// The loading screen (#125): the island on the room's TV, about six seconds or a skip, then out of the TV into the room.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const art = JSON.parse(readFileSync('src/generated/tv-loading.json', 'utf8')) as { region: number[] };
const SIGN = "Ellison's House, 1.3KM Away";
const html = (page: Page) => page.locator('html');
const gone = (page: Page) => expect(html(page)).not.toHaveAttribute('data-loading', /.*/, { timeout: 30000 });
/** On the island, and kept there: the room's pictures take `ms`. */
async function onTheIsland(page: Page, ms = 6000) {
  await page.route('**/art/house2d/**', async (r) => {
    await new Promise((s) => setTimeout(s, ms));
    await r.continue().catch(() => undefined);
  });
  await page.goto('/?view=house');
  await expect(page.locator('#loading')).toBeVisible();
}
/** Every word and button on it is whole, inside the window, and none lies on another. */
async function checkFit(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const said = await page.evaluate(() => {
    const parts = ['.tv-name', '.tv-role', '.loading-sign', '#loading-status', '#tv-sound', '#tv-skip'].map((s) => [s, document.querySelector<HTMLElement>(s)!] as const).filter(([, el]) => getComputedStyle(el).display !== 'none');
    const bad: string[] = [];
    const rects = parts.map(([s, el]) => {
      const r = el.getBoundingClientRect(), text = document.createRange();
      text.selectNodeContents(el);
      const t = text.getBoundingClientRect();
      if (r.left < 4 || r.top < 4 || r.right > innerWidth - 4 || r.bottom > innerHeight - 4) bad.push(`${s} leaves the window or touches its edge: ${[r.left, r.top, r.right, r.bottom].map((v) => v.toFixed(1))} in ${innerWidth} x ${innerHeight}`);
      if (t.left < r.left - 1 || t.right > r.right + 1) bad.push(`${s} words leave their board`);
      if (s.startsWith('#tv') && (r.width < 44 || r.height < 44)) bad.push(`${s} is ${r.width} x ${r.height}`);
      return [s, r] as const;
    });
    rects.forEach(([s, a], i) => rects.slice(i + 1).forEach(([q, b]) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom && bad.push(`${s} on ${q}`)));
    return bad;
  });
  expect(said).toEqual([]);
}

test('the island shows the name, the role and the sign, and two buttons, on every size of window', async ({ page }) => {
  await onTheIsland(page, 20000);
  await expect(page.locator('.tv-name')).toHaveText('Ellison Naz');
  await expect(page.locator('.tv-role')).toHaveText('Co-Founder and Lead Software Engineer at Runonrise (Since March 2026) Computer Science student at York University');
  await expect(page.locator('.loading-sign')).toHaveText(SIGN);
  await expect(page.locator('#loading-status')).toHaveAttribute('role', 'status');
  await expect(page.locator('#loading a, #loading button')).toHaveCount(2);
  for (const [w, h] of [[1920, 1080], [1440, 900], [1280, 720], [1024, 768], [820, 1180], [700, 700], [844, 390], [667, 375]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await checkFit(page);
  }
  const results = await new AxeBuilder({ page }).include('#loading').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test('six seconds, then the camera leaves the TV and stops on the real room exactly; the house starts at its sign', async ({ page }) => {
  const harp: string[] = [];
  page.on('request', (r) => r.url().includes('harp') && harp.push(r.url()));
  await page.goto('/?view=house');
  // where the corner round the TV lies in each frame of the way out
  await page.evaluate(() => {
    const w = window as unknown as { seen: number[][]; out: number };
    w.seen = [];
    const look = () => {
      const el = document.querySelector('.tv-room');
      if (document.documentElement.dataset.loading === 'out') w.out ??= performance.now();
      if (el) {
        const r = el.getBoundingClientRect();
        w.seen.push([r.left, r.top, r.right, r.bottom]);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await gone(page);
  await expect(page.locator('#loading-status')).toHaveText('Loaded');
  await expect(page.locator('#house-title')).toBeFocused();
  await expect(page.locator('.house-topbar')).toHaveCSS('opacity', '1');
  await expect(page.locator('.house-note-pop')).toBeVisible();
  const { seen, out, stage, transform } = await page.evaluate(() => {
    const s = document.querySelector<HTMLElement>('.house-stage')!, r = s.getBoundingClientRect();
    return { ...(window as unknown as { seen: number[][]; out: number }), stage: [r.left, r.top, r.width, r.height], transform: getComputedStyle(s).transform };
  });
  expect(out).toBeGreaterThan(5900);
  expect(transform).toBe('none');
  const [x0, y0, x1, y1] = art.region as [number, number, number, number], [l, t, w, h] = stage as [number, number, number, number];
  [l + x0 * w, t + y0 * h, l + x1 * w, t + y1 * h].forEach((v, i) => expect(Math.abs(seen.at(-1)![i]! - v)).toBeLessThan(0.6));
  expect(seen[0]![2]! - seen[0]![0]!).toBeGreaterThan(seen.at(-1)![2]! - seen.at(-1)![0]!); // from close by
  await expect(page.locator('.tv-room')).toHaveCount(0);
  expect(harp).toEqual([]); // nobody asked for sound: none is fetched
  expect(await html(page).getAttribute('data-harp')).toBeNull();
});

test('Skip, a click and a key end it early; Tab does not', async ({ page }) => {
  for (const how of ['button', 'click', 'key'] as const) {
    await page.goto('/?view=house');
    await page.keyboard.press('Tab');
    await expect(html(page)).toHaveAttribute('data-loading', '');
    if (how === 'button') await page.locator('#tv-skip').click();
    else if (how === 'click') await page.mouse.click(300, 400);
    else await page.keyboard.press('Escape');
    await expect(html(page)).toHaveAttribute('data-loading', 'out', { timeout: 5000 });
    expect(await page.evaluate(() => performance.now())).toBeLessThan(5500);
    await page.mouse.click(300, 400); // and on the way: quicker
    await gone(page);
  }
});

test('a computer that draws two frames a second is in the room in seconds, not twenty', async ({ page }) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 500);
  });
  await page.goto('/?view=house');
  await page.locator('#tv-skip').click();
  await expect(html(page)).toHaveAttribute('data-loading', 'out', { timeout: 15000 });
  const t0 = Date.now();
  await gone(page);
  expect(Date.now() - t0).toBeLessThan(9000);
  expect(await page.locator('.house-stage').evaluate((e) => (e as HTMLElement).style.transform)).toBe('');
});

test('a skip still waits for a slow house', async ({ page }) => {
  await onTheIsland(page, 2500);
  await page.locator('#tv-skip').click();
  await page.waitForTimeout(800);
  await expect(html(page)).toHaveAttribute('data-loading', '');
  await gone(page);
});

test('Sound on, by the keyboard: it is not a skip, it unmutes, and the harp plays once as the room appears', async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem('pf:muted') ?? localStorage.setItem('pf:muted', 'true'));
  await page.goto('/?view=house');
  const button = page.locator('#tv-sound');
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(html(page)).toHaveAttribute('data-loading', '');
  expect(await page.evaluate(() => localStorage.getItem('pf:muted'))).toBe('false');
  await page.keyboard.press('Space'); // off again, and on
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Space');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(html(page)).not.toHaveAttribute('data-harp', /.*/); // not before the room
  await page.keyboard.press('Tab');
  await expect(page.locator('#tv-skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(html(page)).toHaveAttribute('data-harp', 'played', { timeout: 15000 });
  await gone(page);
  await expect(page.locator('.house-topbar').getByRole('button', { name: 'Sound on' })).toBeVisible();
});

test('Lamplit ends in the evening, Daylight stays day and fetches no evening', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/?view=house');
  await expect(page.locator('.tv-night')).toHaveCSS('opacity', '1', { timeout: 8000 });
  await page.evaluate(() => localStorage.setItem('pf:theme', 'daylight'));
  asked.length = 0;
  await page.goto('/?view=house');
  await gone(page);
  expect(asked.filter((u) => /tv\/(dusk|night|room_lamplit)/.test(u))).toEqual([]);
  expect(asked.some((u) => /tv\/room_daylight/.test(u))).toBe(true);
});

test('without the corner round the TV the island blurs into the house, as it used to', async ({ page }) => {
  await page.route('**/art/loading/tv/room_*', (r) => r.abort());
  await page.goto('/?view=house');
  await page.locator('#tv-skip').click();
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
    await expect(page.locator('.loading-sign'), `visit ${visit}`).toHaveText(SIGN);
    await expect(page.locator('.tv-night')).toHaveCSS('opacity', '1');
    await expect(page.locator('.tv-petals')).toBeHidden();
    expect(await page.evaluate(() => document.querySelector('#loading')!.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation).length)).toBe(0);
    await page.locator('#tv-skip').click();
    await gone(page);
  }
  expect(asked.filter((u) => u.includes('room_'))).toEqual([]);
});

test('turning the window on the way out leaves the room where it belongs', async ({ page }) => {
  await page.goto('/?view=house');
  await page.locator('#tv-skip').click();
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
  await page.locator('#tv-skip').tap();
  await expect(html(page)).toHaveAttribute('data-loading', 'near', { timeout: 30000 });
  await gone(page);
  await expect(page.locator('.house')).toHaveAttribute('data-artboard', 'phone');
  await expect(page.locator('.tv-room')).toHaveCount(0);
});
