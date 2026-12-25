// Step 6 (#125): the folder on the front door with the blueprint in it, the framed photo and the TV, against the built site.
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function enter(page: Page) {
  await page.goto('/?view=house');
  await page.locator('#tv-go').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
}
const object = (page: Page, name: RegExp) => page.locator('.house-objects').getByRole('button', { name });
const fromIndex = async (page: Page, section: string) => {
  await page.locator('.house-topbar').getByRole('button', { name: 'All sections' }).click();
  await page.locator('#house-index').getByRole('link', { name: section, exact: true }).click();
};
const axe = async (page: Page, part: string) => {
  await page.locator(part).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished))); // (as it comes to rest)
  const found = await new AxeBuilder({ page }).include(part).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
};
const PLAQUE = 'Where it all began: RetainIQ, the hackathon project that became Runonrise. We were figuring it out as we went, and it led to so many unforgettable moments!';

test('the three keepsakes are in the room in both lights', async ({ page }) => {
  await enter(page);
  for (const theme of ['Daylight', 'Lamplit']) {
    await page.locator('.house-topbar').getByText(theme).click();
    for (const g of ['door_folder', 'photo_frame', 'tv'])
      await expect.poll(() => page.locator(`.house-layer[data-group="${g}"]`).evaluate((i: HTMLImageElement) => i.currentSrc.includes('/art/house2d/') && i.naturalWidth > 0), `${theme} ${g}`).toBe(true);
  }
});

test('the folder on the door opens the blueprint: every place is numbered on it, and Escape hangs it back', async ({ page }) => {
  await enter(page);
  const folder = object(page, /^Portfolio Forge folder/);
  await folder.focus();
  await page.keyboard.press('Enter');
  const plan = page.getByRole('dialog', { name: 'Portfolio Forge folder · The Blueprint' });
  await expect(plan).toBeVisible();
  await expect(plan).toBeFocused();
  await expect(plan.locator('.bp-places > li')).toHaveCount(13);
  await expect(plan.locator('.bp-pin')).toHaveCount(13);
  await expect(plan.locator('.bp-count')).toHaveText('0 of 13 found');
  // each number lies on the drawing, and shows its row when it is pointed at (and the other way round)
  const sheet = (await plan.locator('.bp-plan').boundingBox())!;
  for (const pin of await plan.locator('.bp-pin').all()) {
    const b = (await pin.boundingBox())!;
    expect(b.x >= sheet.x - 14 && b.y >= sheet.y - 14 && b.x + b.width <= sheet.x + sheet.width + 14 && b.y + b.height <= sheet.y + sheet.height + 14).toBe(true);
  }
  await plan.locator('.bp-pin').nth(3).hover();
  await expect(plan.locator('.bp-places > li').nth(3)).toHaveAttribute('data-hot', '');
  await plan.getByRole('link', { name: 'Contact' }).focus();
  await expect(plan.locator('.bp-pin').nth(11)).toHaveAttribute('data-hot', 'true');
  await axe(page, '.bp-popup');
  await plan.getByRole('button', { name: 'How the house was built' }).click();
  await expect(plan.locator('.bp-steps > li')).toHaveCount(4);
  await expect(plan.locator('.bp-steps h4')).toHaveText(['Modelled in Blender', 'The Flat House', 'The 3D Room', 'Under the Floorboards']);
  // the title in the middle of the sheet, each heading on its line with its words under it (owner, 2026-12-23)
  const middle = await plan.locator('.headline').evaluate((h) => {
    const r = document.createRange(), s = h.closest('.bp-sheets')!.getBoundingClientRect();
    r.selectNodeContents(h);
    const t = r.getBoundingClientRect();
    return (t.left + t.right) / 2 - (s.left + s.right) / 2;
  });
  expect(Math.abs(middle)).toBeLessThan(10); // (a scrollbar may take some of one side)
  expect(await plan.locator('.bp-steps h4').evaluateAll((all) => all.every((h) => parseFloat(getComputedStyle(h).borderBottomWidth) >= 1 && h.nextElementSibling!.getBoundingClientRect().top > h.getBoundingClientRect().bottom))).toBe(true);
  await expect(plan.locator('.bp-guide')).toBeHidden();
  await expect(plan.locator('.bp-sheet')).toContainText('Interactive portfolio');
  // this site's own code is linked here, not from a folder in the box; it asks before it leaves
  await expect(page.locator('#github .title', { hasText: /Portfolio-Forge|Ellisons-Portfolio/ })).toHaveCount(0);
  await plan.locator('.bp-sheet').getByRole('link', { name: /Portfolio-Forge/ }).click();
  await expect(page.locator('dialog[open]')).toContainText('github.com/ellitellicity-commits/Portfolio-Forge');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await axe(page, '.bp-popup');
  await page.keyboard.press('Escape');
  await expect(plan).toHaveCount(0);
  await expect(folder).toBeFocused();
  await expect(page.locator('#main #blueprint')).toHaveCount(1); // the words are home again
});

