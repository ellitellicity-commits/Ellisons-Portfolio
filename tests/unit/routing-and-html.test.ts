import { describe, expect, it } from 'vitest';
import { decideView, isPhone, type RouteInput } from '../../src/boot/route';
import { checkHtml } from '../../src/content/html-checks';
import { robotsHeaders } from '../../middleware';
import middleware from '../../middleware';

const desktop: RouteInput = { param: null, saved: null, width: 1440, coarse: false, shortSide: 900, saveData: false, deviceMemory: 8, houseShipped: false };
const phone: RouteInput = { ...desktop, width: 390, coarse: true, shortSide: 390 };

describe('device routing', () => {
  it('detects phones, including a phone turned sideways', () => {
    expect(isPhone(390, true, 390)).toBe(true);
    expect(isPhone(844, true, 390)).toBe(true); // landscape phone
    expect(isPhone(1024, true, 768)).toBe(false); // tablet
    expect(isPhone(1440, false, 900)).toBe(false);
  });

  it('lands in the plain view until the 2D house ships', () => {
    expect(decideView(desktop).view).toBe('plain');
    expect(decideView(phone).view).toBe('plain');
  });

  it('lands in the 2D house once it ships, on desktops and phones alike', () => {
    expect(decideView({ ...desktop, houseShipped: true }).view).toBe('house');
    expect(decideView({ ...phone, houseShipped: true }).view).toBe('house');
  });

  it('never routes a phone to 3D: ?view=3d falls back to the 2D house placeholder', () => {
    const r = decideView({ ...phone, param: '3d' });
    expect(r).toMatchObject({ view: 'house', phone: true, offer3d: false });
    expect(decideView({ ...phone, saved: '3d', houseShipped: true }).view).toBe('house');
  });

  it('honours ?view= over the saved view, and ignores unknown values', () => {
    expect(decideView({ ...desktop, param: 'house', saved: 'plain' }).view).toBe('house');
    expect(decideView({ ...desktop, param: 'plain', saved: 'house' }).view).toBe('plain');
    expect(decideView({ ...desktop, param: 'banana', saved: 'house' }).view).toBe('house');
  });

  it('sends weak devices to the light 2D house once it ships (#40), flagged as weak', () => {
    expect(decideView({ ...desktop, houseShipped: true, saveData: true })).toMatchObject({ view: 'house', weak: true });
    expect(decideView({ ...desktop, houseShipped: true, deviceMemory: 2 }).view).toBe('house');
    expect(decideView({ ...desktop, saveData: true }).view).toBe('plain'); // before it ships, everyone is in the plain view
  });

  it('never routes to the plain view once the house ships, even if it was saved or asked for (#40)', () => {
    expect(decideView({ ...desktop, houseShipped: true, saved: 'plain' }).view).toBe('house');
    expect(decideView({ ...desktop, houseShipped: true, param: 'plain' }).view).toBe('house');
    // preview and dev builds keep ?view=plain for tests; it is never saved or linked
    expect(decideView({ ...desktop, houseShipped: true, param: 'plain', plainParam: true }).view).toBe('plain');
    expect(decideView({ ...desktop, houseShipped: true, saved: 'plain', plainParam: true }).view).toBe('house');
  });
});

describe('noindex', () => {
  it('previews get X-Robots-Tag: noindex, production does not', () => {
    expect(robotsHeaders('preview')).toEqual({ 'X-Robots-Tag': 'noindex, nofollow' });
    expect(robotsHeaders(undefined)).toEqual({ 'X-Robots-Tag': 'noindex, nofollow' });
    expect(robotsHeaders('production')).toEqual({});
  });

  it('the middleware passes the request on with the header (preview) or without it (production)', () => {
    const prev = process.env.VERCEL_ENV;
    process.env.VERCEL_ENV = 'preview';
    const p = middleware(new Request('https://x.vercel.app/'));
    expect(p.headers.get('x-middleware-next')).toBe('1');
    expect(p.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    process.env.VERCEL_ENV = 'production';
    expect(middleware(new Request('https://x.vercel.app/')).headers.get('x-robots-tag')).toBeNull();
    process.env.VERCEL_ENV = prev;
  });
});

describe('built HTML checks', () => {
  const ok = '<html><head><meta name="robots" content="noindex, nofollow"></head><body><p>Hi</p></body></html>';
  const rulesOf = (html: string, production = false) => checkHtml(html, { production }).map((i) => i.rule);

  it('passes a clean preview page', () => {
    expect(rulesOf(ok)).toEqual([]);
  });

  it('fails a caption that is not italic, or ends with a period', () => {
    expect(rulesOf(ok.replace('<p>Hi</p>', '<figure><figcaption>At the beach</figcaption></figure>'))).toContain('caption-italic');
    expect(rulesOf(ok.replace('<p>Hi</p>', '<figure><figcaption><em>At the beach.</em></figcaption></figure>'))).toContain('caption-no-period');
    expect(rulesOf(ok.replace('<p>Hi</p>', '<figure><figcaption class="caption"><em>At the beach</em></figcaption></figure>'))).toEqual([]);
  });

  it('fails images without alt, content images with empty alt, and iframes', () => {
    expect(rulesOf(ok.replace('<p>Hi</p>', '<img src="/x.png">'))).toContain('alt-required');
    expect(rulesOf(ok.replace('<p>Hi</p>', '<img src="/photos/a.jpg" alt="">'))).toContain('alt-required');
    expect(rulesOf(ok.replace('<p>Hi</p>', '<img class="badge" src="/brand/a.svg" alt="">'))).toEqual([]);
    expect(rulesOf(ok.replace('<p>Hi</p>', '<iframe src="https://github.com"></iframe>'))).toContain('no-iframes');
  });

  it('fails an external link that skips the leave rule', () => {
    expect(rulesOf(ok.replace('<p>Hi</p>', '<a href="https://github.com">x</a>'))).toContain('leave-rule');
    expect(rulesOf(ok.replace('<p>Hi</p>', '<a href="https://github.com" target="_blank" rel="noopener noreferrer" data-leave="github">x</a>'))).toEqual([]);
  });

  it('requires noindex on previews and forbids it in production', () => {
    expect(rulesOf('<p>Hi</p>')).toContain('preview-noindex');
    expect(rulesOf(ok, true)).toContain('production-indexable');
    expect(rulesOf('<p>Hi</p>', true)).toEqual([]);
  });

  it('finds em dashes, phone numbers and email addresses in page text', () => {
    expect(rulesOf(ok.replace('Hi', `Hi ${String.fromCharCode(0x2014)} there`))).toContain('no-em-dash');
    expect(rulesOf(ok.replace('Hi', `Call ${['905', '555', '0100'].join('.')}`))).toContain('no-phone-number');
    expect(rulesOf(ok.replace('Hi', ['a', 'b.co'].join('@')))).toContain('no-email-address');
  });
});
