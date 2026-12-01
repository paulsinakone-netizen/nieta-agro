/**
 * Données fictives isolées (démo / offline / simulations).
 *
 * En production : `VITE_DATA_SOURCE=api` → ce module n'est plus injecté.
 * En simulation : `VITE_DATA_SOURCE=mock` → force ce catalogue.
 */
export { MOCK_ANNONCES, getMockAnnonces } from "./annonces";
