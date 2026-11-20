import type EmbeddedPostgres from "embedded-postgres";

export type Core = Pick<
	typeof import("gaffer"),
	"flow" | "create" | "call" | "update" | "getTask" | "listTasks" | "startCore"
>;

export type CoreHandle = Awaited<ReturnType<Core["startCore"]>>;

export type PostgresConstructor = typeof EmbeddedPostgres;

export type Postgres = { databaseUrl: string; stop: () => Promise<void> };

// Where a Postgres listens and keeps its data; tests use their own so the installed plugin keeps its port.
export type PostgresPlace = { port: number; dataDir: string };

export enum CoreStatus {
	Starting = "starting",
	Ready = "ready",
	Failed = "failed",
	Stopped = "stopped",
}

// Which start this is (1 the first) and, while waiting after a failed one, when the next begins (ms).
export type CoreRetry = { attempt: number; at: number | null };

export type CoreRuntime = {
	status: CoreStatus;
	message: string | null;
	// Absent on the first start; set from the second one on (ADR 0076).
	retry?: CoreRetry | null;
};

export type CoreSteps = {
	load: () => Promise<Pick<Core, "startCore">>;
	startPostgres: () => Promise<Postgres>;
};
