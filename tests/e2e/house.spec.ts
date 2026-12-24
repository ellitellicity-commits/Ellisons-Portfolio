// The 2D house (Step 3, #41) against the built site. ?view=house works before and after the
// house ships (HOUSE_SHIPPED), so these run either way.
import { expect, test, type Page, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Open the house and wait until the loading screen has blurred away. */
async function enter(page: Page, url = '/?view=house') {
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('data-view', 'house');
  await expect(page.locator('.house')).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
}

const objectButton = (page: Page, name: RegExp | string) => page.locator('.house-objects').getByRole('button', { name });
/** The desk is one object in the room (owner, 2026-12-23): to its close-up by the keyboard, and onto this part of it. */
/** What crosses the edge of the box it is in, its rounded corners included (words by their own lines, not their element). */
const sticksOut = (page: Page, boxes: string, things: string) =>
  page.evaluate(([boxes, things]) => [...document.querySelectorAll<HTMLElement>(boxes!)].flatMap((box) => {
    const r = box.getBoundingClientRect(), css = getComputedStyle(box), k = r.width / box.offsetWidth, W = box.offsetWidth, H = box.offsetHeight;
    const turned = css.transform !== 'none' ? 3 : 0; // (a tile pointed at leans 1.5 degrees: its upright box is that much larger)
    const round = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((c) => {
      const [a, b] = css.getPropertyValue(`border-${c.replace(/(?<=.)[A-Z]/, (m) => `-${m}`).toLowerCase()}-radius`).split(' ').map((v, i) => (v.endsWith('%') ? (parseFloat(v) / 100) * (i ? H : W) : parseFloat(v)));
      return [a!, b ?? a!] as const;
    });
    const inside = (px: number, py: number) => {
      const x = (px - r.left) / k, y = (py - r.top) / k;
      if (x < -0.5 || y < -0.5 || x > r.width / k + 0.5 || y > r.height / k + 0.5) return false;
      const left = x < W / 2, top = y < H / 2, [rx, ry] = round[top ? (left ? 0 : 1) : left ? 3 : 2]!;
      const dx = left ? rx - x : x - (W - rx), dy = top ? ry - y : y - (H - ry);
      return dx <= 0 || dy <= 0 || Math.hypot(dx / rx, dy / ry) <= 1 + turned / Math.min(rx, ry);
    };
    return [...box.querySelectorAll<HTMLElement>(things!)].filter((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = el.tagName === 'PICTURE' || el.classList.contains('sticker') ? [el.getBoundingClientRect()] : [...range.getClientRects()];
      return rects.some((q) => ![[q.left, q.top], [q.right, q.top], [q.left, q.bottom], [q.right, q.bottom]].every(([x, y]) => inside(x!, y!)));
    }).map((el) => `${box.textContent?.trim().slice(0, 30)}: ${el.className || el.tagName}`);
  }), [boxes, things]);

async function toDesk(page: Page, part: string) {
  await objectButton(page, /^Desk/).focus(); // (the welcome note lies over it at first)
  await page.keyboard.press('Enter');
  const el = page.locator(`.house-closeup-part[data-id="${part}"]`);
  await expect(page.locator('.house-closeup-part').first()).toBeFocused({ timeout: 30000 });
  await el.focus();
  return el;
}

/** The island of the loading screen, held on screen: the room's renders take their time. */
async function onTheIsland(page: Page) {
  await page.route('**/art/house2d/**', async (r) => {
    await new Promise((s) => setTimeout(s, 8000));
    await r.continue();
  });
  await page.goto('/?view=house');
  await expect(page.locator('#loading')).toBeVisible();
  await expect(page.locator('.loading-sign')).toBeVisible();
}

/** The sign's real text lies unpainted over the rendered Blender letters (owner, 2026-12-13, #65): in
 *  the panel's box, in the same two lines, and the panel stands on the right, beside the path,
 *  fully on screen. */
async function checkSign(page: Page) {
  const sign = page.locator('.loading-sign');
  await expect(sign).toHaveText("Ellison's House, 1.3KM Away");
  const m = await sign.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      left: r.left, right: r.right, top: r.top, bottom: r.bottom,
      color: getComputedStyle(el).color,
      overflowX: el.scrollWidth - el.clientWidth, overflowY: el.scrollHeight - el.clientHeight,
      lines: el.querySelectorAll('span').length,
      vw: innerWidth, vh: innerHeight,
    };
  });
  expect(m.lines).toBe(2);
  expect(m.color).toBe('rgba(0, 0, 0, 0)'); // the render shows the words; the page's copy is unpainted
  expect(m.overflowX).toBeLessThanOrEqual(0);
  expect(m.overflowY).toBeLessThanOrEqual(0);
  expect(m.left).toBeGreaterThan(m.vw / 2); // right of the path's centre line: beside it, not over it
  expect(m.right).toBeLessThanOrEqual(m.vw);
  expect(m.top).toBeGreaterThanOrEqual(0);
  expect(m.bottom).toBeLessThanOrEqual(m.vh);
}

/** Every toy out on the rug takes the click at the middle of what is seen of it (#84: the photo
 *  prints' margin covered the middle of the V.A.U.L.T. block). What is seen comes from the toys' own
 *  silhouettes, the pictures their hover outlines are drawn from, in the order the house stacks them. */
async function checkToyMiddles(page: Page) {
  await enter(page);
  await page.keyboard.press('Escape'); // the welcome note
  await objectButton(page, /^Toy box/).click();
  await expect(page.locator('.house-layer.is-toy')).toHaveCount(8);
  // at rest: the open lid has taken the shut one's place, and every toy's picture is in
  await page.waitForFunction(() => {
    const all = [...document.querySelectorAll<HTMLImageElement>('.house-art img.house-layer')];
    const box = document.querySelector<HTMLImageElement>('img[data-group="toybox"]');
    return Boolean(box?.src.includes('toybox__open-')) && all.every((i) => i.complete && i.naturalWidth > 0 && !i.classList.contains('is-pending'));
  });
  const took = await page.evaluate(async () => {
    const shown = await Promise.all(
      [...document.querySelectorAll<HTMLElement>('.house-layer.is-toy, img[data-group="toybox"]')].map(async (layer) => {
        const el = layer instanceof HTMLImageElement ? layer : layer.querySelector('img')!;
        const r = el.getBoundingClientRect();
        const cov = new Image();
        cov.src = el.src.replace(/-(\d+)\.webp/, '__cov-$1.webp');
        await cov.decode();
        const c = Object.assign(document.createElement('canvas'), { width: Math.round(r.width), height: Math.round(r.height) });
        const g = c.getContext('2d')!;
        g.drawImage(cov, 0, 0, c.width, c.height);
        const px = g.getImageData(0, 0, c.width, c.height).data;
        const covers = (x: number, y: number) => {
          const [X, Y] = [Math.round(x - r.left), Math.round(y - r.top)];
          return X >= 0 && Y >= 0 && X < c.width && Y < c.height && px[(Y * c.width + X) * 4 + 3]! > 127;
        };
        return { group: layer.dataset.group!, z: Number(layer.style.zIndex), r, covers };
      }),
    );
    return Object.fromEntries(
      shown.filter((t) => t.group !== 'toybox').map((t) => {
        let n = 0, sx = 0, sy = 0;
        for (let y = t.r.top; y < t.r.bottom; y += 2)
          for (let x = t.r.left; x < t.r.right; x += 2)
            if (t.covers(x, y) && !shown.some((u) => u.z > t.z && u.covers(x, y))) [n, sx, sy] = [n + 1, sx + x, sy + y];
        return [t.group, document.elementFromPoint(sx / n, sy / n)?.closest('button')?.textContent ?? 'nothing'];
      }),
    );
  });
  const names: Record<string, RegExp> = {
    block_golazo26: /^Golazo26 block/, block_vault: /^V\.A\.U\.L\.T\. block/, 'block_floodnet-jamaica': /^FloodNet Jamaica block/, block_pomodorocritter: /^PomodoroCritter block/,
    flask_paper: /^Paper flask/, flask_ra: /^Research Assistant flask/, controller: /^Controller/, photo_prints: /^Photo prints/,
  };
  for (const [group, name] of Object.entries(names)) expect.soft(took[group], group).toMatch(name);
}

/** The photos' flight between the rug and the gallery, watched frame by frame: where every flying card
 *  was, from its first frame to its last. */
async function watchFlight(page: Page) {
  await page.evaluate(() => {
    const seen: { n: number; at: [number, number][] }[] = [];
    (window as unknown as { __flight: typeof seen }).__flight = seen;
    const look = () => {
      const cards = [...document.querySelectorAll('.photo-flight > div')].map((c) => c.getBoundingClientRect());
      if (cards.length) seen.push({ n: cards.length, at: cards.map((r) => [r.left + r.width / 2, r.top + r.height / 2]) });
      requestAnimationFrame(look);
    };
    look();
  });
  const take = () => page.evaluate(() => (window as unknown as { __flight: { n: number; at: [number, number][] }[] }).__flight.splice(0));
  return take;
}

/** The photo that is up in the gallery, once it has landed there. */
const PHOTO_UP = '#photos .photos[data-stories] > .photo[data-now]:not([data-flying])';
/** How much of the story the pen has not reached yet (photo-stories.ts). */
const unwritten = (page: Page) => page.evaluate(() => [...(CSS.highlights.get('pf-unwritten') ?? [])].map(String).join('').length);

/** Click the prints: the top photo lifts off them into the gallery; Next: it goes back as the next one comes; close: it flies back down. */
async function checkPhotoFlight(page: Page) {
  await enter(page);
  await page.keyboard.press('Escape'); // the welcome note
  await objectButton(page, /^Toy box/).click();
  const shown = page.locator('.house-layer.is-toy[data-group="photo_prints"] img:not(.is-pending)');
  const settled = () => page.waitForFunction(() => !document.getAnimations().some((a) => ((a.effect as KeyframeEffect | null)?.target as HTMLElement | null)?.matches('.house-layer.is-toy')));
  await expect(shown).toHaveAttribute('src', /__stack-/); // out of the box as one stack
  await settled();
  await expect(shown).toHaveAttribute('src', /__rest-/); // fanned out on the rug
  const prints = objectButton(page, 'Photo prints · Photos');
  const r = (await prints.boundingBox())!;
  const near = ([x, y]: [number, number]) => x > r.x - 20 && x < r.x + r.width + 20 && y > r.y - 20 && y < r.y + r.height + 20;
  const flight = await watchFlight(page);
  await prints.click();
  const photo = page.locator(PHOTO_UP);
  await expect(photo).toBeVisible();
  await expect(page.locator('.photo-flight')).toHaveCount(0);
  await expect(shown).toHaveAttribute('src', /__stack-/);
  const up = await flight();
  expect(up.length).toBeGreaterThan(3);
  expect(up.every((f) => f.n === 1)).toBe(true);
  expect(up[0]!.at.every(near)).toBe(true);
  const top = (await photo.locator('img').boundingBox())!;
  expect(Math.hypot(up.at(-1)!.at[0]![0] - top.x - top.width / 2, up.at(-1)!.at[0]![1] - top.y - top.height / 2)).toBeLessThan(60);
  await page.getByRole('button', { name: 'Next photo' }).click();
  await expect(photo.locator('img')).toHaveAttribute('src', /thunderhacks-ii-2/);
  await expect(page.locator('.photo-flight')).toHaveCount(0);
  expect((await flight()).some((f) => f.n === 2)).toBe(true); // one on its way down while the next comes up
  await page.keyboard.press('Escape');
  await expect(page.locator('.house-panel')).toHaveCount(0);
  await expect(prints).toBeFocused();
  await expect(shown).toHaveAttribute('src', /__rest-/);
  await expect(page.locator('.photo-flight')).toHaveCount(0);
  const down = await flight();
  expect(down.length).toBeGreaterThan(3);
  expect(down.at(-1)!.at.every(near)).toBe(true);
}

