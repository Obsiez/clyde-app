import { initializeApp  } from 'firebase/app';
import { getAuth, GoogleAuthProvider  } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDocFromServer  } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { FirestoreErrorInfo  } from './types';

// Initialize Firebase with persistent local cache for high-fidelity offline mode
const app = initializeApp(firebaseConfig);

export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
}, firebaseConfig.firestoreDatabaseId);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
 CREATE = 'create',
 UPDATE = 'update',
 DELETE = 'delete',
 LIST = 'list',
 GET = 'get',
 WRITE = 'write',
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
 const errInfo: FirestoreErrorInfo = {
 error: error instanceof Error ? error.message : String(error),
 authInfo: {
 userId: auth.currentUser?.uid || null,
 email: auth.currentUser?.email || null,
 emailVerified: auth.currentUser?.emailVerified || null,
 isAnonymous: auth.currentUser?.isAnonymous || null,
 },
 operationType,
 path
 };
 console.error('Firestore Error details: ', JSON.stringify(errInfo, null, 2));
 throw new Error(JSON.stringify(errInfo));
}

// Validate connection on load
async function testConnection() {
 try {
 // Attempt a silent online check to ensure endpoint is configured properly
 await getDocFromServer(doc(db, 'test', 'connection'));
 } catch (error) {
 if (error instanceof Error && error.message.includes('the client is offline')) {
 console.warn("Firebase client reports being offline. Using offline cache state.");
 }
 }
}
testConnection();
