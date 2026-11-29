import type { PluginRpcClient } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "../../../src/board/index.js";
import type {
	BoardLayout,
	BoardRow,
	TaskDetail,
} from "../../../src/board/ui.js";
import type { DangerHandlers, StopTarget } from "../../actions/index.js";

export type Rpc = PluginRpcClient<typeof rpcContract>;

export type BoardRpc = Pick<Rpc, "call">;

// useLayout's result: `layout` is the last loaded layout (null until one loads); `error` is the
// `Gaffer: <reason>` of the latest failed fetch. pageLayout decides what renders (ADR 0022).
export interface LayoutQuery {
	layout: BoardLayout | null;
	error: string | null;
}

// One Approve click: shown as merging while `reason` is unset, back in review with `reason`
// once the approval was refused, paused or not picked up.
export interface Approval {
	since: number;
	reason?: string;
}

export interface BoardSnapshot {
	rows: BoardRow[] | null;
	error: string | null;
	approvals: Readonly<Record<string, Approval>>;
	highlighted: ReadonlySet<string>;
}

export interface NewTask {
	tracker?: string;
	title: string;
	description?: string;
	start: boolean;
	// The task's own preset (ADR 0090); absent runs on the project's.
	preset?: string;
}

// A person's move of `key` to a stage id: the refusal message, or null once the server took it.
export type MoveTask = (key: string, to: string) => Promise<string | null>;

export interface BoardStore {
	subscribe(listener: () => void): () => void;
	getSnapshot(): BoardSnapshot;
	refetch(): void;
	// A `gaffer-changed` event: ignored while a local action is pending, whose own refetch follows.
	changed(): void;
	act<Result>(action: () => Promise<Result>): Promise<Result>;
	report(cause: unknown): void;
	// Optimistic move to a stage id; if the server refuses it, only that row goes back and the refusal is
	// returned (null on success).
	move: MoveTask;
	// A new task in `input.tracker` (the board's own when absent; required on "all projects"), in todo
	// when `start`, else in the backlog.
	create(input: NewTask): Promise<TaskDetail>;
	approve(key: string): Promise<TaskDetail>;
	// The error message, or null on success.
	stop(key: string, to: StopTarget): Promise<string | null>;
	dangerFor(key: string): DangerHandlers;
	// A person is about to change `key` outside the board, so its next status change is not highlighted as gaffer's.
	markHuman(key: string): void;
	dispose(): void;
}
