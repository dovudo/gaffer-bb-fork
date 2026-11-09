import { z } from "zod";
import { defaultSettings } from "./defaults.js";
import { checkedSettingsSchema } from "./schema.js";
import type { Settings, SettingsPatch } from "./types.js";

// Fails with an empty-path issue for an array, null or a primitive.
const overrides = z.record(z.string(), z.unknown());

// The stored overrides merged over the defaults and validated; throws a ZodError.
// A stored value that is not a plain object (array, null, primitive) fails with an
// empty-path issue, so its hint is `--reset` only.
export const resolveSettings = (stored: unknown): Settings =>
	checkedSettingsSchema.parse({
		...defaultSettings,
		...overrides.parse(stored),
	});

// The stored overrides with a validated patch applied. `stored` is `{}` for a missing
// row or with reset; any other value that is not a plain object throws a ZodError with
// an empty path (never discarded), so only `--reset` replaces it. Stored keys are kept
// as they are, so a patch can repair a bad field and unknown keys still fail in
// resolveSettings. Patch keys whose value is `undefined` are ignored (zod keeps them);
// every defined value, `null` included, overrides the stored one.
export const mergePatch = (
	stored: unknown,
	patch: SettingsPatch,
): Record<string, unknown> => ({
	...overrides.parse(stored),
	...Object.fromEntries(
		Object.entries(patch).filter(([, value]) => value !== undefined),
	),
});
