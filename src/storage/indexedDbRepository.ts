import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { AppData } from '../domain/types'
import type { Repository } from './repository'

interface Schema extends DBSchema {
  state: { key: string; value: AppData }
}

const KEY = 'app'

export class IndexedDbRepository implements Repository {
  private db: Promise<IDBPDatabase<Schema>>

  constructor(name = 'huiswerkplanner') {
    this.db = openDB<Schema>(name, 1, {
      upgrade(db) {
        db.createObjectStore('state')
      },
    })
  }

  async load(): Promise<AppData | null> {
    return (await (await this.db).get('state', KEY)) ?? null
  }

  async save(data: AppData): Promise<void> {
    await (await this.db).put('state', data, KEY)
  }

  async requestPersistence(): Promise<boolean> {
    try {
      return (await navigator.storage?.persist?.()) ?? false
    } catch {
      return false
    }
  }
}
