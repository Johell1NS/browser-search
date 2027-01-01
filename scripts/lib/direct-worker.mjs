// The thread where direct.mjs has the pages read: one that never ends, or that takes too much memory, is stopped there.

import { parentPort } from 'node:worker_threads';
import { readHtml } from './static-page.mjs';

parentPort.on('message', ({ html, url, frame }) => {
  let page;
  try { page = readHtml(html, url, { frame }); } catch (err) { page = { error: String(err?.message || err).slice(0, 200) }; }
  parentPort.postMessage(page);
});