test.describe('2D house', () => {
  test('the loading screen shows the sign, then blurs into the house and focuses the wall sign', async ({ page }) => {
    // Hold the room's renders back a moment, so the loading screen is on screen long enough to check.
    await page.route('**/art/house2d/**', async (r) => {
      await new Promise((s) => setTimeout(s, 1500));
      await r.continue();
    });
    await page.goto('/?view=house');
    await expect(page.locator('#loading')).toBeVisible();
    await expect(page.locator('.loading-sign')).toBeVisible();
    await expect(page.locator('.loading-sign')).toHaveText("Ellison's House, 1.3KM Away");
    await expect(page.locator('#loading-status')).toHaveAttribute('role', 'status');
    await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
    await expect(page.locator('#loading-status')).toHaveText('Loaded');
    await expect(page.locator('#house-title')).toBeFocused();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ellison Naz');
    // Nothing on the loading screen is interactive, and there is no plain view toggle (#40).
    await expect(page.locator('#loading a, #loading button')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Plain view' })).toHaveCount(0);
  });

  test('the loading screen shows again on a return visit, cached or not (owner, 2026-12-14)', async ({ page }) => {
    await page.goto('/?view=house');
    await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
    // what an older build left behind for a visitor whose files were cached: it no longer skips
    await page.evaluate(() => localStorage.setItem('pf:cached:house2d', 'any-build'));
    await page.route('**/art/house2d/**', async (r) => {
      await new Promise((s) => setTimeout(s, 1500));
      await r.continue();
    });
    await page.goto('/?view=house');
    await expect(page.locator('#loading')).toBeVisible();
    await expect(page.locator('.loading-sign')).toHaveText("Ellison's House, 1.3KM Away");
    await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
  });

  test('the welcome note flies in, goes back on the wall at a touch, and pops out again (#46)', async ({ page }) => {
    await enter(page);
    await expect(page.locator('h1#house-title')).toHaveText('Ellison Naz'); // on the sign, always
    const note = page.locator('.house-note-pop');
    await expect(note).toBeVisible();
    await expect(note).toContainText("Hi, I'm Ellison, and welcome to my cozy little home.");
    await page.keyboard.press('Escape'); // back on the wall
    await expect(note).toHaveCount(0);
    const onWall = objectButton(page, 'Welcome note · Read it');
    await expect(onWall).toHaveCount(1);
    await onWall.click(); // pops out again
    await expect(note).toBeVisible();
    await expect(note).toBeFocused();
    await expect(onWall).toHaveCount(0);
    await page.mouse.click(5, 400); // a touch elsewhere pins it back
    await expect(note).toHaveCount(0);
    await expect(onWall).toHaveCount(1);
  });

  test.describe('toys on the rug', () => {
    test.use({ reducedMotion: 'reduce' }); // they are simply there, at rest
    test('a click on the middle of a toy opens that toy, not its neighbour (#84)', async ({ page }) => {
      await checkToyMiddles(page);
    });
  });

  test('each flask and the Runonrise folder open their own card, alone (owner, 2026-12-12)', async ({ page }) => {
    await enter(page);
    await objectButton(page, /^Toy box/).click();
    await objectButton(page, /^Research Assistant flask/).click();
    const panel = page.locator('.house-panel'), talk = page.locator('.fl-popup');
    await expect(talk.locator('#research-assistant')).toBeVisible(); // (in its own popup: #100)
    await expect(talk.locator('#runonrise')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(talk).toHaveCount(0);
    await objectButton(page, /^Folder box/).click();
    await page.locator('.house-carousel-card[aria-current="true"]').click(); // Runonrise, the first folder
    await expect(panel.locator('#runonrise')).toBeVisible();
    await expect(panel.locator('#research-assistant')).toBeHidden();
  });

  test('the arrow keys still move after a click on empty space (owner, 2026-12-12)', async ({ page }) => {
    await enter(page);
    await objectButton(page, /^Folder box/).click();
    await expect(page.locator('.house-carousel-card[aria-current="true"]')).toBeFocused();
    await page.mouse.click(640, 780); // the blurred room under the carousel, nothing there
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.house-carousel-count')).toHaveText('2 / 11');
    await page.keyboard.press('Escape');
    await page.mouse.click(5, 400); // the room, off every object
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.house-objects button:focus')).toHaveCount(1);
  });

  test('the open toy box closes on a click, toys and all (#50)', async ({ page }) => {
    await enter(page);
    const box = objectButton(page, /^Toy box/).first();
    await box.focus();
    await page.keyboard.press('Enter');
    await expect(box).toHaveAttribute('aria-expanded', 'true');
    await expect(objectButton(page, 'Toy box · Close it')).toHaveCount(1);
    await expect(objectButton(page, /Nameplate/)).toHaveCount(0); // the plate is on the raised lid
    await page.keyboard.press('Enter');
    await expect(box).toHaveAttribute('aria-expanded', 'false', { timeout: 5000 });
    await expect(page.locator('.house-tidy')).toHaveCount(0);
    await expect(objectButton(page, /Nameplate/)).toHaveCount(1);
  });

  test('Show names labels every object at once (#50)', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'on phones it sits in Room settings');
    await enter(page);
    const toggle = page.getByRole('button', { name: 'Show names' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.locator('.house-label.is-name').count()).toBeGreaterThanOrEqual(7); // the room's objects; toys inside the shut box have none
    await toggle.click();
    await expect(page.locator('.house-label.is-name')).toHaveCount(0);
  });

  test('the bridge button is clipped to the bridge outline, not its whole box (#50)', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one artboard is enough');
    await enter(page);
    const bridge = objectButton(page, /^Toy bridge|LinkedIn/).first();
    const clip = await bridge.evaluate((el) => getComputedStyle(el).clipPath);
    expect(clip).toContain('polygon');
  });

  test('a project block comes up with its own page there at once; its intro plays once in a visit and any key ends it; every project is one click away (#50, #100)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    const box = objectButton(page, /^Toy box/).first();
    await box.focus();
    await page.keyboard.press('Enter');
    const block = objectButton(page, /^Golazo26 block/), popup = page.locator('.bl-popup'), sheet = popup.locator('.bl-page');
    await expect(block).toHaveCount(1, { timeout: 5000 });
    await block.focus();
    await page.keyboard.press('Enter');
    // nobody waits for the intro: the project's words and links are there while it plays
    await expect(popup).toHaveAttribute('data-playing', 'true');
    await expect(sheet.locator('#project-golazo26')).toContainText('Live World Cup 2026 Analytics Platform');
    await expect(sheet.getByRole('link', { name: /Demo/ })).toBeVisible();
    await expect(sheet.locator('.card')).toHaveCount(1);
    await expect(page.locator('.house-panel')).toHaveCount(0); // no panel at the side (#100)
    await expect(popup.locator('.bl-word')).toHaveAttribute('data-on', 'true');
    await expect(popup).not.toHaveAttribute('data-playing', 'true', { timeout: 6000 });
    expect(await popup.locator('.bl-prop').evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== '0').length)).toBe(0); // all has flown
    // on to the safe: any key ends its intro, and the door stays open
    await popup.getByRole('button', { name: 'V.A.U.L.T.' }).click();
    await expect(sheet.locator('#project-vault')).toBeVisible();
    await expect(popup).toHaveAttribute('data-playing', 'true');
    await page.waitForTimeout(300);
    await page.keyboard.press('Shift');
    await expect(popup).not.toHaveAttribute('data-playing', 'true', { timeout: 700 });
    await expect(popup.locator('.bl-frame[data-on][src*="door_3"]')).toHaveCount(1);
    // seen: it does not play again in this visit
    await popup.getByRole('button', { name: 'Golazo26' }).click();
    await expect(sheet.locator('#project-golazo26')).toBeVisible();
    await expect(popup).not.toHaveAttribute('data-playing', 'true');
    await expect(popup.locator('.bl-nav button')).toHaveText(['Golazo26', 'V.A.U.L.T.', 'FloodNet Jamaica', 'PomodoroCritter']);
    await popup.getByRole('button', { name: 'PomodoroCritter' }).click();
    await expect(sheet.locator('#project-pomodorocritter')).toBeVisible();
    await expect(popup.locator('[aria-current]')).toHaveText('PomodoroCritter');
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await expect(objectButton(page, /^PomodoroCritter block/)).toBeFocused();
    await expect(page.locator('#projects .card')).toHaveCount(4); // every card is home again
  });

  test('under reduced motion a block is simply there, nothing flies; its popup passes axe (#100)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await objectButton(page, /^Toy box/).click();
    await objectButton(page, /^FloodNet Jamaica block/).click();
    const popup = page.locator('.bl-popup');
    await expect(popup.locator('#project-floodnet')).toBeVisible();
    await expect(popup).not.toHaveAttribute('data-playing', 'true');
    expect(await popup.locator('.bl-prop').evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== '0').length)).toBe(0);
    const axe = await new AxeBuilder({ page }).include('.bl-popup').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  });

  test('the sails bring the Runonrise folder its mark once per visit; any key skips them; then its card opens (#80, #100)', async ({ page }) => {
    await enter(page);
    const card = page.locator('.house-carousel-card[aria-current="true"]'), sails = page.locator('.sails'), panel = page.locator('.house-panel');
    await objectButton(page, /^Folder box/).click();
    while (!(await card.textContent())!.includes('Runonrise')) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(500); // the carousel comes to rest
    // Pelari is seen only once it runs in, never while the sails are still to start (owner, 2026-12-23)
    await page.evaluate(() => {
      const w = window as unknown as { early: number };
      w.early = 0;
      const look = () => {
        const r = document.querySelector('.sails:not([data-on]) .rise');
        if (r && getComputedStyle(r).visibility !== 'hidden') w.early++;
        requestAnimationFrame(look);
      };
      look();
    });
    await card.click();
    await expect(sails).toHaveAttribute('data-on', 'true');
    // the supplied file sits exactly on the folder's own emblem
    const [mark, box] = [await sails.locator('.sails-file').boundingBox(), await card.locator(':scope > picture img').boundingBox()];
    expect(mark!.x + mark!.width / 2).toBeCloseTo(box!.x + box!.width * 0.5005, -1);
    expect(await page.evaluate(() => (window as unknown as { early: number }).early)).toBe(0);
    await expect(sails.locator('.rise')).toBeVisible(); // Runonrise's mascot runs in with them (owner, 2026-12-23)
    await page.keyboard.press('Escape'); // skips the sails, and only them
    await expect(sails).toHaveCount(0);
    await expect(panel.locator('.card-runonrise .title')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    const pelari = page.locator('.house-carousel').getByRole('button', { name: /^Pelari/ }); // it came with the sails, and stays
    await expect(pelari.locator('.rise.is-seated')).toHaveCount(1); // sitting on its edge (owner, 2026-12-23)
    await pelari.click();
    await expect(page.locator('.pelari-says')).toContainText(/Pelari|Runonrise|co-founder/);
    await expect(panel).toHaveCount(0); // (only Pelari was pressed)
    await card.click(); // the second time it simply opens
    await expect(panel.locator('.card-runonrise .title')).toBeVisible();
    await expect(sails).toHaveCount(0);
  });

  test('an intro over, "Play the intro again?" pops up and plays it again: a project block, the Runonrise folder (owner, 2026-12-23)', async ({ page }) => {
    test.slow();
    await enter(page);
    const again = page.getByRole('button', { name: 'Play the intro again?' }), block = page.locator('.bl-popup');
    await objectButton(page, /^Toy box/).first().click();
    await objectButton(page, /^Golazo26 block/).click({ timeout: 20000 });
    await expect(block).toHaveAttribute('data-playing', 'true');
    await expect(again).toHaveCount(0); // not while it plays
    await expect(again).toBeVisible({ timeout: 15000 });
    await expect(block).not.toHaveAttribute('data-playing', 'true');
    // each in a colour of its own (owner, 2026-12-23)
    const colour = () => again.evaluate((b) => getComputedStyle(b).backgroundColor), seen = new Set([await colour()]);
    await again.click();
    await expect(block).toHaveAttribute('data-playing', 'true');
    await expect(again).toHaveCount(0);
    await expect(block.locator('.bl-page')).toBeFocused(); // the button is gone: the focus is on the page, not lost
    // another block plays its own; back at the first, that is not played a third time by itself
    await block.getByRole('button', { name: 'V.A.U.L.T' }).click();
    await expect(again).toBeVisible({ timeout: 15000 });
    seen.add(await colour());
    await block.getByRole('button', { name: 'Golazo26' }).click();
    await expect(again).toBeVisible({ timeout: 2500 });
    await page.keyboard.press('Escape');
    // the folder: its button is there once the sails were
    await objectButton(page, /^Folder box/).first().click();
    const sails = page.locator('.sails');
    await expect(page.locator('.house-carousel-card.is-hero')).toBeVisible();
    await expect(again).toHaveCount(0);
    await page.locator('.house-carousel-card.is-hero').click();
    await expect(sails).toHaveAttribute('data-on', 'true');
    await page.keyboard.press('x');
    await expect(page.locator('.house-panel .card-runonrise .title')).toBeVisible();
    await page.keyboard.press('Escape');
    await again.click();
    await expect(sails).toHaveAttribute('data-on', 'true');
    await expect(sails).toHaveCount(0, { timeout: 8000 });
    await expect(page.locator('.house-panel')).toHaveCount(0); // back where it was asked for
    await expect(again).toBeVisible();
    seen.add(await colour());
    expect(seen.size).toBe(3);
    await page.keyboard.press('ArrowRight'); // the other folders have no intro
    await expect(again).toHaveCount(0);
  });

  test('the Runonrise folder shines and no other does, and with reduced motion its light keeps still (#122)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await objectButton(page, /^Folder box/).first().click();
    const hero = page.locator('.house-carousel-card.is-hero');
    await expect(hero).toHaveCount(1);
    await expect(hero).toContainText('Runonrise');
    await expect(page.locator('.house-carousel-gleam')).toHaveCount(1);
    const look = () => hero.evaluate((e) => [getComputedStyle(e, '::before').boxShadow !== 'none', getComputedStyle(e, '::before').animationName, getComputedStyle(e.querySelector('.house-carousel-gleam')!, '::before').animationName]);
    expect(await look()).toEqual([true, 'none', 'none']);
    await expect(page.getByRole('button', { name: 'Play the intro again?' })).toHaveCount(0); // no intro to play
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await look()).toEqual([true, 'pf-hero-light', 'pf-hero-gleam']);
  });

  test("PomodoroCritter's critter sleeps on its block, slips off when the timer rings, and gets back on (#100)", async ({ page }) => {
    test.slow();
    await enter(page);
    const open = async () => {
      if (!(await objectButton(page, /^PomodoroCritter block/).count())) await objectButton(page, /^Toy box/).first().click();
      await objectButton(page, /^PomodoroCritter block/).click({ timeout: 20000 });
    };
    await open();
    const critter = page.locator('.bl-popup .bl-critter'), pose = (p: RegExp) => expect(critter).toHaveAttribute('data-pose', p, { timeout: 15000 });
    await expect(page.locator('.bl-popup #project-pomodorocritter')).toBeVisible(); // its words are there from the start
    await pose(/^hang/);
    await pose(/^climb/);
    await pose(/^sleep$/);
    await page.keyboard.press('Escape');
    await expect(critter).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open();
    await pose(/^sleep$/);
    await page.waitForTimeout(2600); // (past the moment the timer would ring)
    await expect(critter).toHaveAttribute('data-pose', 'sleep');
  });

  test('under reduced motion the Runonrise folder opens with no sails (#80)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await objectButton(page, /^Folder box/).click();
    const card = page.locator('.house-carousel-card[aria-current="true"]');
    while (!(await card.textContent())!.includes('Runonrise')) await page.keyboard.press('ArrowLeft');
    await card.click();
    await expect(page.locator('.house-panel .card-runonrise .title')).toBeVisible();
    await expect(page.locator('.sails')).toHaveCount(0);
  });

  test('the light changes from lamplit to daylight with every picture of the room, and nothing is left behind (#80)', async ({ page }) => {
    await enter(page);
    await page.locator('.house-topbar').getByRole('button', { name: 'Daylight' }).click();
    await expect(page.locator('.house-topbar').getByRole('button', { name: 'Daylight' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).not.toHaveAttribute('data-light', /./);
    await expect(page.locator('.house-art .is-pending')).toHaveCount(0);
    const srcs = await page.locator('.house-art img').evaluateAll((all) => all.map((i) => (i as HTMLImageElement).currentSrc).filter((s) => /lamplit|daylight/.test(s)));
    expect(srcs.length).toBeGreaterThan(5);
    expect(srcs.filter((s) => s.includes('/lamplit/'))).toEqual([]);
  });

  test('the folder box opens the folder carousel over the blurred room; arrows move; Escape goes back step by step (#50)', async ({ page }) => {
    await enter(page);
    await expect(objectButton(page, /^Golazo26 folder/)).toHaveCount(0); // reached in the carousel, not the crowded room
    const box = objectButton(page, /^Folder box/);
    await box.focus();
    await page.keyboard.press('Enter');
    const carousel = page.locator('.house-carousel');
    await expect(carousel).toBeVisible();
    await expect(page.locator('.house-art')).toHaveClass(/is-blurred/);
    await expect(carousel.locator('.house-carousel-card')).toHaveCount(11); // (Portfolio-Forge hangs on the front door: #125)
    await expect(page.locator('.house-objects')).toBeHidden();
    const middle = carousel.locator('.house-carousel-card[aria-current="true"]');
    await expect(middle).toBeFocused();
    await expect(middle).toContainText('Runonrise');
    await page.keyboard.press('ArrowRight');
    await expect(carousel.locator('.house-carousel-count')).toHaveText('2 / 11');
    await carousel.getByRole('button', { name: 'Previous folder' }).click();
    await expect(carousel.locator('.house-carousel-count')).toHaveText('1 / 11');
    // walk to Golazo26 and open it
    for (let i = 0; i < 11; i++) {
      if (/Golazo26/.test((await middle.textContent()) ?? '')) break;
      await carousel.getByRole('button', { name: 'Next folder' }).click();
    }
    const box2 = middle;
    const size = await box2.boundingBox();
    expect(Math.min(size!.width, size!.height)).toBeGreaterThanOrEqual(44);
    await box2.click();
    const panel = page.locator('.house-panel');
    await expect(panel.locator('.folders > li:visible')).toHaveCount(1);
    await expect(panel.locator('.folders > li:visible .title')).toHaveText('Golazo26');
    await page.keyboard.press('Escape'); // the panel closes: back on the folder
    await expect(panel).toHaveCount(0);
    await expect(middle).toBeFocused();
    await page.keyboard.press('Escape'); // the carousel closes: back on the folder box
    await expect(carousel).toHaveCount(0);
    await expect(box).toBeFocused();
  });

  test('on the desk an opened paper slides out from under its clip, and back (#80)', async ({ page }) => {
    await enter(page);
    await toDesk(page, 'papers_interests');
    const closeup = page.locator('.house-closeup'), shown = closeup.locator('.house-closeup-frame[data-on]');
    const papers = closeup.getByRole('button', { name: /^Interests papers/ });
    await expect(papers).toBeFocused();
    await expect(shown).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.locator('.pp-popup')).toBeVisible();
    await expect(shown).toHaveAttribute('data-frame', 'papers_interests__slid_3');
    await page.keyboard.press('Escape');
    await expect(shown).toHaveCount(0);
    await expect(papers).toBeFocused();
  });

  test('the Interests papers come up: the list in front, a sheet for each interest behind it with the owner\'s words (#100)', async ({ page }) => {
    await enter(page);
    await toDesk(page, 'papers_interests');
    await page.locator('.house-closeup').getByRole('button', { name: /^Interests papers/ }).click();
    const popup = page.locator('.pp-popup'), top = popup.locator('.pp-sheet[data-state="top"]');
    await expect(page.locator('.house-panel')).toHaveCount(0); // no panel at the side
    await expect(top.getByRole('heading', { name: 'Interests' })).toBeVisible();
    await expect(top.getByRole('button')).toHaveText(['Soccer', 'Volleyball', 'HCI', 'UI/UX Engineering', 'Hanging out with friends']);
    // picked in the list: its own sheet, with the page's real words; the others cannot be reached meanwhile
    await top.getByRole('button', { name: 'HCI' }).click();
    await expect(top.getByRole('heading')).toHaveText('HCI');
    await expect(top.locator('.interest-note')).toContainText("I'll be honest: I'm still new here");
    await expect(popup.locator('.pp-sheet:not([inert])')).toHaveCount(1);
    await expect(popup.getByText('Page 4 of 6')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(top.getByRole('heading')).toHaveText('UI/UX Engineering');
    await popup.getByRole('button', { name: 'Turn the page' }).click();
    await expect(top.getByRole('heading')).toHaveText('Hanging out with friends');
    await popup.getByRole('button', { name: 'Back to the list' }).click();
    await expect(top.getByRole('button', { name: 'Hanging out with friends' })).toBeFocused(); // where the reader was
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    expect(await page.locator('#interests .interest .interest-name').allTextContents()).toEqual(['Soccer', 'Volleyball', 'HCI', 'UI/UX Engineering', 'Hanging out with friends']); // home again, in order
  });

  test('the Education papers show both schools at once; under reduced motion too, and both papers pass axe (#100)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    const popup = page.locator('.pp-popup'), passes = async () => {
      const axe = await new AxeBuilder({ page }).include('.pp-popup').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    };
    await toDesk(page, 'papers_education');
    await page.locator('.house-closeup').getByRole('button', { name: /^Education papers/ }).click();
    await expect(popup.locator('.card .title')).toHaveText(['York University Lassonde School of Engineering', 'Algoma University Brampton Campus']);
    for (const card of await popup.locator('.card').all()) await expect(card).toBeInViewport({ ratio: 1 });
    await passes();
    await popup.getByRole('button', { name: 'Put it back' }).click();
    await page.locator('.house-closeup').getByRole('button', { name: /^Interests papers/ }).click();
    await passes();
    await popup.getByRole('button', { name: 'Volleyball' }).click();
    await passes();
  });

  test('the laptop opens, its screen types real Java, its coursework is on it too, and it shuts again (#80, #100)', async ({ page }) => {
    await enter(page);
    await toDesk(page, 'desk_laptop');
    const closeup = page.locator('.house-closeup'), screen = page.locator('.lap-popup');
    await expect(closeup.locator('[data-id="desk_laptop"]')).toBeFocused();
    await expect(screen).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.locator('.house-panel')).toHaveCount(0); // no panel at the side (#100): the words are on the laptop itself
    const skills = screen.locator('#coursework').getByRole('listitem');
    await expect(skills).toHaveCount(8); // (the ticker's copies are for the eye alone)
    await expect(skills.first()).toHaveText('RISC-V Assembly'); // the names alone, no description (owner, 2026-12-23)
    // they glide by, round and round, until Pause is pressed
    const roll = screen.locator('.lap-roll'), at = () => roll.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m41);
    const one = await at();
    await expect.poll(at).toBeLessThan(one - 10);
    expect(await roll.evaluate((e) => e.scrollWidth / 3 * 2 >= e.parentElement!.clientWidth)).toBe(true); // never a gap
    const pause = screen.getByRole('button', { name: 'Pause' });
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(2, 2);
    const held = await at();
    await page.waitForTimeout(400);
    expect(await at()).toBe(held);
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'false');
    await expect(closeup.locator('[data-frame="desk_laptop__open"]')).toHaveAttribute('data-on', 'true');
    await expect(screen.locator('.lap-editor[aria-hidden="true"]')).toBeVisible();
    await expect(screen).toContainText('package pomodorocritter;');
    // it lies on the laptop's own display, all of it in the window, and is large enough to read
    const a = (await screen.boundingBox())!, [w, h] = [page.viewportSize()!.width, page.viewportSize()!.height];
    expect(a.width / a.height).toBeCloseTo(1.6, 1);
    expect(a.width).toBeGreaterThan(w * 0.5);
    expect(a.y).toBeGreaterThan(0);
    expect(a.y + a.height).toBeLessThan(h);
    const sizes = await screen.evaluate((el) => { const k = el.getBoundingClientRect().width / 960; return ['.lap-code pre', '.sticker', '.pg-scores', '.pg-play'].map((q) => parseFloat(getComputedStyle(el.querySelector(q)!).fontSize) * k); });
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
    await page.keyboard.press('Escape');
    await expect(screen).toHaveCount(0);
    await expect(closeup.locator('.house-closeup-frame[data-on]')).toHaveCount(0);
    await expect(closeup.locator('[data-id="desk_laptop"]')).toBeFocused();
  });

  test('the plant game on the laptop: a round by keyboard, a wrong guess, the best time, and Escape (#97)', async ({ page }) => {
    await enter(page);
    await toDesk(page, 'desk_laptop');
    await expect(page.locator('.house-closeup [data-id="desk_laptop"]')).toBeFocused();
    await page.keyboard.press('Enter');
    const game = page.getByRole('group', { name: 'Planty Foods' }), said = game.getByRole('status');
    const play = game.getByRole('button', { name: 'Play' });
    await play.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.lap-editor')).toBeHidden();
    await expect(game.getByRole('button', { name: 'Pour milk on it' })).toBeFocused();
    for (const b of await game.locator('.pg-grid button').all()) expect(Math.min((await b.boundingBox())!.width, (await b.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('ArrowRight');
    await expect(game.getByRole('button', { name: 'Play it a song' })).toBeFocused();
    // Escape ends the round, and only the round
    await page.keyboard.press('Escape');
    await expect(play).toBeFocused();
    await expect(page.locator('.lap-popup')).toBeVisible();
    // ...also after a click on the plant, which takes the focus off the buttons
    await page.keyboard.press('Enter');
    await game.locator('.pg-stage-area').click();
    await page.keyboard.press('Escape');
    await expect(play).toBeFocused();
    await page.keyboard.press('Enter');
    // both bars are there; a wrong thing lowers them, full bloom fills them
    const health = game.getByRole('meter', { name: 'Health' }), happy = game.getByRole('meter', { name: 'Happiness' });
    await expect(health).toHaveAttribute('aria-valuenow', '40');
    await expect(happy).toBeVisible();
    const face = game.locator('.pg-plant');
    const gives: Record<string, string> = { 'some milk': 'Pour milk on it', 'a song': 'Play it a song', 'a cup of coffee': 'Give it a cup of coffee', 'a bedtime story': 'Read it a bedtime story', sunglasses: 'Put sunglasses on it', 'a joke': 'Tell it a joke', 'a tiny scarf': 'Knit it a tiny scarf' };
    for (let i = 0; i < 5; i++) {
      await expect(said).toHaveText(/^It's in the mood for /);
      await expect(face).toHaveAttribute('data-face', /ask|ooh|blink/);
      await expect(game.locator('.pg-face[data-on]')).toHaveCount(1);
      const thing = (await said.textContent())!.replace("It's in the mood for ", '').split('. ')[0]!;
      if (i === 1) {
        await game.getByRole('button', { name: Object.entries(gives).find(([k]) => k !== thing)![1] }).press('Enter');
        await expect(said).toHaveText(`Yuck, not now! It wants ${thing}!`);
        await expect(face).toHaveAttribute('data-face', 'yuck');
        await expect(health).toHaveAttribute('aria-valuenow', '42'); // 40, 12 more for the first, 10 less for this
        await expect(game.locator('.pg-plant')).toHaveAttribute('data-stage', '1');
        await expect(said).toContainText(`It's in the mood for ${thing}. `);
      }
      await game.getByRole('button', { name: gives[thing]! }).press('Enter');
      await expect(game.locator('.pg-plant')).toHaveAttribute('data-stage', String(i + 1));
      await expect(face).toHaveAttribute('data-face', i < 4 ? 'happy' : /wow|happy/);
    }
    await expect(said).toHaveText(/^Full bloom in \d+\.\d seconds!$/);
    // full bloom stays until the visitor leaves it; then the cover plays again (owner, 2026-12-23)
    await expect(game.getByRole('button', { name: 'Play again' })).toBeFocused();
    await expect(game.locator('.pg-mood')).toContainText('Your best yet!');
    await page.waitForTimeout(1500);
    await expect(game).toHaveAttribute('data-playing', 'true');
    await expect(game.locator('.pg-pick:visible')).toHaveCount(0);
    await page.keyboard.press('ArrowRight');
    await expect(game.getByRole('button', { name: 'Leave game' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(play).toBeFocused();
    await expect(game.locator('.pg-demo')).toBeVisible();
    await expect(page.locator('.lap-editor')).toBeVisible();
    // the best times: a column of their own; the game is the same size as the code (owner, 2026-12-23)
    const scores = page.getByRole('region', { name: 'Best times' });
    await expect(scores.getByRole('listitem')).toHaveCount(1);
    await expect(scores.getByRole('listitem')).toHaveText(/\d+\.\d seconds$/);
    const [code, cover, column] = await Promise.all([page.locator('.lap-editor'), page.locator('.pg-cover'), scores].map(async (l) => (await l.boundingBox())!));
    expect(Math.abs(code!.width - cover!.width)).toBeLessThan(2);
    expect(Math.abs(code!.height - cover!.height)).toBeLessThan(2);
    expect(column!.x).toBeGreaterThanOrEqual(cover!.x + cover!.width);
    await page.keyboard.press('Escape');
    await expect(page.locator('.lap-popup')).toHaveCount(0);
  });

  test('on the laptop, nothing sticks out of its card or tile, large or small (owner, 2026-12-23) @phone', async ({ page }) => {
    const phone = page.viewportSize()!.width < 700;
    for (const [width, height] of phone ? [[390, 844], [320, 640]] : [[1440, 860], [1920, 1080], [1024, 700], [700, 900]]) {
      await page.setViewportSize({ width: width!, height: height! });
      await enter(page);
      await toDesk(page, 'desk_laptop');
      await page.keyboard.press('Enter');
      await expect(page.locator('#coursework .sticker').first()).toBeVisible();
      const strip = await page.locator('.lap-tape').evaluate((e) => { const r = e.getBoundingClientRect(); return [...e.querySelectorAll('.sticker')].filter((s) => s.getBoundingClientRect().top < r.top || s.getBoundingClientRect().bottom > r.bottom || s.scrollWidth > s.clientWidth).length; });
      expect(strip, `${width} x ${height}`).toBe(0);
      const [head, hold] = [(await page.locator('#coursework h3').evaluate((e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().right; })), (await page.locator('.lap-hold').boundingBox())!.x];
      expect(head, `${width} x ${height}`).toBeLessThan(hold);
      await page.locator('.pg-play').click();
      await expect(page.locator('.pg-pick')).toHaveCount(8);
      await page.locator('.pg-pick').nth(4).hover();
      await page.waitForTimeout(250);
      expect(await sticksOut(page, '.pg-pick', 'span, picture'), `${width} x ${height}`).toEqual([]);
    }
  });

  test('turning the screen keeps what is open: a round of the game, a half-written letter (2026-12-23)', async ({ page }) => {
    const lost: string[] = [];
    page.on('response', (r) => { if (r.status() === 404) lost.push(r.url()); });
    await page.setViewportSize({ width: 768, height: 1024 });
    await enter(page);
    await page.keyboard.press('Escape');
    const turn = async (width: number, height: number, artboard: string) => {
      await page.setViewportSize({ width, height });
      await expect(page.locator('.house')).toHaveAttribute('data-artboard', artboard);
    };
    await objectButton(page, /^Mailbox/).first().click();
    await page.getByRole('button', { name: 'Write a letter' }).click();
    await page.locator('#mb-name').fill('Half a letter');
    await turn(1024, 768, 'desktop');
    await expect(page.locator('#mb-name')).toBeVisible();
    await expect(page.locator('#mb-name')).toHaveValue('Half a letter');
    await page.keyboard.press('Escape');
    await expect(page.locator('#mb-name')).toBeHidden();
    await objectButton(page, /^Desk/).first().click();
    await page.locator('.house-closeup-part[data-id="desk_laptop"]').click();
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.locator('.pg-pick').first()).toBeVisible();
    await turn(768, 1024, 'phone');
    await expect(page.locator('.pg[data-playing] .pg-pick').first()).toBeVisible();
    expect(lost).toEqual([]);
  });

  test('the papers can be read in any window: no line over another, nothing cut at the side', async ({ page }) => {
    for (const [width, height] of [[320, 640], [844, 390], [1024, 600], [1440, 860]]) {
      await page.setViewportSize({ width: width!, height: height! });
      await enter(page);
      await toDesk(page, 'papers_education');
      await page.keyboard.press('Enter');
      const top = page.locator('.pp-sheet[data-state="top"]');
      await expect(top.locator('.pp-school')).toHaveCount(2);
      const found = await top.evaluate((sheet) => {
        const lines = [...sheet.querySelectorAll('h2, .title, .pp-entry p')].filter((e) => e.getClientRects().length).map((e) => [e.textContent, e.getBoundingClientRect()] as const);
        const over = lines.flatMap(([a, p], i) => lines.slice(i + 1).filter(([, q]) => p.top < q.bottom - 2 && q.top < p.bottom - 2 && p.left < q.right - 2 && q.left < p.right - 2).map(([b]) => `${a} / ${b}`));
        return { over, side: Math.max(0, sheet.scrollWidth - sheet.clientWidth), wide: sheet.clientWidth };
      });
      expect(found, `${width} x ${height}`).toMatchObject({ over: [], side: 0 });
      expect(found.wide).toBeGreaterThan(230);
    }
  });

  test('under reduced motion the laptop is simply open, its code already there (#80)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await toDesk(page, 'desk_laptop');
    await page.keyboard.press('Enter');
    await expect(page.locator('.lap-editor')).toHaveAttribute('data-typed', 'true');
    await expect(page.locator('.lap-popup')).toContainText('public void resetTo(int seconds)');
    // the skills stand still, all eight in view, with nothing to pause
    await expect(page.locator('.lap-hold')).toBeHidden();
    for (const s of await page.locator('#coursework').getByRole('listitem').all()) await expect(s).toBeInViewport({ ratio: 0.99 });
  });

  test('the trophy shelf cuts to its close-up; each trophy opens its own achievement (#50)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note covers the shelf until it goes back on the wall
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    const shelf = objectButton(page, /^Trophy shelf/);
    await shelf.click();
    const closeup = page.locator('.house-closeup');
    await expect(closeup).toBeVisible();
    await expect(closeup.locator('.house-closeup-part')).toHaveCount(4);
    // its moves (#80): the medal swings when it is pointed at, the trophy whose panel is open stands lifted,
    // and closing sets it back down
    const shown = closeup.locator('.house-closeup-frame[data-on]');
    await expect(closeup.locator('.house-closeup-frame')).toHaveCount(18);
    await expect(shown).toHaveCount(0);
    await closeup.getByRole('button', { name: /^Algoma University trophy/ }).hover();
    await expect(closeup.locator('.house-glint')).toHaveCount(1);
    await closeup.getByRole('button', { name: /^York University trophy/ }).click();
    await expect(page.locator('.tp-popup')).toBeVisible();
    await expect(shown).toHaveAttribute('data-frame', 'trophy_3_plaque__up_3');
    await page.keyboard.press('Escape');
    await expect(page.locator('.tp-popup')).toHaveCount(0);
    await expect(shown).toHaveCount(0);
    await expect(closeup.getByRole('button', { name: /^York University trophy/ })).toBeFocused();
  });

  for (const [width, height] of [[1280, 600], [360, 640]] as const)
    test(`every plaque shows all of its words at once at ${width} x ${height} (#100)`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await enter(page);
      await page.keyboard.press('Escape');
      await objectButton(page, /^Trophy shelf/).click();
      await page.locator('.house-closeup').getByRole('button', { name: /^ThunderHacks 2026 trophy/ }).click();
      const popup = page.locator('.tp-popup'), plaque = popup.locator('.tp-plaque');
      for (const name of ['York University', 'Algoma University', 'ThunderHacks II 2026']) {
        await popup.getByRole('button', { name, exact: true }).click();
        await expect.poll(() => plaque.evaluate((el) => el.scrollHeight - el.clientHeight), { message: name }).toBeLessThanOrEqual(1);
      }
    });

  test('a trophy comes up over its plaque, engraved and in the resume\'s own words; the other three are a click away (#100)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await objectButton(page, /^Trophy shelf/).click();
    const closeup = page.locator('.house-closeup'), popup = page.locator('.tp-popup'), plaque = popup.locator('.tp-plaque');
    await closeup.getByRole('button', { name: /^ThunderHacks 2026 trophy/ }).click();
    await expect(page.locator('.house-panel')).toHaveCount(0); // no panel at the side
    await expect(popup.locator('.tp-confetti')).not.toHaveCount(0); // for the first one in a visit
    await expect(plaque).toContainText('Struck gold.');
    await expect(plaque.getByText('ThunderHacks 2026: Gold Sponsor Challenge Winner (Project: RetainIQ).')).toBeInViewport({ ratio: 1 });
    await expect(popup.locator('.tp-nav button')).toHaveText(['ThunderHacks 2026', 'ThunderHacks II 2026', 'York University', 'Algoma University']);
    await popup.getByRole('button', { name: 'Algoma University' }).click();
    await expect(plaque).toBeFocused();
    await expect(plaque.locator('.card')).toHaveCount(1);
    await expect(plaque.getByText('Algoma University: Achievement Award for an 80%+ average across 30 credits (Fall/Winter 2025 to 2026).')).toBeVisible();
    const axe = await new AxeBuilder({ page }).include('.tp-popup').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await expect(closeup.getByRole('button', { name: /^Algoma University trophy/ })).toBeFocused(); // the one last seen
    expect(await page.locator('#achievements .label').allTextContents()).toEqual(['ThunderHacks 2026', 'ThunderHacks II 2026', 'York University', 'Algoma University']); // home again, in order
    await closeup.getByRole('button', { name: /^York University trophy/ }).click();
    await expect(popup.locator('.tp-confetti')).toHaveCount(0); // (once is enough)
  });

  test('under reduced motion a trophy only stands lifted while it is open (#80)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await objectButton(page, /^Trophy shelf/).click();
    const closeup = page.locator('.house-closeup');
    const medal = closeup.getByRole('button', { name: /^Algoma University trophy/ });
    await medal.hover();
    await expect(closeup.locator('.house-glint:visible')).toHaveCount(0);
    await medal.click();
    await expect(closeup.locator('.house-closeup-frame[data-on]')).toHaveAttribute('data-frame', 'trophy_4_medal__up_3');
    await page.keyboard.press('Escape');
    await expect(closeup.locator('.house-closeup-frame[data-on]')).toHaveCount(0);
  });

  test('the desk is one object: it cuts to its close-up, where the papers, the laptop and every sticker are big targets (#50)', async ({ page }) => {
    await enter(page);
    await expect(objectButton(page, /^PyTorch ·/)).toHaveCount(0); // reached in the close-up, not the crowded room
    for (const part of [/^Education papers/, /^Interests papers/, /^Laptop/]) await expect(objectButton(page, part)).toHaveCount(0);
    const desk = objectButton(page, /^Desk/);
    await desk.focus();
    await expect(page.locator('.house-outline')).toBeVisible(); // round the whole desk
    await page.keyboard.press('Enter');
    const closeup = page.locator('.house-closeup');
    await expect(closeup).toBeVisible();
    await expect(closeup.locator('.house-closeup-part')).toHaveCount(11); // two papers, the laptop, eight stickers
    await expect(closeup.locator('.house-closeup-part').first()).toBeFocused();
    const sizes = await closeup.locator('.house-closeup-part').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
    expect(Math.min(...sizes.map((r) => Math.min(r.width, r.height)))).toBeGreaterThanOrEqual(44);
    // every sticker can be tapped where it shows: nothing else sits on its centre
    for (const id of ['pytorch', 'cuda', 'recharts', 'pytorch-geometric', 'mysql', 'risc-v', 'gat', 'cs224w']) {
      const hit = await closeup.locator(`[data-id="sticker_${id}"]`).evaluate((el) => {
        const r = el.getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') === el;
      });
      expect(hit, `sticker_${id} takes the tap at its centre`).toBe(true);
    }
    await closeup.getByRole('button', { name: 'PyTorch · Coursework and extras' }).click();
    const panel = page.locator('.lap-popup');
    await expect(panel.locator('#skill-pytorch')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await page.keyboard.press('Escape'); // back in the room, on the desk
    await expect(closeup).toHaveCount(0);
    await expect(desk).toBeFocused();
    await desk.click();
    await closeup.getByRole('button', { name: 'Education papers · Education' }).click();
    await expect(page.locator('.pp-popup .card')).toHaveCount(2);
  });

  test('All sections brings up each object\'s own popup, with the toys still in the box (#100)', async ({ page }) => {
    await enter(page);
    for (const [section, popup] of [['Projects', '.bl-popup'], ['Hackathon Projects', '.pd-popup'], ['Achievements', '.tp-popup'], ['Education', '.pp-popup'], ['Interests', '.pp-popup']] as const) {
      await page.locator('.house-topbar').getByRole('button', { name: 'All sections' }).click();
      await page.locator('#house-index').getByRole('link', { name: section, exact: true }).click();
      await expect(page.locator(popup), section).toBeVisible();
      await expect(page.locator('.house-panel'), section).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(page.locator(popup), section).toHaveCount(0);
    }
  });

  test('choosing a toy section in All sections leaves the toy box shut (#50)', async ({ page }) => {
    await enter(page);
    await page.locator('.house-topbar').getByRole('button', { name: 'All sections' }).click();
    await page.locator('#house-index').getByRole('link', { name: 'Projects', exact: true }).click();
    await expect(page.locator('.bl-popup .bl-nav button')).toHaveCount(4); // all four are named at once
    await page.waitForTimeout(1500); // the lid would have started to open by now (the bug opened it a moment later)
    await expect(page.locator('.house-layer.is-toy')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(objectButton(page, /^Toy box/).first()).toHaveAttribute('aria-expanded', 'false');
    await expect(objectButton(page, /block · Projects/)).toHaveCount(0);
  });

  test('interests are boxes with their notes always shown; Interests and Education titles are centred (#50, #52)', async ({ page }) => {
    await page.goto('/?view=plain');
    await expect(page.locator('#interests .interest')).toHaveCount(5);
    await expect(page.locator('#interests > .headline')).toHaveCSS('text-align', 'center');
    await expect(page.locator('#education > .headline')).toHaveCSS('text-align', 'center');
    // no open/close marker: each note shows under its title, no click needed
    await expect(page.locator('#interests details, #interests summary')).toHaveCount(0);
    await expect(page.locator('#interests .interest-note:visible')).toHaveCount(5);
    await expect(page.locator('#interests .interest-note.is-placeholder')).toHaveCount(0);
    const title = page.locator('#interests .interest-name').first();
    await expect(title).toHaveText('Soccer');
    await expect(title).toHaveCSS('font-family', /Bagel Fat One/);
    await expect(title).toHaveCSS('text-shadow', 'none');
  });

  test('"Skip to all sections" is first; it opens the index, and Escape returns focus', async ({ page }) => {
    await enter(page);
    // focus lands on the wall sign after loading, so check page order directly: the skip link is
    // the first thing Tab reaches from the top
    const first = await page.evaluate(() => {
      const els = [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')];
      return els.find((e) => e.tabIndex >= 0 && e.getClientRects().length > 0)?.textContent?.trim();
    });
    expect(first).toBe('Skip to all sections');
    const skip = page.getByRole('link', { name: 'Skip to all sections' });
    await skip.focus();
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    const index = page.getByRole('dialog', { name: 'All sections' });
    await expect(index).toBeVisible();
    await expect(index.getByRole('link', { name: 'The Blueprint', exact: true })).toBeFocused(); // it says where all the others are (#125)
    await expect(index.getByRole('link')).toHaveCount(await page.locator('#main section[id]').count());
    await page.keyboard.press('Escape');
    await expect(index).toHaveCount(0);
  });

  test('the index is the brass nameplate, every section on it in sight at once, on a phone too (#100)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape');
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await page.locator('.house-topbar').getByRole('button', { name: 'All sections' }).click();
      const plate = page.locator('.house-panel.is-plate');
      await expect(plate).toHaveCSS('border-image-source', /plaque\.webp/);
      await expect(plate).toContainText('welcome to my cozy little home');
      for (const link of await plate.getByRole('link').all()) {
        await expect(link).toBeInViewport({ ratio: 1 });
        await expect.poll(async () => (await link.boundingBox())!.height).toBeGreaterThanOrEqual(44); // (once the plate has landed)
      }
      await expect(plate.locator('.house-panel-bar')).toHaveCSS('opacity', '1'); // (it comes in once the plate has landed)
      const axe = await new AxeBuilder({ page }).include('.is-plate').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
      await plate.getByRole('button', { name: 'Back to the room' }).click();
      await expect(plate).toHaveCount(0);
    }
  });

  test('All sections is always visible and opens a section with its real words, which go home again', async ({ page }) => {
    await enter(page);
    await page.locator('.house-topbar').getByRole('button', { name: 'All sections' }).click();
    await page.getByRole('dialog', { name: 'All sections' }).getByRole('link', { name: 'Achievements' }).click();
    const panel = page.getByRole('dialog', { name: 'Achievements' });
    await expect(panel).toBeVisible();
    await expect(panel.locator('li[id^="achievement-"]')).toHaveCount(1); // the real prerendered words, moved in
    await page.getByRole('button', { name: 'Put it back' }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.locator('#main #achievements li[id^="achievement-"]')).toHaveCount(4); // and back home
  });

  test('the toy box opens, the toys come out as buttons, a block opens Projects, Tidy up puts them away', async ({ page }) => {
    await enter(page);
    const box = objectButton(page, /^Toy box/);
    await expect(box).toHaveAttribute('aria-expanded', 'false');
    await expect(objectButton(page, /block · Projects$/)).toHaveCount(0);
    await box.click();
    await expect(box).toHaveAttribute('aria-expanded', 'true');
    const blocks = objectButton(page, /block · Projects$/);
    await expect(blocks).toHaveCount(4);
    await blocks.first().click();
    const panel = page.getByRole('dialog', { name: /^Golazo26 block/ });
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(blocks.first()).toBeFocused();
    await page.getByRole('button', { name: 'Tidy up' }).click();
    // one at a time, as a kid puts them back (owner, 2026-12-17): a pick-up every 400 ms
    const delays = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => ((a.effect as KeyframeEffect | null)?.target as HTMLElement | null)?.matches('.house-layer.is-toy'))
        .map((a) => (a.effect as KeyframeEffect).getTiming().delay as number)
        .sort((a, b) => a - b),
    );
    expect(delays.length).toBeGreaterThanOrEqual(4);
    delays.forEach((d, i) => expect(d).toBe(i * 400));
    await expect(objectButton(page, /block · Projects$/)).toHaveCount(0, { timeout: 8000 });
    await expect(box).toBeFocused();
  });

  test('a clicked block is held up while its popup is open, and set back down on close (#80)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /^Toy box/).click();
    const shown = (group: string) => page.locator(`.house-layer.is-toy[data-group="${group}"] img:not(.is-pending)`);
    for (const [group, name] of [['block_vault', /^V\.A\.U\.L\.T\. block/], ['block_floodnet-jamaica', /^FloodNet Jamaica block/]] as const) {
      const block = objectButton(page, name);
      await expect(shown(group)).toHaveAttribute('src', /__rest-/);
      await page.waitForFunction(() => !document.getAnimations().some((a) => ((a.effect as KeyframeEffect | null)?.target as HTMLElement | null)?.matches('.house-layer.is-toy')));
      const before = await block.boundingBox();
      await block.click();
      await expect(page.locator('.bl-popup')).toBeVisible();
      await expect(shown(group)).toHaveAttribute('src', new RegExp(`${group}__lifted-`));
      await page.keyboard.press('Escape');
      await expect(shown(group)).toHaveAttribute('src', new RegExp(`${group}__rest-`));
      await expect(block).toBeFocused();
      expect(await block.boundingBox()).toEqual(before); // its button is where it was
    }
    // grabbed while it still rocks from the hover, it follows the hand at once
    const r = (await objectButton(page, /^PomodoroCritter block/).boundingBox())!;
    const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
    await page.mouse.move(x, y);
    await page.waitForFunction(() => Boolean(document.querySelector('[data-group="block_pomodorocritter"]')?.getAnimations().length));
    await page.mouse.down();
    await page.mouse.move(x - 40, y, { steps: 3 });
    expect(await page.evaluate(() => document.querySelector('[data-group="block_pomodorocritter"]')!.getAnimations().length)).toBe(0);
    await page.mouse.up();
  });

  test('a flask blinks on hover, leans toward you on keyboard focus, and squashes on a click (#80)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /^Toy box/).click();
    const toy = page.locator('.house-layer.is-toy[data-group="flask_ra"]');
    const shown = toy.locator('img:not(.is-pending)');
    await expect(shown).toHaveAttribute('src', /flask_ra__rest-/);
    await page.waitForFunction(() => !document.getAnimations().some((a) => ((a.effect as KeyframeEffect | null)?.target as HTMLElement | null)?.matches('.house-layer.is-toy')));
    await toy.evaluate((el) => {
      const seen: string[] = ((window as unknown as { __seen: string[] }).__seen = []);
      new MutationObserver(() => {
        const s = /__([a-z]+)-/.exec(el.querySelector<HTMLImageElement>('img:not(.is-pending)')?.src ?? '')?.[1];
        if (s && seen.at(-1) !== s) seen.push(s);
      }).observe(el, { subtree: true, childList: true, attributes: true });
    });
    const seen = () => page.evaluate(() => (window as unknown as { __seen: string[] }).__seen.splice(0));
    const flask = objectButton(page, /^Research Assistant flask/);
    await flask.hover();
    await expect.poll(seen).toContain('blink');
    await expect(shown).toHaveAttribute('src', /flask_ra__rest-/);
    await page.mouse.move(5, 300);
    // by keyboard: along the list to it
    await objectButton(page, /^Toy box/).focus();
    for (let i = 0; i < 30 && !(await flask.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('ArrowRight');
    await expect(flask).toBeFocused();
    await expect(shown).toHaveAttribute('src', /flask_ra__lean-/);
    await page.keyboard.press('Enter');
    await expect(page.locator('.fl-popup')).toBeVisible();
    await expect(shown).toHaveAttribute('src', /flask_ra__rest-/);
    await page.keyboard.press('Escape');
    await expect(flask).toBeFocused();
    await expect(shown).toHaveAttribute('src', /flask_ra__lean-/);
  });

  test('the paper flask bubbles over and tells its story beside the real words; the other one wakes, talks and dozes off (#80, #100)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /^Toy box/).click();
    await objectButton(page, /^Paper flask/).click();
    const talk = page.locator('.fl-popup'), more = talk.locator('.mb-write'), line = talk.locator('.mb-line');
    // the entry's own words are there at once, whatever the flask is still saying
    await expect(talk.locator('.fl-page')).toContainText('GraphTCR-Mamba: Heterogeneous Graph Learning');
    await expect(talk.getByRole('link', { name: /Manuscript repo/ })).toBeVisible();
    await expect(more).toBeFocused();
    await expect(talk).toHaveAttribute('data-saying', 'true');
    await expect(talk).toHaveAttribute('data-face', /^happy/);
    await expect(talk.locator('.fl-bubble').first()).toBeAttached();
    // a click while it talks: the whole line; then the next one
    await more.click();
    await expect(talk).not.toHaveAttribute('data-saying', 'true');
    await expect(talk.locator('.mb-unsaid')).toHaveText('');
    await more.click();
    await expect(line).toContainText('Want to know my secret recipe?');
    await page.keyboard.press('Escape');
    await expect(talk).toHaveCount(0);
    await expect(page.locator('#research .card')).toHaveCount(1); // home again
    await expect(objectButton(page, /^Paper flask/)).toBeFocused();
    // ---- the sleepy one
    await objectButton(page, /^Research Assistant flask/).click();
    await expect(talk).toHaveAttribute('data-asleep', 'true');
    await expect(talk.locator('.fl-page')).toContainText('Diagnosed and resolved a data leakage bug');
    await expect(talk).toHaveAttribute('data-face', 'yawn');
    await expect(line).toContainText('Mmf. Five more minutes.');
    for (let i = 0; i < 12 && !(await more.textContent())?.includes('Wake'); i++) await more.click();
    await expect(talk).toHaveAttribute('data-saying', 'true');
    await more.click(); // the last line at once: then it dozes off
    await expect(talk).toHaveAttribute('data-asleep', 'true');
    await expect(talk.locator('.fl-z').first()).toBeAttached();
  });

  test('under reduced motion a flask says it all at once and stays still; its popup passes axe (#100)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await objectButton(page, /^Toy box/).click();
    await objectButton(page, /^Research Assistant flask/).click();
    const talk = page.locator('.fl-popup');
    await expect(talk.locator('.mb-unsaid')).toHaveText('');
    await expect(talk).not.toHaveAttribute('data-asleep', 'true');
    await expect(talk.locator('.fl-bubble, .fl-z')).toHaveCount(0);
    const axe = await new AxeBuilder({ page }).include('.fl-popup').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  });

  test('the controller lights up and its sticks follow the pointer; focus turns them once round; a click presses a button (#80)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /^Toy box/).click();
    const toy = page.locator('.house-layer.is-toy[data-group="controller"]');
    const shown = toy.locator('img:not(.is-pending)');
    await expect(shown).toHaveAttribute('src', /controller__rest-/);
    await page.waitForFunction(() => !document.getAnimations().some((a) => ((a.effect as KeyframeEffect | null)?.target as HTMLElement | null)?.matches('.house-layer.is-toy')));
    await toy.evaluate((el) => {
      const seen: string[] = ((window as unknown as { __seen: string[] }).__seen = []);
      new MutationObserver(() => {
        const s = /controller__([a-z]+(?:_\d)?)-/.exec(el.querySelector<HTMLImageElement>('img:not(.is-pending)')?.src ?? '')?.[1];
        if (s && seen.at(-1) !== s) seen.push(s);
      }).observe(el, { subtree: true, childList: true, attributes: true });
    });
    const seen = () => page.evaluate(() => (window as unknown as { __seen: string[] }).__seen.splice(0));
    const controller = objectButton(page, /^Controller/);
    await controller.hover();
    await expect(shown).toHaveAttribute('src', /controller__(lit|stick_\d)-/);
    // round it: to its right, then to its left
    const b = (await controller.boundingBox())!;
    const at = async (x: number) => page.mouse.move(b.x + b.width * x, b.y + b.height / 2);
    await at(0.75);
    await expect(shown).toHaveAttribute('src', /controller__stick_[017]-/);
    await at(0.25);
    await expect(shown).toHaveAttribute('src', /controller__stick_[345]-/);
    await page.mouse.move(5, 300);
    await expect(shown).toHaveAttribute('src', /controller__rest-/);
    await seen();
    // by keyboard: along the list to it
    await objectButton(page, /^Toy box/).focus();
    for (let i = 0; i < 30 && !(await controller.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('ArrowRight');
    await expect(controller).toBeFocused();
    const turned = new Set<string>();
    await expect.poll(async () => {
      for (const s of await seen()) if (s.startsWith('stick')) turned.add(s);
      return turned.size;
    }).toBeGreaterThanOrEqual(6);
    await expect(shown).toHaveAttribute('src', /controller__lit-/);
    await page.keyboard.press('Enter');
    await expect(page.locator('.pd-popup')).toBeVisible();
    await expect.poll(seen).toContain('pressed');
  });

  test('the photo prints shuffle on hover; their photos lift off into the gallery and fly back down onto the stack (#80, #94)', async ({ page }) => {
    await checkPhotoFlight(page);
    // hovered, the top two slide past each other once
    const states: string[] = [];
    await page.exposeFunction('sawPrints', (s: string) => void states.push(s));
    await page.evaluate(() => {
      const el = document.querySelector('.house-layer.is-toy[data-group="photo_prints"]')!;
      new MutationObserver(() => {
        const src = el.querySelector<HTMLImageElement>('img:not(.is-pending)')?.src ?? '';
        void (window as unknown as { sawPrints: (s: string) => void }).sawPrints(/__(\w+)-\d+\.webp/.exec(src)?.[1] ?? '');
      }).observe(el, { subtree: true, childList: true, attributes: true });
    });
    await page.mouse.move(5, 300);
    await objectButton(page, /^Toy box/).focus();
    await objectButton(page, 'Photo prints · Photos').hover();
    await expect.poll(() => states.includes('shuffle_2') && states.at(-1) === 'rest').toBe(true);
  });

  test('photos opened from All sections with the toys in the box simply appear, and so under reduced motion (#80)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    const flight = await watchFlight(page);
    const open = async () => {
      await page.getByRole('button', { name: 'All sections' }).first().click();
      await page.locator('.house-index').getByRole('link', { name: 'Photos' }).click();
      await expect(page.locator(PHOTO_UP)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.house-panel')).toHaveCount(0);
    };
    await open();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await objectButton(page, /^Toy box/).click();
    await objectButton(page, 'Photo prints · Photos').click();
    await expect(page.locator(PHOTO_UP)).toBeVisible();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    expect(await flight()).toEqual([]);
    await expect(page.locator('.house-layer.is-toy[data-group="photo_prints"] img')).toHaveAttribute('src', /__rest-/);
  });

  test('the controller opens a game menu: all five projects and the results at once, the keys go through them (#100)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /^Toy box/).click();
    await objectButton(page, /^Controller/).click();
    const popup = page.locator('.pd-popup'), row = (name: string) => popup.locator('.pd-menu').getByRole('button', { name, exact: true }), card = popup.locator('.pd-main .card');
    await expect(page.locator('.house-panel')).toHaveCount(0); // no panel at the side
    await expect(popup.locator('.pd-menu button')).toHaveText(['Ascent', 'Forest You Forgot', 'V.A.U.L.T.', 'RetainIQ', 'FloodNet Jamaica']);
    await expect(popup.getByText('Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table).').first()).toBeVisible();
    await expect(popup.getByText('Gold Sponsor Challenge Winner (Project: RetainIQ).').first()).toBeVisible();
    await expect(row('Ascent')).toBeFocused();
    await expect(card).toContainText('provably fair');
    const lean = popup.locator('.pd-body img[src*="/down."]');
    await page.keyboard.press('ArrowDown');
    await expect(lean).toHaveAttribute('data-on', 'true'); // the real stick leans too, and stands up again
    await expect(lean).not.toHaveAttribute('data-on', 'true');
    await expect(row('Forest You Forgot')).toBeFocused();
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('red squirrel');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp'); // round to the last one
    await expect(card).toContainText('Satellite-Based Flood Monitoring System');
    await row('RetainIQ').click();
    await expect(card).toContainText('Original deployment (sign-in only)');
    const axe = await new AxeBuilder({ page }).include('.pd-popup').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await expect(objectButton(page, /^Controller/)).toBeFocused();
    expect(await page.locator('#hackathons .event article h4').allTextContents()).toEqual(['Ascent', 'Forest You Forgot', 'V.A.U.L.T.', 'RetainIQ', 'FloodNet Jamaica']); // home again, in order
  });

  test('a link to another entry opens that one: from a hackathon to its project, from a project to its folder (#100)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /^Toy box/).click();
    await objectButton(page, /^Controller/).click();
    await page.locator('.pd-menu').getByRole('button', { name: 'V.A.U.L.T.', exact: true }).click();
    await page.locator('.pd-main').getByRole('link', { name: 'V.A.U.L.T.', exact: true }).click();
    await expect(page.locator('.pd-popup')).toHaveCount(0);
    await expect(page.locator('.bl-popup .bl-nav [aria-current]')).toHaveText('V.A.U.L.T.');
    await page.locator('.bl-nav').getByRole('button', { name: 'Golazo26' }).click();
    await page.locator('.bl-page').getByRole('link', { name: 'See its folder' }).click();
    await expect(page.locator('.bl-popup')).toHaveCount(0);
    await expect(page.locator('.house-panel #github [data-only]')).toContainText(/golazo/i);
  });

  test('a toy keeps its place and its shape in every frame, in both lights (#80)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /^Toy box/).click();
    await expect(page.locator('.house-layer.is-toy').first()).toBeAttached();
    await page.waitForFunction(() => !document.getAnimations().some((a) => ((a.effect as KeyframeEffect | null)?.target as HTMLElement | null)?.matches('.house-layer.is-toy')));
    const shown = page.locator('.house-layer.is-toy[data-group="controller"] img:not(.is-pending)');
    for (const mood of ['Lamplit', 'Daylight']) {
      await page.mouse.move(5, 300);
      await page.getByRole('button', { name: mood, exact: true }).first().click();
      await objectButton(page, /^Controller/).hover();
      // drawn in the proportions it was rendered in: the daylight frames are far wider than the one at rest.
      // Its name and its size are read at once: the light blinks, so the picture may be swapped in between
      await expect.poll(() => shown.evaluate((i: HTMLImageElement, m) => {
        if (!new RegExp(`${m}/.*controller__(lit|stick_\\d)-`).test(i.src)) return 'another frame';
        const off = (i.offsetWidth / i.offsetHeight) / (i.naturalWidth / i.naturalHeight);
        return Number.isNaN(off) ? 'swapped out' : Math.abs(off - 1) < 0.03 ? 'in proportion' : `squeezed: ${off.toFixed(2)}`;
      }, mood.toLowerCase()), mood).toBe('in proportion');
    }
  });

  test('a toy nudged where it lies stays out; carried over the box, it goes in (#85)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /^Toy box/).click();
    await expect(page.locator('.house-layer.is-toy').first()).toBeAttached(); // (the toys leave the box)
    const still = () => page.waitForFunction(() => !document.getAnimations().some((a) => ((a.effect as KeyframeEffect | null)?.target as HTMLElement | null)?.matches('.house-layer.is-toy')));
    await still();
    const block = objectButton(page, /^Golazo26 block/);
    const drag = async (dx: number, dy: number) => {
      const r = (await block.boundingBox())!;
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(50);
      await still();
    };
    for (const [dx, dy] of [[-60, 0], [0, 60], [25, 0], [0, -25]] as const) {
      await drag(dx, dy);
      await expect(block, `${dx}, ${dy}`).toHaveCount(1);
    }
    const [b, box] = [(await block.boundingBox())!, (await objectButton(page, /^Toy box/).boundingBox())!];
    await drag(box.x + box.width / 2 - b.x - b.width / 2, box.y + box.height * 0.7 - b.y - b.height / 2);
    await expect(block).toHaveCount(0);
  });

  test('the front door is shut and only a part of the room; the curtains are the 3D room\'s alone (#101)', async ({ page }) => {
    await enter(page);
    await expect(objectButton(page, /door|Curtains/)).toHaveCount(0);
    await expect(page.locator('img[src*="door__"]')).toHaveCount(0);
  });

  test('the photos: one at a time over the blurred room, each story writes itself in; the plain page is as it was on close (#94)', async ({ page }) => {
    const pencil: string[] = [];
    page.on('request', (q) => void (q.url().includes('pencil-writing') && pencil.push(q.url())));
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    const html = () => page.locator('#photos').evaluate((el) => el.outerHTML.replace(/ loading="\w+"/g, ''));
    const plain = await html();
    await objectButton(page, /Toy box/).click();
    await objectButton(page, 'Photo prints · Photos').click();
    const photo = page.locator(PHOTO_UP), count = page.locator('.photo-story-count');
    await expect(photo).toBeVisible();
    await expect.poll(() => pencil.length).toBe(1); // the pencil on the paper
    const total = await page.locator('#photos .photo').count();
    await expect(page.locator('#photos .photo:visible')).toHaveCount(1);
    await expect(count).toHaveText(`Photo 1 of ${total}`);
    expect(await page.locator('.house-art').evaluate((el) => getComputedStyle(el).filter)).toContain('blur');
    await expect(page.getByRole('button', { name: 'All sections' }).first()).toBeVisible();
    // the story writes itself in, and is there in full by itself
    const first = await unwritten(page);
    expect(first).toBeGreaterThan(20);
    await expect.poll(() => unwritten(page)).toBeLessThan(first);
    await expect.poll(() => unwritten(page), { timeout: 15000 }).toBe(0);
    // a click while it is writing only finishes the story; the next one on the photo turns to the next
    await page.getByRole('button', { name: 'Next photo' }).click();
    await expect(count).toHaveText(`Photo 2 of ${total}`);
    await expect.poll(() => unwritten(page)).toBeGreaterThan(20);
    await photo.locator('picture').click();
    expect(await unwritten(page)).toBe(0);
    await expect(count).toHaveText(`Photo 2 of ${total}`);
    await photo.locator('picture').click();
    await expect(count).toHaveText(`Photo 3 of ${total}`);
    for (const n of [2, 1, total]) {
      await page.keyboard.press('ArrowLeft'); // quick presses are never lost, and it goes round
      await expect(count).toHaveText(`Photo ${n} of ${total}`);
    }
    await expect(photo).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.photo-story-controls, .photo-flight')).toHaveCount(0);
    expect(await html()).toBe(plain);
  });

  test('the photos under reduced motion: no blur, no flight, no writing; and the gallery passes axe (#94)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const pencil: string[] = [];
    page.on('request', (q) => void (q.url().includes('pencil-writing') && pencil.push(q.url())));
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /Toy box/).click();
    await objectButton(page, 'Photo prints · Photos').click();
    await expect(page.locator(PHOTO_UP)).toBeVisible();
    expect(await unwritten(page)).toBe(0);
    expect(pencil).toEqual([]); // nothing is written, so there is nothing to hear
    expect(await page.locator('.house-art').evaluate((el) => getComputedStyle(el).filter)).not.toContain('blur');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });

  test('every object is a button at least 44 x 44 px, named by its hover label', async ({ page }) => {
    await enter(page);
    await objectButton(page, /^Toy box/).click();
    await expect(objectButton(page, /block · Projects$/)).toHaveCount(4); // the toys are out
    await expect(objectButton(page, /^Welcome note/)).toHaveCount(1); // the note is back on the wall
    const sizes = await page.locator('.house-object').evaluateAll((els) =>
      els.map((el) => ({ name: el.textContent ?? '', ...el.getBoundingClientRect().toJSON() })),
    );
    expect(sizes.length).toBeGreaterThan(10); // the folders and stickers are in their close-ups (their own tests check their size)
    for (const s of sizes) {
      expect(s.name.trim(), 'has a name').not.toBe('');
      expect(Math.round(s.width), `${s.name} width`).toBeGreaterThanOrEqual(44);
      expect(Math.round(s.height), `${s.name} height`).toBeGreaterThanOrEqual(44);
    }
  });

  test('no sound file is fetched before the first click inside the house; mute shows from the first frame', async ({ page }) => {
    const audio: string[] = [];
    page.on('request', (r) => {
      if (/\/audio\/|audio-.*\.js/.test(r.url())) audio.push(r.url());
    });
    await enter(page);
    await expect(page.locator('.house-topbar').getByRole('button', { name: /^Sound/ })).toBeVisible();
    await objectButton(page, /^Mailbox/).hover();
    await page.waitForTimeout(300);
    expect(audio).toEqual([]);
    await objectButton(page, /^Toy box/).click();
    await expect.poll(() => audio.some((u) => /sprite\.(webm|m4a)/.test(u))).toBe(true);
  });

  test('the mailbox talks, hands out the letter, and says so when something is missing or lost; sent, its flag goes up (#80, #100)', async ({ page }) => {
    let answer = 500;
    await page.route('**/api/mailbox', (r) => r.fulfill({ status: answer, contentType: 'application/json', body: '{}' }));
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    const mailbox = objectButton(page, /^Mailbox/), popup = page.locator('.mb-popup');
    await mailbox.focus();
    await page.keyboard.press('Enter');
    await expect(popup).toHaveAttribute('role', 'dialog');
    await expect(page.locator('.house-panel')).toHaveCount(0); // no panel at the side (#100)
    // it says hello, all of it readable at once by assistive technology, and offers the letter straight away
    const write = popup.getByRole('button', { name: 'Write a letter' });
    await expect(write).toBeFocused();
    await expect(write).toHaveAccessibleDescription(/^Hi! I'm Letty.*owner of this house\?$/);
    await expect(popup).toHaveAttribute('data-face', /talk_/); // its mouth moves
    await page.keyboard.press('Enter');
    await expect(popup).toHaveAttribute('data-body', 'taken');
    await expect(popup.locator('.mb-frame[data-frame="taken"]')).toHaveAttribute('data-on', 'true');
    await expect(popup.locator('#mb-name')).toBeFocused();
    // the real form, whole in the window
    const send = popup.getByRole('button', { name: 'Seal & send' });
    await expect(send).toBeInViewport({ ratio: 1 });
    // empty: Letty points at each box in its own words, never the browser's bubble (owner, 2026-12-23), and nothing is sent
    let posts = 0;
    page.on('request', (q) => void (q.url().endsWith('/api/mailbox') && posts++));
    await popup.locator('#mb-name').fill('   ');
    await send.click();
    await expect(popup).toHaveAttribute('data-face', /worried/);
    const box = (id: string) => popup.locator(`#mb-${id}`), told = popup.locator('.field-error:visible');
    await expect(told).toHaveCount(3);
    await expect(box('name')).toBeFocused();
    await expect(box('name')).toHaveAccessibleDescription(/^Error: Knock knock! Who is this letter from\?/);
    expect(await page.evaluate(() => (document.getElementById('mailbox-form') as HTMLFormElement).noValidate)).toBe(true);
    await box('name').fill('Ada');
    await expect(told).toHaveCount(2); // put right: its note goes
    await box('email').fill('ada@example');
    await box('message').fill('Hi');
    await send.click();
    await expect(told).toHaveCount(1);
    await expect(box('email')).toBeFocused();
    await expect(box('email')).toHaveAccessibleDescription('Error: Whoops! Check this email address.');
    await expect(popup.locator('#mb-said')).toHaveText(/^So close!/);
    expect(posts).toBe(0);
    await popup.locator('#mb-email').fill('ada@example.com');
    await expect(told).toHaveCount(0);
    await popup.locator('#mb-message').fill('Hello from the porch.');
    await expect(popup).toHaveAttribute('data-mood', 'look');
    await send.click();
    await expect(popup.locator('#mailbox-error')).toBeVisible();
    await expect(popup).toHaveAttribute('data-mood', 'worried');
    await expect(popup.locator('#mb-message')).toHaveValue('Hello from the porch.'); // nothing is lost
    // ...not even by leaving and coming back, which goes straight to the letter
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await expect(mailbox).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(popup.locator('#mb-message')).toHaveValue('Hello from the porch.');
    await expect(popup).toHaveAttribute('data-body', 'taken');
    answer = 200;
    await send.click();
    await expect(popup).toHaveAttribute('data-body', 'sent');
    await expect(popup).toHaveAttribute('data-face', /happy/);
    await expect(popup.locator('#mb-said')).toHaveText('Your letter is in the mailbox. Ellison will reply by email.');
    await expect(popup.getByRole('button', { name: 'Back to the room' })).toBeFocused();
    await expect(popup.locator('#mb-name')).toBeHidden();
    await page.keyboard.press('Enter');
    await expect(popup).toHaveCount(0);
    await expect(page.locator('.house-stage img[data-group="mailbox"]').first()).toHaveAttribute('src', /mailbox__flag_up-/);
  });

  test('under reduced motion the mailbox says it all at once; the open letter passes axe (#80, #100)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await page.keyboard.press('Escape');
    await objectButton(page, /^Mailbox/).click();
    const popup = page.locator('.mb-popup');
    await expect(popup.locator('.mb-unsaid')).toHaveText('');
    await expect(popup).toHaveAttribute('data-face', 'rest');
    await popup.getByRole('button', { name: 'Write a letter' }).click();
    await expect(popup).toHaveAttribute('data-body', 'taken');
    await expect(popup.locator('#mb-name')).toBeFocused();
    const axe = await new AxeBuilder({ page }).include('.mb-popup').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  });

  test('the bridge runs the engine one lap while "Ride over to LinkedIn?" asks; Cancel lets it finish and park (#76)', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    const engine = page.locator('.house-stage img[data-group="engine"]');
    await expect(engine).toHaveAttribute('src', /engine__parked-/);
    await objectButton(page, /^Toy bridge|LinkedIn/).first().click();
    const dialog = page.locator('#leave-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('#leave-dest')).toHaveText('Ride over to LinkedIn?');
    await expect(engine).toHaveAttribute('src', /engine__path_\d\d-/);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    // 23 frames of 170 ms, then parked again (inside the tunnel the engine is simply not drawn)
    await expect(page.locator('.house-stage img[data-group="engine"]')).toHaveAttribute('src', /engine__parked-/, { timeout: 8000 });
  });

  test('reduced motion: the bridge asks without running the lap (#76)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /^Toy bridge|LinkedIn/).first().click();
    await expect(page.locator('#leave-dialog')).toBeVisible();
    await page.waitForTimeout(600);
    await expect(page.locator('.house-stage img[data-group="engine"]')).toHaveAttribute('src', /engine__parked-/);
  });

  test('reduced motion: the toys are simply there when the box opens', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await objectButton(page, /^Toy box/).click();
    await expect(objectButton(page, /block · Projects$/)).toHaveCount(4);
    const animating = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    expect(animating).toBe(0);
  });

  test('a failed render shows the failure card, Try again, and the plain HTML underneath', async ({ page }) => {
    await page.route(/\/art\/house2d\//, (r) => r.abort());
    await page.goto('/?view=house');
    const card = page.getByRole('alert');
    await expect(card).toContainText("The house didn't load. Here is everything as plain text.", { timeout: 20000 });
    await expect(card.getByRole('button', { name: 'Try again' })).toBeFocused();
    await expect(page.locator('html')).toHaveAttribute('data-view', 'plain');
    await expect(page.locator('#projects')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('pf:view'))).not.toBe('plain'); // Try again retries the house
  });

  test('on the island, the sign stands beside the path and petals fall from the trees (#65)', async ({ page }) => {
    await onTheIsland(page);
    await checkSign(page);
    const petals = page.locator('.petal');
    expect(await petals.count()).toBeGreaterThan(10);
    const at = () => page.locator('.pt-1').evaluate((el) => getComputedStyle(el).transform);
    const first = await at();
    await page.waitForTimeout(700);
    expect(await at()).not.toBe(first); // falling, not floating still
  });

  test('reduced motion: no petals fall on the island', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await onTheIsland(page);
    await expect(page.locator('.petal').first()).toBeHidden();
  });

  test('the house has no serious or critical axe violations', async ({ page }) => {
    await enter(page);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
  });
});

