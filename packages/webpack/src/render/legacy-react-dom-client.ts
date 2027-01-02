// React < 18 has no `react-dom/client` entry point. Batfish aliases
// `react-dom/client` to this module so the client entry can import the modern
// root API unconditionally while still falling back to legacy `react-dom`
// rendering when these exports are undefined.
export const createRoot: any = undefined;
export const hydrateRoot: any = undefined;
