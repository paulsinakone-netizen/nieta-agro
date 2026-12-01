/**
 * Couche données Nièta Agro.
 *
 * Permute mock ↔ API via `VITE_DATA_SOURCE` (voir `./config`)
 * sans modifier les écrans React.
 */
export { DATA_SOURCE, allowMockFallback, useMockDataForced, type DataSourceMode } from "./config";
export { getMockAnnonces, MOCK_ANNONCES } from "./mocks";
