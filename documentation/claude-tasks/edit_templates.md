# Freigaben bearbeiten (früher „Vorlagen bearbeiten“)

Wunsch einer Lehrkraft:
> Maske „Eigene Vorlagen bearbeiten“, in der man alle selbst veröffentlichten Vorlagen sehen und deren Eigenschaften (Name, Kommentar, Art der Veröffentlichung) bearbeiten kann. Der Schuladmin soll zudem alle schulweit veröffentlichten Vorlagen bearbeiten können.

Vorbild ist „Eigene Bibliotheken verwalten...“ der Online-IDE (`ManageLibrariesDialog.ts`).

**Status: umgesetzt (Stand 29.12.2026)**, in diesem Client und im Backend (`Online-IDE-Server`). Die Antworten auf die offenen Fragen stehen in Kapitel 8.

## 1. Ausgangslage

- Eine Vorlage ist kein eigenes Objekt, sondern eine Datenbank (`sqldatabase`) mit `published_to` > 0. Name und Beschreibung der Vorlage sind `name` und `description` der Datenbank. `published_as_template_id` verweist auf den hochgeladenen Stand (`sqltemplate`).
- `published_to`: 0 keine Freigabe, 1 Klasse, 2 Schule, 3 alle Schulen. 3 dürfen nur Admins und der Benutzer `DB-Vorlagen` setzen.
- Bearbeiten kann man das bisher nur je Datenbank unter „Datenbank → Einstellungen...“ (`DatabaseSettingsDialog`, Servlet `setPublishedTo`). Dazu muss man wissen, zu welchem Workspace die Vorlage gehört, und ihn öffnen. Eine Übersicht fehlt.
- Benennt man den Workspace im Baum um, ändert sich der Name der Vorlage nicht. Die beiden Namen laufen also auseinander.
- `getTemplateList` liefert alles, was der Benutzer *verwenden* darf, einschließlich nicht freigegebener eigener Datenbanken. Für die neue Maske passt das nicht.
- Schuladmins haben bisher keine Rechte an Vorlagen anderer.

## 2. Festlegungen

| Thema | Entscheidung |
|---|---|
| Menüpunkt | „Datenbank → Freigaben bearbeiten...“, direkt unter „Aktuellen Zustand als Vorlage hochladen...“. Für alle Benutzer, denn auch Schüler/innen können für ihre Klasse veröffentlichen. Nur Full-IDE. |
| Eigene Vorlagen | Alle Datenbanken des Benutzers, die „Von Vorlage kopieren“ anbietet: in einem eigenen Workspace verwendet, freigegeben oder schon einmal als Vorlage hochgeladen. Wurde eine noch nie hochgeladen (`has_content` ist `false`), lädt die Maske beim Freigeben zuerst den aktuellen Zustand hoch. |
| Vorlagen der Schule | Für Schuladmins und Admins: Datenbanken der eigenen Schule mit `published_to` = 2. Klassenvorlagen und Vorlagen für alle Schulen gehören nicht dazu. |
| Änderbar | Name (1 bis 80 Zeichen), Beschreibung (bis 5000 Zeichen), Art der Veröffentlichung |
| Erlaubte Freigaben | Schüler/innen 0–1, Lehrkräfte und Schuladmins 0–2, Admins und `DB-Vorlagen` 0–3. Bei fremden Vorlagen höchstens 2. Der bisherige Wert ist bei eigenen Vorlagen immer erlaubt, sonst ließe sich z.B. nur der Name nicht mehr ändern. |
| Name | Geändert wird nur der Name der Datenbank. Workspaces werden nicht umbenannt, auch nicht der des Eigentümers. |
| Löschen | Kein Löschknopf. Anders als eine Bibliothek ist die Vorlage zugleich die Arbeitsdatenbank des Eigentümers. An die Stelle des Löschens tritt „Keine Freigabe“. |
| Inhalt | Der Eigentümer kann den Inhalt durch den aktuellen Zustand seiner Datenbank ersetzen, solange er einen Workspace mit der Datenbank hat. Für fremde Vorlagen geht das nicht. |
| Vorhandene Kopien | Datenbanken, die aus der Vorlage erstellt wurden, sind eigenständig und bleiben unverändert. |

