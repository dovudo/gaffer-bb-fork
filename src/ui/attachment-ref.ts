export const isInlineImageRef = (ref: string, origin: string) => {
	const value = ref.trim();

	if (/^data:image\//i.test(value)) {
		return true;
	}
	if (!/^https?:\/\//i.test(value)) {
		return false;
	}

	try {
		return new URL(value).origin === origin;
	} catch {
		return false;
	}
};
