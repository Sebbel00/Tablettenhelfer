import { db } from "./firebase.js";
import {
  collection,
  doc,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  writeBatch,
  increment,
  serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]; // Werte 1–7

let uid = null;
let einst = null;
let meds = [];
let bearbeiteId = null;   // null = neues Medikament
let buchung = null;       // { med, typ: "eingang" | "korrektur" }

// ---------- Hilfsfunktionen ----------

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

const zahl = (v) => (v === "" || v == null ? null : Number(v));
const heuteISO = () => new Date().toLocaleDateString("sv-SE"); // JJJJ-MM-TT
const fmt = (n) => (Number.isInteger(n) ? n : Number(n).toFixed(1)).toString().replace(".", ",");

function planText(med) {
  return einst.einnahmezeiten.map((z) => fmt(med.plan?.[z] ?? 0)).join("-");
}

// Durchschnittlicher Verbrauch pro Tag (nur Dauermedikation)
function tagesverbrauch(med) {
  if (med.art !== "dauer") return 0;
  const proTag = Object.values(med.plan || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  if (med.rhythmus?.typ === "wochentage") {
    return (proTag * (med.rhythmus.tage?.length || 0)) / 7;
  }
  return proTag;
}

function rhythmusText(med) {
  if (med.rhythmus?.typ !== "wochentage") return "täglich";
  return (med.rhythmus.tage || []).map((t) => WOCHENTAGE[t - 1]).join(", ");
}

// ---------- Start ----------

export function initMedikamente(_uid, _einst) {
  uid = _uid;
  einst = _einst;

  baueFormularFelder();

  const q = query(collection(db, "patients", uid, "medikamente"), orderBy("name"));
  onSnapshot(
    q,
    (snap) => {
      meds = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      render();
    },
    (err) => ($("status").textContent = "❌ Fehler beim Laden: " + err.code)
  );

  $("med-neu").addEventListener("click", () => oeffneMedDialog(null));
  $("med-art").addEventListener("change", aktualisiereFormularSichtbarkeit);
  $("med-rhythmus").addEventListener("change", aktualisiereFormularSichtbarkeit);
  $("med-form").addEventListener("submit", speichereMedikament);
  $("buch-form").addEventListener("submit", speichereBuchung);

  // Klicks in den Listen (Bearbeiten / Packung / Korrektur)
  for (const liste of [$("med-liste"), $("med-inaktiv")]) {
    liste.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-aktion]");
      if (!btn) return;
      const med = meds.find((m) => m.id === btn.dataset.id);
      if (!med) return;
      if (btn.dataset.aktion === "bearbeiten") oeffneMedDialog(med);
      if (btn.dataset.aktion === "eingang") oeffneBuchDialog(med, "eingang");
      if (btn.dataset.aktion === "korrektur") oeffneBuchDialog(med, "korrektur");
    });
  }
}

// ---------- Liste ----------

function karte(med) {
  const bestand = Number(med.bestand) || 0;
  const verbrauch = tagesverbrauch(med);
  const reichweite = verbrauch > 0 ? Math.floor(bestand / verbrauch) : null;
  const niedrig = med.warnSchwelle != null && bestand <= med.warnSchwelle;

  let details;
  if (med.art === "bedarf") {
    const g = med.bedarf || {};
    details = `Bedarf · Abstand ${g.mindestabstandStd != null ? fmt(g.mindestabstandStd) + " Std." : "–"} · max. ${g.tageshoechstmenge != null ? fmt(g.tageshoechstmenge) + "/Tag" : "–"}`;
  } else {
    details = `${planText(med)} · ${rhythmusText(med)}`;
  }

  return `
    <article class="karte ${niedrig ? "warnung" : ""}">
      <div class="zeile zwischen">
        <div>
          <strong>${esc(med.name)}</strong> ${esc(med.staerke)}
          <div class="klein-text">${esc(med.form)} · ${details}</div>
          ${med.notiz ? `<div class="klein-text">${esc(med.notiz)}</div>` : ""}
        </div>
        <div class="bestand">
          <span class="zahl">${fmt(bestand)}</span>
          <span class="klein-text">${reichweite != null ? `≈ ${reichweite} Tage` : "Stück"}</span>
        </div>
      </div>
      ${niedrig ? `<p class="warn-text">⚠️ Bestand niedrig (Warnung ab ${fmt(med.warnSchwelle)})</p>` : ""}
      <div class="zeile knoepfe">
        <button class="klein" data-aktion="eingang" data-id="${med.id}">+ Packung</button>
        <button class="klein grau" data-aktion="korrektur" data-id="${med.id}">Zählen/Korrektur</button>
        <button class="klein grau" data-aktion="bearbeiten" data-id="${med.id}">Bearbeiten</button>
      </div>
    </article>`;
}

