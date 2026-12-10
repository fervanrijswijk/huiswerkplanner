import type { AppData } from '../domain/types'

/**
 * Dunne opslaglaag. De MVP gebruikt IndexedDB op het toestel; later komt hier een
 * implementatie met een API naar MongoDB voor in de plaats. Schermen en planner veranderen niet.
 */
export interface Repository {
  load(): Promise<AppData | null>
  save(data: AppData): Promise<void>
  /** Vraagt de browser om de data niet automatisch op te ruimen. */
  requestPersistence(): Promise<boolean>
}
