// The owner's own phone, 2026-12-25: Pelari's words never over a wooden board, every thing in the room within a thumb's reach
// (the paper flask and the TV were not), one kind of popup for all, and every button a board. Against the built site.
import { expect, test, type Page } from '@playwright/test';

async function enter(page: Page) {
  await page.goto('/?view=house');
  await page.locator('#tv-go').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 30000 });
  await page.keyboard.press('Escape'); // the welcome note
}
const object = (page: Page, name: RegExp) => page.locator('.house-objects').getByRole('button', { name }).first();
const wood = /\/art\/signs\//;

test("Pelari's words clear every board and stay on the screen, at any size (owner, 2026-12-25)", async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 745 });
  await enter(page);
  await object(page, /^Folder box/).click();
  await page.locator('.house-carousel-card.is-hero').click(); // Pelari comes once the folder was opened
  await expect(page.locator('.fold-popup')).toBeVisible();
  await page.keyboard.press('Escape');
  const pelari = page.locator('.house-carousel .pelari-button');
  for (const [width, height] of [[320, 568], [360, 560], [360, 640], [375, 553], [390, 664], [390, 745], [390, 844], [430, 932], [768, 1024], [844, 390], [740, 360], [1280, 720]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    for (let line = 1; line <= 3; line++) {
      await pelari.click();
      await expect(page.locator('.pelari-bubble')).toBeVisible();
      const over = await page.evaluate(() => {
        const b = document.querySelector('.pelari-bubble')!.getBoundingClientRect();
        const out = b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight ? ['the edge of the screen'] : [];
        for (const e of document.querySelectorAll('.house-topbar .btn-house, .house-theme, .house-carousel .btn-house')) {
          const r = e.getBoundingClientRect();
          if (e.checkVisibility({ visibilityProperty: true }) && Math.min(b.right, r.right) - Math.max(b.left, r.left) > 1 && Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 1) out.push(e.textContent!);
        }
        return out;
      });
      expect(over, `${width} x ${height}, line ${line}`).toEqual([]);
    }
  }
});

test('on a phone everything in the room is in reach: 44 px, on the screen, and a tap on its middle is its own (owner, 2026-12-25) @phone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page);
  await object(page, /^Toy box/).click();
  await expect(object(page, /paper flask|Published/i)).toBeAttached();
  for (const [width, height] of [[390, 745], [360, 640], [430, 932]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    const bad = await page.locator('.house-objects button').evaluateAll((all) => all.filter((b) => b.checkVisibility()).flatMap((b) => {
      const r = b.getBoundingClientRect(), name = b.textContent!.slice(0, 40), x = r.left + r.width / 2, y = r.top + r.height / 2, at = document.elementFromPoint(x, y);
      return [
        ...(r.width < 43.5 || r.height < 43.5 ? [`${name}: ${Math.round(r.width)} x ${Math.round(r.height)}`] : []),
        ...(x < 0 || y < 0 || x > innerWidth || y > innerHeight ? [`${name}: off the screen`] : []),
      ].concat(at ? [] : [`${name}: nothing there`]);
    }));
    expect(bad, `${width} x ${height}`).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 745 });
  for (const [group, popup] of [['flask_paper', '.fl-popup'], ['photo_frame', '.fr-popup'], ['tv', '#tv-go']] as const) {
    // (where the picture itself is, not only its button)
    const r = (await page.locator(`.house-layer[data-group="${group}"]`).first().boundingBox())!;
    await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height * 0.6);
    await expect(page.locator(popup), group).toBeVisible({ timeout: 15000 });
    if (group !== 'tv') await page.keyboard.press('Escape');
  }
});

test('Tidy up is whole on the screen at any size, wherever the room ends (owner, 2026-12-25)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page);
  await object(page, /^Toy box/).click();
  const tidy = page.locator('.house-tidy').getByRole('button', { name: 'Tidy up' });
  for (const [width, height] of [[320, 568], [360, 560], [375, 553], [390, 664], [430, 932], [600, 960], [768, 1024], [820, 1180], [844, 390], [1280, 720]] as const) {
    await page.setViewportSize({ width, height });
    await expect(tidy, `${width} x ${height}`).toBeInViewport({ ratio: 1 });
    await tidy.click({ trial: true });
  }
});

