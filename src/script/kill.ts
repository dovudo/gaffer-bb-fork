const isGone = (error: unknown) =>
	error instanceof Error && "code" in error && error.code === "ESRCH";

// SIGKILL to the whole process group of a detached child; a gone group (ESRCH) is ignored.
export const killGroup = (pid: number): void => {
	try {
		process.kill(-pid, "SIGKILL");
	} catch (error) {
		if (!isGone(error)) {
			throw error;
		}
	}
};
