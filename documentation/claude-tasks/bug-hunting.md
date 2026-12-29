# SQL-Compiler: Fehler und mögliche Erweiterungen

Untersucht wurden Lexer, Parser, Typprüfung (`SymbolResolver`), die Umformung vor der Ausführung (`StatementCleaner` u.a.) und der MySQL-Import.

**Stand: 29.12.2026**, sql.js 1.17.0 (SQLite 3.54.1).

## 0. Umsetzung

Die Schritte 1 bis 7 aus Kapitel 10 sind umgesetzt. **Die Kapitel 1 bis 10 beschreiben den Zustand davor**, die Zeilennummern darin gelten nicht mehr. Die Beispiele prüft `node src/development/CompilerTest.js`.

### Entscheidungen

1. **Typfehler:** Gültiges Standard-SQL wird nicht beanstandet. Was SQLite ausführt, der Standard aber nicht kennt, wird gelb markiert und lässt sich starten, z.B. `aktiv = 1`, `sum(aktiv)`, `geburt like '2012-%'`. Falsche Werte in `insert` und `update` bleiben rot.
2. **Vergleiche zwischen Text und Zahl** (`jahre = '11'`, `plz = 80331`) bleiben rot und gesperrt.
3. **`update` und `delete` ohne `where`** werden beide gelb markiert und lassen sich starten.
4. **`group by` mit Primärschlüssel** (T15) ist erlaubt. Das gilt auch für Spalten, die über `on a.id = b.a_id` davon abhängen.
5. **Backslash** (F10): überall wie in MySQL.

Weitere Festlegungen:
- Anweisungen mit Fehlern werden nie ausgeführt, die fehlerfreien der Auswahl schon. Der Fehler-Tab nennt die übersprungenen.
- Enthält die Auswahl `rollback`, wird nichts davon ausgeführt, denn jede Anweisung wird sofort dauerhaft gespeichert. `begin` und `commit` haben keine Wirkung.
- Statt der vorgeschlagenen Prüfung mit `explain` gibt es die Stufen Fehler (rot) und Warnung (gelb). `acceptedBySQLite` ist entfallen.

### Erledigt

| Bereich | Umfang |
|---|---|
| Fehler | F1 bis F14 |
| Zu strenge Prüfung | T1 bis T15 |
| Fehlende Meldungen | M1 bis M16, „Operator undefined“, Hinweis bei `name = "Anna"` |
| Erweiterungen | E1 bis E29 und E32 mit den Ausnahmen unten; bei E30 und E31 klare Meldungen statt falscher Wirkung |
| Priorität 3 | `collate`, `x'41'`, `.5`, `limit 1, 2`, `select all`, `insert or ignore/replace`, `replace into`, `truncate`, alle genannten Datentypen |
| Schlüsselwörter als Spaltennamen | die störenden aus Kapitel 7, z.B. `start`, `comment`, `key`, `first`, `view` |
| Import | Fehler werden angezeigt, eine fehlerhafte Anweisung bricht den Import nicht mehr ab, fehlende Typen ergänzt. Spalten vom Typ `binary(n)` und `varbinary(n)` werden zu `int`, wenn alle Werte ganze Zahlen sind (z.B. `_binary '1'`), zu `varchar(n)`, wenn alle Werte lesbarer Text sind, sonst zu `blob` |
| Kapitel 9 | alles außer der Anzeige `enum ()` bei Views |

Zusätzlich behoben: Meldungen des Compilers wurden ungefiltert als HTML angezeigt. Text aus dem Programm des Benutzers konnte so als HTML bzw. Skript wirken.

### Bewusst nicht unterstützt

Diese Eingaben sind gesperrt und ergeben eine Fehlermeldung:

- **Standard-SQL:** `returning`, berechnete Spalten, Trigger, echte Transaktionen, `> all (…)` und `> any (…)` (nur `= any` und `<> all` gehen), `alter table … add check` auf Tabellenebene (`check` an einer neuen Spalte geht)
- **SQLite:** `isnull`, `notnull` und `==` (die Meldung nennt die Standardform), `x is 11`, `&`, `|`, `~`, `<<`, `>>`, `glob` als Operator, `in ()`, `[Name]`, `main.tabelle`, `rowid`, `sqlite_master`, `on conflict`, `update or ignore`, `update … from`, `set (a, b) = …`, temporäre Tabellen, `without rowid`, `strict`, Spalten ohne Typ, `pragma`, `explain`, `vacuum`
- **MySQL:** `on duplicate key update`, `show tables`, `describe`, `drop table a, b`, `create or replace view`

### Nicht geprüft

Die Vollversion mit Backend. Geprüft sind die Tests in Node.js und die Embedded-Version im Browser.

## 1. Das Wichtigste