const place = async (page: Page, name: string) => {
  await fromIndex(page, 'The Blueprint');
  await page.locator('.bp-popup').getByRole('link', { name, exact: true }).click();
};

test('a place on the blueprint is gone to by its own object, never the old panel (owner, 2026-12-24)', async ({ page }) => {
  test.setTimeout(120_000);
  const old = page.locator('.house-panel:not(.is-plate, .is-gallery)'), lid = object(page, /^Toy box/).first();
  // the desk comes close, then its own thing opens; the folder box brings its folders
  await enter(page);
  for (const [name, by, popup] of [['Skills', '.house-closeup', '.lap-popup'], ['Education', '.house-closeup', '.pp-popup'], ['Achievements', '.house-closeup', '.tp-popup'], ['GitHub', '.house-carousel', '.house-carousel-card']] as const) {
    await place(page, name); // (from the close-up of the one before: straight on to the next)
    await expect(page.locator(popup).first(), name).toBeVisible({ timeout: 15000 });
    await expect(page.locator(by), name).toHaveCount(1);
    await expect(old, name).toHaveCount(0);
    if (name !== 'GitHub') await page.keyboard.press('Escape');
  }
  await fromIndex(page, 'The Blueprint');
  await expect(page.locator('.bp-places > li').nth(7)).toHaveAttribute('data-found', ''); // GitHub is found, with no folder opened yet
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('.house-carousel')).toHaveCount(0);
  // a toy: the box opens and they spill out, then it comes up; put back, it lies on the rug
  await expect(lid).toHaveAttribute('aria-expanded', 'false');
  await place(page, 'Projects');
  await expect(page.locator('.bl-popup')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.house-layer.is-toy').first()).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(object(page, /^Golazo26 block/)).toBeFocused();
  await expect(lid).toHaveAttribute('aria-expanded', 'true');
  await place(page, 'Research'); // the box is open already: it is not shut on the way
  await expect(page.locator('.fl-popup')).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Escape');
  await expect(lid).toHaveAttribute('aria-expanded', 'true');
  // Experience is the Runonrise folder, not a flask
  await place(page, 'Experience');
  await expect(page.locator('#runonrise')).toBeInViewport({ timeout: 25000 });
  await expect(page.locator('.house-carousel')).toHaveCount(1);
  await expect(page.locator('.fl-popup')).toHaveCount(0);
  await expect(page.locator('.fold-popup')).toBeVisible();
  await expect(old).toHaveCount(0);
});

test('All sections takes no press while it is on its way up, and stays open for the next one (2026-12-25)', async ({ page }) => {
  await enter(page);
  await page.locator('.house-topbar').getByRole('button', { name: 'All sections' }).click();
  const plate = page.locator('.house-panel.is-plate'), first = plate.getByRole('link', { name: 'The Blueprint', exact: true });
  // held half way: a press there would begin on one name and end on another
  await plate.evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => { a.pause(); a.currentTime = 210; }));
  for (const link of await plate.getByRole('link').all()) {
    const b = (await link.boundingBox())!;
    const at = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.className, [b.x + b.width / 2, b.y + b.height / 2]);
    expect(at).toContain('is-plate'); // the plate, not a name, nor the room behind it (which would open the nearest thing)
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  }
  await expect(page.locator('.house [role=dialog], dialog[open]')).toHaveCount(1);
  await plate.evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => a.finish()));
  await first.click();
  await expect(page.locator('.bp-popup')).toBeVisible({ timeout: 15000 });
});

