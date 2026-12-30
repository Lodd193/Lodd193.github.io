// Checks that every page has the security policy, and nothing that the policy would block.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Only code, styles, fonts and pictures from this site can load. The one outside address is where visits are counted.
// Style attributes are allowed, because the charts use them to set their sizes, but <style> blocks are not.
const POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "style-src-elem 'self'",
  "img-src 'self' https://richardlodderai.goatcounter.com",
  "connect-src 'self' https://richardlodderai.goatcounter.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
const TAG = `<meta http-equiv="Content-Security-Policy" content="${POLICY}" />`;

const pages = readdirSync(import.meta.dirname, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html') && !/(^|[\\/])(node_modules|\.[^\\/]+)[\\/]/.test(file))
  .map((file) => ({ file, html: readFileSync(new URL(file.replaceAll('\\', '/'), import.meta.url), 'utf8') }));

test('every page has the policy, before anything it controls', () => {
  assert.ok(pages.length > 20);
  for (const { file, html } of pages) {
    assert.equal(html.split('Content-Security-Policy').length, 2, `${file} must have the policy once`);
    const start = html.slice(0, html.indexOf(TAG));
    assert.ok(html.includes(TAG), `${file} has a different policy`);
    assert.doesNotMatch(start, /<(link|script|style|base|img)\b/, `${file} must have the policy first`);
  }
});

test('no page has code or styles that the policy would block', () => {
  for (const { file, html } of pages) {
    for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
      // Search engines read application/ld+json. Browsers don't run it, so the policy leaves it alone.
      assert.match(tag, / src="(?!\w+:|\/\/)|type="application\/ld\+json"/, `${file}: put this code in a file: ${tag}`);
    }
    assert.doesNotMatch(html, /<style\b/, `${file}: put styles in a file`);
    assert.doesNotMatch(html, /<[^>]+\son\w+=/, `${file}: put this code in a file`);
    assert.doesNotMatch(
      html,
      /<(img|link rel="(stylesheet|icon)")[^>]+(src|href)="(\w+:|\/\/)/,
      `${file}: outside file`,
    );
  }
});
