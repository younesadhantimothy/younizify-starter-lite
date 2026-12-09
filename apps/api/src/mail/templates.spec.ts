import { describe, expect, it } from 'vitest';
import { layout } from './templates';

describe('email layout', () => {
  const brand = { appName: 'Acme', appUrl: 'https://app.acme.test' };

  it('escapes user-supplied text', () => {
    const { html } = layout(
      { heading: '<script>x</script>', paragraphs: ['Tom & "Jerry"'] },
      brand,
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Tom &amp; &quot;Jerry&quot;');
  });

  it('renders the button and a plain-text version', () => {
    const { html, text } = layout(
      { heading: 'Hi', paragraphs: ['Body'], cta: { label: 'Go', url: 'https://x.test/a?b=1' } },
      brand,
    );
    expect(html).toContain('href="https://x.test/a?b=1"');
    expect(text).toContain('Go: https://x.test/a?b=1');
    expect(text).toContain('— Acme');
  });

  it('leaves the button out when there is none', () => {
    expect(layout({ heading: 'Hi', paragraphs: [] }, brand).html).not.toContain('paste this link');
  });
});
