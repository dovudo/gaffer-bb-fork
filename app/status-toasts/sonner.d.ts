// The host provides sonner at run time; this is the part the toasts use. `action` is sonner's toast button
// (the Undo of a move).
declare module "sonner" {
	export interface ToastOptions {
		action?: { label: string; onClick: () => void };
	}

	export const toast: {
		warning: (message: string, options?: ToastOptions) => void;
		info: (message: string, options?: ToastOptions) => void;
		success: (message: string, options?: ToastOptions) => void;
		error: (message: string, options?: ToastOptions) => void;
	};
}
