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

export type CoreRuntime = { status: CoreStatus; message: string | null };

export type CoreSteps = {
	load: () => Promise<Pick<Core, "startCore">>;
	startPostgres: () => Promise<Postgres>;
};
