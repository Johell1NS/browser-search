// What the value of an --expr says: nothing at all, or an empty list.

export function isEmptyResult(v) {
  if (v == null) return true;
  if (typeof v === 'string' && v.trim() === '') return true;
  if (Array.isArray(v) && v.length === 0) return true;
  if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0) return true;
  return false;
}

// An empty list or object (also as a JSON string): the expression ran and found zero elements. Unlike
// null or '' it can be the right answer, e.g. an API with no results.
export function isEmptyList(v) {
  if (typeof v === 'string') return ['[]', '{}'].includes(v.trim());
  return v != null && typeof v === 'object' && Object.keys(v).length === 0;
}
