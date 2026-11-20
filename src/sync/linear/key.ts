import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

export const KEY_NAME = "LINEAR_API_KEY";

// ~/.config/gaffer-bb/sync.env on the machine of the bb server (mode 600, written by the owner).
export const syncEnvPath = () =>
	join(homedir(), ".config", "gaffer-bb", "sync.env");

// The key from the text of an env file: `LINEAR_API_KEY=…`, `export` and quotes allowed; null without one.
export const keyFromEnv = (text: string): string | null => {
	for (const line of text.split(/\r?\n/)) {
		const match = /^\s*(?:export\s+)?LINEAR_API_KEY\s*=\s*(.*)$/.exec(line);
		const value = match?.[1]
			?.trim()
			.replace(/^(["'])(.*)\1$/, "$2")
			.trim();

		if (value) {
			return value;
		}
	}

	return null;
};

// Read at call time, never cached or logged; a missing file reads as no key.
export type KeySource = () => Promise<string | null>;

export const fileKey =
	(path: string): KeySource =>
	async () => {
		try {
			return keyFromEnv(await readFile(path, "utf8"));
		} catch {
			return null;
		}
	};
