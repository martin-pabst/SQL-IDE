# ALTER TABLE möglichst weitgehend nach SQL-Standard

Ziel: Die SQL-IDE versteht `alter table` gemäß SQL-Standard. Wo der Standard unklar ist oder nichts vorsieht, gilt die MySQL-Syntax. Was SQLite nicht selbst kann, wird über eine Zwischentabelle umgesetzt (https://www.sqlite.org/lang_altertable.html, Kapitel 8).

**Status: umgesetzt (alle Phasen), Stand 29.12.2026.** Abweichungen vom ursprünglichen Plan stehen in Kapitel 12. Alle Aussagen über das Verhalten von SQLite sind mit sql.js 1.17.0 (SQLite 3.54.1) ausprobiert, sofern nicht anders angegeben.

## 1. Festlegungen

| Thema | Entscheidung |
|---|---|
| `ALTER COLUMN` | Standardformen (`set data type`, `set/drop default`, `set/drop not null`) und die Kurzformen `alter column c type varchar(20)` und `alter column c varchar(20) not null`. Die letzte wirkt genau wie `modify column`. |
| `MODIFY COLUMN` | Vollständige Spaltendefinition wie in MySQL |
| Write History | Gespeichert wird das erzeugte Skript mit dem Original-ALTER als Kommentar davor. Angezeigt wird nur das Original. |
| Backend | Speichert und verteilt die Statements nur als Text. Ein Eintrag darf mehrere Anweisungen enthalten, am Backend ist nichts zu ändern. |
| Unpassende Altdaten | Abbruch mit Fehlermeldung, die Tabelle bleibt unverändert. Umwandelbares wird umgewandelt (`'12'` → `12`), Nachkommastellen werden bei `int` wie in MySQL gerundet (`1.5` → `2`). |
| `add column c int not null` ohne Default | Wie MySQL: Vorhandene Datensätze bekommen 0, '' bzw. den ersten Wert des enum. Bei Datum und Uhrzeit gibt es keinen solchen Wert, daher Fehlermeldung, wenn die Tabelle Datensätze enthält. |
| `cascade`, `restrict` | `restrict` ist das normale Verhalten, `cascade` ergibt eine Fehlermeldung. |
| Constraints | `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE` hinzufügen und löschen, auch über den Namen |
| Indizes | `add index`, `drop index`, `rename index` |
| `DROP COLUMN` | Wie MySQL: Indizes werden angepasst. Fremdschlüssel, CHECKs und Views, die die Spalte benutzen, führen zu einer Fehlermeldung. |
| Spalte `alter` | Eigene erste Phase, siehe Kapitel 5 |

**Nicht im Umfang:** mehrere Aktionen in einem Statement, `change column`, `first`/`after`, CHECK-Constraints. Diese Formen bekommen verständliche Fehlermeldungen (Kapitel 4). Vorhandene CHECKs in importierten Datenbanken bleiben bei jedem Umbau erhalten.

## 2. Erledigt: Umstieg auf sql.js 1.17.0

- `sql.js` 1.13.0 → 1.17.0 (SQLite 3.49.1 → 3.54.1), `@types/sql.js` 1.4.9 → 1.16.1. Am Quelltext war nichts zu ändern.
- Vergleich alt/neu mit den fünf Beispieldatenbanken und rund 35 Funktionen: keine Verschlechterung. Neu sind `ln`, `mod` und `log(b, x)`. Selbst definierte Funktionen wie `isDate` gehen nach `export()` nicht mehr verloren.
- Geprüft: `npm run build`, die Embedded-Version (Worker, `WorkerSim`, Replay nach Neuladen, Fehlermeldungen) und die Full-IDE mit dem Test-Backend.

Zu beachten:
- `export()` wirft jetzt einen Fehler, solange eine Transaktion offen ist. Ein abgebrochenes Skript muss deshalb immer zurückgerollt werden.
- sql.js meldet `sin`, `cos`, `tan`, `sqrt`, `log` usw. in der Konsole als veraltet. Im nächsten Major-Release werden sie durch die SQLite-Funktionen ersetzt, dann ist z.B. `log(100)` = 2 statt 4,6.

## 3. Was SQLite selbst kann

| Aktion | SQLite 3.54.1 | Umsetzung in der IDE |
|---|---|---|
| `rename to` | ja, passt auch Views und Fremdschlüssel an | direkt |
| `rename column a to b` | ja, passt auch Views, Indizes, CHECKs an | direkt |
| `add column` | ja, aber nicht mit `primary key`, `unique`, nicht konstantem Default, `not null` ohne Default bei gefüllter Tabelle, `references` mit Default | direkt, sonst Umbau |
| `drop column` | nur, wenn die Spalte weder in Primärschlüssel, UNIQUE, Index noch Tabellen-CHECK vorkommt | direkt, sonst Umbau |
| `alter column set/drop not null` | ja, seit 3.53.0 | direkt |
| `alter column set/drop default` | nein | Umbau |
| `alter column set data type` | nein | Umbau |
| `modify column` | nein | Umbau |
| `add/drop constraint … check` | ja, seit 3.53.0 | nicht im Umfang |
| `add primary key`, `add foreign key` | nein | Umbau |
| `add unique` | nein | `create unique index` |
| `drop constraint` | nur CHECK und NOT NULL | Umbau bzw. `drop index` |
| `add/drop/rename index` | nein | `create index` / `drop index` |
| mehrere Aktionen, `if exists` | nein | – |

Fallen:
- `add column c int first` führt SQLite ohne Fehler aus, macht aber `int first` zum Datentyp. `first`/`after` muss deshalb die IDE abfangen.
- Eine einzige fehlerhafte View in der Datenbank (z.B. nach `drop table`) lässt `rename` und `drop column` bei **allen** Tabellen scheitern: `error in view vx: no such column`.

## 4. Unterstützte Syntax

`[ ]` = optional. Je Statement eine Aktion.

```sql
alter table t rename to t2;
alter table t rename column a to b;
alter table t add [column] c varchar(20) not null default 'x';
alter table t drop [column] c [restrict];

-- Standard
alter table t alter [column] c set data type varchar(20);
alter table t alter [column] c set default 5;
alter table t alter [column] c drop default;
alter table t alter [column] c set not null;
alter table t alter [column] c drop not null;

-- Kurzformen
alter table t alter [column] c type varchar(20);            -- wie "set data type"
alter table t alter [column] c varchar(20) not null;        -- wie "modify column"

-- MySQL
alter table t modify [column] c varchar(20) not null;

-- Constraints
alter table t add [constraint n] primary key (a, b);
alter table t add [constraint n] foreign key (a) references p(id) [on delete …] [on update …];
alter table t add [constraint n] unique [index | key] [n] (a, b);
alter table t drop constraint n [restrict];
alter table t drop primary key;
alter table t drop foreign key n;

-- Indizes
alter table t add {index | key} [n] (a, b);
alter table t drop {index | key} n;
alter table t rename {index | key} n to m;
```

### Unterschied zwischen `set data type` und `modify`

| | `set data type` / `type` | `modify` / `alter column c <Definition>` |
|---|---|---|
| NOT NULL, DEFAULT, COLLATE, AUTO_INCREMENT | bleiben erhalten | fallen weg, wenn sie nicht wiederholt werden (wie MySQL) |
| Primärschlüssel, UNIQUE, Fremdschlüssel, Indizes | bleiben erhalten | bleiben erhalten |

Weil das Schüler überrascht, zeigt der Editor bei `modify` einen Hinweis (Level `info`), wenn dadurch ein vorhandenes NOT NULL, ein Default oder Autoincrement verloren geht.

### Verständliche Fehlermeldungen für Nicht-Unterstütztes

| Eingabe | Meldung (sinngemäß) |
|---|---|
| zweite Aktion nach Komma | Nur eine Änderung je Anweisung. Bitte auf mehrere `alter table`-Anweisungen aufteilen. |
| `change column` | Bitte `rename column` und `modify column` verwenden. |
| `first` / `after x` | Die Position einer Spalte kann nicht festgelegt werden. |
| `add … check`, `drop check` | CHECK-Constraints werden nicht unterstützt. |
| `cascade` | Abhängige Objekte müssen zuerst einzeln gelöscht werden. |

## 5. Phase 1: `alter` als Bezeichner

„Alter“ kommt im Unterricht häufig als Spaltenname vor. `alter` darf nur als Schlüsselwort gelten, wenn es ein `alter table` einleitet oder innerhalb davon ein `alter [column]`.

**Verhalten vor der Änderung:** Der Lexer (`lexIdentifierOrKeyword`) wertet `alter` am Zeilenanfang als Schlüsselwort, sonst als Bezeichner. Das ist in beide Richtungen falsch:
- `select id,⏎alter from person` wird rot markiert.
- `alter table t alter column …` in einer Zeile wird nicht erkannt.

Außerdem ist `ALTER` in SQLite reserviert und die IDE reicht `select`, `update`, `delete` und `create view` unverändert weiter. Eine Spalte `alter` lässt sich deshalb anlegen, aber `select id, alter from person` scheitert **immer** mit `near "alter": syntax error`. Das war schon vor dem sql.js-Update so.

**Änderungen:**
1. **Lexer:** `alter` ist nur dann `keywordAlter`, wenn das nächste Token (Leerraum und Kommentare übersprungen) `table` ist. Sonst ist es ein Bezeichner. Die Regel „Zeilenanfang“ entfällt.
2. **Parser:** `parseAlterTable` erkennt das zweite `alter` an seiner Position, also als Bezeichner mit dem Text `alter` direkt nach dem Tabellennamen. So funktionieren auch `alter table person alter alter set default 6`, `alter table person add alter int` und `alter table alter add x int`.
3. **Ausführung:** `StatementCleaner` setzt in durchgereichten Statements jeden nicht quotierten Bezeichner `alter` in Backticks, anhand der Tokenpositionen (also nicht in Strings und Kommentaren).
   - Backticks statt doppelter Anführungszeichen: Gibt es die Spalte nicht, deutet SQLite `"alter"` stillschweigend als Zeichenkette `'alter'`. Bei `` `alter` `` kommt die richtige Meldung `no such column`.
   - Ergebnisüberschrift und Fehlerliste zeigen weiter das Original-Statement.
4. **Syntaxfarben** (`VSCSql.ts`): `alter` nur vor `table` bzw. `column` als Schlüsselwort färben, auch bei mehreren Leerzeichen.

Diese Phase ist unabhängig vom Rest und kann einzeln ausgeliefert werden.

## 6. Phase 2: Parser, AST, SymbolResolver

**AST:** `AlterTableNode` bekommt `actions: AlterTableAction[]`, eine Union mit eigenem Typ je Aktion (`renameTable`, `renameColumn`, `addColumn`, `dropColumn`, `setDataType`, `setDefault`, `dropDefault`, `setNotNull`, `dropNotNull`, `modifyColumn`, `addPrimaryKey`, `addForeignKey`, `addUnique`, `dropConstraint`, `dropPrimaryKey`, `dropForeignKey`, `addIndex`, `dropIndex`, `renameIndex`). Das ersetzt `kind` samt `omittedKind` und die vielen optionalen Felder.

**Parser:**
- Er liest weiterhin beliebig viele Aktionen, weil MySQL-Dumps sie enthalten. Dass im Editor nur eine erlaubt ist, meldet erst der `SymbolResolver`, den der `MySqlImporter` nicht aufruft. Dasselbe gilt für `first`/`after`.
- `type`, `data`, `change`, `after` und `check` werden **keine** Schlüsselwörter, denn sie sind häufige Spaltennamen. Wie bei `alter` entscheidet der Parser nach Position und Text.
- Spaltendefinitionen (`parseType`) akzeptieren zusätzlich `null` und `unique`, auch in `create table`. Beides fehlt bisher.
- Constraint-Namen in `create table` werden bisher gelesen und verworfen. Sie kommen in den AST, und `StatementCleaner` schreibt sie ins SQL. Ohne Namen vergibt er wie MySQL `<tabelle>_ibfk_1`, `_2`, … für Fremdschlüssel, sonst wäre `drop foreign key` nicht benutzbar.
- Indizes und UNIQUE bekommen eine Spaltenliste, bisher ist bei Indizes nur eine Spalte möglich. Das Anhängen von `_idx` wandert vom Parser in den `MySqlImporter`.

**SymbolResolver:**
- Bekannter Fehler: `resolveAlterTable` stürzt mit einer TypeError ab, wenn die Tabelle nicht existiert und eine Spalte angegeben ist (`alter table gibtsnicht drop column x`). Nach der Fehlermeldung zurückkehren.
- Prüfungen: Spalte vorhanden bzw. noch nicht vorhanden, Tabelle ist keine View, Default passt zum (neuen) Typ, Primärschlüssel schon vorhanden, referenzierte Spalte vorhanden, eindeutig und typverträglich, `drop not null` nicht bei Primärschlüsselspalten.

**MySqlImporter:** wertet alle `actions` aus und baut sie wie bisher in die `CreateTableNode`s ein. ALTER-Statements gehen nicht mehr an SQLite. Nebeneffekt: `alter table x modify id int not null auto_increment` aus phpMyAdmin-Dumps wird heute nicht erkannt und funktioniert dann.

## 7. Phase 3: Ausführung

### 7.1 Ablauf

Die Übersetzung passiert unmittelbar vor der Ausführung in `ResultsetPresenter.executeStatementsIntern`, nachdem neue Statements vom Server eingespielt sind. Das Schema wird dabei frisch aus der Datenbank gelesen, nicht aus `databaseStructure`. Nur so stimmen mehrere ALTER-Anweisungen hintereinander.

1. Schema der Tabelle lesen (`sqlite_master`, `pragma table_xinfo`, Indizes, Trigger).
2. Abhängigkeiten und Altdaten prüfen (7.4, 7.5). Bei Problemen Meldung ausgeben, fertig.
3. SQL erzeugen: direktes ALTER oder Umbau-Skript.
4. Im Worker atomar ausführen (7.3).
5. Bei Erfolg speichern und an den Server schicken wie bisher.

Weil die IDE auch Statements mit Compiler-Fehlern ausführt, darf sich die Übersetzung nicht auf die Prüfungen des `SymbolResolver`s verlassen.

Auch direkte ALTERs werden aus dem AST erzeugt statt durchgereicht. Heute fehlen z.B. bei `add column v varchar(5)` die Prüfungen (`check(length(v) <= 5)`), die `create table` erzeugt.

### 7.2 Umbau-Skript

Neue Klassen:
- `compiler/parser/SQLiteTableDefinition.ts`: zerlegt den CREATE-TABLE-Text aus `sqlite_master` in Spalten- und Tabellen-Klauseln (beachtet Klammern, Anführungszeichen, Kommentare) und setzt ihn wieder zusammen. **Unveränderte Klauseln bleiben wörtlich erhalten.** Den eigenen Parser dafür zu nehmen, wäre falsch: Er kennt z.B. CHECK nicht und würde solche Teile importierter Datenbanken verlieren.
- `compiler/parser/AlterTableTranslator.ts`: macht aus Aktion und Tabellendefinition das SQL.

Bei Typänderungen wird der von der IDE erzeugte CHECK der Spalte (`round(c) = c`, `length(c) <= n`, `isDate(c)`, …) durch den des neuen Typs ersetzt. Andere CHECKs bleiben stehen.

Beispiel `alter table p modify column alter int default 6;`

```sql
/*SQL-IDE:atomic {"table":"p","columns":["id","name","alter"]}*/
/*alter table p modify column alter int default 6;*/
create table "p__new"("id" integer primary key autoincrement …, "name" …, "alter" int default 6 check(round("alter") = "alter"));
insert into "p__new"("id","name","alter") select "id","name","alter" from "p" order by rowid;
drop table "p";
pragma legacy_alter_table=on;
alter table "p__new" rename to "p";
pragma legacy_alter_table=off;
create index "i_name" on "p"("name");
```

- `legacy_alter_table=on` ist nötig: Sonst bricht das Umbenennen mit `error in view v: no such table: main.p` ab, sobald eine View die Tabelle benutzt.
- `order by rowid` erhält die Reihenfolge der Datensätze (entfällt bei `without rowid`).
- Indizes und Trigger werden mit ihrem Originaltext neu angelegt. Views bleiben unberührt.
- Der Autoincrement-Zähler in `sqlite_sequence` wird übernommen, sonst würden IDs gelöschter Datensätze erneut vergeben.
- `*/` im Original-Statement wird im Kommentar entschärft.

### 7.3 Atomare Ausführung im Worker

Das Verfahren braucht `foreign_keys=off`. Mit eingeschalteten Fremdschlüsseln löscht `drop table` über `on delete cascade` die Datensätze der abhängigen Tabellen. Innerhalb einer Transaktion ist das Pragma wirkungslos, und am Ende des Skripts einfach `on` zu setzen wäre falsch, weil der Replay mit ausgeschalteten Fremdschlüsseln läuft.

Darum erkennt der Worker Skripte an der Kopfzeile `/*SQL-IDE:atomic` und führt sie so aus:

1. `foreign_keys` merken, ausschalten.
2. Verletzungen laut `pragma foreign_key_check` je Tabellenpaar zählen.
3. `begin`, Spaltennamen der Tabelle mit der Kopfzeile vergleichen, Skript ausführen.
4. Erneut zählen. Sind Verletzungen **hinzugekommen**, Fehler auslösen. Schon vorher vorhandene stören nicht.
5. `commit`, bei jedem Fehler `rollback`.
6. `legacy_alter_table=off` und gemerkten Wert von `foreign_keys` wiederherstellen.

Der Vorteil: Alle Wege (Ausführung, Replay, Server-Push, Embedded) laufen über `exec` im Worker und sind damit abgedeckt. Die Funktion steht in `AtomicScript.ts`, damit `sqljsWorker.ts` und `WorkerSim` dieselbe benutzen.

Der Vergleich der Spaltennamen schützt vor gleichzeitigen Änderungen: Fügt jemand im selben Moment eine Spalte hinzu, würde das Skript sie sonst stillschweigend wieder entfernen. Es werden nur Namen verglichen, nicht der CREATE-Text, weil sich dessen Formatierung mit künftigen SQLite-Versionen ändern kann.

### 7.4 Altdaten prüfen

Vor dem Umbau werden die Werte in eine temporäre Spalte des neuen Typs kopiert und geprüft. So gilt exakt die Umwandlung von SQLite.

| Neuer Typ | Passt, wenn |
|---|---|
| int, integer, tinyint, … | Wert ist eine Zahl. Nachkommastellen werden gerundet. |
| decimal, double, … | Ergebnis ist eine Zahl. **Wichtig:** Dafür gibt es keinen CHECK, `'abc'` bliebe sonst unbemerkt als Text stehen. |
| varchar(n), char(n) | Länge ≤ n |
| date, time, datetime, timestamp | `isDate` / `isTime` / `isDateTime` |
| boolean | 0 oder 1 |
| enum | Wert ist in der Liste |

Dazu bei `not null` die Anzahl der NULL-Werte und bei `primary key`/`unique` die Duplikate.

Beispielmeldung: „Die Spalte plz kann nicht in int umgewandelt werden: 3 Werte passen nicht, z.B. 'D-80331', 'abc'.“

### 7.5 Abhängigkeiten bei DROP COLUMN

Eine View, die die gelöschte Spalte als `"alter"` in doppelten Anführungszeichen benutzt, liefert danach stillschweigend den Text `alter`. Weder das direkte `drop column` noch ein Probe-`select` auf die View bemerken das.

Zuverlässig ist dieser Weg: in einer Transaktion die Spalte probeweise mit `rename column` umbenennen, vergleichen, welche Einträge in `sqlite_master` sich geändert haben, dann `rollback`. SQLite nennt so genau die abhängigen Views, Indizes und Tabellen (Fremdschlüssel).

- **Index:** nur diese Spalte → löschen, mehrere Spalten → ohne sie neu anlegen.
- **Primärschlüssel, UNIQUE:** Spalte daraus entfernen (Umbau). Entstehen Duplikate, Abbruch. Ist die Spalte selbst Ziel eines Fremdschlüssels, Fehlermeldung.
- **View, Trigger, Fremdschlüssel, Tabellen-CHECK:** Fehlermeldung mit den Namen.
- **Letzte Spalte der Tabelle:** Fehlermeldung.

Dieselbe Abfrage nutzt `modify` bzw. `set data type`, um Spalten in Fremdschlüsseln auf verträgliche Typen zu prüfen.

## 8. Phase 4: Constraints und Indizes

- **ADD UNIQUE** wird ein `create unique index`. Das spart den Umbau, behält den Namen und taugt in SQLite auch als Ziel eines Fremdschlüssels.
- **DROP CONSTRAINT n** sucht den Namen in dieser Reihenfolge: benannte Klausel im CREATE-Text, eindeutiger Index, vergebene Namen `<tabelle>_ibfk_n`. Bei unbekanntem Namen zählt die Meldung die vorhandenen Constraints auf.
- **Tabellen aus alten Datenbanken** haben unbenannte Fremdschlüssel. Sie werden nach ihrer Reihenfolge als `<tabelle>_ibfk_n` angesprochen und beim nächsten Umbau mit diesem Namen festgeschrieben.
- **ADD PRIMARY KEY:** Spalten werden `not null` (wie `create table`). **DROP PRIMARY KEY:** entfernt auch Autoincrement. Fehlermeldung, wenn andere Tabellen darauf verweisen.
- **Indexnamen** gelten in SQLite für die ganze Datenbank und dürfen nicht wie eine Tabelle heißen, in MySQL gelten sie je Tabelle. Ohne Angabe wird `<tabelle>_<spalten>` vergeben, bei Konflikten kommt eine Fehlermeldung, die das erklärt.
- Fremdschlüssel über mehrere Spalten lassen sich mit `add foreign key (a, b) references p(x, y)` und in `create table` anlegen und bleiben beim Umbau erhalten.
- `references p` ohne Spalten verweist wie im SQL-Standard auf den Primärschlüssel von `p`.

## 9. Phase 5: Editor und Oberfläche

- **Code-Vervollständigung:** nach dem Tabellennamen alle Aktionen, nach `alter column c` die Fortsetzungen, bei `drop column`/`modify`/`alter column` die Spalten, bei `drop constraint`/`drop foreign key`/`drop index` die vorhandenen Namen. Beschriftung des Eintrags `alter` in `MyCompletionItemProvider` anpassen.
- **Write History:** `HistoryViewer` zeigt bei Skripten mit der Kopfzeile nur das Original, auch beim Kopieren in die Zwischenablage. Rollback funktioniert ohne Änderung, weil ein Skript ein Eintrag ist.
- **Laufzeitfehler übersetzen:** `error in view …`, `CHECK constraint failed`, `UNIQUE constraint failed`, `foreign key mismatch`, jeweils mit Hinweis, was zu tun ist.
- Neue Texte in eine eigene `AlterTableMessages.ts` (de, en, fr).

## 10. Test

Per Playwright in Embedded und Full-IDE, jeweils mit anschließendem Neuladen (Replay) und Rollback. Die Embedded-Version zusätzlich mit `window.jo_doc = true` (`WorkerSim`).

- Jede Zeile aus Kapitel 4, jede Fehlermeldung aus der zweiten Tabelle dort
- `alter` als Spalten- und Tabellenname in `select`, `update`, `delete`, `insert`, `create view`, `group by`, am Zeilenanfang, in Strings und Kommentaren
- Umbau einer Tabelle, auf die mit `on delete cascade` verwiesen wird: abhängige Datensätze bleiben
- Umbau mit View, Index, Trigger, Autoincrement, CHECK, zusammengesetztem Primärschlüssel
- Unpassende Altdaten: Tabelle danach unverändert, nächstes Statement funktioniert (keine offene Transaktion)
- `drop column` bei Spalten in Index, View (auch in doppelten Anführungszeichen) und Fremdschlüssel
- Zwei ALTER-Anweisungen auf dieselbe Tabelle in einem Rutsch
- Full-IDE: zwei Clients an derselben Datenbank, beide ändern dieselbe Tabelle
- Import eines phpMyAdmin-Dumps und von `schule.sql`: Ergebnis wie vorher, zusätzlich mit Autoincrement
- Alle Beispieldatenbanken: jede Tabelle einmal umbauen, Daten und übriges Schema vorher/nachher vergleichen

## 11. Reihenfolge und Risiken

| Phase | Inhalt | Hängt ab von |
|---|---|---|
| 1 | `alter` als Bezeichner | – |
| 2 | Parser, AST, SymbolResolver, Importer | 1 |
| 3 | Umbau, Worker, Prüfungen | 2 |
| 4 | Constraints, Indizes | 3 |
| 5 | Vervollständigung, History, Meldungen | 3, 4 |

Getestet wird nach jeder Phase. Phase 2 sollte nur zusammen mit Phase 3 ausgeliefert werden, sonst akzeptiert der Editor Anweisungen, die SQLite ablehnt.

**Risiken:**
- **Offene Browser-Tabs mit alter Version:** Sie kennen weder die atomare Ausführung noch `set not null` (altes sql.js). Verteilt der Server ihnen ein Umbau-Skript, ist ihre lokale Kopie bis zum Neuladen fehlerhaft. Die Daten auf dem Server sind nicht betroffen. Am besten außerhalb der Unterrichtszeit ausliefern.
- **Skripte sind dauerhaft:** Sie werden noch in Jahren mit neueren SQLite-Versionen abgespielt. Darum enthalten sie nur einfaches SQL, und die Kopfzeile bleibt abwärtskompatibel.
- **Große Tabellen:** Ein Umbau kopiert alle Datensätze, bei jedem Replay erneut. Für die Tabelle `ort` (26.205 Datensätze) dauert das rund 70 bis 110 ms, ist also unkritisch.

## 12. Umsetzung: Abweichungen und Ergänzungen

- **History:** Auch ALTER-Anweisungen, die SQLite direkt ausführt, tragen ihr Original als Kommentar (Kopfzeile `/*SQL-IDE:translated*/`).
- **Unbenannte Fremdschlüssel** schreibt `create table` nicht mit Namen ins SQL. Sie werden nach ihrer Reihenfolge als `<tabelle>_ibfk_n` angesprochen und erst beim ersten Umbau so festgeschrieben.
- **`default current_timestamp`** und andere Funktionen als Default werden mit einem Hinweis ignoriert.
- **`decimal(p, s)`:** Werte werden nicht auf s Stellen gerundet.
- **date ↔ datetime** wird umgewandelt (`00:00:00` wird ergänzt bzw. die Uhrzeit abgeschnitten).
- **Syntaxfehler:** Der Editor führt fehlerhafte Anweisungen aus, wenn sie zusammen mit fehlerfreien markiert sind. Deshalb steht der erste Syntaxfehler im AST (`syntaxError`), und `AlterTableTranslator` lehnt die Anweisung damit ab.
- **Gleichzeitige Änderung in der Full-IDE:** Vor dem Ausführen holt die IDE fremde Änderungen. Kommt trotzdem genau dazwischen eine andere Strukturänderung derselben Tabelle, wird das eigene ALTER verworfen, und der Fehler-Tab fordert auf, es noch einmal auszuführen. Der verworfene Eintrag bleibt in der History stehen und ist wirkungslos.
- **Fehler-Tab:** Laufzeitfehler verschwanden bisher, sobald sich durch eine andere Anweisung derselben Ausführung die Struktur änderte (die IDE kompiliert dann neu). Jetzt bleiben sie stehen, bis der Text geändert wird.

**Regressionstest:** `node src/development/AlterTableTest.js` führt rund 660 Prüfungen ohne Browser aus: Syntax, Meldungen, Datenumwandlung, Replay und den Umbau aller Tabellen der Beispieldatenbanken.