**Nicht im Umfang:** Versionen, Anzeige der Verwendung.

## 3. Oberfläche

Ganzseitige Ansicht wie in der Online-IDE. Schließen-Knopf und Zurück-Taste des Browsers beenden sie.

```
┌─────────────────────────────────────────────────────────────────────┐
│ Freigaben bearbeiten                                    [Schließen] │
├─────────────────────────────────────────────────────────────────────┤
│ Unter "Eigene Freigaben" sehen Sie nur die Datenbanken, die ...     │
│ A Für alle Schulen   S Für die ganze Schule   C Für Klasse(n)       │
├──────────────────────────────┬──────────────────────────────────────┤
│ Eigene Freigaben │ Schulw... │ Eigenschaften                        │  2. Tab nur für
│ [nur freigegebene]           │ Name            [Bibliothek        ] │  Schuladmins/Admins
│ ⧉ ▽ Datenbanken              │ Beschreibung    [                  ] │
│ v Klasse 10                  │ Veröffentlicht  [Schule          ▾ ] │
│     ▤ S Bücherei (Bibliothek)│ Eigentümer/in   Ponder Stibbons      │
│     ▤ Zoo                    │                          [Speichern] │
│ v Ohne Workspace             ├──────────────────────────────────────┤
│     ▤ C Stadtwache           │ Inhalt aktualisieren                 │  nur bei eigenen
│                              │         [Aktuellen Zustand hochladen]│  Datenbanken
└──────────────────────────────┴──────────────────────────────────────┘
```

- **Tab „Eigene Freigaben“:** Baum der eigenen Workspaces mit Ordnern, in derselben Reihenfolge wie im Hauptfenster, aber nur mit Datenbanken, die dem Benutzer gehören. Ordner ohne solche Datenbanken fehlen. Beschriftung ist der Workspace-Name, dahinter in Klammern der Name der Datenbank, wenn er abweicht. Mehrere Workspaces mit derselben Datenbank ergeben mehrere Einträge.
- **Ordner „Ohne Workspace“:** freigegebene oder hochgeladene Datenbanken, zu denen der Eigentümer keinen Workspace mehr hat (andere nutzen sie noch, sonst wäre sie gelöscht). Wurde eine davon nie hochgeladen, lässt sie sich nur zurückziehen.
- **Tab „Schulweite Freigaben anderer“:** ein Ordner je Eigentümer (Benutzername, Tooltip: voller Name), zuletzt „Ohne Eigentümer“.
- Rechts vom Datenbank-Icon steht die Art der Freigabe (`img_published-all-schools`, `-school`, `-class`).
- Die Bäume sind schreibgeschützt und anfangs aufgeklappt. Nach dem Speichern bleiben Auswahl und zugeklappte Ordner erhalten. Der Filter sucht auch in der Beschreibung, bei fremden Datenbanken außerdem im Namen und Benutzernamen des Eigentümers. (Im Tab „Eigene Freigaben“ nicht: Der Eigentümer ist dort überall derselbe, sein Name träfe also alles.)
- Betrachtet eine Lehrkraft gerade die Workspaces einer Schülerin/eines Schülers, enthält `main.workspaceList` deren Workspaces. Der Dialog nimmt dann `teacherExplorer.ownWorkspaces`.
- Ist ein Ordner oder nichts ausgewählt, steht rechts „Keine Datenbank ausgewählt“.
- Anders als im Vorbild sind die Felder auch bei fremden Vorlagen bearbeitbar. In der Online-IDE darf der Schuladmin fremde Bibliotheken nur zurückziehen.
- Die Auswahl der Freigabe enthält nur Werte, die der Server erlaubt (`max_published_to`, Kapitel 4), dazu immer den aktuellen Wert.
- Setzt ein Schuladmin eine fremde Vorlage auf „Klasse“ oder „Keine Freigabe“, verschwindet sie aus seiner Liste, und nur der Eigentümer kann das rückgängig machen (niemand, wenn er gelöscht ist). Davor kommt eine Rückfrage.
- „Aktuellen Zustand hochladen“ funktioniert auch, wenn gerade ein anderer Workspace geöffnet ist, und lässt ihn unverändert offen.
- Leerer Baum: Hinweis statt des Baums.

## 4. Backend (`Online-IDE-Server`, Paket `sqlide.server.controller`)

