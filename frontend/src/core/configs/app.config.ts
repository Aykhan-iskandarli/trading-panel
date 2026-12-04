export const environment = {
    applicationName: 'zen-chart',
    // Empty = same origin; in dev, vite proxies /api to the FastAPI backend.
    apiMain: import.meta.env.VITE_API_URL ?? '',
    production: import.meta.env.PROD,
};