1. **Manche Anweisungen mit Syntaxfehler werden abgeschnitten ausgeführt.** `delete from eltern e where e.id = 10;` zeigt Fehler an und löscht trotzdem **alle** Datensätze (F1).
2. **`intersect` und `except` liefern ohne Fehlermeldung ein falsches Ergebnis**, `union` mit `limit` scheitert immer (F3, F4).
3. **Gültiges SQL ist gesperrt, weil die Typprüfung zu streng ist.** Das betrifft alltägliche Abfragen: `where farbe = 'rot'` bei enum, `between` mit Datum, `max(name)`, `where anzahl > 1` auf einer View (Kapitel 5).
4. **Es fehlt verbreitete Syntax**, vor allem `set x = null` in update, `t.*`, `exists`, `union all`, `case`, `cast`, Ausdrücke in `insert … values` und Funktionen wie `coalesce` und `substr` (Kapitel 7).
5. **Der MySQL-Import verliert bei manchen Dumps Tabellen oder Daten, ohne etwas zu melden**, z.B. bei `int(10) unsigned` (Kapitel 8).

Ein Vorschlag für die Reihenfolge steht in Kapitel 10, offene Entscheidungen in Kapitel 11.

## 2. Vorgehen und Grenzen

- Rund 590 Anweisungen liefen in Node.js einmal durch die IDE (echter Lexer, Parser, `SymbolResolver`, `StatementCleaner`, `AlterTableTranslator`, sql.js) und einmal direkt durch SQLite. Verglichen wurden Fehlermeldungen, Ergebnisse und Datenbankinhalt. Die Schritte aus `ResultsetPresenter` und die Sperre aus `Editor.ts` sind dabei nachgebaut.
- In der Embedded-Version im Browser bestätigt: F1 (`delete` mit Alias), F2, F3 (`except`, `union all`), F4, F5, die Sperre bei T1 und T3 sowie bei `is` und `set b = null`.
- 12.845 zufällig abgeschnittene oder veränderte Eingaben: kein Absturz, keine Eingabe brauchte länger als 500 ms.
- Der Import wurde mit dem echten `MySqlImporter` geprüft, der Worker war dabei ersetzt.
- Nicht geprüft: die Full-IDE mit Backend, Autovervollständigung, Hover und Code-Actions.
- Was nur aus dem Quelltext abgelesen ist, trägt den Vermerk *(nur gelesen)*.

Dateien ohne Pfad liegen in `src/client/compiler/parser/`, `Lexer.ts` und `Token.ts` in `src/client/compiler/lexer/`. Die Beispiele benutzen Tabellen wie `schueler(id, name, plz, jahre, geburt date, aktiv boolean, farbe enum('rot', …), …)`, `klasse(id, bez, raum, beginn time)`, `eltern(id, name, schueler_id)` und eine View `v(klasse_id, anzahl, schnitt)` mit `count` und `avg`.

## 3. Wann wird eine fehlerhafte Anweisung ausgeführt?

Das muss man für die folgenden Kapitel wissen:

- Der Startknopf und Strg+Enter sind gesperrt, wenn **alle** markierten Anweisungen `hasErrors` haben (`src/client/main/gui/Editor.ts:469-508`).
- Ist mindestens eine markierte Anweisung fehlerfrei, führt `executeSelectedStatements` **alle** aus, auch die fehlerhaften.
- `hasErrors` erfasst nur Fehler *innerhalb* der Anweisung. Bricht der Parser vorzeitig, aber regulär ab, gehören die übrigen Tokens zu keiner Anweisung. Ihre Fehler werden angezeigt, die Anweisung davor gilt aber als fehlerfrei (`Parser.ts:387-402`).
- Ausgeführt wird der Text bis zum letzten Token, das der Parser verarbeitet hat.
- Für gültiges SQL, das nur der Compiler nicht kennt, gibt es das Feld `acceptedBySQLite` (gelbe Markierung, Start erlaubt). Für Anweisungen aus dem Editor wird es nirgends auf `true` gesetzt. Deshalb ist solches SQL ganz gesperrt.

## 4. Fehler mit falscher Wirkung

### Schwer

#### F1: Anweisungen werden abgeschnitten ausgeführt

Alle Beispiele zeigen Fehler an und laufen trotzdem, auch einzeln:

| Eingabe | Ausgeführt wird | Folge |
|---|---|---|
| `delete from eltern e where e.id = 10;` (auch mit `as e`, `using …`) | `delete from eltern` | alle Datensätze gelöscht |
| `delete from eltern where id is 10;` | `… where id` | alle gelöscht |
| `delete from eltern where id & 1 = 1;` | `… where id` | alle gelöscht |
| `delete from eltern where schueler_id isnull;` | `… where schueler_id` | genau die falschen gelöscht |
| `delete from eltern where id > 9 limit 1;` | `… where id > 9` | zu viele gelöscht |
| `update schueler set jahre = 99 where jahre is 11;` | `… where jahre` | zu viele geändert |
| `update schueler set jahre = 99 where id notnull and jahre = 11;` | `… where id` | alle geändert |
| `alter table klasse add x int check(x > 0);` | ohne `check` | Bedingung fehlt |
| `create trigger … begin update klasse set raum = 1 where id = 1; end;` | nur das `update` | sofortige Änderung statt Trigger |
| `begin; update …; rollback;` | nur das `update` | Änderung bleibt bestehen |
| `select … from a union all select … from b` | nur die zweite Abfrage | falsches Ergebnis |
| `select name from schueler s right join klasse k on …` (auch `full`, `using`) | `select name from schueler s` | falsches Ergebnis |
| `select name from schueler limit 1, 2` | `… limit 1` | falsches Ergebnis |

