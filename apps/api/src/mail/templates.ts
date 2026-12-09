const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );

export interface EmailContent {
  heading: string;
  /** One string per paragraph. Plain text; it is escaped. */
  paragraphs: string[];
  cta?: { label: string; url: string };
  footer?: string;
}

export interface Branding {
  appName: string;
  appUrl: string;
  /** Button colour. */
  accent?: string;
}

/**
 * Inline-styled email layout that renders in Gmail, Outlook and Apple Mail.
 * Change the colours and footer here to rebrand every email at once.
 */
export function layout(content: EmailContent, brand: Branding) {
  const accent = brand.accent ?? '#2b5bd7';
  const paragraphs = content.paragraphs
    .map((p) => `<p style="font-size:15px;line-height:1.55;margin:0 0 16px">${escape(p)}</p>`)
    .join('\n      ');
  const cta = content.cta
    ? `<p style="margin:8px 0 24px"><a href="${escape(content.cta.url)}" style="display:inline-block;background:${accent};color:#fff;text-decoration:none;padding:12px 20px;border-radius:6px;font-weight:bold">${escape(content.cta.label)}</a></p>
      <p style="font-size:13px;color:#616e7c;margin:0 0 8px">Or paste this link into your browser:<br><span style="word-break:break-all">${escape(content.cta.url)}</span></p>`
    : '';
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2933">
  <table role="presentation" width="100%" style="max-width:520px;margin:0 auto">
    <tr><td style="padding:0 0 16px;font-size:18px;font-weight:bold;color:#1f2933">${escape(brand.appName)}</td></tr>
    <tr><td style="background:#fff;border-radius:8px;padding:32px">
      <h1 style="font-size:20px;margin:0 0 16px">${escape(content.heading)}</h1>
      ${paragraphs}
      ${cta}
      ${content.footer ? `<p style="font-size:13px;color:#616e7c;margin:16px 0 0">${escape(content.footer)}</p>` : ''}
    </td></tr>
    <tr><td style="padding:16px 0;font-size:12px;color:#7b8794;text-align:center">
      <a href="${escape(brand.appUrl)}" style="color:#7b8794">${escape(brand.appName)}</a>
    </td></tr>
  </table>
</body></html>`;
  const text = [
    content.heading,
    ...content.paragraphs,
    content.cta ? `${content.cta.label}: ${content.cta.url}` : '',
    content.footer ?? '',
    `— ${brand.appName}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  return { html, text };
}
