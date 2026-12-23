import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { site } from '../../content/site';
import { ASPECT, FLASK_FACES, flaskFace, heldFlask, type FlaskFace } from '../../src/house/flask-pose';

// The talking flasks (#100).
const calm = { asleep: false, yawning: false, happy: false, mouth: 0 as const, blink: false };
describe('the talking flasks', () => {
  it('has a face for every moment, and a picture of it in both lights', () => {
    expect(flaskFace(calm)).toBe('rest');
    expect(flaskFace({ ...calm, mouth: 2 })).toBe('talk_2');
    expect(flaskFace({ ...calm, happy: true })).toBe('happy');
    expect(flaskFace({ ...calm, happy: true, mouth: 1 })).toBe('happy_talk');
    expect(flaskFace({ ...calm, asleep: true, blink: false })).toBe('blink');
    expect(flaskFace({ ...calm, asleep: true, yawning: true })).toBe('yawn');
    const faces = Object.keys(FLASK_FACES) as FlaskFace[];
    const own = { flask_paper: faces.filter((f) => f !== 'yawn'), flask_ra: faces.filter((f) => !f.startsWith('happy')) };
    for (const mood of ['lamplit', 'daylight'])
      for (const [id, list] of Object.entries(own)) for (const f of list) for (const ext of ['avif', 'webp']) expect(existsSync(`public/art/house2d/${mood}/flasks/${id}_${f}.${ext}`), `${mood} ${id} ${f} ${ext}`).toBe(true);
  });
  it('is held inside the window, whatever its shape', () => {
    for (const [w, h] of [[1440, 790], [1920, 950], [1280, 600], [1024, 768], [390, 844], [360, 640], [820, 1180]] as const) {
      const r = heldFlask(w, h);
      expect(r.width / r.height).toBeCloseTo(ASPECT);
      expect(r.left).toBeGreaterThanOrEqual(0);
      expect(r.left + r.width).toBeLessThanOrEqual(w / h <= 0.8 ? w : w * 0.5);
      expect(r.top).toBeGreaterThanOrEqual(60);
      expect(r.top + r.height).toBeLessThanOrEqual(h);
    }
  });
  it('says only what the resume and the paper say', () => {
    const ui = site.ui as Record<string, string>;
    expect(site.research[0]!.venue).toContain('PSB 2027');
    expect(site.research[0]!.authors.split('., ')).toHaveLength(4); // "Four authors"
    expect(site.experience.research[0]!.dates).toBe('May 2026 to Aug 2026');
    expect(site.experience.research[0]!.bullets.join(' ')).toContain('three public benchmarks');
    for (const [k, v] of Object.entries(ui)) if (k.startsWith('flask.')) expect(v).not.toMatch(/\u2014/);
  });
});
