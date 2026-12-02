import type { Preset } from "../store/index.js";
import type { Threads } from "../threads/index.js";

// The plugin KV key of the manager's one thread (stored as ManagerThread).
export const MANAGER_KEY = "manager:thread";
export const MANAGER_TITLE = "Gaffer · менеджер";
export const MANAGER_PROVIDER = "claude-code";
export const MANAGER_MODEL = "claude-opus-5-5";

export type ManagerKv = {
	get(key: string): Promise<unknown>;
	set(key: string, value: unknown): Promise<void>;
};

// Where the manager's thread runs: the bb project, the directory (the plugin's own source checkout), and a
// sentence for the panel when it runs somewhere else than intended.
export type ManagerPlace = {
	projectId: string;
	workdir: string | null;
	note: string | null;
	// A bb environment whose directory holds `workdir`: the thread reuses it (a Personal project thread must run
	// in a personal workspace, so an unmanaged path there is refused).
	environmentId?: string;
};

// What the panel shows: the thread to embed and the place note.
export type ManagerThread = { threadId: string; note: string | null };

// The board in short, as the prime prompt and «Обновить контекст» give it.
export type BoardSnapshot = {
	projects: {
		prefix: string;
		name: string;
		lanes: { title: string; count: number }[];
	}[];
	waiting: {
		key: string;
		title: string;
		question: string;
		recommended: string | null;
	}[];
	running: { key: string; title: string; lane: string }[];
	goals: { key: string; title: string; done: number; total: number }[];
};

// A visible bb thread in a directory, or with none (`workdir` null: the Personal fallback).
export type ManagerSpawn = {
	projectId: string;
	preset: Preset;
	title: string;
	prompt: string;
	workdir: string | null;
	hostId: string;
	environmentId?: string;
};

export type ManagerDeps = {
	kv: ManagerKv;
	threads: Pick<Threads, "archive" | "get" | "send" | "resolveHostId">;
	spawn: (input: ManagerSpawn) => Promise<string>;
	place: () => Promise<ManagerPlace>;
	// The Personal project, where the manager falls back to when its own place cannot start a thread.
	personal: () => Promise<string>;
	snapshot: () => Promise<BoardSnapshot>;
	warn: (message: string) => void;
};