Keine Änderung am Datenbankschema.

### Neue Servlets

| Servlet | Anfrage | Antwort |
|---|---|---|
| `getEditableTemplates` | `{}` | `{ success, templates: EditableTemplate[] }`: eigene, für Schuladmins zusätzlich die schulweit veröffentlichten. Der Client filtert. |
| `updateTemplateProperties` | `{ databaseId, name, description, publishedTo }` | `{ success, template: EditableTemplate }` |

`EditableTemplate`: `id` (der Datenbank), `name`, `description`, `published_to`, `owner_id`, `owner_name`, `owner_username`, `max_published_to`, `has_content`, bei eigenen Vorlagen auch `workspace_id` und `workspace_name` (Workspace des Eigentümers mit dieser Datenbank)

Der Inhalt wird mit dem vorhandenen Servlet `uploadTemplate` hochgeladen.

**`SqlTemplateRules`** (neue Klasse) enthält alle Regeln, damit sie nur einmal existieren:
- `isOwnTemplate(db, user)`: Eigentümer und (`published_to` > 0 oder `published_as_template_id` != null oder eigener Workspace mit der Datenbank)
- `mayEditAsSchoolAdmin(db, user)`: `user.isAdminOrSchoolAdmin()`, `published_to` == 2 und gleiche `schule_id`. Verglichen wird mit `db.getSchule_id()` wie in `getTemplateList`, weil der Eigentümer gelöscht sein kann.
- `maxPublishedTo(user)`: auch von `SqlSetPublishedToController` benutzt
- `ownerDisplayName(owner)`: auch von `SqlGetTemplateListController` benutzt. Bei gelöschtem Eigentümer leer.

**`SqlGetEditableTemplatesController`**: geht wie `getTemplateList` über `SqlDatabase.objectStore.getAll()` (alles im RAM), sortiert nach Name.

**`SqlUpdateTemplatePropertiesController`**, Prüfungen in dieser Reihenfolge:
1. Die Datenbank existiert, sonst „Die Vorlage gibt es nicht (mehr).“
2. `isOwnTemplate` oder `mayEditAsSchoolAdmin`. Maßgeblich ist der Zustand *vor* der Änderung.
3. Name nicht leer und höchstens 80 Zeichen, Beschreibung höchstens 5000 Zeichen. Zu lange Texte werden abgelehnt, nicht abgeschnitten. `null` als Beschreibung wird zu `""` (Spalte ist `NOT NULL`).
4. `publishedTo` ist erlaubt (Kapitel 2).
5. Wechsel von 0 auf > 0 nur, wenn `published_as_template_id` gesetzt ist.

Danach die Setter aufrufen. Ändert jemand eine fremde Vorlage, `adminLoggerInfo` mit id, altem und neuem Namen und alter und neuer Freigabe.

### Anpassungen
- `ServerBuilderOnlineIDE`: beide Servlets im Abschnitt „SQL-IDE“ eintragen.
- `WorkspaceAccess.CONTROLLERS_BLOCKED_DURING_PRUEFUNG`: beide Controller aufnehmen. In 5000 Zeichen Beschreibung passt eine vorbereitete Lösung. Bei den Bibliotheken ist das ebenso geregelt.
- `SqlSetPublishedToController`: Beschreibung erst bei 5000 statt bei 1000 Zeichen kürzen. Der Einstellungsdialog erlaubt 5000, bisher geht der Rest ohne Meldung verloren.
- `SqlGetDatabaseSettingsController`: zusätzlich `name` und `description` liefern (Grund in Kapitel 5).
- `SqlDatabase.isPublishedForUser`: bei `School` mit `schule_id` der Datenbank statt des Eigentümers vergleichen. Ist der Eigentümer gelöscht, wird die Vorlage bisher angeboten, das Anlegen einer Kopie scheitert aber an einer `NullPointerException`.

## 5. Client (`SQL-IDE`)