**Ursache:** siehe Kapitel 3. `parseDelete` kehrt z.B. einfach zurück, wenn nach dem Tabellennamen kein `where` steht (`Parser.ts:1161`).

**Vorschlag:** Folgt in `Parser.parse` auf eine Anweisung weder `;` noch Dateiende noch ein neues Anweisungs-Schlüsselwort, dann
1. **einen** Fehler melden,
2. die Anweisung als fehlerhaft kennzeichnen,
3. bis zum nächsten `;` weiterspringen.

Punkt 3 verhindert auch, dass `select` nach `union all` oder `update` in einem Trigger als eigene Anweisung gilt. Nebenbei verschwinden die vielen Folgefehler, zurzeit einer je Token.

#### F2: Fehlerhafte Anweisungen laufen mit, sobald eine andere fehlerfrei ist

```sql
create table y(id int primary key, n int check (n > 0), m int);
select 1 from x;
```

Allein ist das `create table` gesperrt. Markiert man beide Zeilen, entsteht eine Tabelle `y` mit nur zwei Spalten. Ebenso:
- `insert into klasse(raum) values (5), (6+1);` fügt 5 und 6 ein.
- `update … where id = 1 or id is 4;` ändert alle Datensätze.

**Ursache:** `src/client/main/gui/ResultsetPresenter.ts:143-149` filtert nicht nach `hasErrors`.

**Vorschlag:** Syntaxfehler und Typfehler getrennt merken. Anweisungen mit Syntaxfehler nie ausführen, sondern im Tab „Fehler“ als übersprungen nennen.

#### F3: `intersect` und `except` liefern falsche Ergebnisse ohne Fehlermeldung

`select id from schueler except select klasse_id from schueler` zeigt das Ergebnis der **zweiten** Abfrage.

**Ursache:** Beide Wörter sind keine Schlüsselwörter. `except` wird zum Alias der Tabelle, danach beginnt eine neue Anweisung ohne `;`. Das fehlende Semikolon meldet niemand (siehe M3).

**Vorschlag:** `intersect`, `except` und `union all` unterstützen. Als Sofortmaßnahme die Wörter reservieren.

#### F4: `union` mit `limit` scheitert immer

`select name from schueler union select name from eltern limit 2` wird zu `… limit 2 limit 100000` und endet mit `near "limit": syntax error`.

**Ursache:** `ResultsetPresenter.ts:414` prüft nur den `limitNode` der ersten Teilabfrage.

**Vorschlag:** Die Kette der Teilabfragen bis zur letzten verfolgen.

#### F5: Am Ende fehlen Zeichen, wenn das Semikolon fehlt

| Eingabe ohne `;` am Ende | Ausgeführt wird |
|---|---|
| ``select name from `schueler` `` | ``… from `schuele`` → `unrecognized token` |
| ``… order by `name` `` | ebenso |
| `… where jahre = 0x0B` | `… = 0x` → Fehler |
| `… where jahre > 1.0e1` | `… > 1.` → **falsches Ergebnis** |

**Ursache:** Der Lexer berechnet die Tokenlänge aus dem Wert statt aus dem Quelltext (`Lexer.ts:309` und `Lexer.ts:625`).

**Vorschlag:** Die Länge aus Start- und Endposition im Quelltext bestimmen.

#### F6: Zahlen mit führender Null werden als Oktalzahlen gelesen

- `insert into klasse(raum) values (010)` speichert 8.
- Beim Import wird aus `00012` die Zahl 10.
- Eine Postleitzahl ohne Anführungszeichen ergibt die verwirrende Meldung „Der Wert 567 …“ für `01067`.

**Ursache:** Rest aus der Java-Version (`Lexer.ts:555-564`).

**Vorschlag:** Führende Nullen ignorieren. Bei Textspalten auf die fehlenden Anführungszeichen hinweisen.

#### F7: Das Zeichen `►` beendet den Quelltext

Alles hinter einem `►` wird ohne Meldung ignoriert, auch wenn es in einem Kommentar steht (`-- ► Aufgabe 1`). In einer Zeichenkette führt es zu einem Fehler, beim Import gehen die Daten dahinter verloren.

**Ursache:** `Lexer.ts:8` benutzt `►` als Endezeichen.

**Vorschlag:** Das Ende an der Position erkennen oder `"\u0000"` verwenden.

#### F8: `year()`, `month()` und `day()` brechen bei NULL ab

`select name from schueler where year(geburt) = 2012` scheitert, sobald ein Geburtsdatum fehlt: `Cannot read properties of null (reading 'match')`. Auch `and geburt is not null` hilft nicht.

**Ursache:** `src/client/sqljs-worker/sqljsWorker.ts:249`, `258`, `267` und die entsprechenden Stellen in `sqljsWorkerTools.ts`.

**Vorschlag:** Bei `null` auch `null` zurückgeben.

### Mittel

#### F9: `insert … select` zerfällt durch Leerzeilen oder Kommentare

Steht das `select` mehr als eine Zeile unter der Spaltenliste, entstehen zwei Anweisungen. Das `insert` wird leer, gilt aber als erfolgreich ausgeführt. Dasselbe gilt für `insert into klasse(bez, raum);` ganz ohne Werte.

**Ursache:**
- Zeilenvergleich in `Parser.ts:1927`.
- Der Worker wirft bei leerem SQL eine Zeichenkette statt eines `Error` (`sqljsWorker.ts:32`). Deshalb gibt es kein `message`, und die Anweisung zählt als Erfolg.

#### F10: Backslash wird unterschiedlich behandelt

| Eingabe | Verhalten |
|---|---|
| `insert … values ('C:\temp')` | wird zu `C:`, Tabulator, `emp` |
| `update … set name = 'O\'Hara'` | Compiler nimmt es an, SQLite meldet einen Syntaxfehler |
| `'C:\daten'` | Fehler wegen Escape-Sequenz `\d` |
| `like '%\%%' escape '\'` | Fehler |

