/** The next page added to the rows on screen; a row sent again is updated. */
export function appendRows<T extends { id?: unknown }>(
  rows: T[],
  page: T[],
): T[] {
  const incoming = new Map(page.map((row) => [row.id, row]));
  const kept = rows.map((row) => {
    const next = incoming.get(row.id);
    if (next) incoming.delete(row.id);
    return next ?? row;
  });
  return [...kept, ...incoming.values()];
}
