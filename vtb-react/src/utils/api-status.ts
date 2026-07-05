type ApiStatus = {
    isReady: boolean;
    isAuthenticated: boolean | null;
};

const status: ApiStatus = {
    isReady: false,
    isAuthenticated: null,
};

let resolveReady: (() => void) | null = null;
const readyPromise = new Promise<void>((resolve) => {
    resolveReady = resolve;
});

export const waitForApiReady = async (): Promise<void> => {
    if (status.isReady) return;
    await readyPromise;
};

export const markApiAsReady = (authenticated: boolean | null = null) => {
    status.isReady = true;
    status.isAuthenticated = authenticated;
    if (resolveReady) {
        resolveReady();
        resolveReady = null;
    }
};

export const getApiStatus = (): ApiStatus => ({ ...status });