function render() {
  const aktiv = meds.filter((m) => m.aktiv !== false);
  const inaktiv = meds.filter((m) => m.aktiv === false);

  const dauer = aktiv.filter((m) => m.art !== "bedarf");
  const bedarf = aktiv.filter((m) => m.art === "bedarf");

  let html = "";
  if (!aktiv.length) {
    html = `<p class="hinweis">Noch keine Medikamente. Mit „+ Neu“ anlegen.</p>`;
  } else {
    if (dauer.length) html += `<h3 class="gruppe">Dauermedikation (${einst.einnahmezeiten.join(" · ")})</h3>` + dauer.map(karte).join("");
    if (bedarf.length) html += `<h3 class="gruppe">Bedarfsmedikation</h3>` + bedarf.map(karte).join("");
  }
  $("med-liste").innerHTML = html;

  $("med-inaktiv-box").hidden = !inaktiv.length;
  $("med-inaktiv").innerHTML = inaktiv.map(karte).join("");
}

// ---------- Dialog: Medikament ----------

function baueFormularFelder() {
  $("plan-felder").innerHTML = einst.einnahmezeiten
    .map(
      (z) => `<label>${esc(z)}
        <input type="number" min="0" step="0.5" data-zeit="${esc(z)}" value="0">
      </label>`
    )
    .join("");

  $("wochentage").innerHTML = WOCHENTAGE.map(
    (t, i) => `<label class="check"><input type="checkbox" value="${i + 1}"> ${t}</label>`
  ).join("");
}

function aktualisiereFormularSichtbarkeit() {
  const bedarf = $("med-art").value === "bedarf";
  $("feld-dauer").hidden = bedarf;
  $("feld-bedarf").hidden = !bedarf;
  $("wochentage").hidden = $("med-rhythmus").value !== "wochentage";
}

function oeffneMedDialog(med) {
  const f = $("med-form");
  f.reset();
  $("med-fehler").textContent = "";
  bearbeiteId = med ? med.id : null;
  $("med-dialog-titel").textContent = med ? "Medikament bearbeiten" : "Neues Medikament";

  if (med) {
    f.elements.name.value = med.name || "";
    f.elements.staerke.value = med.staerke || "";
    f.elements.form.value = med.form || "Tablette";
    f.elements.art.value = med.art || "dauer";
    f.elements.rhythmus.value = med.rhythmus?.typ || "taeglich";
    f.elements.mindestabstandStd.value = med.bedarf?.mindestabstandStd ?? "";
    f.elements.tageshoechstmenge.value = med.bedarf?.tageshoechstmenge ?? "";
    f.elements.warnSchwelle.value = med.warnSchwelle ?? "";
    f.elements.notiz.value = med.notiz || "";
    f.elements.aktiv.checked = med.aktiv !== false;
  }

  $("plan-felder").querySelectorAll("input").forEach((inp) => {
    inp.value = med?.plan?.[inp.dataset.zeit] ?? 0;
  });
  $("wochentage").querySelectorAll("input").forEach((cb) => {
    cb.checked = med?.rhythmus?.tage?.includes(Number(cb.value)) ?? false;
  });

  aktualisiereFormularSichtbarkeit();
  $("med-dialog").showModal();
}

