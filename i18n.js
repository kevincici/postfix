/* POSTFIX – Sprache: Deutsch (Original) oder Kroatisch.
 * Die App ist auf Deutsch geschrieben. Ist Kroatisch gewählt, übersetzt diese Datei alles, was sichtbar wird:
 * Texte auf der Seite (auch später eingefügte), title/placeholder/aria-label sowie alert/confirm/prompt.
 * Das Wörterbuch steht unten (Deutsch ⇒ Kroatisch). {} = Platzhalter für Zahlen/Namen,
 * im Kroatischen {1}, {2} … = der 1., 2. … Platzhalter, {1:oblik1|oblik2|oblik5} = kroatische Mehrzahl nach Zahl {1}.
 * Zeilen mit ~ sind reguläre Ausdrücke. Ordner- und Dateinamen in OneDrive bleiben deutsch. */
(function () {
  'use strict';
  const SCHLUESSEL = 'postfix-sprache';
  let sprache = 'de';
  try { sprache = localStorage.getItem(SCHLUESSEL) === 'hr' ? 'hr' : 'de'; } catch (_) { /* privat */ }

  const ROH = String.raw`
# ===== Kategorien (Ordner) =====
Rechnungen ⇒ Računi
Bank & Finanzen ⇒ Banka i financije
Versicherung & Rente ⇒ Osiguranje i mirovina
Behörden & Steuern ⇒ Uredi i porezi
Schule & Kinder ⇒ Škola i djeca
Gesundheit & Rezepte ⇒ Zdravlje i recepti
Wohnen & Verträge ⇒ Stanovanje i ugovori
Belege & Garantien ⇒ Potvrde i jamstva
Arbeit ⇒ Posao
Kroatien ⇒ Hrvatska
Kochrezepte ⇒ Kuharski recepti
Werbung ⇒ Reklame
Schreiben & Sonstiges ⇒ Dopisi i ostalo
Unklar ⇒ Nejasno
Behörde Kroatien ⇒ Ured u Hrvatskoj

# ===== Monate =====
Jan ⇒ Sij
Feb ⇒ Velj
Mär ⇒ Ožu
Apr ⇒ Tra
Mai ⇒ Svi
Jun ⇒ Lip
Jul ⇒ Srp
Aug ⇒ Kol
Sep ⇒ Ruj
Okt ⇒ Lis
Nov ⇒ Stu
Dez ⇒ Pro
Januar ⇒ Siječanj
Februar ⇒ Veljača
März ⇒ Ožujak
April ⇒ Travanj
Juni ⇒ Lipanj
Juli ⇒ Srpanj
August ⇒ Kolovoz
September ⇒ Rujan
Oktober ⇒ Listopad
November ⇒ Studeni
Dezember ⇒ Prosinac
~^(Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez|Januar|Februar|März|April|Juni|Juli|August|September|Oktober|November|Dezember) (\d{4})$ ⇒ {1} {2}

# ===== Startseite =====
Fotografieren · Scannen · PDF · sortieren ⇒ Fotografiraj · Skeniraj · PDF · Sortiraj
Post fotografieren, als PDF speichern, automatisch sortieren. ⇒ Fotografiraj poštu, spremi kao PDF, automatski sortiraj.
Scanner lädt … ⇒ Skener se učitava …
Backup als ZIP auf Laufwerk oder USB-Stick ⇒ Sigurnosna kopija kao ZIP na disk ili USB-stick
Kontoauszüge einlesen ⇒ Učitaj izvode računa
Dashboard: Einnahmen, Ausgaben, Abos ⇒ Dashboard: prihodi, rashodi, pretplate
Archiv durchsuchen ⇒ Pretraži arhiv
Neues Dokument ⇒ Novi dokument
Fotografieren: ⇒ Fotografiranje:
Blatt auf einen dunklen Untergrund legen und von oben aufnehmen – POSTFIX findet die Ränder und zieht es gerade. ⇒ Stavi list na tamnu podlogu i snimi odozgo – POSTFIX pronalazi rubove i ispravlja ga.
Scanner: ⇒ Skener:
am PC mit dem angeschlossenen Scanner scannen – Flachbett oder Einzug, Farbe, Graustufen oder Schwarzweiß. ⇒ skeniraj na PC-u priključenim skenerom – staklo ili uvlakač, u boji, sivo ili crno-bijelo.
Dateien: ⇒ Datoteke:
schon gespeicherte PDFs, Bilder oder Word-Dateien hochladen oder einfach mit der Maus in die App ziehen – POSTFIX schlägt den Ordner vor und legt sie in die Post. ⇒ učitaj već spremljene PDF-ove, slike ili Word datoteke ili ih jednostavno povuci mišem u aplikaciju – POSTFIX predlaže mapu i sprema ih u poštu.
Seiten ⇒ Stranice
Bild aus der Galerie wählen ⇒ Odaberi sliku iz galerije
Galerie ⇒ Galerija
Fertige Dateien hochladen (PDF, Bilder, Word) – POSTFIX schlägt den Ordner vor ⇒ Učitaj gotove datoteke (PDF, slike, Word) – POSTFIX predlaže mapu
Dateien ⇒ Datoteke
Fotografieren (Kamera) ⇒ Fotografiraj (kamera)
Fotografieren ⇒ Fotografiraj
Mit dem Scanner am PC scannen ⇒ Skeniraj skenerom na PC-u
Scanner ⇒ Skener
POSTFIX-Version ⇒ POSTFIX verzija
POSTFIX-Version {} ⇒ POSTFIX verzija {1}
Sprache: Deutsch / Kroatisch ⇒ Jezik: njemački / hrvatski
Zur Startseite ⇒ Na početnu stranicu
Zurück ⇒ Natrag
‹ Zurück ⇒ ‹ Natrag
Schließen ⇒ Zatvori
Abbrechen ⇒ Odustani
Fertig ⇒ Gotovo
Fertig ({}) ⇒ Gotovo ({1})
Speichern ⇒ Spremi
Löschen ⇒ Obriši
Entfernen ⇒ Ukloni
Hinzufügen ⇒ Dodaj
Übernehmen ⇒ Preuzmi
Überspringen ⇒ Preskoči
Übersprungen: {} ⇒ Preskočeno: {1}
Erneut versuchen ⇒ Pokušaj ponovno
Einen Moment … ⇒ Trenutak …
Starte … ⇒ Pokrećem …
Fehler ⇒ Greška
Fehler: ⇒ Greška:
Hinweis: ⇒ Napomena:
Ging nicht. ⇒ Nije uspjelo.
Nicht gespeichert. ⇒ Nije spremljeno.
Nichts gefunden. ⇒ Ništa nije pronađeno.
Hier ist gerade nichts. ⇒ Ovdje trenutno nema ničega.
öffnen ⇒ otvori
📄 öffnen ⇒ 📄 otvori
📄 Öffnen ⇒ 📄 Otvori
Öffnen ging nicht: ⇒ Otvaranje nije uspjelo:
wählen ⇒ odaberi
Ja ⇒ Da
✓ Ja ⇒ ✓ Da
Nein ⇒ Ne
Doch ⇒ Ipak da
Ein ⇒ Uklj.
Aus ⇒ Isklj.
Alle ⇒ Svi
Alles ⇒ Sve
Alles andere ⇒ Sve ostalo
Vorschau ⇒ Pregled
Neue POSTFIX-Version da – nach dem Ablegen neu laden (F5). ⇒ Nova verzija POSTFIX-a je tu – nakon spremanja ponovno učitaj (F5).
Hier loslassen ⇒ Ovdje pusti
Downloads ⇒ Preuzimanja

# ===== Kamera / Seiten bearbeiten =====
Blatt auf dunklen Untergrund legen … ⇒ Stavi list na tamnu podlogu …
Blatt erkannt – auslösen ⇒ List prepoznat – okini
Jetzt auslösen ⇒ Okini sada
Ruhig halten … ⇒ Drži mirno …
Kein Blatt erkannt – näher ran oder dunkler Untergrund ⇒ List nije prepoznat – bliže ili tamnija podloga
Ganzes Blatt ins Bild – etwas weiter weg ⇒ Cijeli list u kadar – malo dalje
Näher ran – Blatt soll das Bild füllen ⇒ Bliže – list treba ispuniti sliku
Fläche zu klein ⇒ Površina premala
Kamera nicht verfügbar – normale Kamera-App ⇒ Kamera nije dostupna – obična aplikacija za kameru
Live-Kamera nicht verfügbar ⇒ Kamera uživo nije dostupna
Normale Kamera-App benutzen ⇒ Koristi običnu aplikaciju za kameru
Foto-App ⇒ Aplikacija za fotografije
Licht ⇒ Svjetlo
Foto ⇒ Fotografija
Foto wird gelesen … ⇒ Fotografija se čita …
Bild kann nicht gelesen werden ⇒ Slika se ne može pročitati
Bild konnte nicht gelesen werden ⇒ Slika se nije mogla pročitati
✓ Aufgenommen – nächste Seite hinlegen ⇒ ✓ Snimljeno – stavi sljedeću stranicu
Nächste Seite hinlegen … ⇒ Stavi sljedeću stranicu …
Ränder ⇒ Rubovi
Ränder erkannt ⇒ Rubovi prepoznati
Ränder erkannt. Ecken bei Bedarf nachziehen. ⇒ Rubovi prepoznati. Po potrebi povuci kutove.
Ränder prüfen ⇒ Provjeri rubove
Ränder von Hand ⇒ Rubovi ručno
Ränder werden gesucht … ⇒ Tražim rubove …
Keine Ränder gefunden ⇒ Rubovi nisu pronađeni
Keine Ränder gefunden. Ziehe die Ecken auf die Blattkanten. ⇒ Rubovi nisu pronađeni. Povuci kutove na rubove lista.
Ziehe die Ecken auf die Blattkanten. ⇒ Povuci kutove na rubove lista.
Rand-Erkennung fehlgeschlagen ⇒ Prepoznavanje rubova nije uspjelo
Auto-Erkennung nicht verfügbar ⇒ Automatsko prepoznavanje nije dostupno
OpenCV konnte nicht geladen werden ⇒ OpenCV se nije mogao učitati
Ganzes Bild ⇒ Cijela slika
Drehen ⇒ Okreni
Seite ⇒ Stranica
Seite {#} ⇒ Stranica {1}
Seite löschen ⇒ Obriši stranicu
Seite {} gelöscht ⇒ Stranica {1} obrisana
Seite {} hinzugefügt ⇒ Stranica {1} dodana
{#} Seiten hinzugefügt ⇒ {1} {1:stranica dodana|stranice dodane|stranica dodano}
Seite {} löschen? ⇒ Obrisati stranicu {1}?
Seite {} von {} ⇒ Stranica {1} od {2}
Seite {} ✓ ⇒ Stranica {1} ✓
Seite wird gerade gezogen … ⇒ Stranica se upravo ispravlja …
Seite wird verarbeitet … ⇒ Stranica se obrađuje …
Seiten wiederhergestellt ⇒ Stranice vraćene
Nächste Seite ⇒ Sljedeća stranica
Vorherige Seite ⇒ Prethodna stranica
PDF speichern ⇒ Spremi PDF
PDF wird erstellt … ⇒ Izrađujem PDF …
PDF-Fehler: ⇒ Greška PDF-a:
PDF gespeichert. Seiten leeren und neues Dokument beginnen? ⇒ PDF spremljen. Isprazniti stranice i započeti novi dokument?
PDF ({}) ⇒ PDF ({1})
{} gespeichert ({} KB) ⇒ {1} spremljeno ({2} KB)
Texterkennung ⇒ Prepoznavanje teksta
Text wird erkannt … ⇒ Prepoznajem tekst …
Texterkennung konnte nicht geladen werden ⇒ Prepoznavanje teksta se nije moglo učitati
🔎 Text wird erkannt … noch {} {} ⇒ 🔎 Prepoznajem tekst … još {1} {1:stranica|stranice|stranica}
🔎 Text wird gelesen … noch {} {} ⇒ 🔎 Čitam tekst … još {1} {1:stranica|stranice|stranica}
✅ Text erkannt – das PDF ist durchsuchbar ⇒ ✅ Tekst prepoznat – PDF se može pretraživati
⚠️ Texterkennung teilweise fehlgeschlagen – PDF ohne Suchtext ⇒ ⚠️ Prepoznavanje teksta djelomično nije uspjelo – PDF bez teksta za pretragu
Nicht warten – ohne Suchtext ⇒ Ne čekaj – bez teksta za pretragu
Nicht warten – ohne Suchtext speichern ⇒ Ne čekaj – spremi bez teksta za pretragu
Eingescanntes PDF – Text wird erkannt … ⇒ Skenirani PDF – prepoznajem tekst …
wird gelesen … ⇒ čita se …

# ===== Scanner =====
Neu suchen ⇒ Traži ponovno
Scanner erneut suchen ⇒ Ponovno traži skener
Scanner-Dienst nicht erreichbar ⇒ Usluga skenera nije dostupna
Der Scanner funktioniert nur ⇒ Skener radi samo
am PC ⇒ na PC-u
, an dem der Scanner hängt und der POSTFIX-Wächter läuft (startet mit Windows). Am Handy bitte ⇒ na koji je priključen skener i na kojem radi POSTFIX čuvar (pokreće se s Windowsima). Na mobitelu koristi
benutzen. ⇒ .
Am PC POSTFIX über die Verknüpfung auf dem Desktop, im Startmenü oder in der Taskleiste öffnen – die startet POSTFIX direkt vom Wächter, dann klappt der Scanner. ⇒ Na PC-u otvori POSTFIX preko prečaca na radnoj površini, u izborniku Start ili na traci zadataka – on pokreće POSTFIX izravno preko čuvara, tada skener radi.
Kein Scanner gefunden ⇒ Skener nije pronađen
Scanner einschalten und per USB oder WLAN verbinden. Er muss unter Windows › Einstellungen › Drucker & Scanner auftauchen. Dann ⇒ Uključi skener i spoji ga putem USB-a ili WLAN-a. Mora se pojaviti u Windows › Postavke › Pisači i skeneri. Zatim
Quelle ⇒ Izvor
Farbmodus ⇒ Način boje
Auflösung ⇒ Razlučivost
Flachbett ⇒ Staklo (flatbed)
Einzug ⇒ Uvlakač
Beidseitig ⇒ Obostrano
Farbe ⇒ U boji
Graustufen ⇒ Nijanse sive
Schwarzweiß ⇒ Crno-bijelo
(empfohlen) ⇒ (preporučeno)
Dateityp: PDF (mehrere Seiten möglich). Gespeichert wird wie gewohnt über ⇒ Vrsta datoteke: PDF (moguće više stranica). Sprema se kao i inače preko
→ Ordner-Vorschlag. ⇒ → prijedlog mape.
Gescannte Seite ⇒ Skenirana stranica
Scannen ⇒ Skeniraj
Scan ⇒ Sken
Scanner bereit ⇒ Skener spreman
Scanner werden gesucht … ⇒ Tražim skenere …
Scanner wird geladen … ⇒ Skener se učitava …
Scannen fehlgeschlagen ⇒ Skeniranje nije uspjelo
Wird gescannt … ⇒ Skeniram …
Einzug wird gescannt … ⇒ Skeniram uvlakač …
Vorschau wird gescannt … ⇒ Skeniram pregled …
Vorschau fertig. Liegt das Blatt richtig? Dann „Scannen“. ⇒ Pregled gotov. Je li list dobro postavljen? Onda „Skeniraj“.
Der Scan-Dienst ist nicht erreichbar. ⇒ Usluga skeniranja nije dostupna.
Seite {} von {} wird übernommen … ⇒ Preuzimam stranicu {1} od {2} …
Seite {} von {} … ⇒ Stranica {1} od {2} …
✓ {} {} übernommen – insgesamt {}. Nächstes Blatt einlegen oder „Fertig“. ⇒ ✓ Preuzeto: {1} {2} – ukupno {3}. Umetni sljedeći list ili „Gotovo“.
{} Seite{} gescannt → ⇒ {1} {1:stranica skenirana|stranice skenirane|stranica skenirano} →
{} dpi{} ⇒ {1} dpi{2}
Wird übertragen … ⇒ Prenosim …

# ===== Ablage / Ordner-Vorschlag =====
Passt dieser Ordner? ⇒ Odgovara li ova mapa?
Hier ablegen? ⇒ Spremiti ovdje?
Ja, ablegen ⇒ Da, spremi
Nein, anderer ⇒ Ne, druga
Ordner ⇒ Mapa
📂 Ordner ⇒ 📂 Mapa
Ordner wählen ⇒ Odaberi mapu
Ordner ändern ⇒ Promijeni mapu
Ordner selbst wählen ⇒ Sam odaberi mapu
Anderen Ordner wählen … ⇒ Odaberi drugu mapu …
Kategorie wählen ⇒ Odaberi kategoriju
Dein Ordner ⇒ Tvoja mapa
Neuer Unterordner ⇒ Nova podmapa
Neuer Unterordner (z. B. Absender) ⇒ Nova podmapa (npr. pošiljatelj)
＋ Neu ⇒ ＋ Novo
📂 Direkt in „{}“ (ohne Unterordner) ⇒ 📂 Izravno u „{1}“ (bez podmape)
Vorschlag ⇒ Prijedlog
Vorschlag (wie beim letzten Mal) ⇒ Prijedlog (kao prošli put)
Wie zuletzt: ⇒ Kao zadnji put:
Dateiname ⇒ Naziv datoteke
Name eingeben ⇒ Unesi naziv
Gespeichert als ⇒ Spremljeno kao
Speichern in ⇒ Spremi u
Speichern / Teilen ⇒ Spremi / Podijeli
Woanders speichern … ⇒ Spremi negdje drugdje …
Nur teilen / herunterladen ⇒ Samo podijeli / preuzmi
Herunterladen ⇒ Preuzmi
In OneDrive ablegen ⇒ Spremi u OneDrive
In den Eingang speichern ⇒ Spremi u ulaz (Eingang)
Claude entscheiden lassen ⇒ Neka Claude odluči
Claude liest und sortiert … ⇒ Claude čita i sortira …
Claude sortiert es ⇒ Claude ga sortira
Wird einsortiert … ⇒ Razvrstava se …
Wird noch einsortiert … ⇒ Još se razvrstava …
Wird im Eingang gespeichert … ⇒ Sprema se u ulaz …
Wird in OneDrive abgelegt … ⇒ Sprema se u OneDrive …
Wird in deinen Ordner gelegt … ⇒ Sprema se u tvoju mapu …
Wird direkt in diesen Ordner gelegt. ⇒ Sprema se izravno u ovu mapu.
Im Eingang gespeichert ⇒ Spremljeno u ulaz
Abgelegt ⇒ Spremljeno
Abgelegt in ⇒ Spremljeno u
Ablegen fehlgeschlagen: ⇒ Spremanje nije uspjelo:
Ablage in OneDrive: ⇒ Spremanje u OneDrive:
Schon vorhanden – abgelegt als Duplikat in ⇒ Već postoji – spremljeno kao duplikat u
war schon da → _Duplikate ⇒ već postoji → _Duplikate
Dokument einsortiert ⇒ Dokument razvrstan
{#} Dokumente einsortiert ⇒ {1} {1:dokument razvrstan|dokumenta razvrstana|dokumenata razvrstano}
Sortiert – den genauen Ort zeigt die Übersicht. ⇒ Razvrstano – točno mjesto prikazuje pregled (Übersicht).
Das dauert meist 1–3 Minuten. Du kannst das Fenster schließen – POSTFIX meldet sich, sobald es abgelegt ist. ⇒ To obično traje 1–3 minute. Možeš zatvoriti prozor – POSTFIX će se javiti čim bude spremljeno.
Dauert ungewöhnlich lange. Das Dokument liegt sicher im Eingang – schau später in OneDrive › POSTFIX › Übersicht.md. ⇒ Traje neobično dugo. Dokument je sigurno u ulazu – pogledaj kasnije u OneDrive › POSTFIX › Übersicht.md.
Dauert nur ein paar Sekunden. ⇒ Traje samo nekoliko sekundi.
Landet in ca. 1 Minute in ⇒ Stiže za otprilike 1 minutu u
· sobald der PC es im Eingang sieht ⇒ · čim ga PC vidi u ulazu
POSTFIX (siehe Übersicht.md) ⇒ POSTFIX (vidi Übersicht.md)
POSTFIX › Eingang ⇒ POSTFIX › Eingang (ulaz)
OneDrive › POSTFIX ⇒ OneDrive › POSTFIX
Dokument ⇒ Dokument
Dokumente ⇒ Dokumenti
Dokument 1 von 1 ⇒ Dokument 1 od 1
Dokument {} von {} ⇒ Dokument {1} od {2}
~^Dokument (\d+) von (\d+) · Seiten? (.+)$ ⇒ Dokument {1} od {2} · str. {3}
Nächstes Dokument ⇒ Sljedeći dokument
Vorheriges Dokument ⇒ Prethodni dokument
{} Dokumente erkannt – {} von {} abgelegt … ⇒ Prepoznato dokumenata: {1} – spremljeno {2} od {3} …
· Seite{} {} ⇒ · str. {2}
Datei einordnen ⇒ Razvrstaj datoteku
Datei {} von {}: ⇒ Datoteka {1} od {2}:
Nächste Datei ({} übrig) ⇒ Sljedeća datoteka (preostalo {1})
{} Datei(en) eingereiht ⇒ Datoteka dodano u red: {1}
{} Datei(en) übersprungen – nur PDF, Bilder und Word ⇒ Preskočeno datoteka: {1} – samo PDF, slike i Word
Dateityp wird nicht unterstützt ⇒ Vrsta datoteke nije podržana
POSTFIX liest die Dateien und schlägt dir den Ordner vor. ⇒ POSTFIX čita datoteke i predlaže ti mapu.
PDF, Bilder und Word – auch mehrere auf einmal. ⇒ PDF, slike i Word – i više odjednom.
PDF-Leser konnte nicht geladen werden ( ⇒ Čitač PDF-a nije se mogao učitati (
Teilen ist hier nicht möglich. Das PDF landet im Ordner ⇒ Dijeljenje ovdje nije moguće. PDF se sprema u mapu
Teilen nicht möglich, lade herunter ⇒ Dijeljenje nije moguće, preuzimam
Teilen abgebrochen – nichts abgelegt. ⇒ Dijeljenje prekinuto – ništa nije spremljeno.
Teilen → OneDrive ⇒ Podijeli → OneDrive
Im Teilen-Menü ⇒ U izborniku Dijeli
Danach im Teilen-Menü: OneDrive → POSTFIX › Eingang. Der PC legt es dann in diesen Ordner. ⇒ Zatim u izborniku Dijeli: OneDrive → POSTFIX › Eingang. PC ga onda sprema u ovu mapu.
nimmt es auf, ⇒ ga preuzima,
Im Ordner „Downloads“ gespeichert. ⇒ Spremljeno u mapu „Preuzimanja“ (Downloads).
Dort, wo du es gewählt hast. Nicht in POSTFIX einsortiert. ⇒ Tamo gdje si odabrao. Nije razvrstano u POSTFIX.
– nichts gespeichert, die Seiten bleiben erhalten. ⇒ – ništa nije spremljeno, stranice ostaju sačuvane.
– nichts gespeichert. ⇒ – ništa nije spremljeno.
Speichern fehlgeschlagen ⇒ Spremanje nije uspjelo
Speichern am PC ging nicht. ⇒ Spremanje na PC-u nije uspjelo.
✓ Gespeichert auf diesem Gerät ⇒ ✓ Spremljeno na ovom uređaju
✓ Gespeichert in OneDrive › POSTFIX ⇒ ✓ Spremljeno u OneDrive › POSTFIX
Hochladen fehlgeschlagen ( ⇒ Učitavanje nije uspjelo (
Ordner-Fenster ist geöffnet (evtl. hinter diesem Fenster) … ⇒ Prozor s mapama je otvoren (možda iza ovog prozora) …
Ja – mit OneDrive verbinden ⇒ Da – poveži s OneDriveom
Weiter zur Microsoft-Anmeldung … ⇒ Dalje na Microsoft prijavu …
Anmeldung abgelaufen ⇒ Prijava je istekla
Anmeldung abgelaufen – bitte noch einmal „Ja“ tippen. ⇒ Prijava je istekla – dodirni još jednom „Da“.
Anmeldung fehlgeschlagen ⇒ Prijava nije uspjela
Anmeldung ungültig (state) ⇒ Prijava nevažeća (state)
Anmeldung: ⇒ Prijava:
Nicht angemeldet ⇒ Nisi prijavljen
Ordner „POSTFIX“ nicht in deinem OneDrive gefunden. Bei geteiltem Ordner: in OneDrive unter „Freigegeben“ → POSTFIX → „Zu meinen Dateien hinzufügen“. ⇒ Mapa „POSTFIX“ nije pronađena u tvom OneDriveu. Kod dijeljene mape: u OneDriveu pod „Zajedničko“ → POSTFIX → „Dodaj u moje datoteke“.
Aus OneDrive laden ging nicht: ⇒ Učitavanje iz OneDrivea nije uspjelo:
Neuesten Stand holen ⇒ Dohvati najnovije stanje
Der Wächter antwortet nicht – bitte den PC neu starten. ⇒ Čuvar ne odgovara – ponovno pokreni PC.
Der Wächter antwortet nicht – läuft POSTFIX am PC? ⇒ Čuvar ne odgovara – radi li POSTFIX na PC-u?
Der Wächter antwortet nicht – nicht gespeichert. ⇒ Čuvar ne odgovara – nije spremljeno.
Der Wächter antwortet nicht. ⇒ Čuvar ne odgovara.
Der Wächter läuft noch mit einer alten Version – bitte den PC neu starten (oder den Wächter neu starten). ⇒ Čuvar još radi sa starom verzijom – ponovno pokreni PC (ili čuvara).
Der Wächter läuft noch mit einer alten Version – bitte den PC neu starten. ⇒ Čuvar još radi sa starom verzijom – ponovno pokreni PC.
Hinweis: gewählt wurde „{}“, gesucht war „{}“. ⇒ Napomena: odabrano je „{1}“, traženo je „{2}“.

# ===== Archiv =====
Archiv ⇒ Arhiv
📄 Archiv ⇒ 📄 Arhiv
Suchen: jedes Wort aus dem Dokument, Absender, Nr. … ⇒ Traži: bilo koja riječ iz dokumenta, pošiljatelj, br. …
{} von {} · Stand {} ⇒ {1} od {2} · stanje {3}
{#} von {#} ⇒ {1} od {2}
Noch kein Archiv geladen ⇒ Arhiv još nije učitan
Das ist keine POSTFIX-Archivdatei (archiv.json). ⇒ Ovo nije POSTFIX datoteka arhiva (archiv.json).
„{}“ ist keine POSTFIX-Datei. Bitte archiv.json (oder konto.json) wählen. ⇒ „{1}“ nije POSTFIX datoteka. Odaberi archiv.json (ili konto.json).
Archiv-Nr. ⇒ Br. arhiva
🔢 Nr. ⇒ 🔢 Br.
Im Archiv öffnen ⇒ Otvori u arhivu
Brief im Archiv öffnen ⇒ Otvori pismo u arhivu
Im Explorer zeigen ⇒ Prikaži u Exploreru
Klicken: Ordner im Explorer öffnen, Brief markiert ⇒ Klik: otvori mapu u Exploreru, pismo označeno
📂 Ordner zeigen ⇒ 📂 Prikaži mapu
· 📂 Ordner zeigen ⇒ · 📂 Prikaži mapu
📄 PDF öffnen ⇒ 📄 Otvori PDF
📄 {} anzeigen ⇒ 📄 Prikaži {1}
Öffnet die Dateiauswahl: OneDrive › POSTFIX › {} ⇒ Otvara odabir datoteka: OneDrive › POSTFIX › {1}
📄 In der Auswahl OneDrive › POSTFIX › {} öffnen und „{}“ wählen. ⇒ 📄 U odabiru otvori OneDrive › POSTFIX › {1} i odaberi „{2}“.
Erledigt ⇒ Riješeno
Erledigt? ⇒ Riješeno?
✓ Erledigt ⇒ ✓ Riješeno
· erledigt{} ⇒ · riješeno{1}
· ✅ erledigt{} ⇒ · ✅ riješeno{1}
Bezahlt oder erledigt? Abhaken ⇒ Plaćeno ili riješeno? Označi kvačicom
Antippen: wieder als offen zeigen ⇒ Dodirni: ponovno prikaži kao otvoreno
🔴 wichtig ⇒ 🔴 važno
🔴 bald ⇒ 🔴 uskoro
⏰ bis ⇒ ⏰ do
· Kündigung: ⇒ · Otkaz:
· kündbar bis ⇒ · otkazivo do
· Vermutung ⇒ · pretpostavka
✉️ Mail ⇒ ✉️ Mail
📄 Brief ⇒ 📄 Pismo
⏳ Wartet auf Zuordnung ⇒ ⏳ Čeka razvrstavanje
Nach Datum ⇒ Po datumu
Nach Absender ⇒ Po pošiljatelju
Nach Ordner – antippen zum Aufklappen ⇒ Po mapi – dodirni za otvaranje
Nach Art ⇒ Po vrsti
Filter ⇒ Filter
Filter … ⇒ Filter …
Filter fehlgeschlagen ⇒ Filtriranje nije uspjelo
Brief ⇒ Pismo
Briefe ⇒ Pisma
{#} Brief{} ⇒ {1} {1:pismo|pisma|pisama}
Briefe im Archiv ⇒ Pisma u arhivu
Noch keine Briefe. ⇒ Još nema pisama.
Packt ⇒ Pakira

# ===== Dashboard =====
Dashboard ⇒ Dashboard
↻ Aktualisieren ⇒ ↻ Osvježi
✓ Aktualisiert ⇒ ✓ Osvježeno
✓ Aktualisiert: ⇒ ✓ Osvježeno:
Aktualisieren ging nicht. ⇒ Osvježavanje nije uspjelo.
Jahr ⇒ Godina
Person ⇒ Osoba
alle Jahre ⇒ sve godine
in allen Jahren ⇒ u svim godinama
alle Bereiche ⇒ sva područja
Geld ⇒ Novac
Post ⇒ Pošta
Mails ⇒ Mailovi
Mail ⇒ Mail
Steuer ⇒ Porez
Familie ⇒ Obitelj
Unbekannt ⇒ Nepoznato
Das Dashboard hat noch keine Daten – bitte kurz warten oder oben auf Aktualisieren tippen. ⇒ Dashboard još nema podataka – pričekaj malo ili gore dodirni Osvježi.
Das Dashboard rechnet aus dem Archiv. Tippe oben auf ⇒ Dashboard računa iz arhiva. Gore dodirni
Tippe oben auf ⇒ Gore dodirni
. Am PC lädt es sich von selbst. ⇒ . Na PC-u se učitava samo.
. Der PC schreibt sie nach jedem Brief neu – zum Auffrischen einfach wieder auf Aktualisieren tippen. ⇒ . PC ga ponovno zapisuje nakon svakog pisma – za osvježavanje samo ponovno dodirni Osvježi.
Noch keine Daten ⇒ Još nema podataka
{} Dokumente · {} Briefe/Scans · {} aus E-Mails{} ⇒ {1} dok. · {2} pisma/skenovi · {3} iz e-mailova{4}
{} Briefe/Scans · {} Mails ⇒ {1} pisma/skenovi · {2} mailova
{#} Dokumente ⇒ {1} {1:dokument|dokumenta|dokumenata}
Post vom ⇒ Pošta od
~^Post vom (.+)$ ⇒ Pošta od {1}
· Stand ⇒ · stanje
~^Stand (.+)$ ⇒ stanje {1}
💶 Geld & Zahlungen ⇒ 💶 Novac i plaćanja
Einnahmen, Ausgaben, Fixkosten, Abos – aus dem Konto und den Beträgen in Briefen (nichts doppelt). ⇒ Prihodi, rashodi, fiksni troškovi, pretplate – iz računa i iznosa u pismima (ništa dvaput).
Einnahmen ⇒ Prihodi
Ausgaben ⇒ Rashodi
Saldo ⇒ Saldo
Fixkosten ⇒ Fiksni troškovi
📌 Fixkosten ⇒ 📌 Fiksni troškovi
· 📌 Fixkosten ⇒ · 📌 Fiksni troškovi
Fixkosten pro Monat ⇒ Fiksni troškovi mjesečno
Abos ⇒ Pretplate
{}{} Saldo · {} Abos ⇒ {1}{2} saldo · {3} pretplata
Ein Monat im Schnitt ⇒ Prosječan mjesec
Im Schnitt ⇒ Prosječno
Pro Monat ⇒ Mjesečno
pro Monat ⇒ mjesečno
im Monat ⇒ mjesečno
im Monat, ⇒ mjesečno,
im Jahr ⇒ godišnje
im Jahr. ⇒ godišnje.
Insgesamt ⇒ Ukupno
Im Zeitraum ⇒ U razdoblju
Monat ⇒ Mjesec
Tage ⇒ Dana
{#} Monat{} ⇒ {1} {1:mjesec|mjeseca|mjeseci}
Ø pro Monat, {} ({} Monate) · Ausgaben gesamt Ø {}{}. Umbuchungen zählen nicht als Ausgabe. ⇒ Ø mjesečno, {1} ({2} mj.) · ukupni rashodi Ø {3}{4}. Prijenosi između vlastitih računa ne računaju se kao rashod.
· aufs eigene Sparkonto Ø {} ({}) ⇒ · na vlastitu štednju Ø {1} ({2})
Im Schnitt geht {} mehr raus als reinkommt{} – zuerst die größten Posten unter „Wofür geht Geld“ ansehen. ⇒ U prosjeku izlazi {1} više nego što ulazi{2} – prvo pogledaj najveće stavke pod „Na što ide novac“.
Woher kommt Geld ⇒ Odakle dolazi novac
Wofür geht Geld ⇒ Na što ide novac
Woher das Geld kommt · {} ⇒ Odakle dolazi novac · {1}
Wofür das Geld geht · {} ⇒ Na što ide novac · {1}
Einnahmen minus Ausgaben · {} ⇒ Prihodi minus rashodi · {1}
Einnahmen und Ausgaben je Monat ⇒ Prihodi i rashodi po mjesecu
Einnahmen und Ausgaben des Monats ⇒ Prihodi i rashodi mjeseca
Monat für Monat ⇒ Mjesec po mjesec
Als Tabelle ⇒ Kao tablica
Als Tabelle speichern ⇒ Spremi kao tablicu
Alle Zahlungen · {} ⇒ Sva plaćanja · {1}
Antippen zeigt alle Zahlungen dieses Absenders. ⇒ Dodirni za sva plaćanja ovog pošiljatelja.
Antippen öffnet das Dokument im Archiv. ⇒ Dodirni za otvaranje dokumenta u arhivu.
Antippen: zeigt, was dazugehört ⇒ Dodirni: prikazuje što pripada
{} · Tippen ⇒ {1} · Dodirni
Ansehen › ⇒ Pogledaj ›
Details › ⇒ Detalji ›
Keine Beträge im gewählten Zeitraum. ⇒ Nema iznosa u odabranom razdoblju.
Keine im gewählten Zeitraum. ⇒ Nema u odabranom razdoblju.
Nichts im gewählten Zeitraum. ⇒ Ništa u odabranom razdoblju.
Gerechnet aus {} Posten ({}). Briefe, die schon als Buchung im Konto stehen, zählen nicht doppelt. ⇒ Izračunato iz {1} stavki ({2}). Pisma koja su već knjižena na računu ne računaju se dvaput.
{#} Posten ⇒ {1} {1:stavka|stavke|stavki}
{#} Posten{} ⇒ {1} {1:stavka|stavke|stavki}{2}
{#} Beleg{} · {} ⇒ {1} {1:potvrda|potvrde|potvrda} · {3}
1 Betrag ⇒ 1 iznos
Betrag ⇒ Iznos
Beträge ⇒ Iznosi
(Betrag geschätzt) ⇒ (iznos procijenjen)
grobe Schätzung ⇒ gruba procjena
≈ geschätzt ⇒ ≈ procijenjeno
· geschätzt ⇒ · procijenjeno
≈ {} aus älteren Briefen geschätzt (Kategorie und Betreff). Neue Briefe bringen genaue Angaben mit. ⇒ ≈ {1} procijenjeno iz starijih pisama (kategorija i predmet). Nova pisma donose točne podatke.
🏦 Mit Kontoumsätzen von {} Konto{} – in diesen Monaten zählt das Konto, Briefe sind Belege (nichts doppelt). ⇒ 🏦 S prometom s {1} {1:računa|računa|računa} – u tim mjesecima vrijedi račun, pisma su potvrde (ništa dvaput).
In Monaten mit Kontoauszug zählt das Dashboard nur das Konto – Briefe sind dann Belege und werden nicht doppelt gezählt. ⇒ U mjesecima s izvodom Dashboard broji samo račun – pisma su tada potvrde i ne broje se dvaput.
· {} Umbuchungen zwischen euren Konten nicht gezählt ⇒ · {1} prijenosa između vaših računa nije uračunato
· {} abgelehnt ⇒ · {1} odbijeno
% der Einnahmen ⇒ % prihoda
Gehalt ⇒ Plaća
Erstattungen ⇒ Povrati
Versicherungen ⇒ Osiguranja
Wohnen ⇒ Stanovanje
Strom & Energie ⇒ Struja i energija
Handy & Internet ⇒ Mobitel i internet
Auto ⇒ Auto
Gesundheit ⇒ Zdravlje
Kinder & Schule ⇒ Djeca i škola
Steuern & Behörden ⇒ Porezi i uredi
Einkäufe ⇒ Kupovina
Bargeld ⇒ Gotovina
Sonstiges ⇒ Ostalo
Kindergeld & Leistungen ⇒ Dječji doplatak i naknade
Sonstige Einnahmen ⇒ Ostali prihodi
Lebensmittel & Drogerie ⇒ Namirnice i drogerija
Freizeit ⇒ Slobodno vrijeme
Restaurants & Bars ⇒ Restorani i barovi
Banken & Kredite ⇒ Banke i krediti
Haus & Instandhaltung ⇒ Kuća i održavanje
Überweisungen ⇒ Doznake
Kredit ⇒ Kredit
Kredit-Auszahlung ⇒ Isplata kredita
überwiesen ⇒ doznačeno
mtl. ⇒ mj.
vierteljährl. ⇒ tromj.
halbjährl. ⇒ polugod.
jährl. ⇒ god.
einmalig ⇒ jednokratno
monatlich ⇒ mjesečno
vierteljährlich ⇒ tromjesečno
halbjährlich ⇒ polugodišnje
jährlich ⇒ godišnje
Laufende Zahlungen, auf den Monat umgerechnet ⇒ Tekuća plaćanja, preračunata na mjesec
Was jeden Monat sicher weggeht. Haken setzen oder entfernen – du entscheidest. ⇒ Što sigurno odlazi svaki mjesec. Stavi ili makni kvačicu – ti odlučuješ.
Weitere regelmäßige Zahlungen ({}) – Haken setzen = Fixkosten ⇒ Ostala redovna plaćanja ({1}) – kvačica = fiksni trošak
Noch keine Fixkosten markiert. ⇒ Još nema označenih fiksnih troškova.
＋ Fixkosten selbst eintragen ⇒ ＋ Sam unesi fiksni trošak
Bezeichnung ⇒ Naziv
Betrag € ⇒ Iznos €
Betrag EUR ⇒ Iznos EUR
Abos & Verträge ⇒ Pretplate i ugovori
Abos & Verträge · Abo-Check ⇒ Pretplate i ugovori · provjera pretplata
Noch keine Abos erkannt. ⇒ Još nisu prepoznate pretplate.
Noch keine Abos erkannt. Sobald ein Vertrag, eine Abo-Rechnung oder eine Abo-Mail einsortiert wird, steht sie hier – mit Betrag pro Monat und Kündigungsfrist. ⇒ Još nisu prepoznate pretplate. Čim se razvrsta ugovor, račun ili mail za pretplatu, pojavit će se ovdje – s mjesečnim iznosom i otkaznim rokom.
{} laufend · {} im Jahr ⇒ {1} tekućih · {2} godišnje
{} im Jahr · {} ⇒ {1} godišnje · {2}
{} Streaming- und Musikdienste ⇒ {1} usluga za streaming i glazbu
im Monat – brauchst du alle gleichzeitig? ⇒ mjesečno – trebaš li sve istovremeno?
✂️ Tippe bei einem Abo auf ⇒ ✂️ Kod pretplate dodirni
„Brauche ich nicht“ ⇒ „Ne trebam“
Brauche ich nicht ⇒ Ne trebam
– POSTFIX rechnet aus, was du sparst. ⇒ – POSTFIX izračuna koliko štediš.
✂️ Kündigen ⇒ ✂️ Otkaži
✂️ Markiert zum Kündigen: ⇒ ✂️ Označeno za otkaz:
Zum Kündigen vormerken ⇒ Označi za otkaz
Wieder aufnehmen ⇒ Ponovno uključi
Teurer geworden: ⇒ Poskupjelo:
📈 war {} ⇒ 📈 bilo {1}
{}× abgebucht, zuletzt {} ⇒ terećeno {1}×, zadnji put {2}
· 🏦 {}× abgebucht ⇒ · 🏦 terećeno {1}×
· 🏦 {}× abgebucht, zuletzt {} ⇒ · 🏦 terećeno {1}×, zadnji put {2}
{}× {} · zuletzt {}{} ⇒ {1}× {2} · zadnji put {3}{4}
≈ {} / Monat ⇒ ≈ {1} / mj.
→ du sparst ⇒ → štediš
💰 Sparplan ⇒ 💰 Plan štednje
Sparziel pro Monat ⇒ Cilj štednje mjesečno
Zielbetrag € ⇒ Ciljni iznos €
Schon gespart € ⇒ Već ušteđeno €
Ziel ⇒ Cilj
z. B. Haus Kroatien ⇒ npr. Kuća Hrvatska
Möglich pro Monat ⇒ Moguće mjesečno
Bleibt übrig ⇒ Ostaje
Bisher Ø gespart ⇒ Dosad Ø ušteđeno
Aufs Sparkonto gebucht (Ø) ⇒ Uplaćeno na štednju (Ø)
Rest auf dem Girokonto (Ø) ⇒ Ostatak na tekućem računu (Ø)
Es fehlen {} im Monat. ⇒ Nedostaje {1} mjesečno.
✅ Ziel erreicht – weiter so! ⇒ ✅ Cilj postignut – samo tako nastavi!
schon erreicht 🎉 ⇒ već postignuto 🎉
~^(.+): (.+) – bei (.+) im Monat in etwa (\d+) Monate?n?$ ⇒ {1}: {2} – uz {3} mjesečno za otprilike {4} {4:mjesec|mjeseca|mjeseci}
~^(.+): (.+) – schon erreicht 🎉\.$ ⇒ {1}: {2} – već postignuto 🎉.
bei {} im Monat in etwa ⇒ uz {1} mjesečno za otprilike
10 % weniger bei Einkäufen, Lebensmitteln, Restaurants, Freizeit ⇒ 10 % manje za kupovinu, namirnice, restorane, slobodno vrijeme
Abos, die du nicht brauchst ⇒ Pretplate koje ne trebaš
🔁 Eigene Konten & Umbuchungen ⇒ 🔁 Vlastiti računi i prijenosi
Geld zwischen deinen eigenen Konten (z. B. aufs Tagesgeld) – zählt weder als Einnahme noch als Ausgabe. Antippen zeigt jede Buchung. ⇒ Novac između tvojih vlastitih računa (npr. na štednju) – ne računa se ni kao prihod ni kao rashod. Dodirni za svaku transakciju.
Keine Umbuchungen zwischen eigenen Konten im gewählten Zeitraum. ⇒ Nema prijenosa između vlastitih računa u odabranom razdoblju.
zählt als Sparen (z. B. Tagesgeld) ⇒ računa se kao štednja (npr. štedni račun)
· 💰 zählt als Sparen ⇒ · 💰 računa se kao štednja
eigenes Konto ⇒ vlastiti račun
📬 Post & Dokumente ⇒ 📬 Pošta i dokumenti
Was in Briefen und Mails steht: Fristen, Garantien, neueste Post. ⇒ Što piše u pismima i mailovima: rokovi, jamstva, najnovija pošta.
⏰ Nächste Fristen ⇒ ⏰ Sljedeći rokovi
⏰ Fristen ⇒ ⏰ Rokovi
Nächste Frist ⇒ Sljedeći rok
Offene Fristen ⇒ Otvoreni rokovi
Keine offenen Fristen. ⇒ Nema otvorenih rokova.
Mit Frist ⇒ S rokom
Mit Frist oder dringend ⇒ S rokom ili hitno
Rot markiert und noch offen ⇒ Označeno crveno i još otvoreno
🛡️ Garantien ⇒ 🛡️ Jamstva
Garantien aktiv ⇒ Aktivna jamstva
Keine laufenden Garantien. ⇒ Nema tekućih jamstava.
Noch nicht abgelaufen ⇒ Još nije isteklo
Wann endet die Garantie? ⇒ Kada istječe jamstvo?
📄 Neueste Post ⇒ 📄 Najnovija pošta
Zuletzt eingegangen – Briefe, Scans und Mails. Antippen öffnet das Dokument im Archiv. ⇒ Zadnje primljeno – pisma, skenovi i mailovi. Dodirni za otvaranje dokumenta u arhivu.
Alle Dokumente ⇒ Svi dokumenti
Aus Mails ⇒ Iz mailova
aus Mails ⇒ iz mailova
Mit Frist ⇒ S rokom
Zu erledigen ⇒ Za riješiti
nichts Dringendes ⇒ ništa hitno
{} offen · {} Briefe ⇒ {1} otvoreno · {2} pisama
✉️ E-Mails ⇒ ✉️ E-mailovi
Wichtige Mails aus Yahoo und Gmail – der PC holt sie ab, sortiert sie wie Briefe in OneDrive ein und rechnet Beträge mit. ⇒ Važni mailovi iz Yahooa i Gmaila – PC ih preuzima, razvrstava kao pisma u OneDrive i uračunava iznose.
📮 Postfächer ⇒ 📮 Pretinci
📨 Neueste Mails ⇒ 📨 Najnoviji mailovi
Alles, was per Mail kam ⇒ Sve što je stiglo mailom
E-Mail-Dokumente ⇒ Dokumenti iz e-mailova
Mails mit Frist ⇒ Mailovi s rokom
Mails: zu erledigen ⇒ Mailovi: za riješiti
{} Mails ansehen › ⇒ Pogledaj {1} mailova ›
{#} Mail{}{} ⇒ {1} {1:mail|maila|mailova}{3}
{}: geholte Mails ⇒ {1}: preuzeti mailovi
{} Yahoo · {} Gmail ⇒ {1} Yahoo · {2} Gmail
Zeigt, welche Mails geholt wurden und wo sie liegen ⇒ Prikazuje koji su mailovi preuzeti i gdje se nalaze
Alle Dokumente aus diesen Mails (eine Mail kann mehrere Anhänge haben) und wo sie liegen ⇒ Svi dokumenti iz ovih mailova (mail može imati više privitaka) i gdje se nalaze
Duplikate (schon vorhanden) ⇒ Duplikati (već postoje)
Noch keine Mails abgelegt. Sobald ein Postfach eingerichtet ist, stehen die wichtigen Mails hier. ⇒ Još nema spremljenih mailova. Čim se postavi pretinac, važni mailovi bit će ovdje.
Der Stand der Postfächer ist am PC zu sehen. ⇒ Stanje pretinaca vidi se na PC-u.
Der Wächter meldet noch keine Postfächer – ggf. PC neu starten. ⇒ Čuvar još ne javlja pretince – po potrebi ponovno pokreni PC.
noch nicht eingerichtet – am PC ⇒ još nije postavljeno – na PC-u
– bitte den ⇒ – molim
{} – bitte den ⇒ {1} – molim
Mail einrichten.cmd ⇒ Mail einrichten.cmd
Yahoo einrichten.cmd ⇒ Yahoo einrichten.cmd
So kommen Mails rein ⇒ Ovako stižu mailovi
Gmail: ⇒ Gmail:
Yahoo: ⇒ Yahoo:
das Label ⇒ oznaku
vergeben (gern per Filter). Einmal einrichten: ⇒ dodijeli (najbolje putem filtera). Jednom postavi:
in Yahoo einen Ordner ⇒ u Yahoou mapu
anlegen und wichtige Mails hineinziehen – oder einen Filter („Wenn Absender … → in Ordner POSTFIX verschieben“). Einmal einrichten: ⇒ napravi i povuci važne mailove u nju – ili filter („Ako pošiljatelj … → premjesti u mapu POSTFIX“). Jednom postavi:
Der PC schaut alle 5 Minuten nach. Die Mails bleiben unverändert – POSTFIX liest nur, löscht nichts und sendet nichts. ⇒ PC provjerava svakih 5 minuta. Mailovi ostaju nepromijenjeni – POSTFIX samo čita, ništa ne briše i ništa ne šalje.
{} · {} „{}“ · zuletzt geprüft {}{} ⇒ {1} · {2} „{3}“ · zadnja provjera {4}{5}
Netz ⇒ Mreža

# ===== Fehlt etwas? =====
🔔 Fehlt etwas? ⇒ 🔔 Nedostaje li nešto?
Fehlt etwas? ⇒ Nedostaje li nešto?
Fehlt etwas? Nichts offen ⇒ Nedostaje li nešto? Ništa otvoreno
Fehlt etwas? {} Hinweis{} ⇒ Nedostaje li nešto? {1} {1:napomena|napomene|napomena}
Fehlt etwas? – ausbleibende Zahlungen und Post ⇒ Nedostaje li nešto? – izostala plaćanja i pošta
Fehlt ⇒ Nedostaje
Hinweise ⇒ Napomene
1 Hinweis ⇒ 1 napomena
Verglichen mit dem Konto bis {} und dem Archiv. Nur ein Hinweis – „Passt so“ blendet ihn aus. ⇒ Uspoređeno s računom do {1} i arhivom. Samo napomena – „U redu je“ je skriva.
Ohne eingelesene Kontoauszüge prüft POSTFIX nur die Post. Mit Kontoauszügen erkennt es auch fehlende Zahlungen. ⇒ Bez učitanih izvoda POSTFIX provjerava samo poštu. S izvodima prepoznaje i plaćanja koja nedostaju.
✅ Nichts fehlt – regelmäßige Zahlungen und Post sind da, alle Rechnungen mit Betrag sind im Konto zu finden. ⇒ ✅ Ništa ne nedostaje – redovna plaćanja i pošta su tu, svi računi s iznosom nalaze se na računu.
💶 Erwartetes Geld fehlt ⇒ 💶 Očekivani novac nedostaje
📬 Erwartete Post fehlt ⇒ 📬 Očekivana pošta nedostaje
🔁 Abbuchung fehlt ⇒ 🔁 Terećenje nedostaje
🧾 Rechnungen ohne Zahlung ⇒ 🧾 Računi bez plaćanja
{}: Abbuchung fehlt ⇒ {1}: terećenje nedostaje
{}: erwartete Gutschrift nicht im Konto ⇒ {1}: očekivani priljev nije na računu
{}: erwartete Zahlung nicht eingegangen ⇒ {1}: očekivana uplata nije stigla
{}: keine Zahlung im Konto gefunden ⇒ {1}: na računu nije pronađeno plaćanje
{}: „{}“ ist überfällig ⇒ {1}: „{2}“ kasni
kam bisher {}, zuletzt am {} ({}×) – erwartet etwa {}, noch nichts im Archiv. Nachfragen oder im Briefkasten/Postfach schauen. ⇒ dosad je stizalo {1}, zadnji put {2} ({3}×) – očekivano otprilike {4}, u arhivu još ništa. Raspitaj se ili pogledaj u poštanski sandučić/pretinac.
{}, zuletzt am {} ({}× gesehen) – fällig etwa {}, der Kontostand reicht bis {}. {} ⇒ {1}, zadnji put {2} (viđeno {3}×) – dospijeva otprilike {4}, izvod računa seže do {5}. {6}
{} · {}{} – noch nicht gebucht oder anderes Konto? ⇒ {1} · {2}{3} – još nije knjiženo ili drugi račun?
laut Brief soll abgebucht werden, aber keine Buchung zu finden ⇒ prema pismu treba biti terećeno, ali transakcija nije pronađena
bisher nicht bezahlt – oder von einem anderen Konto/bar? ⇒ dosad nije plaćeno – ili s drugog računa/gotovinom?
bisher nicht eingegangen ⇒ dosad nije stiglo
Noch nicht gebucht oder Auszug fehlt? ⇒ Još nije knjiženo ili nedostaje izvod?
Passt so ⇒ U redu je
Gekündigt, geändert oder ein Problem? ⇒ Otkazano, promijenjeno ili problem?
Ausgeblendet ({}) ⇒ Skriveno ({1})
Wieder zeigen ⇒ Ponovno prikaži
blendet es aus. ⇒ ga skriva.
Als „gehört nicht dazu“ markiert ({}) ⇒ Označeno kao „ne pripada“ ({1})

# ===== Kontoauszüge =====
Kontoauszüge ⇒ Izvodi računa
Kontoauszug einlesen ⇒ Učitaj izvod
Konto ⇒ Račun
🏦 Konto ⇒ 🏦 Račun
Konten ⇒ Računi
Konto bis ⇒ Račun do
Kontobuchung ⇒ Transakcija na računu
Buchung ⇒ Transakcija
{#} Buchungen ⇒ {1} {1:transakcija|transakcije|transakcija}
{#} Buchung{} ⇒ {1} {1:transakcija|transakcije|transakcija}
Umsätze ⇒ Promet
Girokonto ⇒ Tekući račun
ohne Konto ⇒ bez računa
· Konto … ⇒ · Račun …
CSV-Datei aus dem Online-Banking hierher ziehen oder wählen. ⇒ Povuci CSV datoteku iz internetskog bankarstva ovamo ili je odaberi.
CSV-Datei wählen ⇒ Odaberi CSV datoteku
Für jedes Konto einzeln (deins, das deiner Frau). Gelesen wird nur auf deinem Gerät bzw. PC – keine KI, nichts ins Internet. Ins Dashboard kommen die Buchungen ohne IBAN. In Monaten mit Kontoauszug zählt das Dashboard das Konto, Briefe sind dann Belege – nichts wird doppelt gezählt. ⇒ Za svaki račun posebno (tvoj, tvoje supruge). Čita se samo na tvom uređaju odnosno PC-u – bez AI-a, ništa na internet. U Dashboard idu transakcije bez IBAN-a. U mjesecima s izvodom Dashboard broji račun, pisma su tada potvrde – ništa se ne broji dvaput.
So kommst du an die CSV (Commerzbank) ⇒ Kako doći do CSV-a (Commerzbank)
Am PC im Browser im Online-Banking anmelden. ⇒ Na PC-u se u pregledniku prijavi u internetsko bankarstvo.
Zeitraum wählen (z. B. 01.01. bis heute) und die Liste ⇒ Odaberi razdoblje (npr. 01.01. do danas) i popis
– Format ⇒ – format
exportieren / herunterladen ⇒ izvezi / preuzmi
Datei hierher ziehen – oder in ⇒ Povuci datoteku ovamo – ili je stavi u
Oder die Datei in ⇒ Ili stavi datoteku u
legen – der PC liest sie von selbst ein und legt sie dort ordentlich ab. ⇒ – PC je sam učitava i uredno sprema.
legen: der PC liest sie dann von selbst ein. ⇒ : PC je onda sam učitava.
Denselben Zeitraum nochmal einlesen schadet nicht: die Buchungen werden ersetzt, nicht verdoppelt. ⇒ Ponovno učitavanje istog razdoblja ne smeta: transakcije se zamjenjuju, ne udvostručuju.
Am Handy bleibt der Import nur auf diesem Gerät. Am besten am PC einlesen oder die Datei in ⇒ Na mobitelu uvoz ostaje samo na ovom uređaju. Najbolje učitaj na PC-u ili stavi datoteku u
Wem gehört das Konto? ⇒ Čiji je račun?
Bitte wählen … ⇒ Odaberi …
Familie (gemeinsames Konto) ⇒ Obitelj (zajednički račun)
Andere Person … ⇒ Druga osoba …
Letzte 4 Ziffern der IBAN ⇒ Zadnje 4 znamenke IBAN-a
Bitte eintragen, wem das Konto gehört. ⇒ Upiši čiji je račun.
Bitte die letzten 4 Ziffern der IBAN eintragen (so werden die Konten unterschieden). ⇒ Upiši zadnje 4 znamenke IBAN-a (tako se računi razlikuju).
Die Datei nennt kein eigenes Konto – bitte die letzten 4 Ziffern selbst eintragen. ⇒ Datoteka ne navodi vlastiti račun – sam upiši zadnje 4 znamenke.
Name für dieses Konto (z. B. Tagesgeld): ⇒ Naziv ovog računa (npr. štedni račun):
Einlesen ⇒ Učitaj
Einlesen am PC ging nicht. ⇒ Učitavanje na PC-u nije uspjelo.
Jetzt einlesen › ⇒ Učitaj sada ›
Die Datei enthält keine lesbaren Buchungen. ⇒ Datoteka ne sadrži čitljive transakcije.
In der Datei habe ich keine Spalten „Buchungstag“ und „Betrag“ gefunden. Ist das der CSV-Export der Umsätze? ⇒ U datoteci nisam pronašao stupce „Buchungstag“ i „Betrag“. Je li to CSV izvoz prometa?
✓ {} Buchungen eingelesen (nur auf diesem Gerät). ⇒ ✓ Učitano transakcija: {1} (samo na ovom uređaju).
✓ {} Buchungen eingelesen und abgelegt in POSTFIX › {}. ⇒ ✓ Učitano transakcija: {1}, spremljeno u POSTFIX › {2}.
Eingelesene Auszüge ⇒ Učitani izvodi
Noch kein Konto eingelesen. ⇒ Još nije učitan nijedan račun.
Noch keine Kontoauszüge eingelesen. ⇒ Još nisu učitani izvodi.
Die Auszüge erscheinen hier, sobald sie am PC eingelesen wurden. ⇒ Izvodi se ovdje pojavljuju čim se učitaju na PC-u.
Liegt im Ordner Kontoauszüge, das Konto ist aber noch unbekannt. ⇒ Nalazi se u mapi Kontoauszüge, ali račun je još nepoznat.
Die neuesten Buchungen ansehen ⇒ Pogledaj najnovije transakcije
Das Konto öffnen → ⇒ Otvori račun →
{} · {} Buchungen · eingelesen {}{} ⇒ {1} · {2} transakcija · učitano {3}{4}
{} · {} – {} · {} Buchungen · zuletzt eingelesen {} ⇒ {1} · {2} – {3} · {4} transakcija · zadnje učitano {5}
{} Buchungen · {} – {}{} ⇒ {1} transakcija · {2} – {3}{4}
{} Buchung{} vom {} bis {} · ⇒ {1} {1:transakcija|transakcije|transakcija} od {3} do {4} ·
~^(.*) vom (\d{2}\.\d{2}\.\d{4})( \(Betrag geschätzt\))? – (.+)$ ⇒ {1} od {2}{3} – {4}
Kontoauszug fällig: ⇒ Izvod dospijeva:
✓ Alles eingelesen. Nächster Kontoauszug: {} (Vormonat exportieren). Erinnerung steht auch im Google Kalender. ⇒ ✓ Sve učitano. Sljedeći izvod: {1} (izvezi prethodni mjesec). Podsjetnik je i u Google kalendaru.
Alle Buchungen von Konto …{} aus dem Dashboard entfernen? Die CSV-Dateien im Ordner Kontoauszüge bleiben liegen, deine Bank ist nicht betroffen. ⇒ Ukloniti sve transakcije računa …{1} iz Dashboarda?\nCSV datoteke u mapi Kontoauszüge ostaju, tvoja banka nije pogođena.
exportieren und einlesen. ⇒ izvezi i učitaj.
Noch nicht gebucht oder Auszug fehlt? ⇒ Još nije knjiženo ili nedostaje izvod?
Briefe ↔ Konto ⇒ Pisma ↔ račun
Brief{} im Konto gefunden · {}{} ⇒ Pisma pronađena na računu: {1} · {3}{4}
~^Brief(e?) im Konto gefunden · (.*)$ ⇒ pisama pronađeno na računu · {2}
~^Brief(e?) im Konto gefunden · alle gefunden(.*)$ ⇒ pisama pronađeno na računu · sve pronađeno{2}
alle gefunden ⇒ sve pronađeno
Prüfen und zuordnen ⇒ Provjeri i dodijeli
Zuordnen ⇒ Dodijeli
Nein, gehört nicht dazu ⇒ Ne, ne pripada
Gehört nicht dazu ⇒ Ne pripada
Kontoumsätze ⇒ Promet računa

# ===== Steuer =====
🧾 Steuer ⇒ 🧾 Porez
Steuerjahr ⇒ Porezna godina
Steuerjahr {} ⇒ Porezna godina {1}
Steuerjahr {} läuft noch ⇒ Porezna godina {1} još traje
Was du beim Finanzamt absetzen kannst – POSTFIX erkennt es in Briefen, Mails und Kontobuchungen von selbst. Du bestätigst nur noch. ⇒ Što možeš odbiti kod porezne uprave (Finanzamt) – POSTFIX to sam prepoznaje u pismima, mailovima i transakcijama. Ti samo potvrđuješ.
Mein Steuersatz ca. ⇒ Moja porezna stopa oko
Damit rechnet POSTFIX die Ersparnis grob aus (Spenden, Kita, Beruf). ⇒ Time POSTFIX grubo izračuna uštedu (donacije, vrtić, posao).
Mögliche Ersparnis ⇒ Moguća ušteda
≈ {} Ersparnis · {} zu prüfen ⇒ ≈ {1} ušteda · {2} za provjeru
≈ {} Ersparnis ⇒ ≈ {1} ušteda
💶 Absetzbar nach Bereich ⇒ 💶 Odbitno po području
Bereich antippen: zeigt jeden Beleg. ✕ nimmt einen Posten wieder heraus. ⇒ Dodirni područje: prikazuje svaku potvrdu. ✕ ponovno uklanja stavku.
Bereich ⇒ Područje
Bereich wählen ⇒ Odaberi područje
Bereich ändern ⇒ Promijeni područje
Absetzbar erkannt ⇒ Prepoznato kao odbitno
🔎 Zu prüfen ⇒ 🔎 Za provjeru
Zu prüfen ⇒ Za provjeru
POSTFIX vermutet, dass das steuerlich zählt. ⇒ POSTFIX pretpostavlja da se to porezno računa.
Ja, das kann ich absetzen ⇒ Da, to mogu odbiti
Trifft nicht zu ⇒ Ne odnosi se
trifft bei mir nicht zu ⇒ ne odnosi se na mene
Nichts mehr zu prüfen – POSTFIX hat bisher nichts Unklares gefunden. ⇒ Nema više ništa za provjeru – POSTFIX dosad nije pronašao ništa nejasno.
alles entschieden ✓ ⇒ sve odlučeno ✓
noch keine erkannt ⇒ još ništa prepoznato
noch nichts gefunden ⇒ još ništa pronađeno
Noch nichts erkannt. Sobald ein Brief, eine Mail oder eine Buchung dazu passt (z. B. Spende, Kita, Handwerker, Arbeitsmittel), erscheint sie hier von selbst. ⇒ Još ništa prepoznato. Čim pismo, mail ili transakcija odgovara (npr. donacija, vrtić, obrtnik, radna sredstva), sama se pojavi ovdje.
＋ Eigenen Posten eintragen ⇒ ＋ Unesi vlastitu stavku
Etwas, das POSTFIX nicht sehen kann (bar bezahlt, Papier ohne Scan …). ⇒ Nešto što POSTFIX ne vidi (plaćeno gotovinom, papir bez skena …).
Was? z. B. Kita ⇒ Što? npr. vrtić
Was? z. B. Spende Tafel ⇒ Što? npr. donacija Tafel
Wofür (optional) ⇒ Za što (neobavezno)
Anzahl ⇒ Broj
Nur, was nicht über ein eingelesenes Konto läuft (z. B. bar oder von einem anderen Konto) – wird zu den Ausgaben dazugezählt. ⇒ Samo ono što ne ide preko učitanog računa (npr. gotovinom ili s drugog računa) – pribraja se rashodima.
Höchstgrenze {} Ausgaben ⇒ Gornja granica {1} rashoda
noch {} bis zum Pauschbetrag ({}) ⇒ još {1} do paušalnog iznosa ({2})
über dem Pauschbetrag ✓ ⇒ iznad paušalnog iznosa ✓
meist schon gemeldet ⇒ obično već prijavljeno
· ≈ Gesamtbetrag, nur Arbeitskosten zählen ⇒ · ≈ ukupni iznos, računaju se samo troškovi rada
· frei ⇒ · slobodno
📄 Beleg: {} ⇒ 📄 Potvrda: {1}
Spenden ⇒ Donacije
Spendenquittungen ⇒ Potvrde o donacijama
Kinderbetreuung ⇒ Čuvanje djece
Kinder in Betreuung ⇒ Djeca u skrbi
Kita / Kinderbetreuung ⇒ Vrtić / čuvanje djece
Handwerkerleistungen ⇒ Obrtničke usluge
Handwerker- und Haushaltsrechnungen ⇒ Računi obrtnika i kućanskih usluga
Haushaltsnahe Dienste ⇒ Kućanske usluge
Krankheitskosten ⇒ Troškovi bolesti
Beruf & Arbeitsmittel ⇒ Posao i radna sredstva
Versicherungen & Vorsorge ⇒ Osiguranja i štednja za starost
Riester & Rürup ⇒ Riester i Rürup
Riester / Rürup ⇒ Riester / Rürup
Kirchensteuer ⇒ Crkveni porez
Steuerberatung & Software ⇒ Porezno savjetovanje i softver
Sonstiges (steuerrelevant) ⇒ Ostalo (porezno relevantno)
Arbeitsmittel, Fortbildung, Gewerkschaft ⇒ Radna sredstva, usavršavanje, sindikat
Arzt-, Zahn- und Apothekenkosten ⇒ Troškovi liječnika, zubara i ljekarne
Auch Haftpflicht, Unfall, Berufsunfähigkeit. ⇒ Također odgovornost, nezgoda, nesposobnost za rad.
Außergewöhnliche Belastung: zählt erst oberhalb der „zumutbaren Belastung“ (je nach Einkommen 1–7 %) – lohnt meist nur bei hohen Kosten (Zahnersatz, Brille, Zuzahlungen). ⇒ Izvanredno opterećenje: računa se tek iznad „razumnog opterećenja“ (ovisno o prihodu 1–7 %) – obično se isplati samo kod visokih troškova (zubna proteza, naočale, nadoplate).
Ab 300 € Quittung aufheben. ⇒ Od 300 € sačuvaj potvrdu.
Beitragsbescheinigung Krankenversicherung ⇒ Potvrda o doprinosima zdravstvenog osiguranja
Beiträge zur Altersvorsorge – die Bescheinigung des Anbieters kommt meist elektronisch ans Finanzamt. ⇒ Doprinosi za mirovinsku štednju – potvrda pružatelja obično stiže elektronički u Finanzamt.
Bescheinigung des Anbieters. ⇒ Potvrda pružatelja.
Bis 300 € genügt der Kontoauszug, darüber die Spendenquittung aufheben. Wirkt als Sonderausgabe. ⇒ Do 300 € dovoljan je izvod računa, iznad toga sačuvaj potvrdu o donaciji. Vrijedi kao poseban izdatak.
Enthält haushaltsnahe Anteile (Hausmeister, Reinigung, Garten). ⇒ Sadrži udjele kućanskih usluga (domar, čišćenje, vrt).
Erst über 1.230 € im Jahr spürbar. ⇒ Primjetno tek iznad 1.230 € godišnje.
Gezahlte Kirchensteuer ist voll absetzbar (steht auch auf der Lohnsteuerbescheinigung). ⇒ Plaćeni crkveni porez potpuno je odbitan (piše i na potvrdi o porezu na plaću).
Jahresübersicht oder alle Monatsrechnungen. ⇒ Godišnji pregled ili svi mjesečni računi.
Kommt meist elektronisch vom Arbeitgeber – nur zur Kontrolle. ⇒ Obično stiže elektronički od poslodavca – samo za provjeru.
Kosten für Steuerberater, Lohnsteuerhilfeverein oder Steuer-Software – zum Teil als Werbungskosten absetzbar. ⇒ Troškovi poreznog savjetnika, udruge za pomoć kod poreza ili poreznog softvera – djelomično odbitni kao troškovi za ostvarivanje prihoda.
Kranken-, Pflege-, Haftpflicht-, Unfall- und andere Beiträge. Krankenkasse und Arbeitgeber melden das meist schon elektronisch. ⇒ Doprinosi za zdravstveno, njegu, odgovornost, nezgodu i ostalo. Zdravstveno osiguranje i poslodavac to obično već prijavljuju elektronički.
Lohnsteuerbescheinigung ⇒ Potvrda o porezu na plaću
Mit Überweisungsbeleg, Arbeitskosten getrennt ausgewiesen. ⇒ S potvrdom o doznaci, troškovi rada posebno iskazani.
Nebenkostenabrechnung ⇒ Obračun režija
Nur der Arbeitskostenanteil (inkl. Anfahrt), nicht das Material – per Überweisung bezahlt. 20 % davon kommen direkt von der Steuer ab, höchstens 1.200 € im Jahr. ⇒ Samo udio troškova rada (uklj. dolazak), ne materijal – plaćeno doznakom. 20 % od toga odbija se izravno od poreza, najviše 1.200 € godišnje.
Putzhilfe, Hausmeister, Winterdienst, Gartenpflege, Betriebskosten-Anteile: 20 % kommen direkt von der Steuer ab, höchstens 4.000 € im Jahr. Nur per Überweisung. ⇒ Čistačica, domar, zimska služba, održavanje vrta, udjeli pogonskih troškova: 20 % odbija se izravno od poreza, najviše 4.000 € godišnje. Samo doznakom.
Werbungskosten: Der Pauschbetrag von 1.230 € ist automatisch schon drin – erst was darüber liegt, spart Steuer. Fahrten zur Arbeit und Homeoffice-Tage kommen dazu. ⇒ Troškovi za ostvarivanje prihoda: paušal od 1.230 € već je automatski uračunat – porez štedi tek ono iznad toga. Dodaju se vožnje na posao i dani rada od kuće.
Zuzahlungen und Eigenanteile – lohnt nur bei hohen Beträgen. ⇒ Nadoplate i vlastiti udjeli – isplati se samo kod visokih iznosa.
⅔ der Kosten (ohne Essen), höchstens 4.000 € je Kind unter 14 Jahren, als Sonderausgabe. Nur per Überweisung bezahlt. ⇒ ⅔ troškova (bez hrane), najviše 4.000 € po djetetu mlađem od 14 godina, kao poseban izdatak. Samo plaćeno doznakom.
Vom Sortierer als steuerrelevant markiert, aber keinem Bereich zugeordnet. ⇒ Sortirač je označio kao porezno relevantno, ali nije dodijeljeno nijednom području.
Checkliste ⇒ Popis za provjeru
Checkliste Steuerjahr {} ⇒ Popis za provjeru – porezna godina {1}
Was das Finanzamt typischerweise sehen will – ✓ = in POSTFIX gefunden. ⇒ Što Finanzamt obično želi vidjeti – ✓ = pronađeno u POSTFIX-u.
⏰ Fristen Steuererklärung ⇒ ⏰ Rokovi za poreznu prijavu
Faustregel für Steuerjahr {} – deine persönliche Frist kann abweichen. ⇒ Okvirno pravilo za poreznu godinu {1} – tvoj osobni rok može se razlikovati.
Pflichtabgabe (z. B. Steuerklasse III/V, Nebeneinkünfte) ⇒ Obvezna prijava (npr. porezni razred III/V, dodatni prihodi)
Freiwillige Abgabe (Antrag auf Erstattung) ⇒ Dobrovoljna prijava (zahtjev za povrat)
Mit Steuerberater / Lohnsteuerhilfeverein ⇒ S poreznim savjetnikom / udrugom za pomoć kod poreza
📤 Für Steuerberater oder ELSTER ⇒ 📤 Za poreznog savjetnika ili ELSTER
Alle bestätigten Posten des gewählten Jahres als Tabelle (CSV, öffnet in Excel). ⇒ Sve potvrđene stavke odabrane godine kao tablica (CSV, otvara se u Excelu).
Das ist eine Orientierung, keine Steuerberatung. Sätze und Grenzen (Stand 2026) sind grob; maßgeblich ist, was das Finanzamt anerkennt. ⇒ Ovo je orijentacija, a ne porezni savjet. Stope i granice (stanje 2026.) su okvirne; mjerodavno je ono što Finanzamt prizna.
Beschreibung ⇒ Opis
Datum ⇒ Datum
Absender / Empfänger ⇒ Pošiljatelj / primatelj
) steht auch auf dem Papier-Original. ⇒ ) piše i na papirnatom originalu.
Die Nummer (z. B. ⇒ Broj (npr.
– aufs Papier-Original schreiben ⇒ – napiši na papirnati original
– für Einnahmen und Ausgaben vom Konto auch ⇒ – za prihode i rashode s računa također
in den passenden Ordner. Danach siehst du hier, ⇒ u odgovarajuću mapu. Nakon toga ovdje vidiš
wo es gelandet ist ⇒ gdje je završilo
und wähle in ⇒ i odaberi u
die Datei ⇒ datoteku
Ja ⇒ Da

# ===== Frag die Post =====
💬 Frag die Post ⇒ 💬 Pitaj poštu
Frag die Post ⇒ Pitaj poštu
Frag die Post … ⇒ Pitaj poštu …
Fragen ⇒ Pitaj
z. B. Was habe ich 2026 für die Kita bezahlt? ⇒ npr. Koliko sam 2026. platio za vrtić?
Was habe ich dieses Jahr für die Kita bezahlt? ⇒ Koliko sam ove godine platio za vrtić?
Wie viel kostet Strom im Monat? ⇒ Koliko košta struja mjesečno?
Welche Fristen laufen bald? ⇒ Koji rokovi uskoro istječu?
Tipp: kürzer und mit dem Namen aus dem Brief fragen, z. B. „Wie viel hat die Telekom 2026 gekostet?“ oder „Welche Fristen laufen bald?“. Ohne Jahr werden alle Jahre durchsucht. ⇒ Savjet: pitaj kraće i s imenom iz pisma, npr. „Koliko je Telekom koštao 2026.?“ ili „Koji rokovi uskoro istječu?“. Bez godine pretražuju se sve godine.
Zu dieser Frage gibt es keine Beträge – deshalb zeige ich die Briefe selbst. ⇒ Za ovo pitanje nema iznosa – zato prikazujem sama pisma.
… und {} weitere – die Frage genauer stellen (Jahr, Absender) grenzt es ein. ⇒ … i još {1} – preciznije pitanje (godina, pošiljatelj) sužava rezultat.
~^Keine laufende Garantie( zu „(.*)“)? gefunden\.$ ⇒ Nije pronađeno tekuće jamstvo{1}.
~^ zu „(.*)“$ ⇒  za „{1}“
~^Keine offene Frist( zu „.*“)?\. 🎉$ ⇒ Nema otvorenog roka{1}. 🎉
~^(\d+) laufende Garantien?( zu „.*“)? – die nächste endet am (.+)\.$ ⇒ {1} {1:tekuće jamstvo|tekuća jamstva|tekućih jamstava}{2} – sljedeće istječe {3}.
~^(\d+) offene Friste?n?( zu „.*“)?(.*?) – die nächste am (.+)\.$ ⇒ {1} {1:otvoreni rok|otvorena roka|otvorenih rokova}{2}{3} – sljedeći {4}.
~^(\d+) Dokumente? zu „(.*)“(.*?) gefunden(.*)\.$ ⇒ Pronađeno: {1} {1:dokument|dokumenta|dokumenata} za „{2}“{3}{4}.
~^Dazu habe ich nichts gefunden – gesucht: „(.*)“(.*)\.$ ⇒ Za to nisam ništa pronašao – traženo: „{1}“{2}.
~^Dazu habe ich nichts gefunden(.*)\.$ ⇒ Za to nisam ništa pronašao{1}.
ausgegeben ⇒ potrošeno
eingenommen ⇒ primljeno
~^(ausgegeben|eingenommen) und$ ⇒ {1} i
~^(ausgegeben|eingenommen) – „(.*)“(.*?)\.( Im Schnitt)?$ ⇒ {1} – „{2}“{3}.{4}
~^pro Monat \((\d+) Monate? mit Zahlungen\)\.$ ⇒ mjesečno ({1} {1:mjesec|mjeseca|mjeseci} s plaćanjima).
~^Im Zeitraum (.+)$ ⇒ U razdoblju {1}
~^(\d+) Kontobuchung(?:en)?$ ⇒ {1} {1:transakcija|transakcije|transakcija}
~^Gerechnet aus (\d+) Posten \((.*)\)\. Briefe, die schon als Buchung im Konto stehen, zählen nicht doppelt\.$ ⇒ Izračunato iz {1} {1:stavke|stavke|stavki} ({2}). Pisma koja su već knjižena na računu ne računaju se dvaput.
({}) kosten zusammen ⇒ ({1}) koštaju zajedno
zu „{}“ ⇒ za „{1}“
– gesucht: „{}“ ⇒ – traženo: „{1}“
Dazu habe ich nichts gefunden{}{}. ⇒ Za to nisam ništa pronašao{1}{2}.
· {} – {} ⇒ · {1} – {2}
{} · 🛡️ bis {} ⇒ {1} · 🛡️ do {2}

# ===== Backup =====
💾 Backup als ZIP ⇒ 💾 Sigurnosna kopija kao ZIP
in eine ZIP-Datei: alle Briefe, Archiv und Kontoumsätze aus OneDrive › POSTFIX plus das Programm. Wohin soll sie? ⇒ u ZIP datoteku: sva pisma, arhiv i promet računa iz OneDrive › POSTFIX plus program. Kamo da ide?
Nicht enthalten: Anmeldeschlüssel und Mail-Passwörter (an diesen PC gebunden). Das Backup enthält private Post – den Datenträger sicher aufbewahren. ⇒ Nije uključeno: ključevi za prijavu i lozinke za mail (vezani uz ovaj PC). Sigurnosna kopija sadrži privatnu poštu – čuvaj nosač podataka na sigurnom.
Suche Laufwerke … ⇒ Tražim diskove …
Keine Laufwerke gefunden. ⇒ Diskovi nisu pronađeni.
Backup fertig ⇒ Sigurnosna kopija gotova
Backup konnte nicht starten. ⇒ Sigurnosna kopija nije se mogla pokrenuti.
Hochladen / Sichern ⇒ Učitaj / Spremi
{} {} von {} Dateien · {} von {} ({} %) ⇒ {1} {2} od {3} datoteka · {4} od {5} ({6} %)
{} Dateien · {} · {} s ⇒ {1} datoteka · {2} · {3} s
{} Funde in Briefen, Mails und Konto{} ⇒ {1} pogodaka u pismima, mailovima i računu{2}
{#} Dokument{} abgelegt ⇒ {1} {1:dokument spremljen|dokumenta spremljena|dokumenata spremljeno}
# ===== Nachträge aus dem Test =====
~^Konto bis (.+)$ ⇒ Račun do {1}
~^im Jahr (\d{4})$ ⇒ u {1}.
~^(\d+) % der Einnahmen$ ⇒ {1} % prihoda
~^(.+) (mtl\.|vierteljährl\.|halbjährl\.|jährl\.|einmalig)$ ⇒ {1} {2}
~^nächste endet (.+)$ ⇒ sljedeće istječe {1}
~^nächste (\d.+)$ ⇒ sljedeći {1}
~^noch (\d+) Tage?n?$ ⇒ još {1} {1:dan|dana|dana}
~^vor (\d+) Tage?n?$ ⇒ prije {1} {1:dan|dana|dana}
zählt als Sparen ⇒ računa se kao štednja
eingegangen ⇒ primljeno
bald erledigen ⇒ riješiti uskoro
alles erledigt ⇒ sve riješeno
Kontoführung ⇒ Vođenje računa
Überweisung ⇒ Doznaka
Lastschrift ⇒ Izravno terećenje
Dauerauftrag ⇒ Trajni nalog
Gutschrift ⇒ Priljev
Kartenzahlung ⇒ Plaćanje karticom
heute ⇒ danas
morgen ⇒ sutra
gestern ⇒ jučer
& Zahlungen ⇒ i plaćanja
& Dokumente ⇒ i dokumenti
nicht gefunden ⇒ nije pronađeno
{#} nicht gefunden ⇒ {1} nije pronađeno
{#} Umbuchungen zwischen euren Konten nicht gezählt ⇒ {1} prijenosa između vaših računa nije uračunato
`;

  // ---------- Wörterbuch aufbauen ----------
  const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
  const DICT = new Map();
  const MUSTER = [];   // { re, ziel, gewicht }
  for (const zeile of ROH.split(/\r?\n/)) {
    if (!zeile.trim() || zeile.startsWith('#')) continue;
    const i = zeile.indexOf(' ⇒ ');
    if (i < 0) continue;
    const de = zeile.slice(0, i), hr = zeile.slice(i + 3).replace(/\\n/g, '\n');
    if (de.startsWith('~')) { MUSTER.push({ re: new RegExp(de.slice(1)), ziel: hr, gewicht: 1000 + de.length }); continue; }
    const k = norm(de);
    if (/\{#?\}/.test(k)) {
      const quelle = k.split(/(\{#?\})/).map((x, n) => (n % 2 ? (x === '{#}' ? '([\\d.,]+)' : '([\\s\\S]*?)') : x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('');
      MUSTER.push({ re: new RegExp('^' + quelle + '$'), ziel: hr, gewicht: k.replace(/\{#?\}/g, '').length });
    } else if (!DICT.has(k)) DICT.set(k, hr);
  }
  MUSTER.sort((a, b) => b.gewicht - a.gewicht);

  // kroatische Mehrzahl: 1, 21 … → Form 1; 2–4, 22–24 … → Form 2; sonst Form 3
  function mehrzahl(n, formen) {
    const z = Math.abs(parseInt(String(n).replace(/\./g, ''), 10));
    const f = formen.split('|');
    if (isNaN(z)) return f[2] || f[0];
    if (z % 10 === 1 && z % 100 !== 11) return f[0];
    if (z % 10 >= 2 && z % 10 <= 4 && (z % 100 < 12 || z % 100 > 14)) return f[1] || f[0];
    return f[2] || f[1] || f[0];
  }
  function einsetzen(ziel, g) {
    return ziel
      .replace(/\{(\d):([^}]*)\}/g, (_, n, f) => mehrzahl(g[n - 1], f))
      .replace(/\{(\d)\}/g, (_, n) => wert(g[n - 1]));
  }
  const wert = (v) => { if (v == null) return ''; const t = suche(v.trim(), 1); return t == null ? v : v.replace(v.trim(), t); };

  const CACHE = new Map();
  // tiefe: Schutz gegen endlose Rekursion
  function suche(text, tiefe) {
    if (!text) return null;
    const k = norm(text);
    if (DICT.has(k)) return DICT.get(k);
    if ((tiefe || 0) > 3) return null;
    for (const m of MUSTER) {
      const g = m.re.exec(k);
      if (g) return einsetzen(m.ziel, g.slice(1).map((x) => (x === undefined ? '' : x)));
    }
    // führende Zeichen (Emoji, ·, –, →) und Satzzeichen am Ende abtrennen
    const r = /^([^\p{L}\d„]*)([\s\S]*?)([\s:.…›!?✓]*)$/u.exec(k);
    if (r && (r[1] || r[3]) && r[2]) {
      const innen = suche(r[2], (tiefe || 0) + 1);
      if (innen != null) return r[1] + innen + r[3];
    }
    // Listen „a · b · c“ und Pfade „Kategorie › Unterordner“
    for (const trenner of [' · ', ' › ', ' + ']) {
      if (!k.includes(trenner)) continue;
      const teile = k.split(trenner);
      let geaendert = false;
      const neu = teile.map((t) => { const x = suche(t, (tiefe || 0) + 1); if (x != null) { geaendert = true; return x; } return t; });
      if (geaendert) return neu.join(trenner);
    }
    return null;
  }
  function t(text) {
    if (sprache !== 'hr' || text == null) return text;
    const s = String(text);
    if (CACHE.has(s)) return CACHE.get(s);
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    const r = suche(m[2], 0);
    const aus = r == null ? s : m[1] + r + m[3];
    if (CACHE.size > 5000) CACHE.clear();
    CACHE.set(s, aus);
    return aus;
  }

  // ---------- Seite übersetzen ----------
  const ATTRIBUTE = ['title', 'placeholder', 'aria-label', 'alt'];
  const AUSLASSEN = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);
  const gesperrt = (el) => !!(el && el.closest && el.closest('[translate="no"],[data-kein-i18n]'));
  function textKnoten(n) {
    const p = n.parentElement;
    if (!p || AUSLASSEN.has(p.tagName) || gesperrt(p)) return;
    const neu = t(n.data);
    if (neu !== n.data) n.data = neu;
  }
  function attribute(el) {
    if (gesperrt(el)) return;
    for (const a of ATTRIBUTE) {
      const v = el.getAttribute(a);
      if (v) { const neu = t(v); if (neu !== v) el.setAttribute(a, neu); }
    }
  }
  function baum(wurzel) {
    if (wurzel.nodeType === 3) return textKnoten(wurzel);
    if (wurzel.nodeType !== 1 || AUSLASSEN.has(wurzel.tagName)) return;
    attribute(wurzel);
    const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) textKnoten(n); else attribute(n); }
  }

  function starten() {
    document.documentElement.lang = 'hr';
    if (document.title) document.title = t(document.title);
    baum(document.body);
    new MutationObserver((liste) => {
      for (const m of liste) {
        if (m.type === 'characterData') textKnoten(m.target);
        else if (m.type === 'attributes') attribute(m.target);
        else m.addedNodes.forEach(baum);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTE });
  }

  if (sprache === 'hr') {
    const a = window.alert.bind(window), c = window.confirm.bind(window), p = window.prompt.bind(window);
    window.alert = (m) => a(t(m));
    window.confirm = (m) => c(t(m));
    window.prompt = (m, v) => p(t(m), v);
    if (document.body) starten(); else document.addEventListener('DOMContentLoaded', starten);
  }

  // ---------- Umschalter DE | HR ----------
  function umschalter() {
    const b = document.getElementById('btn-sprache');
    if (!b) return;
    b.querySelectorAll('[data-sprache]').forEach((s) => s.classList.toggle('aktiv', s.dataset.sprache === sprache));
    b.addEventListener('click', () => setzen(sprache === 'hr' ? 'de' : 'hr'));
  }
  function setzen(neu) {
    try { localStorage.setItem(SCHLUESSEL, neu); } catch (_) { /* privat */ }
    location.reload();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', umschalter); else umschalter();

  window.I18N = { sprache: () => sprache, t, setzen };
})();
