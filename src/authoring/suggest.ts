/**
 * Edit distance stays below a third of the written key, so a typo resolves and an unrelated word
 * does not: the author must not be sent to a field they never meant.
 */
export function nearestName(key: string, names: Iterable<string>): string | undefined {
  if (key.length > 100) return undefined;
  let tied = false;
  let best: { readonly name: string; readonly distance: number } | undefined;
  for (const name of names) {
    const distance = editDistance(key.toLowerCase(), name.toLowerCase());
    if (best === undefined || distance < best.distance) {
      best = { name, distance };
      tied = false;
    } else if (distance === best.distance) tied = true;
  }
  if (best === undefined || tied) return undefined;
  return best.distance <= Math.max(1, Math.floor(key.length / 3)) ? best.name : undefined;
}

function editDistance(left: string, right: string): number {
  let previous = Array.from({ length: right.length + 1 }, (_value, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const substitution =
        (previous[rightIndex - 1] ?? 0) + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1);
      current.push(
        Math.min(substitution, (previous[rightIndex] ?? 0) + 1, (current[rightIndex - 1] ?? 0) + 1),
      );
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}