async function speichereMedikament(e) {
  e.preventDefault();
  const f = e.target;
  $("med-fehler").textContent = "";

  const art = f.elements.art.value;
  const daten = {
    name: f.elements.name.value.trim(),
    staerke: f.elements.staerke.value.trim(),
    form: f.elements.form.value,
    art,
    warnSchwelle: zahl(f.elements.warnSchwelle.value),
    notiz: f.elements.notiz.value.trim(),
    aktiv: f.elements.aktiv.checked,
    geaendert: serverTimestamp()
  };

  if (art === "dauer") {
    const plan = {};
    $("plan-felder").querySelectorAll("input").forEach((inp) => {
      const n = Number(inp.value) || 0;
      if (n > 0) plan[inp.dataset.zeit] = n;
    });
    if (!Object.keys(plan).length) {
      $("med-fehler").textContent = "Bitte mindestens bei einer Uhrzeit eine Menge eintragen.";
      return;
    }
    daten.plan = plan;

    if (f.elements.rhythmus.value === "wochentage") {
      const tage = [...$("wochentage").querySelectorAll("input:checked")].map((cb) => Number(cb.value));
      if (!tage.length) {
        $("med-fehler").textContent = "Bitte mindestens einen Wochentag auswählen.";
        return;
      }
      daten.rhythmus = { typ: "wochentage", tage };
    } else {
      daten.rhythmus = { typ: "taeglich" };
    }
    daten.bedarf = null;
  } else {
    daten.plan = {};
    daten.rhythmus = null;
    daten.bedarf = {
      mindestabstandStd: zahl(f.elements.mindestabstandStd.value),
      tageshoechstmenge: zahl(f.elements.tageshoechstmenge.value)
    };
  }

  try {
    if (bearbeiteId) {
      await updateDoc(doc(db, "patients", uid, "medikamente", bearbeiteId), daten);
    } else {
      await addDoc(collection(db, "patients", uid, "medikamente"), {
        ...daten,
        bestand: 0,
        erstellt: serverTimestamp()
      });
    }
    $("med-dialog").close();
  } catch (err) {
    $("med-fehler").textContent = "Speichern fehlgeschlagen: " + err.code;
  }
}

// ---------- Dialog: Bestand buchen ----------

function oeffneBuchDialog(med, typ) {
  const f = $("buch-form");
  f.reset();
  $("buch-fehler").textContent = "";
  buchung = { med, typ };
  f.elements.datum.value = heuteISO();

  const aktuell = fmt(Number(med.bestand) || 0);
  if (typ === "eingang") {
    $("buch-titel").textContent = `Packung erhalten: ${med.name}`;
    $("buch-info").textContent = `Aktueller Bestand: ${aktuell}`;
    $("buch-menge-label").firstChild.textContent = "Anzahl Stück in der Packung";
    $("buch-notiz").placeholder = "z. B. Rezept Dr. X, N3";
    $("buch-notiz").required = false;
  } else {
    $("buch-titel").textContent = `Bestand gezählt: ${med.name}`;
    $("buch-info").textContent = `Laut App: ${aktuell}. Trag ein, wie viele du tatsächlich hast.`;
    $("buch-menge-label").firstChild.textContent = "Tatsächlich gezählt (Stück)";
    $("buch-notiz").placeholder = "Grund, z. B. Tablette heruntergefallen";
    $("buch-notiz").required = true;
  }
  $("buch-dialog").showModal();
}

async function speichereBuchung(e) {
  e.preventDefault();
  const f = e.target;
  const { med, typ } = buchung;
  const eingabe = Number(f.elements.menge.value);

  const menge = typ === "eingang" ? eingabe : eingabe - (Number(med.bestand) || 0);
  if (typ === "korrektur" && menge === 0) {
    $("buch-dialog").close(); // nichts zu korrigieren
    return;
  }

  const batch = writeBatch(db);
  const buchRef = doc(collection(db, "patients", uid, "bestandsbuchungen"));
  batch.set(buchRef, {
    medId: med.id,
    medName: `${med.name} ${med.staerke || ""}`.trim(),
    typ,
    menge,
    datum: Timestamp.fromDate(new Date(f.elements.datum.value + "T12:00:00")),
    notiz: f.elements.notiz.value.trim(),
    erstellt: serverTimestamp()
  });
  batch.update(doc(db, "patients", uid, "medikamente", med.id), {
    bestand: increment(menge)
  });

  try {
    await batch.commit();
    $("buch-dialog").close();
  } catch (err) {
    $("buch-fehler").textContent = "Buchung fehlgeschlagen: " + err.code;
  }
}
