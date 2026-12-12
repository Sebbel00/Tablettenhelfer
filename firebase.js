// Firebase-Verbindung für Tablettenhelfer
// Die Konfiguration ist nicht geheim – die Sicherheit kommt über die Firestore-Regeln.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyD6Symqe1poKyVWCm6cE5RttA666LnqkGM",
  authDomain: "tablettenhelfer.firebaseapp.com",
  projectId: "tablettenhelfer",
  storageBucket: "tablettenhelfer.firebasestorage.app",
  messagingSenderId: "926203650301",
  appId: "1:926203650301:web:6e4560dee1c31db525de94"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
