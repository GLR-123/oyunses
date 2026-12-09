import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, GoogleAuthProvider, signInWithCredential, onAuthStateChanged, signOut } from 'firebase/auth';
import { getDatabase, ref, set, update, remove, get, onValue, onDisconnect, serverTimestamp } from 'firebase/database';
window.FB = { initializeApp, initializeAuth, indexedDBLocalPersistence, GoogleAuthProvider, signInWithCredential, onAuthStateChanged, signOut, getDatabase, ref, set, update, remove, get, onValue, onDisconnect, serverTimestamp };
