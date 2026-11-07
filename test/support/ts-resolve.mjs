// Lets plain node run the repository's TypeScript in a test worker: a relative `.js` import
// from a `.ts` file loads the `.ts` file next to it.
export const resolve = async (specifier, context, next) => {
	const fromTs = context.parentURL?.endsWith(".ts") ?? false;

	if (fromTs && specifier.startsWith(".") && specifier.endsWith(".js")) {
		return next(`${specifier.slice(0, -3)}.ts`, context);
	}

	return next(specifier, context);
};
