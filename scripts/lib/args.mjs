// Checks on the command line shared by the scripts. A wrong option that is ignored, or read as another value, gives a
// result that looks right: it is an error, given before anything is read.

// "--name=value" is the same as "--name value".
export function splitEquals(args) {
  return args.flatMap((a) => {
    const m = /^(--[a-z][\w-]*)=([^]*)$/i.exec(a);
    return m ? [m[1], m[2]] : [a];
  });
}

const flat = (name) => name.toLowerCase().replace(/[^a-z]/g, '');

export function unknownOption(name, known) {
  const n = flat(name);
  const near = known.filter((k) => {
    const other = flat(k);
    let same = 0; // letters in common at the beginning
    while (same < Math.min(n.length, other.length) && n[same] === other[same]) same++;
    return n.length > 2 && (other.includes(n) || same >= Math.max(4, Math.min(n.length, other.length) * 0.6));
  });
  return `unknown option ${name}; ${near.length ? `did you mean ${near.join(' or ')}?` : `the options are ${known.join(', ')}`}`;
}

// The value of a numeric option: { value }, or { error } when it is not a whole number ("5k", "ten", "-1", missing).
export function wholeNumber(name, raw, unit = '') {
  if (raw !== undefined && /^\d+$/.test(String(raw).trim())) return { value: Number(raw) };
  const what = `${name} needs a whole number${unit ? ` of ${unit}` : ''}`;
  return { error: `${what}${raw === undefined ? '' : `, not "${raw}"`}` };
}

// An address written without its scheme ("example.com/page"). Anything else that is not one is reported, not skipped.
export function withScheme(arg) {
  return /^(?:[\p{L}\p{N}_](?:[\p{L}\p{N}_-]*[\p{L}\p{N}])?\.)+\p{L}{2,}(?::\d+)?(?:[/?#]|$)/u.test(arg) ? `https://${arg}` : arg;
}
