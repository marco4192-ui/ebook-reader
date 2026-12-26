// Stellt den initialen Zustand des Stores nach jedem Test wieder her.
//
// Wichtig: Test-Dateien importieren zuerst './setup' (localStorage-Stub),
// danach erst dieses Modul, da hier der Store geladen wird.

import { useBookStore } from '../src/lib/book-store';

const pristine = useBookStore.getState();

export function resetStore(): void {
  useBookStore.setState(pristine, true);
}