**Ursache:** Der Lexer wertet MySQL-Escapes aus (`Lexer.ts:413-470`). Nur `insert … values` wird aus dem Syntaxbaum neu erzeugt, alles andere geht als Originaltext an SQLite.

**Vorschlag:** Escapes nur beim Import auswerten. Im Editor gilt der Backslash wie im Standard als normales Zeichen.

#### F11: Zahlen

- `1.5e+2` wird zu `NaN` (`Lexer.ts:599` kennt nur `-`).
- `1.5E2` mit großem E zerfällt in zwei Tokens (`Lexer.ts:593`).
- Ganze Zahlen über 2^53 werden gerundet: `9007199254740993` wird als `…992` gespeichert.

**Vorschlag:** Beim Neuerzeugen den Originaltext der Zahl verwenden.

#### F12: Datumswerte ohne führende Nullen

`'2020-1-5'` und `'2020/01/05'` werden angenommen und so gespeichert. SQLite vergleicht sie als Text, daher ist `'2020-1-5' < '2020-02-01'` falsch.

**Vorschlag:** Beim Einfügen ablehnen oder in `yyyy-mm-dd` umwandeln.

#### F13: Doppelter Primärschlüssel bei `auto_increment`

Beide Beispiele scheitern mit `table has more than one primary key`:
- `create table t(id int auto_increment, a int, primary key (ID))` wegen Groß-/Kleinschreibung
- `create table t(id int auto_increment, a int, primary key (id, a))`

`bigint … auto_increment` scheitert mit `AUTOINCREMENT is only allowed on an INTEGER PRIMARY KEY`, ebenso die anderen ganzzahligen Typen außer `int`.

**Ursache:** `StatementCleaner.ts:86-91` und `StatementCleaner.ts:138`.

#### F14: Kommentare und Sonderzeichen

- `#` mitten in einer Anweisung wird an SQLite weitergegeben und scheitert dort. Am Zeilenende erscheint der Fehler doppelt, weil in `Lexer.ts:240-248` ein `return` fehlt.
- Nur das erste geschützte Leerzeichen (NBSP) wird ersetzt (`Lexer.ts:62`). Aus Webseiten kopierter Code scheitert dann in SQLite.
- `select name from t ; ;` scheitert, weil `limit` hinter das erste `;` gerät (`ResultsetPresenter.ts:415-419`; das Ergebnis von `trimRight()` wird verworfen).
- `jahre /* k */ -1` wird abgelehnt, weil `-1` nach einem Kommentar als negative Zahl gilt (`Lexer.ts:226-239`).

## 5. Gültiges SQL, das die Prüfung ablehnt

SQLite führt alle folgenden Beispiele korrekt aus. In der IDE sind sie gesperrt.

