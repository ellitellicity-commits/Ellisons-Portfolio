import { expect, test, type Page } from '@playwright/test';

/** The wooden signs (#125, #68): the house's buttons and labels. */
async function enter(page: Page) {
  await page.goto('/?view=house');
  await page.locator('.house').waitFor();
  await page.locator('#tv-skip').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 30000 });
  await page.keyboard.press('Escape'); // the welcome note
}
const bar = (page: Page, name: string | RegExp) => page.locator('.house-topbar').getByRole('button', { name });
/** Which of these overlap, by their own words. */
const overlaps = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((els) => {
    const r = els.filter((e) => getComputedStyle(e).visibility !== 'hidden').map((e) => ({ t: e.textContent ?? '', b: e.getBoundingClientRect() }));
    const out: string[] = [];
    r.forEach((p, i) => r.slice(i + 1).forEach((q) => {
      const w = Math.min(p.b.right, q.b.right) - Math.max(p.b.left, q.b.left), h = Math.min(p.b.bottom, q.b.bottom) - Math.max(p.b.top, q.b.top);
      if (w > 1 && h > 1) out.push(`${p.t} / ${q.t} (${Math.round(w)} x ${Math.round(h)})`);
    }));
    return out;
  });
const lum = (rgb: string) => {
  const c = rgb.match(/[\d.]+/g)!.slice(0, 3).map((v) => +v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};

for (const theme of ['lamplit', 'daylight'])
  test(`${theme}: every button and label is a board of that light's wood, with words that can be read`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('pf:theme', t), theme);
    const art: string[] = [];
    page.on('response', (r) => r.url().includes('/art/signs/') && art.push(`${r.status()} ${new URL(r.url()).pathname}`));
    await enter(page);
    await bar(page, 'Show names').click();
    await expect(page.locator('.house-label.is-name').first()).toBeVisible();
    const signs = await page.locator('.house-topbar .btn-house, .house-theme, .house-label').evaluateAll((els) =>
      els.map((e) => { const c = getComputedStyle(e); return { t: e.textContent, img: c.borderImageSource, wood: c.backgroundColor, ink: c.color }; }));
    expect(signs.length).toBeGreaterThan(8);
    for (const s of signs) {
      expect(s.img, s.t!).toContain(`/art/signs/${theme}/board_`);
      expect((lum(s.wood) + 0.05) / (lum(s.ink) + 0.05), s.t!).toBeGreaterThan(4.5);
    }
    expect(art.length).toBeGreaterThan(3);
    expect(art.filter((a) => !a.startsWith('200') || !a.includes(`/${theme}/`))).toEqual([]); // only this light's set
  });

for (const [w, h] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1024, 600], [1280, 720], [1920, 1080]] as const)
  test(`${w} x ${h}: the boards hang in one row, 44 px or more, and no names lie over one another`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await enter(page);
    const boxes = await page.locator('.house-topbar').getByRole('button').evaluateAll((els) => els.map((e) => ({ t: e.textContent, b: e.getBoundingClientRect().toJSON() as DOMRect })));
    for (const { t, b } of boxes) {
      expect(b.width, t!).toBeGreaterThanOrEqual(44);
      expect(b.height, t!).toBeGreaterThanOrEqual(44);
      expect(b.left, t!).toBeGreaterThanOrEqual(0);
      expect(b.right, t!).toBeLessThanOrEqual(w);
      expect(Math.abs(b.top - boxes[0]!.b.top), t!).toBeLessThanOrEqual(1);
    }
    expect(await overlaps(page, '.house-topbar button')).toEqual([]);
    if (!(await bar(page, 'Show names').isVisible())) await bar(page, 'Room settings').click();
    await bar(page, 'Show names').click();
    await page.keyboard.press('Escape'); // the phone's menu
    await expect(page.locator('.house-label.is-name').first()).toBeVisible();
    await page.waitForTimeout(400);
    expect(await overlaps(page, '.house-label')).toEqual([]);
    const under = Math.max(...boxes.map((x) => x.b.bottom));
    for (const top of await page.locator('.house-label').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))) expect(top).toBeGreaterThanOrEqual(under - 1);
  });

test('320 px: the trophies keep their names apart, and the way back hangs clear of the bar', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await enter(page);
  await page.locator('.house-objects').getByRole('button', { name: /Achievements/ }).click();
  await expect(page.locator('.house-closeup-name')).toHaveCount(4);
  await page.waitForTimeout(1200);
  expect(await overlaps(page, '.house-closeup-name')).toEqual([]);
  expect(await overlaps(page, '.house-topbar button, .house-closeup-back')).toEqual([]);
});

test('a hanging board swings when touched, goes in when pressed, and stays in while it is on', async ({ page }) => {
  await enter(page);
  const names = bar(page, 'Show names');
  const running = () => names.evaluate((e) => e.getAnimations().map((a) => (a as CSSAnimation).animationName).filter(Boolean));
  expect(await running()).toEqual([]);
  await names.hover();
  expect(await running()).toEqual(['sign-swing']);
  await page.waitForTimeout(1200);
  expect(await running()).toEqual([]); // at rest by itself, the mouse still on it
  await page.mouse.down();
  await expect.poll(() => names.evaluate((e) => getComputedStyle(e).transform)).toMatch(/^matrix\(0\.98/);
  await page.mouse.up();
  await page.mouse.move(640, 500);
  await expect(names).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => names.evaluate((e) => getComputedStyle(e, '::after').opacity)).toBe('1');
});

test('by keyboard: the ring shows round the board; the way back is where it was', async ({ page }) => {
  await enter(page);
  await bar(page, 'All sections').focus();
  await page.keyboard.press('Tab');
  await expect(bar(page, 'Show names')).toBeFocused();
  expect(await bar(page, 'Show names').evaluate((e) => { const c = getComputedStyle(e); return [c.outlineStyle, c.outlineWidth]; })).toEqual(['solid', '3px']);
  await bar(page, 'All sections').focus();
  await page.keyboard.press('Enter');
  const back = page.getByRole('button', { name: 'Back to the room' });
  await expect(back).toBeVisible();
  await page.waitForTimeout(700);
  const b = (await back.boundingBox())!, s = (await bar(page, 'All sections').boundingBox())!;
  expect(Math.abs(b.x - s.x)).toBeLessThanOrEqual(8);
  expect(b.y).toBeGreaterThanOrEqual(s.y + s.height);
  await back.click();
  await expect(back).toHaveCount(0);
});

test('reduced motion: the boards keep still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page);
  const names = bar(page, 'Show names');
  await names.hover();
  expect(await names.evaluate((e) => [e.getAnimations().filter((a) => 'animationName' in a).length, getComputedStyle(e).transform])).toEqual([0, 'none']);
  await names.click();
  await expect(page.locator('.house-label.is-name').first()).toBeVisible();
  expect(await page.locator('.house-label').evaluateAll((els) => els.flatMap((e) => e.getAnimations()).length)).toBe(0);
});
