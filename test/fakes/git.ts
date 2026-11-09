import { vi } from "vitest";
import type { Git } from "../../src/git/index.js";

// A Git that succeeds with plausible values; tests override single functions.
export const fakeGit = (overrides: Partial<Git> = {}): Git => ({
	exec: vi.fn(async () => ({ ok: true, code: 0, stdout: "", output: "" })),
	run: vi.fn(async () => ({ ok: true, code: 0, stdout: "", output: "" })),
	ensureWorktree: vi.fn(async () => ({ reused: false })),
	removeWorktree: vi.fn(async () => true),
	addDetachedWorktree: vi.fn(async () => {}),
	revParse: vi.fn(async () => "abc1234567"),
	headOf: vi.fn(async () => "abc1234567"),
	isDirty: vi.fn(async () => false),
	commitAll: vi.fn(async () => {}),
	aheadCount: vi.fn(async () => 1),
	commitLines: vi.fn(async () => ["abc1234 work"]),
	diffStat: vi.fn(async () => "a | 1 +"),
	numstat: vi.fn(async () => []),
	rebaseOnto: vi.fn(async () => ({ ok: true as const })),
	fastForward: vi.fn(async () => ({ ok: true, output: "" })),
	revertRange: vi.fn(async () => ({ ok: true as const })),
	isClean: vi.fn(async () => true),
	branchOf: vi.fn(async () => "main"),
	...overrides,
});