| Nr. | Beispiel | Meldung bzw. Problem | Ursache |
|---|---|---|---|
| T1 | `farbe = 'rot'`, `<>`, `like`, `is null`, `name \|\| farbe`, `max(farbe)`. Merkwürdig: `'rot' = farbe` und `farbe in ('rot')` gehen. | „Der Operator = ist für die Datentypen enum … und text nicht definiert.“ | `SQLTextEnumType` kennt nur `\|\|` (`SQLTypes.ts:237-271`), Zahlen-enum hat kein `is null` (`SQLTypes.ts:214`) |
| T2 | `geburt between '2012-01-01' and '2012-12-31'`, auch datetime und Text | „Hier wird eine Zahl erwartet.“ | `SymbolResolver.ts:612-630` |
| T3 | View: `anzahl > 1`, `sum(anzahl)`, `schnitt >= 11` | berechnete Spalten gelten als `text` | `SQLTable.ts:51-53` |
| T4 | `max(name)`, `min(name)`, `sum(aktiv)`, `sum(jahre > 10)` | „Es gibt keine passende Methode …“ | `SQLMethods.ts` |
| T5 | `jahre + 1 is null`, `jahre + 1 in (11, 12)`, `name \|\| plz is null` | `is null` und `in` binden stärker als `+` und `\|\|` | `Parser.ts:30-36`, `Parser.ts:2426` |
| T6 | `update schueler set JAHRE = 1 where …` | Groß-/Kleinschreibung wird unterschieden | `SymbolResolver.ts:440` |
| T7 | `aktiv <> true`, `aktiv = 1`, `insert … (aktiv) values (1)` | boolean kennt nur `=` | `SQLTypes.ts:447` |
| T8 | `year(angemeldet)`, `strftime('%H', beginn)` | nur für `date` definiert | `SQLMethods.ts` |
| T9 | `geburt \|\| ' '`, `1 \|\| 2`, `geburt < angemeldet` | Kombination fehlt | `SQLTypes.ts` |
| T10 | `select id from schueler natural join eltern` | „Der Bezeichner id ist nicht eindeutig.“ | gemeinsame Spalten werden nicht zusammengefasst |
| T11 | `insert into klasse(id, bez) values (null, 'neu')` | null für auto_increment verboten, in MySQL und SQLite üblich | `SymbolResolver.ts:977` |
| T12 | `select name, (select klasse_id … having count(*) > 1 limit 1) from schueler` | GROUP-BY-Fehler für die **äußere** Abfrage | `Parser.ts:2537` setzt das Kennzeichen bei der falschen Abfrage |
| T13 | `tinyint(1) default '0'`, `decimal(10,2) default '0.00'` | in MySQL-Dumps üblich | Parser, Spaltenattribute |
| T14 | Typen `tinytext`, `mediumtext`, `longtext` | sind vorgesehen, werden aber nicht gefunden | mit Großbuchstaben eingetragen, klein gesucht (`SQLTypes.ts:76-87`) |
| T15 | `group by s.id` mit `s.name` in der Spaltenliste | nach SQL:1999 erlaubt, weil `s.name` von `s.id` abhängt | bewusst streng? |

**Bewusste Strenge?** `jahre = '11'`, `plz = 80331`, `jahre like '1%'` und `geburt like '2012-%'` werden ebenfalls abgelehnt. Für den Unterricht kann das gewollt sein.

`name = "Anna"` ergibt „Der Bezeichner Anna ist … nicht bekannt“. Hier fehlt der Hinweis auf einfache Anführungszeichen.

**Vorschlag für alle Fälle:** Bei reinen Typfehlern in SQLite mit `explain <Anweisung>` prüfen, ob die Anweisung gültig ist, und dann `acceptedBySQLite` setzen. Sie wird gelb markiert und lässt sich starten. Damit blockiert auch eine noch unbekannte Lücke der Typprüfung niemanden mehr. Bei Syntaxfehlern darf das nicht gelten, siehe F1.

## 6. Fehler, die der Compiler nicht meldet

Diese Eingaben gelten als fehlerfrei. Bei den meisten erscheint erst nach dem Start eine englische Meldung von SQLite.

| Nr. | Fall | Beispiel |
|---|---|---|
| M1 | Unbekannte oder mehrdeutige Spalten in `on`, `order by`, `having` | `join klasse k on s.klasse = k.id`, `order by gibtsnicht` |
| M2 | Falscher Typ oder Wert in `update` | `set jahre = 'abc'`, `set geburt = 'gestern'`, `set farbe = 'lila'` |
| M3 | Fehlendes Semikolon zwischen zwei Anweisungen; nur die letzte Abfrage zeigt ein Ergebnis | `select … ⏎ select …` |
| M4 | Aggregatfunktion in `where` | `where count(*) > 1` |
| M5 | `insert`: falscher enum-Wert, zu langer Text, fehlende NOT-NULL-Spalte | `insert into schueler(jahre) values (5)` |
| M6 | `insert … select` mit nicht ganzzahligen Werten in eine `int`-Spalte | `select avg(jahre) …` |
| M7 | `create table`: vorhandener Name, keine Spalten, unbekannte Spalten in `primary key`, `unique` oder `foreign key` | `create table t(a int, primary key(xyz))` |
| M8 | Fremdschlüssel auf unbekannte Tabelle oder Spalte; auch SQLite meldet hier nichts | `references gibtsnicht(id)` |
| M9 | `create view` mit vorhandenem Namen oder falscher Spaltenzahl | `create view w(a, b) as select name …` |
| M10 | `drop table` für eine View und umgekehrt, Schreiben in Views | `drop table v`, `update v set …` |
| M11 | `distinct` vor einer späteren Spalte | `select name, distinct jahre …` |
| M12 | `order by` oder `limit` vor `union` | `select … limit 1 union select …` |
| M13 | Alias in derselben Spaltenliste benutzt | `select jahre + 1 as x, x + 1 …` |
| M14 | Unterabfrage in `from` greift auf eine Tabelle daneben zu | `from schueler a, (select … where b.id = a.klasse_id) x` |
| M15 | `count` mit mehreren Argumenten | `count(jahre, name)` |
| M16 | Zahlenformen aus Java | `0b101`, `5d` |

