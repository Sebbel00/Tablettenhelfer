import { auth, db } from "./firebase.js";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

const $ = (id) => document.getElementById(id);

// Login
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("login-fehler").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("passwort").value);
  } catch (err) {
    $("login-fehler").textContent = "Anmeldung fehlgeschlagen: " + err.code;
  }
});

$("abmelden").addEventListener("click", () => signOut(auth));

// Anmeldestatus
onAuthStateChanged(auth, async (user) => {
  $("laden").hidden = true;
  $("login-bereich").hidden = !!user;
  $("app-bereich").hidden = !user;
  if (!user) return;

  $("nutzer-email").textContent = user.email;

  // Patientendokument anlegen, falls es noch nicht existiert (Verbindungstest)
  try {
    const ref = doc(db, "patients", user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { leser: [], erstellt: serverTimestamp() });
      $("status").textContent = "✅ Datenbank verbunden – Patientendokument angelegt.";
    } else {
      $("status").textContent = "✅ Datenbank verbunden.";
    }
  } catch (err) {
    $("status").textContent = "❌ Datenbankfehler: " + err.code + " (Regeln schon veröffentlicht?)";
  }
});