test('names on a phone: none over another with every toy out, and the one in hand stays on the screen (owner, 2026-12-25)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 745 });
  await enter(page);
  await object(page, /^Toy box/).click();
  await expect(object(page, /^Controller/)).toBeAttached();
  await page.getByRole('button', { name: 'Room settings' }).click();
  await page.getByRole('button', { name: 'Show names' }).click();
  await page.keyboard.press('Escape');
  const boards = page.locator('.house-label');
  await expect(boards.nth(12)).toBeVisible();
  const wrong = () => boards.evaluateAll((els) => {
    const r = els.map((e) => ({ t: e.textContent, b: e.getBoundingClientRect() }));
    return r.flatMap((p, i) => [
      ...(p.b.left < 0 || p.b.right > innerWidth ? [`${p.t}: off the screen`] : []),
      ...r.slice(i + 1).filter((q) => Math.min(p.b.right, q.b.right) - Math.max(p.b.left, q.b.left) > 1 && Math.min(p.b.bottom, q.b.bottom) - Math.max(p.b.top, q.b.top) > 1).map((q) => `${p.t} / ${q.t}`),
    ]);
  });
  for (const [width, height] of [[320, 568], [360, 640], [375, 553], [390, 745], [430, 932]] as const) {
    await page.setViewportSize({ width, height });
    await page.mouse.move(width / 2, height - 6); // (the floor: the thing under a mouse shows its own name)
    await page.waitForTimeout(300);
    expect(await wrong(), `${width} x ${height}`).toEqual([]);
    for (const name of [/^TV/, /^Framed photo/, /^Mailbox/, /^Desk/]) {
      await object(page, name).focus();
      await expect(page.locator('.house-label:not(.is-name)')).toHaveText(name);
      expect(await wrong(), `${width} x ${height}, ${name}`).toEqual([]);
    }
  }
});

for (const [what, width, height] of [['a phone', 390, 745], ['a computer', 1280, 800]] as const)
  test(`${what}: every folder and Experience open the same folder, never the old panel (owner, 2026-12-25)`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await enter(page);
    const fold = page.locator('.fold-popup'), old = page.locator('.house-panel');
    await object(page, /^Folder box/).click();
    for (let i = 1; i <= 11; i++) {
      await page.locator('.house-carousel-card[aria-current="true"]').click();
      await expect(fold).toBeVisible();
      await expect(fold).toHaveAttribute('data-lit', 'true');
      await expect(fold.locator('.title').first()).toBeInViewport();
      await expect(old).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await fold.getByRole('button', { name: 'Put it back' }).click();
      await expect(fold).toHaveCount(0);
      await expect(page.locator('.house-carousel-card[aria-current="true"]')).toBeFocused();
      await page.keyboard.press('ArrowRight');
    }
    await page.keyboard.press('Escape');
    await page.locator('.house-topbar').getByRole('button', { name: 'All sections' }).click();
    await page.locator('#house-index').getByRole('link', { name: 'Experience', exact: true }).click();
    await expect(fold.locator('#runonrise')).toBeVisible({ timeout: 15000 });
    await expect(old).toHaveCount(0);
  });

test('the buttons that were flat are boards now: letter, flask, laptop, leaving (owner, 2026-12-25)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page);
  const board = async (name: string | RegExp, inside = '.house') => expect(page.locator(inside).getByRole('button', { name }).first(), String(name)).toHaveCSS('border-image-source', wood);
  await object(page, /^Mailbox/).click();
  await board('Write a letter');
  await page.locator('.mb-popup').getByRole('button', { name: 'Write a letter' }).click();
  await board('Seal & send');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await object(page, /^Folder box/).click();
  await page.locator('.house-carousel-card.is-hero').click();
  await page.locator('.fold-popup').getByRole('link', { name: /Visit Runonrise/ }).click();
  for (const b of await page.locator('.leave-dialog button').all()) await expect(b).toHaveCSS('border-image-source', wood);
  await expect(page.locator('.leave-dialog')).toHaveCSS('border-image-source', wood);
});
