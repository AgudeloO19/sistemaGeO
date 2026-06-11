import type { CrawledPage, SiteFingerprint } from '@geo/shared';

export function detectWordPress(page: CrawledPage): SiteFingerprint {
  const generator =
    extractMeta(page.html, 'generator') ||
    page.headers['x-powered-by'] ||
    null;

  const wpVersion = extractWpVersionFromGenerator(generator);
  const wpHints = hasWordPressHints(page);
  const restApi = extractRestApi(page);
  const theme = extractTheme(page.html);

  const wpDetected = wpVersion !== null || wpHints || restApi !== null;

  return {
    kind: wpDetected ? 'wordpress' : page.statusCode === 200 ? 'static' : 'unknown',
    wordpress: {
      detected: wpDetected,
      version: wpVersion,
      restApi,
      generator,
      theme,
    },
    framework: detectFramework(page),
    cdn: page.headers['cf-ray']
      ? 'Cloudflare'
      : page.headers['x-served-by']?.includes('cache')
        ? 'Fastly'
        : page.headers['x-amz-cf-id']
          ? 'CloudFront'
          : null,
    server: page.headers.server ?? null,
  };
}

function extractMeta(html: string, name: string): string | null {
  const re = new RegExp(
    `<meta\\s+name=["']${name}["']\\s+content=["']([^"']+)["']`,
    'i',
  );
  return html.match(re)?.[1] ?? null;
}

function extractWpVersionFromGenerator(generator: string | null): string | null {
  if (!generator) return null;
  const m = generator.match(/WordPress\s+([\d.]+)/i);
  return m?.[1] ?? null;
}

function hasWordPressHints(page: CrawledPage): boolean {
  const html = page.html;
  return (
    html.includes('/wp-content/') ||
    html.includes('/wp-includes/') ||
    html.includes('wp-json') ||
    /name=["']wordpress/i.test(html)
  );
}

function extractRestApi(page: CrawledPage): string | null {
  // Sólo se considera REST API si está explícitamente declarado:
  // header `Link: <...>; rel="https://api.w.org/"` o el equivalente inline.
  // No usamos fallback ciego al origen para no marcar sitios no-WP como WP.
  const link = page.headers.link ?? '';
  const m = link.match(/<([^>]+)>;\s*rel=["']?https:\/\/api\.w\.org\/["']?/);
  if (m?.[1]) return m[1];
  const inline = page.html.match(
    /<link\s+rel=["']https:\/\/api\.w\.org\/["']\s+href=["']([^"']+)["']/,
  );
  if (inline?.[1]) return inline[1];
  return null;
}

function extractTheme(html: string): string | null {
  const m = html.match(/\/wp-content\/themes\/([^/'"\s]+)/);
  return m?.[1] ?? null;
}

function detectFramework(page: CrawledPage): string | null {
  const html = page.html;
  if (/__NEXT_DATA__/.test(html)) return 'Next.js';
  if (/data-nuxt-ssr/.test(html) || /__NUXT__/.test(html)) return 'Nuxt';
  if (/data-sveltekit/.test(html)) return 'SvelteKit';
  if (/<!-- Gatsby/.test(html)) return 'Gatsby';
  if (/data-astro/.test(html)) return 'Astro';
  if (/generator.*Hugo/i.test(html)) return 'Hugo';
  if (/generator.*Jekyll/i.test(html)) return 'Jekyll';
  if (/generator.*Eleventy/i.test(html)) return 'Eleventy';
  if (/Drupal\.settings/.test(html)) return 'Drupal';
  return null;
}