**Ursachen und Vorschläge:**
- **M1:** `on` wird nie aufgelöst (`SymbolResolver.ts:561-564`). `having` und `order by` werden mit unterdrückten Fehlern aufgelöst (`SymbolResolver.ts:156-157`). Für den Unterricht ist M1 besonders lohnend, denn Tippfehler in `on` sind häufig.
- **M2:** Die Prüfung aus `insert … values` auch für `update` verwenden (`SymbolResolver.ts:432-448`).
- **M3:** Der `SemicolonAngel` ist vorbereitet, wird aber nie aufgerufen: Kein Aufruf von `expect` setzt `invokeSemicolonAngel`, der Parameter `expectSemicolon` bleibt unbenutzt (`Parser.ts:441`).

**Unklare Meldungen:**
- „Der Operator **undefined** ist …“ bei `<>`, `is null` und `is not null`: Die Einträge fehlen in `TokenTypeReadable` (`Token.ts`).
- Unbekannte Funktion und falsche Argumenttypen ergeben dieselbe Meldung „Es gibt keine passende Methode …“.
- `null` an nicht unterstützter Stelle erzeugt bis zu sieben Folgefehler.

## 7. Erweiterungen

„SQLite“ heißt: SQLite führt es aus. Der Aufwand ist grob nach Lesen des Quelltexts geschätzt.

### Priorität 1: häufig gebraucht

| Nr. | Syntax | Heute | Aufwand |
|---|---|---|---|
| E1 | `update … set x = null` | gesperrt; eine Spalte lässt sich per `update` gar nicht leeren | klein |
| E2 | `select s.* from schueler s` | gesperrt | klein |
| E3 | `union all`, `intersect`, `except` | falsches Ergebnis (F1, F3) | mittel |
| E4 | `union` ohne `from`: `select 1 union select 2` | nur der zweite Teil läuft | klein |
| E5 | `exists (…)`, `not exists (…)` | gesperrt | klein |
| E6 | `case when … then … else … end`, `case x when …` | gesperrt | mittel |
| E7 | `cast(x as typ)` | gesperrt | klein |
| E8 | Ausdrücke in `insert … values`: `5+5`, `+5`, `upper('a')`, `(select max(id) + 1 …)` | gesperrt | mittel, weil die Werte neu erzeugt werden |
| E9 | `select -a`, `select +a`, `select not a`, `select null` | gesperrt | klein (`Parser.ts:2318`) |
| E10 | `in` mit Ausdrücken, Spalten oder `null`: `in (5+5, 11)`, `11 in (a, b)` | gesperrt | klein (`Parser.ts:2576`) |
| E11 | Alias in `delete` und `update` (SQLite nur mit `as`) | löscht alles (F1) bzw. scheitert | klein |
| E12 | Alias als Zeichenkette: `name as 'Vorname'` | gesperrt | klein |
| E13 | Funktionen, siehe unten | gesperrt | klein je Funktion |
| E14 | `current_date`, `current_time`, `current_timestamp` | gesperrt | klein |

**Funktionen** (alle in SQLite vorhanden). Die IDE kennt nur `abs, sin, cos, tan, max, min, avg, sum, count, concat, upper, lower, length, year, month, day, round, strftime`.

- Zuerst: `coalesce`, `ifnull`, `nullif`, `iif`, `substr`/`substring`, `trim`/`ltrim`/`rtrim`, `replace`, `instr`, `group_concat`/`string_agg`, `date`, `time`, `datetime`, `sqrt`, `power`, `mod`, `floor`, `ceil`, `random`, `max`/`min` mit mehreren Argumenten
- Danach: `julianday`, `unixepoch`, `timediff`, `strftime` mit weiteren Argumenten, `concat_ws`, `printf`/`format`, `sign`, `trunc`, `exp`, `ln`, `log`, `pi`, `asin` usw., `typeof`, `hex`, `quote`, `char`, `unicode`, `total`, `last_insert_rowid`, `json_*`
- Aus MySQL, nicht in SQLite (eigene Funktion oder Umformung nötig): `now`, `curdate`, `datediff`, `hour`, `char_length`, `left`. `left` ist außerdem ein Schlüsselwort.

### Priorität 2: SQL-Standard, seltener gebraucht