test.describe('2D house on phones @phone', () => {
  for (const [w, h] of [[360, 800], [390, 844]] as const) {
    test(`at ${w} x ${h}, the sign stands beside the path, its text inside the board (#65) @phone`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await onTheIsland(page);
      await checkSign(page);
      await expect(page.locator('.pt-12')).toBeAttached();
      expect(await page.locator('.petal:visible').count()).toBe(12);
    });
  }

  test.describe('toys on the rug', () => {
    test.use({ reducedMotion: 'reduce' });
    test('a tap on the middle of a toy opens that toy, not its neighbour (#84) @phone', async ({ page }) => {
      await checkToyMiddles(page);
    });
  });

  test('the photos fit the smallest phone: the controls on one row, the whole story in reach (#94) @phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note
    await objectButton(page, /Toy box/).click();
    await objectButton(page, 'Photo prints · Photos').click();
    await page.getByRole('button', { name: 'Previous photo' }).click(); // the tallest one
    const photo = page.locator(PHOTO_UP);
    await expect(photo).toBeVisible();
    for (const name of ['Previous photo', 'Next photo']) {
      const b = (await page.getByRole('button', { name }).boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(360);
      expect(b.height).toBeGreaterThanOrEqual(44);
    }
    await page.locator('.house-panel').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const [cap, bar] = [(await photo.locator('.caption').boundingBox())!, (await page.locator('.photo-story-controls').boundingBox())!];
    expect(cap.y + cap.height).toBeLessThanOrEqual(bar.y);
  });

  test('on a phone the mailbox stays in sight over its letter (#80, #100) @phone', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape');
    await objectButton(page, /^Mailbox/).click();
    const popup = page.locator('.mb-popup'), write = popup.getByRole('button', { name: 'Write a letter' });
    await expect(write).toBeInViewport({ ratio: 1 });
    await write.click();
    await expect(popup).toHaveAttribute('data-body', 'taken');
    await expect(popup.locator('#mb-name')).toBeInViewport({ ratio: 1 });
    // its face is above the bubble and the letter, never under them
    expect(await popup.evaluate((el) => { el.scrollLeft = 50; return el.scrollLeft; })).toBe(0); // focusing a box never moves the view aside
    const face = (await popup.locator('.mb-frame[data-frame="talk_1"]').boundingBox())!, side = (await popup.locator('.mb-side').boundingBox())!;
    expect(face.y + face.height).toBeLessThan(side.y);
    await popup.getByRole('button', { name: 'Seal & send' }).scrollIntoViewIfNeeded();
    await expect(popup.getByRole('button', { name: 'Seal & send' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('on a phone held upright the desk faces the visitor: the papers side by side, the laptop under them (owner, 2026-12-23) @phone', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape');
    await objectButton(page, /^Desk/).first().click();
    const at = async (id: string) => (await page.locator(`.house-closeup-part[data-id="${id}"]`).boundingBox())!;
    const [edu, fun, laptop] = [await at('papers_education'), await at('papers_interests'), await at('desk_laptop')];
    expect(fun.x).toBeGreaterThanOrEqual(edu.x + edu.width - 4);
    expect(Math.abs(fun.y - edu.y)).toBeLessThan(20);
    for (const sheet of [edu, fun]) expect(sheet.height).toBeGreaterThan(sheet.width * 1.2); // upright, not on its side
    expect(laptop.y).toBeGreaterThan(edu.y + edu.height);
    expect(laptop.width).toBeGreaterThan(laptop.height);
    // the room is wider than the screen, and nothing can slide it aside (GitHub's machine did, by 29 px)
    expect(await page.locator('.house').evaluate((e) => { e.scrollLeft = 50; e.scrollTop = 50; return [e.scrollLeft, e.scrollTop]; })).toEqual([0, 0]);
    const { width } = page.viewportSize()!;
    for (const b of [edu, fun, laptop]) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
    }
  });

  test('on a phone the laptop\'s popup fills the screen: the typing, the coursework, the game (#80, #100) @phone', async ({ page }) => {
    await enter(page);
    await page.keyboard.press('Escape'); // the welcome note goes back on the wall
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await objectButton(page, /^Desk/).tap();
    const laptop = page.locator('.house-closeup [data-id="desk_laptop"]');
    await laptop.focus();
    await page.keyboard.press('Enter');
    const screen = page.locator('.lap-popup');
    await expect(screen).toContainText('package');
    await expect(page.locator('.house-panel')).toHaveCount(0);
    await expect(screen.locator('.lap-editor')).toBeInViewport({ ratio: 0.9 });
    await expect(screen.locator('#coursework .sticker').first()).toBeInViewport();
    // the plant game (#97): a whole round fits the screen, its buttons large enough to tap
    await screen.getByRole('button', { name: 'Play' }).click();
    await expect(screen.locator('.pg-grid button')).toHaveCount(8);
    for (const b of await screen.locator('.pg-grid button').all()) expect(Math.min((await b.boundingBox())!.width, (await b.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
    await expect(screen.locator('.pg')).toBeInViewport({ ratio: 0.99 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // the sound button stays in reach, beside the way back, never over it
    const mute = page.getByRole('button', { name: 'Sound on' }), back = screen.getByRole('button', { name: 'Back to the room' });
    await mute.click();
    await expect(page.getByRole('button', { name: 'Sound off' })).toBeInViewport({ ratio: 1 });
    expect((await back.boundingBox())!.x + (await back.boundingBox())!.width).toBeLessThanOrEqual((await page.getByRole('button', { name: 'Sound off' }).boundingBox())!.x);
    await screen.getByRole('button', { name: 'Leave game' }).click();
    await expect(screen.getByRole('button', { name: 'Play' })).toBeFocused();
    await expect(screen.getByRole('button', { name: 'Play' })).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(screen).toHaveCount(0);
  });

  test('the photos lift off the prints into the gallery, and fly back (#80, #94) @phone', async ({ page }) => {
    await checkPhotoFlight(page);
  });

  test('lands in the phone artboard and never requests 3D files @phone', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await enter(page, '/?view=3d');
    await expect(page.locator('.house')).toHaveAttribute('data-artboard', 'phone');
    expect(requests.filter((u) => /room3d|\.glb|\.ktx2|three|rapier|detect-gpu/i.test(u))).toEqual([]);
    expect(requests.filter((u) => /\/art\/house2d\/[^/]+\/desktop\//.test(u))).toEqual([]);
    expect(requests.filter((u) => /\/art\/loading\/desktop\//.test(u))).toEqual([]);
  });
});

// The 3D room (Step 5, #80): offered on preview builds while it is built, loaded only on the click.
/** The 3D room drawn a few pixels wide from here on. Where it is drawn in software (GitHub's machine) a full picture takes
 *  over a second, and the room moves on by at most 100 ms with each. Only what happens is checked, never how it looks. */
const drawSmall = (page: Page) =>
  page.evaluate(() => {
    const r = (window as unknown as { __room3d: { gl: { setPixelRatio(n: number): void }; full: { current: [number, number] } } }).__room3d;
    r.gl.setPixelRatio(0.1);
    r.full.current = [96, 60];
  });

/** What it fades in with is over: a colour is only itself at full strength. */
const settled = (el: Locator) => expect.poll(() => el.evaluate((n) => n.getAnimations({ subtree: true }).filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0);

test.describe('3D room (preview builds)', () => {
  test('"See it in 3D" loads the room over the house, and "Flat house" goes back', async ({ page }) => {
    test.setTimeout(240000); // headless Chrome draws WebGL in software: slow, but real
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await enter(page);
    const see = page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' });
    await expect(see).toBeVisible();
    expect(requests.filter((u) => /room3d|\.glb|\.ktx2|rapier/i.test(u))).toEqual([]);
    await see.click();
    await expect(page.locator('.room3d-layer canvas')).toBeAttached();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await drawSmall(page);
    // the house's own DOM stays on top: every object button, and the <h1> for screen readers (the
    // name the eye sees is the room's own lettering on the sign)
    await expect(page.locator('#house-title')).toHaveText('Ellison Naz');
    await expect(objectButton(page, /toy box/i).first()).toBeAttached();
    await page.locator('.house-topbar').getByRole('button', { name: 'Flat house' }).click();
    await expect(page.locator('.room3d-layer')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-room3d', /.*/);
  });

  test('in 3D the camera goes to the trophy shelf itself; each trophy opens there, and Escape steps back (#80)', async ({ page }) => {
    test.setTimeout(240000);
    await enter(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await drawSmall(page);
    const shelf = objectButton(page, /^Trophy shelf/);
    await shelf.focus();
    await page.keyboard.press('Enter');
    // (drawn in software on CI, under one frame a second: every step of the room takes its time)
    const slow = { timeout: 30000 };
    const closeup = page.locator('.house-closeup.is-live');
    await expect(closeup.locator('.house-closeup-part')).toHaveCount(4, slow);
    await expect(closeup.locator('.house-closeup-art, .house-closeup-frame')).toHaveCount(0); // the real ones, no picture over them
    const york = closeup.getByRole('button', { name: /^York University trophy/ });
    await york.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.tp-popup')).toContainText('Merit-based transfer scholarship', slow);
    await expect(page.locator('.tp-popup .tp-body')).toHaveCount(0); // the real one, not its picture
    await page.keyboard.press('Escape');
    await expect(page.locator('.tp-popup')).toHaveCount(0, slow);
    await expect(york).toBeFocused(slow);
    await page.keyboard.press('Escape');
    await expect(closeup).toHaveCount(0, slow);
    await expect(shelf).toBeFocused(slow);
  });

  test('in 3D the camera goes face to face with the mailbox, and the real one hands out the letter (#80, #100)', async ({ page }) => {
    test.setTimeout(240000);
    await enter(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await drawSmall(page);
    const slow = { timeout: 60000 }, popup = page.locator('.mb-popup.is-live');
    await objectButton(page, /^Mailbox/).focus();
    await page.keyboard.press('Enter');
    await expect(popup.locator('.mb-frame')).toHaveCount(0); // the real one, no picture over it
    const shown = (name: string) => page.evaluate((n) => {
      const w = window as unknown as { __room3d: { scene: { getObjectByName(n: string): { children: { name: string; visible: boolean; position: { z: number } }[] } } } };
      return w.__room3d.scene.getObjectByName('mailbox').children.filter((c) => c.name === n).some((c) => c.visible);
    }, name);
    await expect.poll(() => shown('mailbox__brow_l'), slow).toBe(true);
    await popup.getByRole('button', { name: 'Write a letter' }).click(slow);
    await expect(popup.locator('#mb-name')).toBeFocused(slow);
    await expect.poll(() => shown('mailbox__letter'), slow).toBe(false); // it is in the visitor's hands
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0, slow);
    await expect.poll(() => shown('mailbox__letter'), slow).toBe(true);
    await expect.poll(() => shown('mailbox__brow_l'), slow).toBe(false);
  });

  test('in 3D a folder comes out of the box and opens: its directories, and its README on the coloured sheet (#80, #100)', async ({ page }) => {
    test.setTimeout(240000);
    await enter(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await drawSmall(page);
    const slow = { timeout: 60000 }, popup = page.locator('.fold-popup'), folder = page.locator('.house-closeup-part[data-id="folder_02"]');
    await objectButton(page, /^Folder box/).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.house-carousel')).toHaveCount(0); // the real folders, not the flat house's carousel
    await expect(page.locator('.house-closeup-part').first()).toBeFocused(slow);
    // they float over it in level rows (owner, 2026-12-23: no staircase), each with its name; the last one, too, has left the box
    const far = () => page.evaluate(() => {
      const w = window as unknown as { __room3d: { scene: { getObjectByName(n: string): { children: { name: string; visible: boolean; position: { x: number; y: number; z: number } }[] } } } };
      return w.__room3d.scene.getObjectByName('folder_box').children.filter((c) => c.name === 'folder_11' && c.visible).map((c) => Math.hypot(c.position.x, c.position.y, c.position.z))[0] ?? 0;
    });
    await expect.poll(far, slow).toBeGreaterThan(0.5);
    const tops = await page.locator('.house-closeup-part').evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().top)));
    expect(tops).toHaveLength(11);
    expect(new Set(tops).size).toBeLessThanOrEqual(4);
    await expect(folder.locator('.house-closeup-name')).toBeVisible();
    await folder.focus();
    await page.keyboard.press('Enter');
    await expect(popup).toHaveAttribute('data-lit', 'true', slow);
    await expect(popup.locator('.folder > .title')).toHaveText('Golazo26');
    await expect(page.locator('.house-panel')).toHaveCount(0);
    const [files, readme] = [await popup.locator('.folder').boundingBox(), await popup.locator('.readme-sheet').boundingBox()];
    expect(readme!.x).toBeGreaterThan(files!.x + files!.width); // side by side, on the folder's two sheets
    await popup.locator('.dir > summary', { hasText: 'assets/' }).first().click();
    await expect(popup.getByText('GOLAZO26_Banner.png')).toBeVisible();
    await settled(popup);
    const axe = await new AxeBuilder({ page }).include('.fold-popup').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations).toEqual([]);
    await popup.getByRole('button', { name: 'Put it back' }).click();
    await expect(popup).toHaveCount(0);
    await expect(folder).toBeFocused(slow);
    await expect(page.locator('#github .folder', { has: page.locator('.title', { hasText: 'Golazo26' }) })).toHaveCount(1); // the real entry is home again
    // the Runonrise folder: the sails bring its mark, then it opens on its own two sheets
    const hero = page.locator('.house-closeup-part[data-id="folder_00_runonrise"]');
    // (the landing lasts a moment, so it is noted as it happens: a slow machine looks too seldom to see it)
    await page.evaluate(() => {
      const w = window as unknown as { __landed?: boolean };
      new MutationObserver(() => { if (document.querySelector('.sails[data-landed="true"]')) w.__landed = true; }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-landed'] });
    });
    await hero.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { __landed?: boolean }).__landed)), slow).toBe(true);
    await expect(popup).toHaveAttribute('data-lit', 'true', slow);
    await expect(popup.locator('.title')).toHaveText('Runonrise (R.I.S.E CRM)');
    await expect(popup.locator('.rr-parts > p')).toHaveCount(4);
    const pelari = popup.getByRole('button', { name: /^Pelari/ }); // the mascot, on the folder's edge: a click, and it says something
    await pelari.click(slow);
    await expect(popup.locator('.pelari-says')).not.toBeEmpty(slow);
    await expect(popup.getByRole('link', { name: /Visit Runonrise/ })).toBeVisible();
    await expect(popup.locator('.card-runonrise .rr-again').getByRole('button', { name: 'Play the intro again?' })).toBeVisible(); // inside it, on its left page (owner, 2026-12-23)
    await settled(popup);
    const heroAxe = await new AxeBuilder({ page }).include('.fold-popup').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(heroAxe.violations).toEqual([]);
    await popup.getByRole('button', { name: 'Put it back' }).click();
    await expect(hero).toBeFocused(slow);
    await page.keyboard.press('Escape');
    await expect(objectButton(page, /^Folder box/)).toBeFocused(slow);
  });

  test('in 3D the real flask comes up off the rug and talks; closed, it lies where it lay (#80, #100)', async ({ page }) => {
    test.setTimeout(240000);
    await enter(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await drawSmall(page);
    const slow = { timeout: 60000 }, talk = page.locator('.fl-popup');
    await objectButton(page, /^Toy box/).click();
    await expect(objectButton(page, /^Paper flask/)).toBeVisible(slow);
    type Node = { visible: boolean; position: { toArray(): number[] }; parent: Node | null };
    const real = () => page.evaluate(() => {
      const f = (window as unknown as { __room3d: { scene: { getObjectByName(n: string): Node } } }).__room3d.scene.getObjectByName('flask_paper');
      return { seen: f.visible, at: f.position.toArray().map((v) => Math.round(v * 100) / 100) };
    });
    const shows = (n: string) => page.evaluate((name) => {
      let o = (window as unknown as { __room3d: { scene: { getObjectByName(n: string): Node | undefined } } }).__room3d.scene.getObjectByName(name) ?? null;
      if (!o) return false;
      for (; o; o = o.parent) if (!o.visible) return false;
      return true;
    }, n);
    // it has come to rest
    let was = '';
    await expect.poll(async () => { const now = JSON.stringify(await real()), same = now === was; was = now; return same && now.includes('true'); }, { ...slow, intervals: [900] }).toBe(true);
    const lay = await real();
    await objectButton(page, /^Paper flask/).focus();
    await page.keyboard.press('Enter');
    await expect(talk).toBeVisible(slow);
    await expect(talk.locator('.fl-art')).toHaveCount(0); // the real one, not its picture
    await expect.poll(() => shows('fine_flask_paper'), slow).toBe(true);
    await expect.poll(async () => (await real()).seen, slow).toBe(false);
    await expect.poll(() => shows('face_eyes_happy'), slow).toBe(true);
    await page.keyboard.press('Escape');
    await expect(objectButton(page, /^Paper flask/)).toBeFocused(slow);
    await objectButton(page, /^Toy box/).focus(); // (with the keyboard's focus on it, it leans)
    await expect.poll(real, slow).toEqual(lay);
    await expect.poll(() => shows('fine_flask_paper'), slow).toBe(false); // (put away in the next picture the room draws)
  });

  test('in 3D the words wait for their own folder to be open, the last one still on its way back or not', async ({ page }) => {
    test.setTimeout(240000);
    await enter(page);
    await page.keyboard.press('Escape');
    await page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await drawSmall(page);
    await objectButton(page, /^Folder box/).focus();
    await page.keyboard.press('Enter');
    const slow = { timeout: 60000 };
    await expect(page.locator('.house-closeup-part').first()).toBeFocused(slow);
    for (const id of ['folder_02', 'folder_03', 'folder_05']) {
      await page.locator(`.house-closeup-part[data-id="${id}"]`).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('.fold-popup')).toBeVisible(slow);
      // how far its cover still is from open (radians), at the moment its words come
      const left = await page.evaluate(
        () =>
          new Promise<number>((done) => {
            type Node = { rotation: { y: number }; parent: Node };
            const scene = (window as unknown as { __room3d: { scene: { getObjectByName(n: string): Node } } }).__room3d.scene;
            const look = () => (document.querySelector('.fold-popup')?.hasAttribute('data-lit') ? done(scene.getObjectByName('open_folder__cover').parent.rotation.y) : requestAnimationFrame(look));
            look();
          }),
      );
      expect(left, id).toBeLessThan(0.01);
      await page.keyboard.press('Escape'); // and straight on to the next one
    }
  });

  test('the folder box stays open from one view to the other, each its own way: the carousel, the floating folders (#100)', async ({ page }) => {
    test.setTimeout(240000);
    await enter(page);
    await page.keyboard.press('Escape');
    await objectButton(page, /^Folder box/).first().click();
    await expect(page.locator('.house-carousel')).toBeVisible();
    await page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await expect(page.locator('.house-closeup.is-rows')).toBeVisible({ timeout: 30000 }); // (a slow machine draws the room first)
    await expect(page.locator('.house-carousel')).toHaveCount(0);
    await page.locator('.house-topbar').getByRole('button', { name: 'Flat house' }).click();
    await expect(page.locator('.house-carousel')).toBeVisible();
    await expect(page.locator('.house-closeup')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-carousel')).toHaveCount(0);
  });

  test('a tablet turned upright in 3D gets the flat house, and stays there; turned back, 3D is on offer again', async ({ page }) => {
    test.setTimeout(240000);
    await page.setViewportSize({ width: 1024, height: 768 });
    await enter(page);
    await page.keyboard.press('Escape');
    const see = page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' });
    await see.click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.locator('.house')).toHaveAttribute('data-artboard', 'phone');
    await expect(page.locator('.room3d-canvas')).toHaveCount(0);
    await page.waitForTimeout(1500); // (it used to take its own leaving for a crash, and open again)
    await expect(page.locator('.room3d-canvas')).toHaveCount(0);
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(see).toBeVisible();
  });

  test('in 3D the real controller comes up under its game menu, its stick leaning with the keys; closed, it lies on the rug again (#80, #100)', async ({ page }) => {
    test.setTimeout(240000);
    await enter(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await drawSmall(page);
    const slow = { timeout: 60000 }, menu = page.locator('.pd-popup');
    await objectButton(page, /^Toy box/).click();
    await expect(objectButton(page, /^Controller/)).toBeVisible(slow);
    type Node = { visible: boolean; rotation: { x: number }; parent: Node | null };
    const look = () => page.evaluate(() => {
      const { scene } = (window as unknown as { __room3d: { scene: { getObjectByName(n: string): Node | undefined } } }).__room3d;
      const [held, stick, lies] = ['fine_controller', 'controller_stick', 'controller'].map((n) => scene.getObjectByName(n));
      return { held: Boolean(held?.parent), lies: Boolean(lies?.visible), lean: stick?.rotation.x ?? 0 };
    });
    await expect.poll(async () => (await look()).lies, slow).toBe(true); // out of the box
    await objectButton(page, /^Controller/).focus();
    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible(slow);
    await expect(menu.locator('.pd-body')).toHaveCount(0); // the real one, not its picture
    await expect.poll(look, slow).toMatchObject({ held: true, lies: false });
    await expect(menu.locator('[data-n="0"]')).toBeFocused(slow);
    await expect.poll(async () => { await page.keyboard.press('ArrowDown'); return (await look()).lean; }, { ...slow, intervals: [120] }).toBeGreaterThan(0.02);
    await page.keyboard.press('Escape');
    await expect.poll(look, slow).toMatchObject({ held: false, lies: true });
  });

  test('in 3D the view goes down to the track: the engine runs its lap, the flag swings, the question sits aside (#76, #80)', async ({ page }) => {
    test.setTimeout(240000);
    await enter(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await drawSmall(page);
    const slow = { timeout: 60000 }, dialog = page.locator('#leave-dialog');
    // everything the lap does, seen from the page while it runs
    await page.evaluate(() => {
      type Node = { visible: boolean; position: { x: number; y: number; z: number }; quaternion: { y: number }; parent: Node };
      const w = window as unknown as { __room3d: { scene: { getObjectByName(n: string): Node } }; __lap: { far: number; high: number; flag: number[]; away: boolean } };
      const s = w.__room3d.scene, moving = s.getObjectByName('engine__body').parent, parked = s.getObjectByName('bridge__engine'), flag = s.getObjectByName('bridge__flag');
      w.__lap = { far: 0, high: 0, flag: [], away: false };
      const look = () => {
        if (moving.visible) {
          w.__lap.far = Math.max(w.__lap.far, Math.hypot(moving.position.x - 0.96, moving.position.z + 0.74));
          w.__lap.high = Math.max(w.__lap.high, moving.position.y);
          w.__lap.away ||= !parked.visible;
        }
        w.__lap.flag.push(flag.quaternion.y);
        requestAnimationFrame(look);
      };
      look();
    });
    await objectButton(page, /^Toy bridge/).focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box!.x).toBeGreaterThan(page.viewportSize()!.width * 0.5); // aside, not over the track
    const lap = () => page.evaluate(() => (window as unknown as { __lap: { far: number; high: number; flag: number[]; away: boolean } }).__lap);
    await expect.poll(async () => (await lap()).far, slow).toBeGreaterThan(0.6);
    await expect.poll(async () => (await lap()).high, slow).toBeGreaterThan(0.1); // over the bridge
    await expect.poll(async () => { const { flag } = await lap(); return Math.max(...flag) - Math.min(...flag); }, slow).toBeGreaterThan(0.05); // the flag swung
    expect((await lap()).away).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(objectButton(page, /^Toy bridge/)).toBeFocused();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __room3d: { scene: { getObjectByName(n: string): { visible: boolean } } } }).__room3d.scene.getObjectByName('bridge__engine').visible), slow).toBe(true); // parked again
    await expect(page.locator('html')).not.toHaveAttribute('data-room3d-away', '', slow); // and the view is home
  });

  test('in 3D the camera leans over the desk; a paper opens there, and the laptop with its live screen (#80)', async ({ page }) => {
    test.setTimeout(300000);
    await enter(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.house-note-pop')).toHaveCount(0);
    await page.locator('.house-topbar').getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 90000 });
    await drawSmall(page);
    const slow = { timeout: 30000 };
    await objectButton(page, /^Desk/).focus();
    await page.keyboard.press('Enter');
    const closeup = page.locator('.house-closeup.is-live');
    await expect(closeup.locator('.house-closeup-part')).toHaveCount(11, slow);
    await expect(closeup.locator('.house-closeup-art, .house-closeup-frame')).toHaveCount(0); // the real ones, no picture over them
    const education = closeup.locator('[data-id="papers_education"]');
    await expect(education).toBeFocused(slow);
    await page.keyboard.press('Enter');
    await expect(page.locator('.pp-popup .card')).toHaveCount(2, slow);
    await page.keyboard.press('Escape');
    await expect(page.locator('.pp-popup')).toHaveCount(0, slow);
    await expect(education).toBeFocused(slow);
    await closeup.locator('[data-id="desk_laptop"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.lap-popup')).toContainText('package', { timeout: 120000 }); // (at under one frame a second, the typing itself comes late)
    await page.keyboard.press('Escape');
    await expect(page.locator('.lap-popup')).toHaveCount(0, slow);
  });

  test('the workbench shows the trophies on their own, in 3D and as the flat house frames (#80)', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/?bench=trophies');
    await expect(page.getByRole('heading', { level: 1, name: 'Trophy shelf' })).toBeVisible();
    await expect(page.locator('.bench-busy')).toHaveCount(0, { timeout: 90000 });
    await page.getByRole('button', { name: 'Flat house frames' }).click();
    await expect(page.locator('.bench-2d img')).toHaveCount(19); // the close-up and its 18 frames
  });

  test('the workbench shows one object on its own, with a button for each motion', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/?bench=toybox');
    await expect(page.getByRole('heading', { level: 1, name: 'Toy box and nameplate' })).toBeVisible();
    await expect(page.locator('.bench canvas')).toBeAttached();
    await expect(page.locator('.bench-busy')).toHaveCount(0, { timeout: 90000 });
    for (const name of ['Hover', 'Open', 'Open as a first visit', 'Close', 'Inviting rattle', 'Nameplate glint'])
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Flat house frames' }).click();
    await expect(page.locator('.bench-2d img').first()).toBeAttached();
  });

  test('the blocks spill from the box with real physics and settle on their pads', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/?bench=blocks');
    await expect(page.locator('.bench-busy')).toHaveCount(0, { timeout: 90000 });
    await page.waitForFunction(() => 'report' in ((window as unknown as { __spill?: object }).__spill ?? {}));
    type Row = { id: string; y: number; off: number; moving: boolean };
    const report = () => page.evaluate(() => (window as unknown as { __spill: { report: () => Row[] } }).__spill.report());
    await page.getByRole('button', { name: 'Open and spill', exact: true }).click();
    // in the air above the box, then all four down on their pads. Headless Chrome draws in software,
    // at a few frames a second on CI, and the physics then runs in slow motion (each frame gives the
    // world at most 0.1 s): the 3 seconds are checked on real hardware, here only that they land
    await expect.poll(async () => Math.max(...(await report()).map((r) => r.y)), { timeout: 20000 }).toBeGreaterThan(0.6);
    await expect.poll(async () => (await report()).filter((r) => !r.moving && r.off < 0.002).length, { timeout: 60000 }).toBe(4);
  });

  test('every toy leaves the box with its own feel and settles on its pad: flasks, controller, prints (#80)', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/?bench=spill');
    await expect(page.locator('.bench-busy')).toHaveCount(0, { timeout: 90000 });
    await page.waitForFunction(() => 'report' in ((window as unknown as { __spill?: object }).__spill ?? {}));
    type Row = { id: string; y: number; off: number; moving: boolean };
    const report = () => page.evaluate(() => (window as unknown as { __spill: { report: () => Row[] } }).__spill.report());
    expect((await report()).map((r) => r.id).sort()).toEqual(
      ['block_floodnet-jamaica', 'block_golazo26', 'block_pomodorocritter', 'block_vault', 'controller', 'flask_paper', 'flask_ra', 'photo_prints'],
    );
    await page.getByRole('button', { name: 'Open and spill', exact: true }).click();
    await expect.poll(async () => Math.max(...(await report()).map((r) => r.y)), { timeout: 20000 }).toBeGreaterThan(0.6);
    // all eight down, exactly on their pads (the house's buttons over the room line up); slow on CI, as above
    await expect.poll(async () => (await report()).filter((r) => !r.moving && r.off < 0.002).length, { timeout: 90000 }).toBe(8);
  });

  test('a block thrown through the toy pile pushes the pieces aside, and everything comes to rest (#80)', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/?bench=pile');
    await expect(page.locator('.bench-busy')).toHaveCount(0, { timeout: 90000 });
    type Piece = { p: number[]; body: boolean };
    type Probes = { __pile: { active: boolean; report: () => Piece[] }; __play: { active: boolean } };
    await page.waitForFunction(() => Boolean((window as unknown as Partial<Probes>).__pile));
    const pieces = () => page.evaluate(() => (window as unknown as Probes).__pile.report());
    const before = await pieces();
    expect(before.length).toBeGreaterThan(100);
    expect(before.some((p) => p.body)).toBe(false); // at rest the pile costs nothing
    await page.getByRole('button', { name: 'Throw a block through', exact: true }).click();
    const pushed = async () => (await pieces()).filter((p, i) => Math.hypot(p.p[0]! - before[i]!.p[0]!, p.p[2]! - before[i]!.p[2]!) > 0.01).length;
    await expect.poll(pushed, { timeout: 60000 }).toBeGreaterThan(3);
    await page.waitForFunction(() => !(window as unknown as Probes).__pile.active && !(window as unknown as Probes).__play.active, null, { timeout: 120000 });
    expect(await pushed()).toBeGreaterThan(3); // it stays pushed
  });

  test('leaving in the middle of the spill, coming back at once and going outside all work (#80)', async ({ page }) => {
    test.setTimeout(300000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && m.text().includes('[room3d]') && errors.push(m.text()));
    await page.goto('/?view=3d');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-room3d', 'on', { timeout: 120000 });
    await expect(html).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
    await page.keyboard.press('Escape'); // the welcome note
    type Probes = { __spill?: { active: boolean }; __room3d: { room: { groups: Map<string, { visible: boolean }> } } };
    const light = () =>
      page.evaluate(() => {
        for (const [name, g] of (window as unknown as Probes).__room3d.room.groups) if (!/^toy/.test(name)) g.visible = false;
      });
    await page.waitForFunction(() => Boolean((window as unknown as Probes).__spill));
    await light();
    await objectButton(page, /^Toy box/).first().click();
    await page.waitForFunction(() => (window as unknown as Probes).__spill?.active === true, null, { timeout: 30000 });
    // the toys are in the air: their bodies used to be taken out of a physics world already gone
    const bar = page.locator('.house-topbar');
    await bar.getByRole('button', { name: 'Flat house' }).click();
    await bar.getByRole('button', { name: 'See it in 3D' }).click();
    await expect(html).toHaveAttribute('data-room3d', 'on', { timeout: 120000 });
    await light();
    // the first room's renderer lets go half a second after it went: that must not close this one
    await page.waitForTimeout(1500);
    await expect(html).toHaveAttribute('data-room3d', 'on');
    await expect(page.locator('.room3d-layer canvas')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('in 3D the ceiling light: the curtains leave the room dim, and the papers with it; the prompt or the switch by the door turns it on (#101)', async ({ page }) => {
    test.setTimeout(300000);
    const slow = { timeout: 60000 };
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const maps: string[] = [];
    page.on('request', (q) => void (q.url().includes('/lightmaps/ceiling') && maps.push(q.url())));
    await page.emulateMedia({ reducedMotion: 'reduce' }); // (no glance up: the switch stays under the hand)
    await page.goto('/?view=3d');
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 120000 });
    await page.keyboard.press('Escape'); // the welcome note
    await page.evaluate(() => {
      for (const [name, g] of (window as unknown as { __room3d: { room: { groups: Map<string, { visible: boolean }> } } }).__room3d.room.groups) if (!/^(room-shell|lights|extras)$/.test(name)) g.visible = false; // (drawn in software: only what this is about)
    });
    const on = () => page.evaluate(() => (window as unknown as { __room3d: { ceiling: { on: number } } }).__room3d.ceiling.on);
    const light = objectButton(page, /^Light switch/), prompt = page.getByRole('button', { name: 'Too dark? Turn on the light' });
    await expect(light).toHaveAttribute('aria-pressed', 'false');
    const box = (await light.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await expect(prompt).toHaveCount(0);
    expect(maps).toEqual([]); // fetched only for those who may want it
    await objectButton(page, /^Curtains/).click();
    await prompt.click(slow);
    await expect(light).toHaveAttribute('aria-pressed', 'true');
    await expect(prompt).toHaveCount(0);
    await expect.poll(on, slow).toBe(1);
    expect(maps.length).toBe(4); // one light for both moods: light and sheen, walls and furniture
    await light.focus();
    await page.keyboard.press('Enter');
    await expect(light).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(on, slow).toBe(0);
    expect(errors).toEqual([]);
  });

  test('in 3D the curtains are drawn over the window and the light goes with them; the island outside moves only now and then (#101)', async ({ page }) => {
    test.setTimeout(420000);
    const slow = { timeout: 30000 };
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const maps: string[] = [];
    page.on('request', (q) => void (q.url().includes('/lightmaps/drawn') && maps.push(q.url())));
    await page.goto('/?view=3d');
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 120000 });
    await page.keyboard.press('Escape'); // the welcome note
    expect(maps).toEqual([]); // that light is fetched only for those who want it
    await page.evaluate(() => {
      for (const [name, g] of (window as unknown as { __room3d: { room: { groups: Map<string, { visible: boolean }> } } }).__room3d.room.groups) if (/^(toy|pile|extras|mailbox|bridge|folderbox)/.test(name)) g.visible = false; // (drawn in software: only what this is about)
    });
    const curtains = objectButton(page, /^Curtains/);
    await expect(curtains).toHaveAttribute('aria-pressed', 'false');
    /** How wide the linen reaches along the window, m and how far they say they are. */
    const see = () =>
      page.evaluate(() => {
        const w = window as unknown as { __room3d: { room: { root: import('three').Object3D }; window: { drawn: number } } };
        const m = w.__room3d.room.root.getObjectByName('curtains')!.getObjectByProperty('isMesh', true) as import('three').Mesh;
        const at = m.geometry.getAttribute('position'), e = m.matrixWorld.elements;
        let inner = -Infinity; // of the far panel, toward the near one
        for (let i = 0; i < at.count; i++) {
          const z = at.getZ(i) * e[10]! + e[14]!;
          if (z < -2.7) inner = Math.max(inner, z);
        }
        return { inner, drawn: w.__room3d.window.drawn };
      });
    expect((await see()).inner).toBeLessThan(-3);
    await curtains.click();
    await expect(curtains).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await see()).drawn, slow).toBe(1);
    expect((await see()).inner).toBeGreaterThan(-2.75);
    expect(maps.length).toBe(4); // this mood's: light and sheen, walls and furniture
    // the other light, with them still drawn: its own maps
    await page.getByRole('button', { name: 'Daylight', exact: true }).first().click();
    await expect.poll(() => maps.length, slow).toBe(8);
    await curtains.focus();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await see()).drawn, slow).toBe(0);
    expect((await see()).inner).toBeLessThan(-3);
    // the wind: a breath of it, then still; none at all under reduced motion
    await page.evaluate(() => {
      for (const [name, g] of (window as unknown as { __room3d: { room: { groups: Map<string, { visible: boolean }> } } }).__room3d.room.groups) if (name !== 'outside') g.visible = false;
    });
    const wind = () => page.evaluate(() => (window as unknown as { __room3d: { window: { wind: number } } }).__room3d.window.wind);
    await page.evaluate(() => (window as unknown as { __room3d: { window: { soon: () => void } } }).__room3d.window.soon());
    await expect.poll(wind, slow).toBeGreaterThan(0.5);
    await expect.poll(wind, { timeout: 60000 }).toBe(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => (window as unknown as { __room3d: { window: { soon: () => void } } }).__room3d.window.soon());
    await page.waitForTimeout(1500);
    expect(await wind()).toBe(0);
    await curtains.click(); // and the linen is simply there
    await expect.poll(async () => (await see()).drawn, slow).toBe(1);
    expect(errors).toEqual([]);
  });

  test('in the room, a clicked block lifts and turns, its vault door ajar, and lies back where it was on close (#80)', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/?view=3d');
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 120000 });
    await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
    await page.keyboard.press('Escape'); // the welcome note
    type Node = { name: string; position: { x: number; y: number; z: number }; quaternion: { w: number }; getObjectByName: (n: string) => Node };
    type Probes = { __spill: { active: boolean }; __play: object; __room3d: { room: { groups: Map<string, Node & { visible: boolean }> } } };
    await page.waitForFunction(() => Boolean((window as unknown as Partial<Probes>).__play));
    await page.evaluate(() => {
      for (const [name, g] of (window as unknown as Probes).__room3d.room.groups) if (!/^toy/.test(name)) g.visible = false; // (drawn in software: only what this is about)
    });
    await objectButton(page, /^Toy box/).first().click();
    await page.waitForFunction(() => (window as unknown as Probes).__spill.active, null, { timeout: 30000 });
    await page.waitForFunction(() => !(window as unknown as Probes).__spill.active, null, { timeout: 120000 });
    const pose = () =>
      page.evaluate(() => {
        const b = (window as unknown as Probes).__room3d.room.groups.get('toy-blocks')!.getObjectByName('block_vault');
        return { y: b.position.y, turn: b.quaternion.w, door: b.getObjectByName('block_vault__door').quaternion.w };
      });
    const rest = await pose();
    const block = objectButton(page, /^V\.A\.U\.L\.T\. block/);
    await block.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.bl-popup #project-vault')).toBeVisible();
    await expect(page.locator('.bl-art')).toHaveCount(0); // the real one, not its picture
    // it is its close-up twin that comes up; the one with a body is out of sight meanwhile (#100)
    const twin = () => page.evaluate(() => {
      const r = (window as unknown as { __room3d: { scene: Node; room: { groups: Map<string, Node> } } }).__room3d;
      return { up: Boolean(r.scene.getObjectByName('fine_block_vault')), real: (r.room.groups.get('toy-blocks')!.getObjectByName('block_vault') as unknown as { visible: boolean }).visible };
    });
    await expect.poll(twin, { timeout: 30000 }).toEqual({ up: true, real: false });
    await expect.poll(async () => (await pose()).y - rest.y, { timeout: 30000 }).toBeCloseTo(0.03, 4);
    expect((await pose()).door).toBeCloseTo(Math.cos((28 * Math.PI) / 360), 4);
    expect((await pose()).turn).not.toBeCloseTo(rest.turn, 2);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await pose()).y, { timeout: 30000 }).toBeCloseTo(rest.y, 6);
    await expect.poll(twin, { timeout: 30000 }).toEqual({ up: false, real: true });
    const after = await pose();
    expect(after.turn).toBeCloseTo(rest.turn, 6);
    expect(after.door).toBeCloseTo(rest.door, 6);
  });

  test('in the room, a photo leaves the stack itself and is back in it on close; the prints fan out again (#80, #94)', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/?view=3d');
    await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 120000 });
    await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
    await page.keyboard.press('Escape'); // the welcome note
    type Node = { name: string; visible: boolean; position: { x: number; y: number; z: number }; children: Node[]; getObjectByName: (n: string) => Node };
    type Probes = { __spill: { active: boolean }; __play: object; __room3d: { room: { groups: Map<string, Node & { visible: boolean }> } } };
    await page.waitForFunction(() => Boolean((window as unknown as Partial<Probes>).__play));
    await page.evaluate(() => {
      for (const [name, g] of (window as unknown as Probes).__room3d.room.groups) if (!/^toy/.test(name)) g.visible = false; // (drawn in software: only what this is about)
    });
    await objectButton(page, /^Toy box/).first().click();
    await page.waitForFunction(() => (window as unknown as Probes).__spill.active, null, { timeout: 30000 });
    await page.waitForFunction(() => !(window as unknown as Probes).__spill.active, null, { timeout: 120000 });
    const lie = () =>
      page.evaluate(() => {
        const prints = (window as unknown as Probes).__room3d.room.groups.get('toy-prints')!.getObjectByName('photo_prints').children.filter((c) => c.name.includes('__print_'));
        const up = [...prints].sort((a, b) => b.position.y - a.position.y);
        return { spread: Math.max(...prints.map((p) => Math.hypot(p.position.x, p.position.z))), top: up[0]!.name.split('__print_')[1], gone: prints.filter((c) => !c.visible).map((c) => c.name.split('__print_')[1]) };
      });
    await expect.poll(async () => (await lie()).spread, { timeout: 60000 }).toBeGreaterThan(0.03);
    const flight = await watchFlight(page);
    await objectButton(page, 'Photo prints · Photos').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(PHOTO_UP)).toBeVisible({ timeout: 30000 });
    expect((await flight()).length).toBeGreaterThan(0);
    await expect.poll(async () => (await lie()).spread, { timeout: 30000 }).toBeLessThan(0.004);
    expect((await lie()).gone).toEqual(['thunderhacks-ii-1']);
    await page.getByRole('button', { name: 'Next photo' }).click();
    await expect.poll(async () => (await lie()).gone, { timeout: 30000 }).toEqual(['thunderhacks-ii-2']);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await lie()).spread, { timeout: 30000 }).toBeGreaterThan(0.03);
    expect(await lie()).toMatchObject({ top: 'thunderhacks-ii-1', gone: [] });
  });

  test.describe('the hand, by mouse and by touch', () => {
    test.use({ hasTouch: true });
    test('a toy can be dragged into the open box; after a finger drag the next tap still opens its section (#80)', async ({ page }) => {
      test.setTimeout(240000);
      await page.goto('/?view=3d');
      await expect(page.locator('html')).toHaveAttribute('data-room3d', 'on', { timeout: 120000 });
      await expect(page.locator('html')).not.toHaveAttribute('data-loading', /.*/, { timeout: 20000 });
      await page.keyboard.press('Escape'); // the welcome note
      type Probes = { __spill: { active: boolean }; __play: { active: boolean; over: boolean }; __room3d: { room: { groups: Map<string, { visible: boolean }> } } };
      // this is about the hand, not the look: without a graphics card the whole room draws at under a
      // frame a second, so only the box and the toys are drawn (everything stays solid)
      await page.waitForFunction(() => Boolean((window as unknown as Partial<Probes>).__play));
      await page.evaluate(() => {
        for (const [name, g] of (window as unknown as Probes).__room3d.room.groups) if (!/^toy/.test(name)) g.visible = false;
      });
      const box = objectButton(page, /^Toy box/).first();
      await box.click();
      await page.waitForFunction(() => (window as unknown as Probes).__spill.active, null, { timeout: 30000 });
      await page.waitForFunction(() => !(window as unknown as Probes).__spill.active, null, { timeout: 120000 });
      const toy = objectButton(page, /^Golazo26 block/);
      const [from, to] = [(await toy.boundingBox())!, (await box.boundingBox())!];
      const [x, y] = [from.x + from.width / 2, from.y + from.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 12, y - 4);
      await page.mouse.move(to.x + to.width * 0.5, to.y + to.height * 0.48, { steps: 12 });
      await page.waitForFunction(() => (window as unknown as Probes).__play.over, null, { timeout: 60000 });
      await page.mouse.up();
      await expect(toy).toHaveCount(0, { timeout: 60000 }); // put away
      await expect(page.locator('.house-panel')).toHaveCount(0); // a drag is not a click
      // by touch: no click follows a finger drag, so nothing may be left waiting to swallow the next tap
      const block = objectButton(page, /^PomodoroCritter block/);
      const middle = async () => {
        const r = (await block.boundingBox())!;
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      };
      const at = await middle();
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
      for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x + i * 8, y: at.y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForFunction(() => !(window as unknown as Probes).__play.active, null, { timeout: 120000 });
      await expect(page.locator('.house-panel')).toHaveCount(0);
      await expect.poll(async () => Math.abs((await middle()).x - at.x), { timeout: 10000 }).toBeGreaterThan(4); // its button went with it
      const now = await middle();
      await page.touchscreen.tap(now.x, now.y);
      await expect(page.locator('.bl-popup #project-pomodorocritter')).toBeVisible();
    });
  });
});
