# Tabellen editieren
Mehrere Lehrkräfte wünschten sich folgendes:
"Editieren der Tabellen mit einer GUI ohne SQL"

## GUI
  * Im TabManager des BottomDiv gibt es einen neuen Reiter "Tabelle bearbeiten". Öffnet man den Reiter, so sieht man folgendes:
    * Ein Dropdown-Control zur Auswahl einer Datenbanktabelle (inital: Keine Auswahl)
    * Darunter ein Bereich, in dem die Tabelle dargestellt wird:
      * Im Tabellenkopf stehen ab der 2. Spalte die Spaltenbezeichner. Die erste Spalte im Tabellenkopf ist leer.
      * In der zweiten Zeile befindet sich in der 1. Spalte ein grüner Plus-Button (IconButtonComponent), in den restlichen Spalten befinden sich input-elemente zur Eingabe von Daten. Klickt man den Plus-Button, so wird der in der 1. Zeile eingegebene Datensatz in der Datenbank gespeichert.
      * Ab der 2. Zeile werden die Datensätze der Tabelle angezeigt. 
        * Die Tabelle ist ab der 2. Zeile vertikal scrollbar. 
        * In jeder Zeile befindet sich in der 1. Spalte ein Papierkorb-Icon (IconButtonComponent). Klickt man darauf, so wird der Datensatz gelöscht.
        * Klickt man in eine Zelle, so wird daraus ein Input-Element, das mit dem aktuellen Inhalt der Zelle vorbelegt ist. Der Inhalt ist im Inputelement selektiert und das Inputelement hat Tastaturfokus, sodass der nächte Tastendruck den Inhalt überschreibt. Wenn man Enter drückt oder das Input-Element den Tastaturfokus verliert, wird sein Inhalt in die Datenbank geschrieben. Enter bewirkt auch, dass die Zelle rechts von der aktuellen Zelle zum Eingabefeld wird und den Tastaturfokus bekommt. Falls rechts keine Zelle mehr kommt, bekommt die linkeste Zelle des nächsten Datensatzes den Tastaturfokus. Drückt man ESC, so wir die Zelle wieder zu einem normalen div (ohne input-Element).
    * Alle Datenbankänderungen werden intern als SQL-Statements ausgeführt und behandelt wie von Hand eingegebene SQL-Statements.     
  * Im DB-Baum (Hauptfenster, rechte Seite) wird bei Nodes, die Tables repräsentieren, vor dem Identifier der Table ein kleines "Edit Table"-Icon platziert (Icon edit.svg unter @material\graphics\icons; bitte erweitere ggf. icons.css). Nutze dazu die IconButtonComponent.
    * Beim Klick auf das Icon Öffnet sich der Reiter "Tabelle bearbeiten" im TabManager des BottomDiv und die Tabelle wird ausgewählt und zur Bearbeitung angezeigt.
  * Alle Funktionalitäten sind sowohl in der Full-IDE als auch in der embedded version verfügbar.
  * Auf Port 5500 läuft ein Backend-Server mit Testdaten, den du nutzen kannst. Du kannst die Daten darauf gerne verändern, ich kann sie jederzeit wieder zurücksetzen.
  * Bitte stelle mir Fragen bis du dir sicher bist, was ich genau brauche.