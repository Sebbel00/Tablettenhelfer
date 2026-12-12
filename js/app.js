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
import { ladeEinstellungen } from "./einstellungen.js";
import { initMedikamente } from "./medikamente.js";

const $ = (id) => document.getElementById(id);
let gestartet = false;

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

$("abmelden").addEventListener("click", async () => {
  await signOut(auth);
  location.reload(); // sauberer Neustart, beendet alle Datenbank-Listener
});

// Alle Dialoge: "Abbrechen"-Knöpfe schließen ihren Dialog
document.querySelectorAll("[data-schliessen]").forEach((btn) =>
  btn.addEventListener("click", () => btn.closest("dialog").close())
);

// Anmeldestatus
onAuthStateChanged(auth, async (user) => {
  $("laden").hidden = true;
  $("login-bereich").hidden = !!user;
  $("app-bereich").hidden = !user;
  $("abmelden").hidden = !user;
  if (!user || gestartet) return;
  gestartet = true;

  try {
    // Patientendokument sicherstellen
    const ref = doc(db, "patients", user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { leser: [], erstellt: serverTimestamp() });
    }

    const einstellungen = await ladeEinstellungen(user.uid);
    initMedikamente(user.uid, einstellungen);
  } catch (err) {
    $("status").textContent = "❌ Datenbankfehler: " + err.code;
  }
});