| Nr. | Syntax | Heute |
|---|---|---|
| E15 | `right join`, `full [outer] join`, `join … using (…)` | rechte Tabelle fällt weg oder gesperrt |
| E16 | `check (…)` an Spalte oder Tabelle, auch in `alter table` | gesperrt bzw. fällt weg |
| E17 | `constraint name` vor einer Spaltenbedingung, `primary key (a asc)` | gesperrt |
| E18 | `with …`, `with recursive …` | scheitert bzw. gesperrt |
| E19 | `create index`, `drop index` | `create index` gesperrt |
| E20 | `having` ohne `group by` | läuft, zeigt aber Fehler |
| E21 | `x is [not] y`, `is [not] true`, `is [not] distinct from` | gesperrt oder abgeschnitten (F1) |
| E22 | `like … escape '!'` | läuft ohne `escape`, zeigt Fehler |
| E23 | Zeilenvergleich `(a, b) = (1, 2)`, `(a, b) in (select …)` | gesperrt oder falsch |
| E24 | Fensterfunktionen: `row_number() over (…)`, `sum(x) over (…)`, `filter (where …)` | scheitert |
| E25 | Zeichenketten über mehrere Zeilen | gesperrt |
| E26 | `values (1, 2), (3, 4)`, auch als Unterabfrage | gesperrt |
| E27 | `default (Ausdruck)`, `default +1`, berechnete Spalten (`generated always as`) | gesperrt |
| E28 | `create table … as select …` | scheitert |
| E29 | `insert … default values`, `returning` | scheitert bzw. wird weggelassen |
| E30 | `begin`, `rollback` | `rollback` wirkt nicht (F1) |
| E31 | `create trigger` | führt den Rumpf aus (F1) |
| E32 | `foreign key … deferrable`, `match full` | gesperrt |

Zwei Formen des Standards versteht auch SQLite nicht: `date '2020-01-01'` außerhalb von `insert … values` und `> all (select …)` bzw. `> any (…)`. Sie müssten umgeformt werden.

### Priorität 3: Eigenheiten von SQLite und MySQL

- **SQLite, Ausdrücke:** `isnull`, `notnull`, `x not null`, `==`, `&`, `|`, `~`, `<<`, `>>`, `glob`, `collate`, `in ()`, `x'41'`, `.5`, `limit 1, 2`, `[Name]`, doppelte Backticks, `select all`, `main.tabelle`, `rowid`, `sqlite_master`, `pragma_table_info('t')`
- **SQLite, Schreiben:** `insert or replace/ignore`, `replace into`, `on conflict do …`, `update or ignore`, `update … from`, `set (a, b) = (1, 2)`
- **SQLite, Tabellen und Sonstiges:** `create temp table/view`, `without rowid`, `strict`, Spalten ohne Typ, `unique on conflict`, `pragma`, `explain query plan`, `analyze`, `vacuum`
- **MySQL (kennt SQLite nicht):** `truncate`, `show tables`, `describe`, `drop table a, b`, `create or replace view`, `set @x = …`
- **Datentypen:** `character varying`, `character`, `nvarchar`, `nchar`, `clob`, `blob`, `longblob`, `bool`, `bit`, `double precision`, `dec`, `number`, `int8`, `json`, `uuid`, `datetime(6)`, `time(3)`, `unsigned`, `zerofill`. Für Dumps am wichtigsten: `unsigned`, `blob`, `bit`, `json`, `bool`.

### Schlüsselwörter als Spaltennamen

**In der IDE reserviert, in SQLite erlaubt:** Am störendsten sind `start`, `comment`, `first`, `last`, `key`, `action`, `no`, `read`, `write`, `character`, `view` und `database`. `create table t(id int, start time, ende time)` ist deshalb gesperrt. Betroffen sind außerdem `rename, use, tables, column, modify, cascade, restrict, auto_increment, true, false, by, asc, desc, nulls, enum, natural, left, cross, inner, outer, offset, like, engine, charset, if, lock, unlock`.

Vorschlag: solche Wörter wie bei `alter` nur dort als Schlüsselwort behandeln, wo sie eines sein können.

**Umgekehrt nimmt die IDE diese Wörter als Spaltennamen an, `select` scheitert dann in SQLite:** `all, case, cast, check, deferrable, else, escape, except, intersect, isnull, nothing, notnull, raise, returning, then, using, when`.

Vorschlag: in `quoteReservedIdentifiers` aufnehmen, wo `alter` schon behandelt wird, oder beim Anlegen ablehnen.

## 8. MySQL-Import

**Fehlerfrei:** ein typischer phpMyAdmin-Dump mit Schlüsseln und `auto_increment` über `alter table`, 1000 Zeilen in einem `insert`, `unique` und `foreign key` in `create table`. Ein einfacher `KEY` wird stillschweigend weggelassen.

| Im Dump | Folge |
|---|---|
| `int(10) unsigned` | Tabelle bekommt nur die erste Spalte, alle `insert` scheitern, **keine Meldung** |
| `bigint … auto_increment` (auch `smallint` usw.) | Tabelle fehlt (F13) |
| `longtext`, `blob`, `bit` | **gesamter Import bricht ab** |
| Trigger, `create algorithm=… view` | gesamter Import bricht ab: `Cannot read properties of null (reading 'identifier')` |
| `1.5E10`, `1e+25` | Datensatz geht verloren (F11) |
| führende Nullen, `►` im Text | falsche bzw. fehlende Daten (F6, F7) |
| `index name (…)`, `fulltext key`, `charset=…` ohne `default`, `comment=…`, `row_format=…`, Spalte mit `charset utf8`, Tabellenoptionen mit Komma | wird abgelehnt |

