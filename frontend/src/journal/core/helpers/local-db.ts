import {environment} from 'journal/core/configs/app.config';

// Backend yoxdur deyə data brauzerin IndexedDB-sində saxlanılır (localStorage-ın ~5 MB
// limiti trade şəkilləri üçün çatmır). Service-lər API-yə bənzəsin deyə hər metod
// Promise qaytarır — backend gələndə yalnız service faylları axios-a keçəcək.

const DB_VERSION = 1;
const collections = ['trades'];

let connection: Promise<IDBDatabase> | null = null;

const legacyKey = (collection: string) => `${environment.applicationName}-${collection}`;

const openDb = (): Promise<IDBDatabase> => {
    connection ??= new Promise((resolve, reject) => {
        const request = indexedDB.open(environment.applicationName, DB_VERSION);
        request.onupgradeneeded = () => {
            collections.forEach((name) => {
                if (!request.result.objectStoreNames.contains(name)) {
                    request.result.createObjectStore(name, {keyPath: 'id'});
                }
            });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
    return connection;
};

const run = <T>(
    collection: string,
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest | void,
): Promise<T> => openDb().then((db) => new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(collection, mode);
    const request = action(transaction.objectStore(collection));
    transaction.oncomplete = () => resolve((request ? request.result : undefined) as T);
    transaction.onerror = () => reject(transaction.error);
}));

// Əvvəlki versiya datanı localStorage-da saxlayırdı — varsa bir dəfə köçürülür.
const migrateLegacy = (collection: string): Promise<void> => {
    const raw = localStorage.getItem(legacyKey(collection));
    if (!raw) {
        return Promise.resolve();
    }
    let items: {id: string}[] = [];
    try {
        items = JSON.parse(raw);
    } catch {
        items = [];
    }
    return run<void>(collection, 'readwrite', (store) => {
        items.filter((i) => i?.id).forEach((i) => store.put(i));
    }).then(() => localStorage.removeItem(legacyKey(collection)));
};

const createId = (): string =>
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const localDb = {
    list: <T>(collection: string): Promise<T[]> =>
        migrateLegacy(collection).then(() => run<T[]>(collection, 'readonly', (store) => store.getAll())),

    insert: <T extends object>(collection: string, item: T): Promise<T & {id: string; createdAt: string}> => {
        const saved = {...item, id: createId(), createdAt: new Date().toISOString()};
        return run<void>(collection, 'readwrite', (store) => store.add(saved)).then(() => saved);
    },

    update: <T extends {id: string}>(collection: string, id: string, item: Partial<T>): Promise<T> =>
        run<T | undefined>(collection, 'readonly', (store) => store.get(id))
            .then((current) => {
                if (!current) {
                    throw new Error('not_found');
                }
                const saved = {...current, ...item, id} as T;
                return run<void>(collection, 'readwrite', (store) => store.put(saved)).then(() => saved);
            }),

    remove: (collection: string, id: string): Promise<void> =>
        run<void>(collection, 'readwrite', (store) => store.delete(id)),

    replaceAll: <T extends {id: string}>(collection: string, items: T[]): Promise<void> =>
        run<void>(collection, 'readwrite', (store) => {
            store.clear();
            items.forEach((i) => store.put(i));
        }),
};
