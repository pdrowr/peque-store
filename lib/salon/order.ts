export function moveTo(ids: string[], id: string, target: string): string[] {
  const at = ids.indexOf(target);
  if (at < 0 || !ids.includes(id)) return ids;
  const rest = ids.filter((other) => other !== id);
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}
