// bb answers 404 "Project not found" for a project that was deleted there. Anything else (a timeout, a
// refused connection, a 5xx) says nothing about the project and is not "gone".
export const isGone = (error: unknown): boolean =>
	/\b404\b|project\b.*\bnot found/i.test(
		error instanceof Error ? error.message : String(error),
	);