test('a press on the way to a place calls it off; under reduced motion it is there at once; a phone gets there too', async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page);
  await place(page, 'Projects');
  await expect(page.locator('.house-layer.is-toy').first()).toBeAttached({ timeout: 15000 }); // they are in the air
  await page.keyboard.press('Shift');
  await page.waitForTimeout(2500);
  await expect(page.locator('.bl-popup')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    for (const [name, popup] of [['Hackathon Projects', '.pd-popup'], ['Skills', '.lap-popup'], ['Where it all began', '.fr-popup'], ['Contact', '.mb-popup']] as const) {
      await page.goto('/?view=house');
      await page.locator('#tv-go').click();
      await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
      await place(page, name);
      await expect(page.locator(popup), `${name} at ${size.width}`).toBeVisible({ timeout: 12000 });
    }
  }
});

test('a place on the blueprint takes the visitor there, and is ticked from then on', async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page);
  await fromIndex(page, 'The Blueprint');
  const plan = page.locator('.bp-popup');
  for (const [i, place, popup] of [[1, 'Projects', '.bl-popup'], [4, 'Achievements', '.tp-popup'], [6, 'Education', '.pp-popup'], [8, 'Where it all began', '.fr-popup'], [11, 'Contact', '.house']] as const) {
    if (i % 2) await plan.getByRole('link', { name: place, exact: true }).click();
    else await plan.locator('.bp-pin').nth(i).click();
    await expect(plan, place).toHaveCount(0);
    await expect(page.locator(popup), place).toBeVisible();
    await page.keyboard.press('Escape');
    if (place !== 'Contact') await expect(page.locator(popup), place).toHaveCount(0);
    else await expect(page.locator('.house.has-popup, .house.has-panel')).toHaveCount(0);
    await fromIndex(page, 'The Blueprint');
    await expect(plan.locator('.bp-places > li').nth(i), place).toHaveAttribute('data-found', '');
    await expect(plan.locator('.bp-tick').first()).toContainText('found');
  }
  await expect(plan.locator('.bp-count')).toHaveText('5 of 13 found');
  // it is still so on the next visit
  await enter(page);
  await fromIndex(page, 'The Blueprint');
  await expect(plan.locator('.bp-count')).toHaveText('5 of 13 found');
  // LinkedIn asks first, as from the bridge itself
  await plan.getByRole('link', { name: 'LinkedIn' }).click();
  await expect(page.locator('#leave-dialog')).toBeVisible({ timeout: 15000 });
});

test('the framed photo comes off the wall whole, with every word of its plaque', async ({ page }) => {
  await enter(page);
  const framed = object(page, /^Framed photo/);
  await framed.click();
  const view = page.getByRole('dialog', { name: 'Framed photo · Where it all began' });
  await expect(view.locator('.framed-plaque')).toHaveText(PLAQUE);
  const img = view.getByRole('img');
  await expect(img).toHaveAttribute('alt', /.{30,}/);
  // uncropped: the opening of the frame has the photo's own shape
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => Math.abs((i.offsetWidth / i.offsetHeight) / (i.naturalWidth / i.naturalHeight) - 1) < 0.01)).toBe(true);
  await axe(page, '.fr-popup');
  await view.getByRole('button', { name: 'Put it back' }).click();
  await expect(view).toHaveCount(0);
  await expect(framed).toBeFocused();
});

