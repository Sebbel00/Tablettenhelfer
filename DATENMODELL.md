# Datenmodell Tablettenhelfer (Firestore)

Alle Daten liegen unter `patients/{uid}` (uid = dein Firebase-Login).

```
patients/{uid}
  leser: [uid, ...]          // Lesezugriff (z. B. Arzt)
  erstellt: Zeitstempel

  medikamente/{id}
    name: "Hydromorphon"
    staerke: "4 mg"
    form: "Tablette"
    art: "dauer" | "bedarf"
    plan: { "07:00": 1, "14:00": 1, "22:00": 1 }   // Stück je Uhrzeit (nur Dauermedikation)
    rhythmus: { typ: "taeglich" } | { typ: "wochentage", tage: [1, 4] }  // 1 = Montag
    bestand: 84                    // aktueller Stand, wird bei jeder Buchung mitgezählt
    warnSchwelle: 20               // ab hier Bestandserinnerung
    bedarf: { mindestabstandStd: 6, tageshoechstmenge: 4 }  // nur Bedarfsmedikation, selbst eingetragen
    aktiv: true
    notiz: ""

  einnahmen/{id}
    medId, medName                 // Name mitgespeichert, damit der Verlauf lesbar bleibt
    art: "plan" | "bedarf"
    geplantFuer: Zeitstempel | null
    zeitpunkt: Zeitstempel         // tatsächliche Einnahme / Bestätigung
    menge: 1
    status: "eingenommen" | "ausgelassen"
    notiz: ""

  bestandsbuchungen/{id}
    medId, medName
    datum: Zeitstempel
    menge: +100 | -3               // Packungseingang positiv, Korrektur negativ
    typ: "eingang" | "korrektur"
    notiz: ""                      // z. B. "Rezept Dr. X, N3"

  symptome/{id}
    zeitpunkt: Zeitstempel
    werte: { schmerz: 6, ... }     // Felder aus den Einstellungen
    notiz: ""

  befunde/{id}
    datum: Zeitstempel
    titel: "MRT HWS"
    praxis: ""
    text: "..."                    // per OCR erkannt und geprüft

  einstellungen/allgemein
    einnahmezeiten: ["07:00", "14:00", "22:00"]
    erinnerungIntervallMin: 5
    symptomabfragen: [{ zeit: "20:00", tage: [1,2,3,4,5,6,7] }]
    symptomFelder: [{ key: "schmerz", label: "Schmerz", typ: "skala0-10" }]
```

## Bestand
`bestand` steht direkt am Medikament und wird bei jeder Einnahme (−) und jeder
Buchung (+/−) per `increment()` in derselben Transaktion mitgeändert. So muss die
App nicht jedes Mal den ganzen Verlauf zusammenrechnen (spart Lesezugriffe im
kostenlosen Tarif). Der Verlauf (`einnahmen` + `bestandsbuchungen`) bleibt
vollständig erhalten und ist für den Arzt nachvollziehbar.
