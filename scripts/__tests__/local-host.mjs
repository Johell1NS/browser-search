// Loaded before the scripts by matrix.test.mjs when Camofox reaches this computer by name (host.docker.internal, with
// Docker Desktop). On the computer itself that name depends on the hosts file: it can be missing (macOS) or be an old
// address (Windows, after a change of network). Here it is always 127.0.0.1, for Node.js and for CloakBrowser.

import childProcess from 'node:child_process';
import dns from 'node:dns';
import { syncBuiltinESMExports } from 'node:module';

const NAME = process.env.BROWSER_SEARCH_TEST_LOCAL_NAME;

if (NAME) {
  const lookup = dns.lookup;
  dns.lookup = (host, ...rest) => lookup(host === NAME ? '127.0.0.1' : host, ...rest);
  const spawn = childProcess.spawn;
  childProcess.spawn = (command, args, ...rest) => spawn(
    command,
    Array.isArray(args) && args.some((a) => String(a).startsWith('--remote-debugging-')) ? [`--host-resolver-rules=MAP ${NAME} 127.0.0.1`, ...args] : args,
    ...rest,
  );
  syncBuiltinESMExports();
}
