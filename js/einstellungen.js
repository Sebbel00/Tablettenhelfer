import { db } from "./firebase.js";
import {
  doc,
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

export const STANDARD_EINSTELLUNGEN = {
  einnahmezeiten: ["07:00", "14:00", "22:00"],
  erinnerungIntervallMin: 5,
  symptomabfragen: [],
  symptomFelder: [{ key: "schmerz", label: "Schmerz", typ: "skala0-10" }]
};

// Lädt die Einstellungen; legt sie beim ersten Start mit Standardwerten an.
export async function ladeEinstellungen(uid) {
  const ref = doc(db, "patients", uid, "einstellungen", "allgemein");
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return { ...STANDARD_EINSTELLUNGEN, ...snap.data() };
  }
  await setDoc(ref, STANDARD_EINSTELLUNGEN);
  return { ...STANDARD_EINSTELLUNGEN };
}
