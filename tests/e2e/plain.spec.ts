// Smoke tests against the built site (scripts/serve.ts, VERCEL_ENV=preview, mocked mail client).
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ROLE = 'Computer Science student at York University, Co-Founder and Lead Software Engineer at Runonrise (Since March 2026)';
const DESCRIPTION = 'Ellison Naz: Computer Science student at York University, Co-Founder of Runonrise, PSB 2027 poster author and hackathon winner.';
const VISITOR = ['visitor', 'example.com'].join('@');

/** Name, About intro, role line, the three proof lines and the action row all end above the fold. */
async function expectAboveFold(page: Page, fold: number) {
  for (const sel of ['.display', '.about-intro', '.role-line', '.proof-lines', '.first-actions']) {
    const box = (await page.locator(`.first-screen ${sel}`).first().boundingBox())!;
    expect(Math.round(box.y + box.height), `bottom of ${sel}`).toBeLessThanOrEqual(fold);
  }
}

async function reset(page: Page, q = '') {
  await page.request.post(`/__test/reset${q}`);
}

test.describe('plain view', () => {
  test('loads with the first screen, the About intro, title and meta description', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await expect(page).toHaveTitle('Ellison Naz | Portfolio');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', DESCRIPTION);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ellison Naz');
    await expect(page.locator('.about-intro')).toHaveText(/^Hi, I'm Ellison, and welcome to my cozy little home\./);
    await expect(page.locator('.role-line')).toHaveText(ROLE);
    const proofs = page.locator('.proof-lines li');
    await expect(proofs).toHaveCount(3);
    // DESIGN.md, Plain view: everything on the first screen fits above the fold at 1280 × 720.
    await expectAboveFold(page, 720);
    // One h1; a real h2 per section, in the plain view order.
    await expect(page.locator('h1')).toHaveCount(1);
    const h2 = await page.locator('main h2').allTextContents();
    expect(h2).toEqual(['Projects', 'Skills', 'Experience', 'Research', 'Hackathons & game jam', 'Achievements', 'Education', 'Photos', 'GitHub', 'Contact', 'Interests']);
  });

  test('everything on the first screen fits above the fold at 390 × 844 on a phone @phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); // the phone size DESIGN.md names
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-phone', 'true');
    await expect(page.locator('.proof-lines li')).toHaveCount(3);
    await expectAboveFold(page, 844);
  });

  test('previews are noindex: meta tag, robots.txt and X-Robots-Tag header', async ({ page, request }) => {
    const res = await page.goto('/');
    expect(res!.headers()['x-robots-tag']).toBe('noindex, nofollow');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /');
    // Metadata: Open Graph, and no email address or phone number anywhere in the head.
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Ellison Naz | Portfolio');
    const head = await page.locator('head').innerHTML();
    expect(head).not.toMatch(/mailto:|tel:|@[a-z0-9-]+\.[a-z]{2,}/i);
  });

  test('skip link is the first focusable element and moves focus to the content', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to plain view' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('the view toggle goes to the house placeholder and back, keeping the open section', async ({ page }) => {
    await page.goto('/#projects');
    const toHouse = page.locator('.topbar').getByRole('button', { name: 'Back to the house' });
    await expect(toHouse).toBeVisible();
    await expect(toHouse).toHaveAttribute('aria-pressed', 'true');
    await toHouse.click();
    await expect(page.locator('html')).toHaveAttribute('data-view', 'house');
    const toPlain = page.locator('#house-root').getByRole('button', { name: 'Plain view' });
    await expect(toPlain).toBeVisible();
    await expect(page.locator('#house-root')).toContainText('The 2D house is being built. Plain view has everything.');
    expect(await page.evaluate(() => localStorage.getItem('pf:view'))).toBe('house');
    await toPlain.click();
    await expect(page.locator('html')).toHaveAttribute('data-view', 'plain');
    await expect(page.locator('#projects')).toBeFocused();
    expect(new URL(page.url()).hash).toBe('#projects');
  });

  test('the house placeholder keeps "Skip to plain view" first and the toggle visible', async ({ page }) => {
    await page.goto('/?view=house');
    await expect(page.locator('#house-root').getByRole('button', { name: 'Plain view' })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to plain view' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-view', 'plain');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('theme switch: Lamplit by default, Daylight persists', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'lamplit');
    await page.locator('.topbar').getByRole('button', { name: 'Daylight' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'daylight');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'daylight');
    await expect(page.locator('.topbar').getByRole('button', { name: 'Daylight' })).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('phones @phone', () => {
  test('?view=3d on a phone lands in the 2D house placeholder and never requests 3D files @phone', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.goto('/?view=3d');
    await expect(page.locator('html')).toHaveAttribute('data-view', 'house');
    await expect(page.locator('html')).toHaveAttribute('data-phone', 'true');
    await expect(page.locator('#house-root').getByRole('button', { name: 'Plain view' })).toBeVisible();
    await expect(page.getByText('See it in 3D')).toHaveCount(0);
    expect(requests.filter((u) => /room3d|\.glb|\.ktx2|three|rapier|detect-gpu/i.test(u))).toEqual([]);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('project cards and their repo folders link to each other', async ({ page }) => {
    await page.goto('/');
    for (const [id, anchor] of [['golazo26', 'repo-golazo26'], ['vault', 'repo-v-a-u-l-t'], ['pomodorocritter', 'repo-pomodorocritter']]) {
      await expect(page.locator(`#project-${id} .folder-link a`)).toHaveAttribute('href', `#${anchor}`);
      await expect(page.locator(`#${anchor} .project-link a`)).toHaveAttribute('href', `#project-${id}`);
    }
    // FloodNet Jamaica has no public repo, so its card has no folder link.
    await expect(page.locator('#project-floodnet .folder-link')).toHaveCount(0);
  });

  test('unfinished repo folders show COMING SOON! instead of the README and tree (#33)', async ({ page }) => {
    await page.goto('/');
    for (const anchor of ['repo-ironhold', 'repo-quiltify']) {
      await expect(page.locator(`#${anchor} .coming-soon`)).toHaveText('COMING SOON!');
      await expect(page.locator(`#${anchor} details`)).toHaveCount(0);
    }
    await expect(page.locator('#repo-golazo26 .coming-soon')).toHaveCount(0);
    await expect(page.locator('#repo-golazo26 details')).toHaveCount(1);
  });

  test('every section is real HTML, links are real new-tab links, and the mailbox posts', async ({ page }) => {
    await reset(page);
    await page.goto('/');
    for (const id of ['projects', 'skills', 'experience', 'research', 'hackathons', 'achievements', 'education', 'github', 'contact', 'interests']) {
      await expect(page.locator(`section#${id}`)).toHaveCount(1);
    }
    const gh = page.locator('.first-screen a[data-leave="github"]');
    await expect(gh).toHaveAttribute('href', 'https://github.com/ellitellicity-commits');
    await expect(gh).toHaveAttribute('target', '_blank');
    await expect(gh).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(gh).toContainText('(opens in new tab)');
    // JS-only controls stay hidden.
    await expect(page.getByRole('button', { name: 'Visit the house' })).toBeHidden();
    // The form posts without JavaScript and comes back to a message on the page.
    await page.fill('#mb-name', 'Ada');
    await page.fill('#mb-email', VISITOR);
    await page.fill('#mb-message', 'Hello without JavaScript.');
    await page.getByRole('button', { name: 'Seal & send' }).click();
    await expect(page).toHaveURL(/\?mailbox=sent#mailbox-sent$/);
    await expect(page.locator('#mailbox-sent')).toBeVisible();
    await expect(page.locator('#mailbox-sent')).toHaveText('Your letter is in the mailbox. Ellison will reply by email.');
    expect((await (await page.request.get('/__test/sent')).json()).count).toBe(1);
  });
});

test.describe('leave the site', () => {
  test('asks first with focus on "Stay here"; Escape stays; confirm opens a new tab with no opener', async ({ page, context }) => {
    await context.route(/^https:\/\/(github\.com|linkedin\.com|.*\.linkedin\.com)\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }));
    await page.goto('/');
    const link = page.locator('.first-screen a[data-leave="github"]');
    await link.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading')).toHaveText("Open Ellison's GitHub?");
    await expect(dialog).toContainText('https://github.com/ellitellicity-commits');
    await expect(dialog).toContainText('Opens in a new tab. The room will wait for you.');
    await expect(dialog.getByRole('button', { name: 'Stay here' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(link).toBeFocused();
    expect(context.pages()).toHaveLength(1);

    await page.locator('.first-screen a[data-leave="linkedin"]').click();
    await expect(dialog.getByRole('heading')).toHaveText('Ride over to LinkedIn?');
    const popupPromise = context.waitForEvent('page');
    await dialog.getByRole('button', { name: 'Open in new tab' }).click();
    const popup = await popupPromise;
    await popup.waitForLoadState();
    expect(popup.url()).toContain('linkedin.com/in/ellison-james-naz-8a2762388');
    expect(await popup.evaluate(() => window.opener)).toBeNull();
    await expect(page.locator('iframe')).toHaveCount(0);
  });

  test('every external link on the page goes through the leave dialog', async ({ page }) => {
    await page.goto('/');
    const external = page.locator('a[href^="http"]');
    const n = await external.count();
    expect(n).toBeGreaterThan(10);
    for (let i = 0; i < n; i++) {
      await expect(external.nth(i)).toHaveAttribute('data-leave', /.+/);
      await expect(external.nth(i)).toHaveAttribute('rel', 'noopener noreferrer');
    }
    // RetainIQ keeps its honest label and note.
    await expect(page.getByRole('link', { name: /Original deployment \(sign-in only\)/ })).toHaveCount(1);
    await expect(page.getByText('The CRM behind the sign-in is not available.')).toBeVisible();
  });
});

test.describe('mailbox icon', () => {
  test("the owner's envelope icon sits beside the Contact heading, never a Gmail logo (#27)", async ({ page }) => {
    await page.goto('/#contact');
    const icon = page.locator('#contact-title img.badge');
    await expect(icon).toHaveCount(1);
    await expect(icon).toHaveAttribute('src', '/brand/envelope-mail.svg');
    await expect(icon).toHaveAttribute('alt', '');
    await expect(page.locator('img[src*="gmail" i]')).toHaveCount(0);
    expect((await page.request.get('/brand/envelope-mail.svg')).ok()).toBe(true);
  });

  test('the official LinkedIn and GitHub badges show beside their links, unstretched (#27)', async ({ page }) => {
    await page.goto('/');
    for (const src of ['/brand/linkedin-in.png', '/brand/github-invertocat.svg']) {
      const imgs = page.locator(`img.badge[src="${src}"]`);
      expect(await imgs.count(), src).toBeGreaterThan(0);
      await expect(imgs.first()).toHaveAttribute('alt', '');
      expect(await imgs.first().evaluate((el) => getComputedStyle(el).objectFit), src).toBe('contain'); // uniform scaling only
      expect((await page.request.get(src)).ok(), src).toBe(true);
    }
  });
});

test.describe('mailbox (mocked mail client)', () => {
  test('field errors start with "Error:", focus the first problem, and keep the text', async ({ page }) => {
    await reset(page);
    await page.goto('/#contact');
    // Skip the browser's own checks so the server's validation answers.
    await page.evaluate(() => document.getElementById('mailbox-form')!.setAttribute('novalidate', ''));
    await page.evaluate(() => ((document.querySelector('input[name="shownAt"]') as HTMLInputElement).value = String(Date.now() - 10_000)));
    await page.fill('#mb-name', 'Ada');
    await page.fill('#mb-email', 'not-an-address');
    await page.fill('#mb-message', 'Kept text');
    await page.getByRole('button', { name: 'Seal & send' }).click();
    const err = page.locator('#mb-email-error');
    await expect(err).toBeVisible();
    await expect(err).toHaveText(/^Error: /);
    await expect(page.locator('#mb-email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#mb-email')).toBeFocused();
    await expect(page.locator('#mb-message')).toHaveValue('Kept text');
    expect((await (await page.request.get('/__test/sent')).json()).count).toBe(0);
  });

  test('sends a letter and confirms it on the page', async ({ page }) => {
    await reset(page);
    await page.goto('/#contact');
    await page.evaluate(() => ((document.querySelector('input[name="shownAt"]') as HTMLInputElement).value = String(Date.now() - 10_000)));
    await page.fill('#mb-name', 'Ada');
    await page.fill('#mb-email', VISITOR);
    await page.fill('#mb-message', 'Hello from the porch.');
    await page.getByRole('button', { name: 'Seal & send' }).click();
    await expect(page.locator('#mailbox-sent')).toBeVisible();
    const sent = await (await page.request.get('/__test/sent')).json();
    expect(sent.count).toBe(1);
    expect(sent.last.replyTo).toBe(VISITOR);
  });

  test('rate limit: 5 per visitor per 10 minutes, then "The mailbox is full"', async ({ page, request }) => {
    await reset(page);
    const letter = { name: 'Ada', email: VISITOR, message: 'Hi', website: '', shownAt: Date.now() - 10_000 };
    for (let i = 0; i < 5; i++) expect((await request.post('/api/mailbox', { data: letter, headers: { 'x-forwarded-for': '203.0.113.50' } })).status()).toBe(200);
    const sixth = await request.post('/api/mailbox', { data: letter, headers: { 'x-forwarded-for': '203.0.113.50' } });
    expect(sixth.status()).toBe(429);
    expect((await sixth.json()).error).toBe('The mailbox is full for now. Try again in a few minutes.');
    // The page shows the same message.
    await page.goto('/#contact');
    await page.evaluate(() => ((document.querySelector('input[name="shownAt"]') as HTMLInputElement).value = String(Date.now() - 10_000)));
    await page.route('**/api/mailbox', (r) => r.continue({ headers: { ...r.request().headers(), 'x-forwarded-for': '203.0.113.50' } }));
    await page.fill('#mb-name', 'Ada');
    await page.fill('#mb-email', VISITOR);
    await page.fill('#mb-message', 'One more');
    await page.getByRole('button', { name: 'Seal & send' }).click();
    await expect(page.locator('#mailbox-full')).toBeVisible();
  });

  test('rate limit: a daily cap for the whole site', async ({ page, request }) => {
    await reset(page, '?daily=2');
    const letter = { name: 'Ada', email: VISITOR, message: 'Hi', website: '', shownAt: Date.now() - 10_000 };
    expect((await request.post('/api/mailbox', { data: letter, headers: { 'x-forwarded-for': '198.51.100.1' } })).status()).toBe(200);
    expect((await request.post('/api/mailbox', { data: letter, headers: { 'x-forwarded-for': '198.51.100.2' } })).status()).toBe(200);
    expect((await request.post('/api/mailbox', { data: letter, headers: { 'x-forwarded-for': '198.51.100.3' } })).status()).toBe(429);
  });

  test('honeypot and too-fast letters are refused with an honest message', async ({ page, request }) => {
    await reset(page);
    const hp = await request.post('/api/mailbox', { data: { name: 'Bot', email: VISITOR, message: 'x', website: 'filled', shownAt: Date.now() - 10_000 } });
    expect(hp.status()).toBe(400);
    expect(JSON.stringify(await hp.json())).toContain('looked automated');
    const fast = await request.post('/api/mailbox', { data: { name: 'Bot', email: VISITOR, message: 'x', website: '', shownAt: Date.now() } });
    expect(fast.status()).toBe(400);
    expect((await (await request.get('/__test/sent')).json()).count).toBe(0);
  });
});

test.describe('accessibility (axe, WCAG 2.2 AA)', () => {
  for (const theme of ['lamplit', 'daylight'] as const) {
    test(`plain view has no serious or critical violations (${theme})`, async ({ page }) => {
      await page.goto('/');
      await page.evaluate((t) => localStorage.setItem('pf:theme', t), theme);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
    });
  }

  test('house placeholder has no serious or critical violations', async ({ page }) => {
    await page.goto('/?view=house');
    await expect(page.locator('#house-root').getByRole('button', { name: 'Plain view' })).toBeVisible();
    await page.waitForTimeout(800); // the loading layer has faded
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => v.id)).toEqual([]);
  });

  test('keyboard: every link and button in the plain view can be reached and shows a focus ring', async ({ page }) => {
    await page.goto('/');
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const s = getComputedStyle(el);
        return { tag: el.tagName, text: (el.textContent ?? '').trim().slice(0, 30), outline: s.outlineStyle, width: s.outlineWidth };
      });
      seen.add(`${info.tag}:${info.text}`);
      expect(info.outline, `${info.tag} "${info.text}" has a visible focus ring`).not.toBe('none');
    }
    expect(seen.size).toBeGreaterThan(20);
  });
});

test.describe('credits', () => {
  test('lists the logos line and the originality line', async ({ page }) => {
    await page.goto('/credits/');
    await expect(page.getByText('LinkedIn and GitHub logos belong to their owners and are used unmodified to mark links to those services.')).toBeVisible();
    await expect(page.getByText('Every 3D model and every 2D house render is original, modelled in Blender for this site.')).toBeVisible();
  });
});