test('the plan and the photo fit every window: nothing runs off the side, all of it can be reached', async ({ page }) => {
  test.setTimeout(150_000);
  await enter(page);
  for (const [w, h] of [[1920, 1080], [1280, 640], [1024, 768], [768, 1024], [390, 844], [320, 568], [844, 390]] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const [section, popup, box] of [['The Blueprint', '.bp-popup', '.bp-paper'], ['Where it all began', '.fr-popup', '.framed picture, .framed-plaque']] as const) {
      await fromIndex(page, section);
      await expect(page.locator(popup)).toBeVisible();
      await page.waitForTimeout(900);
      const off = await page.locator(`${popup} :is(${box})`).evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.left < -1 || r.right > innerWidth + 1).length);
      expect(off, `${section} at ${w} x ${h}`).toBe(0);
      if (popup === '.bp-popup') {
        // the list is beside the drawing or under it, never over it
        const over = await page.locator('.bp-popup').evaluate((el) => {
          const [a, b] = ['.bp-plan', '.bp-guide'].map((s) => el.querySelector(s)!.getBoundingClientRect());
          return a!.width > 100 && a!.height > 100 && b!.left >= a!.right - 1 ? 0 : Math.max(0, a!.bottom - b!.top);
        });
        expect(over, `${section} at ${w} x ${h}: the list over the drawing`).toBeLessThanOrEqual(1);
      }
      const last = page.locator(popup).locator(popup === '.bp-popup' ? '.bp-places > li' : '.framed-plaque').last();
      await last.scrollIntoViewIfNeeded();
      await expect(last, `${section} at ${w} x ${h}`).toBeInViewport({ ratio: 0.9 });
      const back = page.locator(popup).locator('.house-closeup-back');
      await expect(back).toBeInViewport({ ratio: 1 });
      // the way back lies over nothing that is to be read
      const b = (await back.boundingBox())!;
      const under = await page.locator(`${popup} :is(.bp-tab, .bp-count, .framed-plaque)`).evaluateAll((els, b) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.left < b.x + b.width && r.right > b.x && r.top < b.y + b.height && r.bottom > b.y).length, b);
      expect(under, `${section} at ${w} x ${h}: under the button`).toBe(0);
      await page.keyboard.press('Escape');
      await expect(page.locator(popup)).toHaveCount(0);
    }
  }
});

test('a window too narrow for the side walls has no buttons for what is cropped away', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 1000 });
  await enter(page);
  for (const b of await page.locator('.house-objects button').all()) {
    const r = await b.boundingBox();
    if (r) expect(r.x + r.width > 0 && r.x < 700, (await b.getAttribute('aria-label')) ?? (await b.textContent()) ?? '').toBe(true);
  }
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('neither the plan nor the photo moves', async ({ page }) => {
    await enter(page);
    for (const [section, popup] of [['The Blueprint', '.bp-popup'], ['Where it all began', '.fr-popup']] as const) {
      await fromIndex(page, section);
      await expect(page.locator(popup)).toBeVisible();
      const moves = await page.locator(popup).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => !/fade/.test((a as CSSAnimation).animationName ?? '')).map((a) => (a as CSSAnimation).animationName ?? 'script'));
      expect(moves, section).toEqual([]);
      await page.keyboard.press('Escape');
    }
  });
});

test('in the 3D room the real folder and the real photo open them, and the TV follows the light', async ({ page }) => {
  test.setTimeout(process.env.CI ? 600_000 : 120_000);
  const slow = { timeout: 90_000 };
  await enter(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'See it in 3D' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', slow);
  type Room = { __room3d: { room: { root: { getObjectByName(n: string): { visible: boolean; quaternion: { x: number; y: number; z: number; w: number } } } } } };
  const screens = () => page.evaluate(() => ['tv__screen_day', 'tv__screen_night'].map((n) => (window as unknown as Room).__room3d.room.root.getObjectByName(n).visible));
  await expect.poll(screens, slow).toEqual([false, true]);
  await page.locator('.house-topbar').getByText('Daylight').click();
  await expect.poll(screens, slow).toEqual([true, false]);
  for (const [name, popup] of [[/^Portfolio Forge folder/, '.bp-popup'], [/^Framed photo/, '.fr-popup']] as const) {
    const button = object(page, name);
    const b = (await button.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.6);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.6);
    await expect(page.locator(popup)).toBeVisible(slow);
    await page.keyboard.press('Escape');
    await expect(page.locator(popup)).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-room3d-away', /.*/, slow);
  }
});

