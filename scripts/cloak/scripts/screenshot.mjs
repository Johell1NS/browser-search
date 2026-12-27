// Save a screenshot of a URL.
// Usage: node cloak-script.mjs --script scripts/screenshot.mjs [launch options]
// Pass URL as second positional arg or via --url flag.

import { randomUUID } from 'node:crypto';
import { blockedRedirect, blockedUrl, localAllowed } from '../lib/url-validation.mjs';
import { passInterstitial } from '../../lib/interstitial.mjs';

export default async ({ page }) => {
  const url = process.argv.find(a => a.startsWith('http')) || 'https://example.com';

  // Addresses of this computer and of the local network are refused, also when a redirect leads there
  const blocked = await blockedUrl(url);
  if (blocked) throw new Error(blocked);

  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  const redirect = localAllowed() ? null : await blockedRedirect(url, page.url());
  if (redirect) throw new Error(redirect);
  await page.waitForTimeout(1000);
  await passInterstitial((e) => page.evaluate(e), () => page.waitForTimeout(1000), 25000);

  // Secure filename — random UUID instead of predictable timestamp
  const filename = `cloak-shot-${randomUUID()}.png`;
  await page.screenshot({ path: filename, fullPage: process.argv.includes('--fullpage') });

  const title = await page.title();
  return { title, url: page.url(), screenshot: filename };
};
