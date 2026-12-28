/** Adds `item` to the list, or removes it if it is already there. */
export function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

const AND_LIST = new Intl.ListFormat("en", { type: "conjunction" });

/** Joins items the way a sentence would: "a", "a and b", or "a, b, and c". */
export function joinWithAnd(items: string[]): string {
  return AND_LIST.format(items);
}
