import { describe, expect, it } from 'vitest';
import { readmeBlocks } from '../../scripts/readme-blocks';

const URL = 'https://github.com/someone/Repo';
const all = (md: string) => JSON.stringify(readmeBlocks(md, 'Repo', URL));

describe('README blocks (the folder card highlight)', () => {
  it('keeps headings, paragraphs, lists and code, under the card title', () => {
    const r = readmeBlocks('# Repo\n\nIntro **bold** and `code`.\n\n## Setup\n\n- one\n- two\n\n```sh\nnpm i\n```\n', 'Repo', URL)!;
    expect(r.blocks.map((b) => b.k)).toEqual(['p', 'h', 'ul', 'code']); // the title repeating the repo name goes
    expect(r.blocks[1]).toMatchObject({ k: 'h', level: 5 });
    expect(r.more).toBe(false);
  });

  it('drops raw HTML, images and badges: nothing can load or run', () => {
    const s = all('<p align="center"><img src="https://x.io/a.png"></p>\n\n[![CI](https://x.io/b.svg)](https://x.io)\n\n![shot](shot.png)\n\n<script>alert(1)</script>Hello');
    expect(s).not.toMatch(/<|img|svg|png|script/i);
    expect(s).toContain('Hello');
  });

  it('only links to https; a path in the repo goes to its GitHub page; other schemes are text', () => {
    const r = readmeBlocks('[a](https://ok.dev) [b](docs/x.md) [c](javascript:alert(1)) [d](http://plain.dev)', 'Repo', URL)!;
    const links = JSON.stringify(r.blocks).match(/"href":"[^"]+"/g);
    expect(links).toEqual(['"href":"https://ok.dev"', `"href":"${URL}/blob/HEAD/docs/x.md"`]);
  });

  it('follows the copy rules: no em dashes, no email addresses or phone numbers', () => {
    const s = all('Fast — and small.\n\nMail me at someone@example.com\n\nCall 416 555 0123 4\n\nThe end');
    expect(s).not.toContain('—');
    expect(s).not.toMatch(/example\.com|555/);
    expect(s).toContain('The end');
  });

  it('cuts a long README short and says there is more', () => {
    const long = Array.from({ length: 80 }, (_, i) => `Paragraph ${i} ${'words '.repeat(12)}`).join('\n\n');
    const r = readmeBlocks(long, 'Repo', URL)!;
    expect(r.more).toBe(true);
    expect(r.blocks.length).toBeLessThan(80);
  });

  it('turns a table into a list, without its header row', () => {
    const r = readmeBlocks('| Layer | Tech |\n|---|---|\n| UI | React |\n| Model | XGBoost |', 'Repo', URL)!;
    expect(r.blocks).toEqual([{ k: 'ul', items: [[{ t: 'text', v: 'UI · React' }], [{ t: 'text', v: 'Model · XGBoost' }]] }]);
  });
});