test('without JavaScript both are plain sections, with the same words', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('/');
  await expect(page.locator('#beginning .framed-plaque')).toHaveText(PLAQUE);
  await expect(page.locator('#blueprint .bp-places a')).toHaveCount(13);
  for (const a of await page.locator('#blueprint .bp-places a[href^="#"]').all()) await expect(page.locator((await a.getAttribute('href'))!)).toHaveCount(1);
  await page.close();
});

test('on a phone both open from All sections @phone', async ({ page }) => {
  await enter(page);
  await fromIndex(page, 'The Blueprint');
  await expect(page.locator('.bp-popup .bp-places > li')).toHaveCount(13);
  await axe(page, '.bp-popup');
  await page.locator('.bp-popup').getByRole('link', { name: 'Where it all began' }).tap();
  await expect(page.locator('.fr-popup .framed-plaque')).toHaveText(PLAQUE);
  await axe(page, '.fr-popup');
  await page.getByRole('button', { name: 'Put it back' }).tap();
  await expect(page.locator('.fr-popup')).toHaveCount(0);
});

test('the folder on the door shines until it is opened, and the plan shows its places round once', async ({ page }) => {
  await enter(page);
  const shine = page.locator('.house-invite'), start = page.locator('.house-label.is-invite');
  await expect(shine).toBeVisible();
  await expect(start).toHaveText('Start here · The Blueprint');
  const [light, folder] = [await shine.boundingBox(), await object(page, /^Portfolio Forge folder/).boundingBox()];
  expect(light!.x).toBeGreaterThanOrEqual(folder!.x - 1);
  expect(light!.x + light!.width).toBeLessThanOrEqual(folder!.x + folder!.width + 1);
  await object(page, /^Portfolio Forge folder/).click();
  await page.mouse.move(5, 895);
  // every place lights up, one after the other, on the plan and in the list
  const seen = await page.evaluate(
    () =>
      new Promise<string[]>((done) => {
        const all = new Set<string>();
        const t0 = performance.now();
        const look = () => {
          const pin = document.querySelector('.bp-pin[data-hot]'), row = document.querySelector('.bp-places > li[data-hot]');
          if (pin && row) all.add(pin.textContent!);
          if (all.size === 13 && !pin) done([...all]);
          else if (performance.now() - t0 > 15000) done([...all, 'too late']);
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  expect(seen).toEqual(Array.from({ length: 13 }, (_, i) => String(i + 1)));
  await page.keyboard.press('Escape');
  await expect(shine).toHaveCount(0);
  await object(page, /^Portfolio Forge folder/).click(); // the second time there is no tour
  await page.mouse.move(5, 895);
  await page.waitForTimeout(2600);
  await expect(page.locator('.bp-pin[data-hot]')).toHaveCount(0);
});

test('a choice stops the tour, and with reduced motion there is none, nor any pulsing', async ({ page }) => {
  await enter(page);
  await object(page, /^Portfolio Forge folder/).click();
  await expect(page.locator('.bp-pin[data-hot]')).toHaveCount(1, { timeout: 6000 });
  await page.locator('.bp-places > li').nth(11).hover();
  await page.waitForTimeout(500);
  await expect(page.locator('.bp-pin[data-hot]')).toHaveText('12');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page);
  await expect(page.locator('.house-invite')).toHaveCSS('animation-name', 'none');
  await object(page, /^Portfolio Forge folder/).click();
  await page.mouse.move(5, 895);
  await page.waitForTimeout(2600);
  await expect(page.locator('.bp-pin[data-hot]')).toHaveCount(0);
});

test('on a phone, whose room has no door, All sections is what shines @phone', async ({ page }) => {
  await enter(page);
  await expect(page.locator('.house-invite')).toHaveCount(0);
  await expect(page.locator('.house-topbar [data-invite]')).toHaveText('All sections');
});
