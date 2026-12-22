import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import viteConfig from '../../vite.config';

describe('toolchain contracts', () => {
  it('builds relative asset URLs without production sourcemaps', () => {
    expect(viteConfig.base).toBe('./');
    expect(viteConfig.build?.sourcemap).toBe(false);
  });

  it('keeps the diagnostic bootstrap mount and live status in the HTML', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    expect(html).toContain('id="game"');
    expect(html).toContain('role="status"');
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('src="/src/main.ts"');
  });
});
