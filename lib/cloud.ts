import { initializeApp, deleteApp } from 'firebase/app'
import {
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import {
  doc,
  disableNetwork,
  enableNetwork,
  getDocFromServer,
  initializeFirestore,
  onSnapshot,
  runTransaction,
  terminate,
  type DocumentReference,
} from 'firebase/firestore'
import type { Packet } from './sync'

export async function compareAndSet(ref: DocumentReference, previous: Packet | null, next: Packet) {
  try {
    return await runTransaction(ref.firestore, async (tx) => {
      const current = (await tx.get(ref)).data()
      if ((current?.rev ?? 0) !== (previous?.rev ?? 0) || current?.box !== previous?.box)
        return false
      tx.set(ref, next)
      return true
    })
  } catch (e) {
    // Some servers reject the now stale sequence in security rules before retrying the transaction.
    if ((e as { code?: string }).code === 'permission-denied') {
      const current = (await getDocFromServer(ref)).data()
      if ((current?.rev ?? 0) !== (previous?.rev ?? 0)) return false
    }
    throw e
  }
}
export async function connect(projectId: string, apiKey: string, email: string, password: string) {
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId) || !apiKey.trim())
    throw Error('Configuração inválida')
  const app = initializeApp({ projectId, apiKey }, 'tigre-' + crypto.randomUUID())
  const auth = initializeAuth(app, { persistence: inMemoryPersistence })
  const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true })
  async function close() {
    try {
      await signOut(auth)
    } finally {
      await terminate(db)
      await deleteApp(app)
    }
  }
  try {
    const { user } = await signInWithEmailAndPassword(auth, email, password)
    const ref = doc(db, 'tigre', user.uid)
    return {
      scope: projectId + '/' + user.uid,
      close,
      network: (online: boolean) => (online ? enableNetwork(db) : disableNetwork(db)),
      listen: (change: () => void, failed: () => void) =>
        onSnapshot(
          ref,
          { includeMetadataChanges: false },
          (s) => {
            if (!s.metadata.hasPendingWrites && !s.metadata.fromCache) change()
          },
          failed,
        ),
      read: async () => ((await getDocFromServer(ref)).data() as Packet | undefined) ?? null,
      write: (previous: Packet | null, next: Packet) => compareAndSet(ref, previous, next),
    }
  } catch (e) {
    await close()
    throw e
  }
}
export type Connection = Awaited<ReturnType<typeof connect>>