### Neue Dateien
| Datei | Inhalt |
|---|---|
| `src/tools/HtmlBuilder.ts` | Hilfsfunktionen `h()` und `clear()` aus der Online-IDE (`spritemanager/gui/Dom.ts`). Der Name `Dom.ts` geht hier nicht: `src/tools/DOM.ts` existiert schon, und Windows unterscheidet Groß- und Kleinschreibung nicht. `h()` setzt Text über `textContent`, Namen und Beschreibungen können also kein HTML einschleusen. |
| `src/client/main/gui/FullPageView.ts` | aus der Online-IDE übernommen (Öffnen, Schließen über die Browser-History, `button`, `confirm`) |
| `src/client/main/gui/templates/EditTemplatesDialog.ts` | die Maske, nach dem Muster von `ManageLibrariesDialog` (`#load`, `#renderList`, `#renderRight`, `#run`) |
| `src/client/main/gui/templates/TemplateTreeEntries.ts` | baut aus Vorlagen und Workspaces die Einträge der beiden Bäume |
| `src/client/main/gui/templates/TemplateTreeview.ts` | schreibgeschützter Baum auf Basis von `Treeview` |
| `src/client/main/gui/templates/TemplateService.ts` | die beiden Requests über `ajaxAsync`, wirft bei Misserfolg einen `Error` mit der Meldung des Servers |
| `src/client/main/gui/language/TemplateMessages.ts` | Texte in `de` und `en` |
| `assets/css/fullpageview.css` | nur die benötigten Regeln aus `userlibraries.css` und `updatecreate-repo.css` (dort 930 Zeilen), innerhalb von `.joeCssFence` |

Die benutzten CSS-Variablen (`--backgroundDark`, `--treeview-selected-background`, `--speedcontrol-grip` ...) gibt es im `ThemeManager` in beiden Themes. Neue Icons sind nicht nötig.

Warum nicht die vorhandene Klasse `Dialog`? Sie ordnet alles untereinander an, setzt Texte als HTML ein und kennt keine Rückfrage. Die Maske soll außerdem aussehen wie in der Online-IDE.

### Änderungen
- **`Data.ts`**: Typen für die beiden Servlets, `name` und `description` in `GetDatabaseSettingsResponse`.
- **`MainMenu.ts`**: Menüpunkt mit `TemplateMessages.editTemplates()`.
- **Nach dem Speichern** in allen geladenen Workspaces mit `workspace.database?.id == template.id` die Felder `name`, `description` und `published_to` nachführen. Sonst arbeiten der Einstellungsdialog und die Prüfung in „Aktuellen Zustand als Vorlage hochladen...“ mit alten Werten.
- **`DatabaseSettingsDialog`**: Name, Beschreibung und bisherige Freigabe aus der Antwort des Servers nehmen statt aus `workspace.database`. Sonst überschreibt ein Eigentümer, dessen IDE noch offen ist, beim nächsten Speichern die Änderungen des Schuladmins, ohne es zu merken.
- **`TemplateUploader`**: `publishDatabaseOfWorkspace` holt die Datenbank frisch vom Server, baut sie in einem eigenen Worker auf und lädt sie hoch. Lehnt der Server einen Upload ab, kommt jetzt eine Fehlermeldung. Bisher wurde das als Erfolg gemeldet.
- **`NewDatabaseDialog`**: Name, Eigentümer und Beschreibung der Vorlagen als Text statt als HTML einsetzen. Bisher wird HTML in einer Beschreibung bei allen ausgeführt, die die Vorlagenliste öffnen (gespeichertes XSS, auch durch Schüler/innen innerhalb der Klasse).

### Zu beachten
- **Wieder freigeben:** Die neue Maske gibt den zuletzt hochgeladenen Stand frei. Der Einstellungsdialog lädt beim Wechsel von „Keine Freigabe“ auf eine Freigabe dagegen den aktuellen Zustand hoch.
- **Einstellungsdialog und Workspace-Name:** „Speichern“ setzt dort wie bisher den Workspace-Namen auf den Namen der Datenbank. Nach einer Umbenennung in der neuen Maske übernimmt der Workspace also beim nächsten Speichern im Einstellungsdialog den neuen Namen.

## 6. Reihenfolge

1. Backend: `SqlTemplateRules`, beide Servlets, Anpassungen, Integrationstests
2. Client: Bausteine (`HtmlBuilder`, `FullPageView`, CSS)
3. Client: Service, Maske, Texte, Menüpunkt
4. Client: `DatabaseSettingsDialog` und `NewDatabaseDialog`
5. GUI-Test, `npm run build`, kurzer Eintrag in `CLAUDE.md` beider Repositories

