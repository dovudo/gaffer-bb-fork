const escaped = (id: string) => id.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");

// Whether the text names the criterion id as a word (c2 is in "fix c2 and c5", not in "c20").
export const mentions = (text: string, id: string): boolean =>
	new RegExp(`(^|[^A-Za-z0-9_-])${escaped(id)}($|[^A-Za-z0-9_-])`).test(text);