**Ursache der fehlenden Meldungen:** `src/tools/MySqlImporter.ts` wertet weder die Fehler von Lexer und Parser noch die Fehlerliste von `initializeWorker` aus. Eine Exception in `StatementCleaner.clean` beendet alles.

**Vorschlag:**
1. Jede Anweisung einzeln absichern.
2. Am Ende anzeigen, was nicht übernommen wurde.
3. `unsigned`, `longtext`, `blob` und `bit` unterstützen.

## 9. Kleinigkeiten und toter Code

- `Parser.ts:294`: `this.nextToken;` ohne Klammern, das Token wird also nicht übersprungen.
- `Parser.ts:419`: `firstBadToken = true` müsste `false` heißen, sonst gibt es eine Meldung je Token.
- `Parser.ts:1081`: Klammer falsch gesetzt, `if (this.expect(…), true)` ist immer wahr.
- `Parser.ts:1408` und `Parser.ts:1487`: Doppelter Primärschlüssel wird zweimal gemeldet.
- `StatementCleaner.ts:61`: `Math.max` müsste `Math.min` heißen. Große `insert` werden deshalb nie aufgeteilt; mit 1000 Zeilen funktioniert es trotzdem.
- `SymbolResolver.ts:348-356`: `isSameTerm` beachtet den Tabellennamen nicht. `select s.id, count(*) … group by e.id` ergibt deshalb keinen GROUP-BY-Fehler.
- `src/client/sqljs-worker/DatabaseTools.ts:390`: enum-Werte werden an `", "` getrennt, `enum('a, b', 'c')` wird also falsch zerlegt *(nur gelesen)*.
- Bei einer View auf eine enum-Spalte zeigt die Datenbankansicht `enum ()` ohne Werte.
- Legt ein Skript eine Tabelle an und benutzt sie danach, zeigt der Editor vor dem Ausführen Fehler, weil nur das vorhandene Schema bekannt ist.
- `sqljsWorker.ts:238`: Testausgabe `console.log("Hier!")`. `concat` ist im Worker und in `WorkerSim` mit unterschiedlicher Argumentzahl registriert *(nur gelesen)*.
- `SQLTypes.ts:352`: Zuweisung `this.name = "varchar"` statt Vergleich. `SQLTypes.ts:290`: In der Tabelle `tens` fehlt 10000. Beides ist zurzeit toter Code *(nur gelesen)*.
- `lexCharacterConstant` (`Lexer.ts:384`) wird nicht benutzt. `Lexer.ts:614` ist ein Vergleich ohne Wirkung.

## 10. Vorgeschlagene Reihenfolge

1. **Datenverlust verhindern:** F1 und F2. Das ist eine überschaubare Änderung in `Parser.parse` und `ResultsetPresenter`.
2. **Falsche Ergebnisse:** F3 zusammen mit E3 und E4, F4, F5, F6, F7, F8.
3. **Zu strenge Prüfung:** T1 bis T7, dazu `acceptedBySQLite`.
4. **Erweiterungen mit Priorität 1:** E1, E2 und E5 zuerst, dann `case`, `cast` und die Funktionen.
5. **Import:** Fehler anzeigen, danach die fehlenden Typen.
6. **Bessere Meldungen:** M1, M2, M3 und „Operator undefined“.
7. **Rest nach Bedarf.**

Vor Schritt 1 lohnt sich ein Regressionstest nach dem Muster von `src/development/GroupByTest.js`, der die Beispiele aus diesem Dokument enthält.

Gespeicherte Anweisungen werden bei jedem Laden erneut ausgeführt. Sie gehen dabei nicht noch einmal durch den Compiler, daher ändern Korrekturen an Lexer und Parser vorhandene Datenbanken nicht. Änderungen an den selbst definierten SQLite-Funktionen (F8, F12) wirken dagegen auch dort: Wird `isDate` strenger, scheitern alte `insert` mit `'2020-1-5'` beim Laden. F12 gehört deshalb in den Compiler.

## 11. Zu entscheiden

Entschieden, siehe Kapitel 0.

1. **Typfehler:** Soll gültiges SQL mit Typfehler startbar sein (gelb), oder bleibt es bewusst gesperrt?
2. **Vergleiche zwischen Text und Zahl** (`jahre = '11'`): weiterhin ablehnen?
3. **`update` ohne `where`** ist gesperrt, `delete` ohne `where` läuft ohne Rückfrage. Soll beides gleich behandelt werden?
4. **`group by` mit Primärschlüssel** (T15): wie im neueren Standard erlauben?
5. **Backslash** (F10): im Editor nach Standard oder nach MySQL?