Beim Ausliefern zuerst das Backend. Ein neuer Client am alten Backend zeigt in der Maske nur eine Fehlermeldung, ein alter Client am neuen Backend läuft unverändert.

## 7. Tests

**Backend** (`TemplateIntegrationTest`, Testdaten aus `testdata/`). Datenbank 1 „Library of Unseen University“ gehört `ponder.stibbons` und ist schulweit freigegeben, Datenbank 5 „City Watch“ gehört `susan.stohelit` an der anderen Schule.

| Benutzer | Aktion | Erwartet |
|---|---|---|
| `ponder.stibbons` | eigene Liste | enthält 1, nicht 5 |
| `ponder.stibbons` | Name, Beschreibung, Freigabe ändern | gespeichert, in `getTemplateList` sichtbar |
| `ponder.stibbons` | auf 0, danach wieder auf 2 | bleibt in der eigenen Liste, Kopie anlegen klappt danach wieder |
| `ponder.stibbons` | Freigabe 3 | abgelehnt |
| `mustrum.ridcully` | Liste der Schule | enthält 1, nicht 5 |
| `mustrum.ridcully` | 1 umbenennen | gespeichert, Workspace-Name von `ponder.stibbons` unverändert |
| `mustrum.ridcully` | 5 ändern | abgelehnt |
| `mustrum.ridcully` | Klassenvorlage von `tiffany.aching` ändern | abgelehnt |
| `eskarina.smith` | Liste, 1 ändern | leer, abgelehnt |
| `mustrum.ridcully` | `ponder.stibbons` löschen, dann 1 ändern und zurückziehen | gespeichert, 1 wird nicht mehr angeboten |
| `mustrum.ridcully` | neuen Inhalt für 1 hochladen | abgelehnt |
| `tiffany.aching` | nie hochgeladene eigene Datenbank ohne Upload auf 1 | abgelehnt |
| `tiffany.aching` | dieselbe Datenbank hochladen, dann auf 1 | gespeichert |
| beliebig | leerer Name, 81 Zeichen, 5001 Zeichen Beschreibung | abgelehnt, nichts geändert |

**GUI** (Playwright, Full-IDE auf Port 4000 mit Test-Backend):
- Lehrkraft, Schuladmin und Schülerin: Umschalter und Auswahlwerte passen zur Rolle
- Speichern, danach „Einstellungen...“ derselben Datenbank öffnen: neue Werte sichtbar
- Rückfrage des Schuladmins: Abbrechen ändert nichts
- Beschreibung `<img src=x onerror=...>`: erscheint in Maske und `NewDatabaseDialog` als Text
- Zurück-Taste schließt die Maske, danach funktioniert die IDE normal
- dunkles und helles Theme, Deutsch und Englisch

## 8. Antworten auf die offenen Fragen

1. Inhalt der Vorlage in der Maske aktualisieren: ja.
2. Schuladmins bearbeiten fremde Vorlagen vollständig, nicht nur zurückziehen. Grund: Lehrkräfte verlassen die Schule, ihre schulweiten Vorlagen bleiben in der Datenbank, und bisher konnte sie niemand ändern oder zurückziehen.
3. Klassenvorlagen anderer sieht der Schuladmin nicht.

## 9. Rechte auf die Einstellungen einer Datenbank

Beim Umsetzen gefunden und behoben: Hatte der Eigentümer einer Datenbank selbst keinen Workspace mehr damit (z.B. weil sein Konto gelöscht ist), konnte jeder angemeldete Benutzer mit einer passenden `workspaceId` über `setPublishedTo` Name, Beschreibung und Freigabe ändern und sich über `setNewSecret` neue Zugriffscodes erzeugen.

`SqlGetDatabaseSettingsController.userMayWriteDatabaseSettings` bekommt jetzt auch den Workspace. In diesem Fall dürfen die Einstellungen nur noch Benutzer ändern, die über ihren eigenen Workspace oder den ihrer Schülerin/ihres Schülers das volle Recht (Struktur verändern) an der Datenbank haben. Für den Eigentümer ändert sich nichts. Test: `TemplateIntegrationTest.settingsOfADatabaseWithoutOwner`.
