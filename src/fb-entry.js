import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, GoogleAuthProvider, signInWithCredential, onAuthStateChanged, signOut } from 'firebase/auth';
import { getDatabase, ref, set, update, remove, get, onValue, onDisconnect, serverTimestamp, push, query, limitToLast } from 'firebase/database';
window.FB = { initializeApp, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, GoogleAuthProvider, signInWithCredential, onAuthStateChanged, signOut, getDatabase, ref, set, update, remove, get, onValue, onDisconnect, serverTimestamp, push, query, limitToLast };
