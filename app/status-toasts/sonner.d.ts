// The host provides sonner at run time; this is the part the toasts use.
declare module "sonner" {
	export const toast: {
		warning: (message: string) => void;
		info: (message: string) => void;
		success: (message: string) => void;
	};
}
