# DMARC-Reports in PostgreSQL speichern und bei Fehlern melden

[English version below](#english)

n8n-Workflow, der DMARC-Aggregatberichte aus einem Postfach liest, jeden Eintrag in PostgreSQL speichert und nur dann benachrichtigt, wenn DKIM oder SPF fehlgeschlagen ist. Ein fehlgeschlagener Eintrag bedeutet entweder, dass jemand versucht, die eigene Domain zu fälschen, oder dass DKIM/SPF falsch eingerichtet sind.

Im Einsatz seit 3. April 2026 auf einer selbst gehosteten n8n-Instanz.

## Herkunft

Dieser Workflow ist eine Adaption des n8n-Templates
[Parse DMARC reports, save them in database and notify on DKIM or SPF error](https://n8n.io/workflows/2369-parse-dmarc-reports-save-them-in-database-and-notify-on-dkim-or-spf-error/)
von **Łukasz** ([lukaszpp](https://n8n.io/creators/lukaszpp/)). Die Weitergabe der angepassten Fassung erfolgt mit seiner Zustimmung. Die Grundidee und der Aufbau der Auswertung stammen von ihm.

### Änderungen gegenüber dem Original

- PostgreSQL statt MySQL/MariaDB, mit JSONB-Spalten für `full_data`, `policy_published`, `identifiers` und `auth_results`
- Datum im 24-Stunden-Format (`HH`)
- Tabelle `mail.n8n_dmarc` im Schema `mail`
- Telegram als zusätzlicher Benachrichtigungskanal (Slack und E-Mail bleiben als deaktivierte Alternativen erhalten)

## Dateien

| Datei | Inhalt |
|---|---|
| `workflow.json` | Workflow zum Import in n8n |
| `schema.sql` | Schema und Tabelle für PostgreSQL |

## Ablauf

1. Der IMAP-Trigger liest neue Mails aus dem Postfach, an das die DMARC-Reports gehen (`rua`-Adresse im DMARC-Record)
2. Der Anhang wird entpackt und das XML in JSON gewandelt
3. Reports mit mehreren Einträgen werden in einzelne Datensätze aufgeteilt
4. Die Felder werden den Spalten der Tabelle zugeordnet und die Zeitstempel formatiert
5. Der Datensatz wird in `mail.n8n_dmarc` gespeichert
6. Bei DKIM- oder SPF-Fehler geht eine Benachrichtigung raus

## Einrichtung

1. **Tabelle anlegen:** `schema.sql` in der Ziel-Datenbank ausführen. Der Benutzer braucht das Recht, Schemata und Tabellen anzulegen.
2. **Workflow importieren:** In n8n einen neuen Workflow anlegen, über das Menü oben rechts **Import from File** wählen und `workflow.json` auswählen.
3. **Credentials hinterlegen:**
   - Node `Email Trigger (IMAP)`: IMAP-Zugang des Postfachs
   - Node `Insert into PostgreSQL`: PostgreSQL-Zugang
   - Node `Telegram DMARC Alert`: Telegram-Bot-Zugang
4. **Chat-ID eintragen:** Im Node `Telegram DMARC Alert` den Platzhalter `ENTER_CHAT_ID_HERE` durch die eigene Chat-ID ersetzen. Die ID zeigt `https://api.telegram.org/bot<TOKEN>/getUpdates`, nachdem dem Bot eine Nachricht geschickt wurde. Den Bot-Token dabei nicht weitergeben.
5. **Alternativen (optional):** Soll statt Telegram Slack oder E-Mail benachrichtigen, den jeweiligen Node aktivieren und konfigurieren (Slack: Kanal-ID statt `ENTER_CHANNEL_ID_HERE`, E-Mail: SMTP-Zugang, Absender und Empfänger). Mindestens ein Kanal muss aktiv sein.
6. **Workflow aktivieren.**

## Hinweise

- Verarbeitete Mails werden als gelesen markiert, geholt werden nur ungelesene. Das verhindert Mehrfachverarbeitung. Ein leeres `lastMessageUid` im Trigger ist normal.
- Die Telegram-Nachricht ist bewusst reiner Text. Mit Markdown-Formatierung würde der Versand an Sonderzeichen im Namen des Reporters scheitern können.
- DMARC-Reports enthalten IP-Adressen und Domainnamen. Den Zugriff auf die Tabelle entsprechend einschränken.
- Der Workflow enthält keine Zugangsdaten. Credentials werden nach dem Import in n8n zugewiesen.
- Die Notizen und die Telegram-Nachricht im Workflow sind wie im Original auf Englisch.

## Lizenz

Die Anpassungen in diesem Ordner stehen unter der MIT-Lizenz, wie das übrige Repository. Das Original-Template ist davon nicht erfasst, für es gelten die Bedingungen von n8n und seines Autors. Die Weitergabe der angepassten Fassung erfolgt mit Zustimmung des Autors. Der Hinweis auf das Original und seinen Autor muss bei Weitergabe erhalten bleiben.

---

<a id="english"></a>

# Parse DMARC reports, save them in PostgreSQL and notify on DKIM or SPF errors

n8n workflow that reads DMARC aggregate reports from a mailbox, stores every entry in PostgreSQL and only sends a notification when DKIM or SPF failed. A failed entry means either that someone is trying to spoof your domain or that DKIM/SPF is set up incorrectly.

In use since 3 April 2026 on a self-hosted n8n instance.

## Origin

This workflow is an adaptation of the n8n template
[Parse DMARC reports, save them in database and notify on DKIM or SPF error](https://n8n.io/workflows/2369-parse-dmarc-reports-save-them-in-database-and-notify-on-dkim-or-spf-error/)
by **Łukasz** ([lukaszpp](https://n8n.io/creators/lukaszpp/)). The adapted version is shared with his permission. The basic idea and the structure of the evaluation are his.

### Changes compared to the original

- PostgreSQL instead of MySQL/MariaDB, with JSONB columns for `full_data`, `policy_published`, `identifiers` and `auth_results`
- Date in 24-hour format (`HH`)
- Table `mail.n8n_dmarc` in schema `mail`
- Telegram as an additional notification channel (Slack and email remain as disabled alternatives)

## Files

| File | Content |
|---|---|
| `workflow.json` | Workflow to import into n8n |
| `schema.sql` | Schema and table for PostgreSQL |

## How it works

1. The IMAP trigger reads new emails from the mailbox that receives the DMARC reports (`rua` address in the DMARC record)
2. The attachment is unpacked and the XML is parsed into JSON
3. Reports with several entries are split into separate items
4. The fields are mapped to the table columns and the timestamps are formatted
5. The record is saved to `mail.n8n_dmarc`
6. On a DKIM or SPF failure, a notification is sent

## Setup

1. **Create the table:** Run `schema.sql` in the target database. The user needs permission to create schemas and tables.
2. **Import the workflow:** Create a new workflow in n8n, choose **Import from File** in the menu at the top right and select `workflow.json`.
3. **Set the credentials:**
   - Node `Email Trigger (IMAP)`: IMAP access of the mailbox
   - Node `Insert into PostgreSQL`: PostgreSQL access
   - Node `Telegram DMARC Alert`: Telegram bot access
4. **Enter the chat ID:** In node `Telegram DMARC Alert`, replace the placeholder `ENTER_CHAT_ID_HERE` with your own chat ID. `https://api.telegram.org/bot<TOKEN>/getUpdates` shows it after you have sent a message to the bot. Do not share the bot token.
5. **Alternatives (optional):** To notify via Slack or email instead of Telegram, enable and configure the respective node (Slack: channel ID instead of `ENTER_CHANNEL_ID_HERE`, email: SMTP access, sender and recipient). At least one channel must be active.
6. **Activate the workflow.**

## Notes

- Processed emails are marked as read and only unread ones are fetched. This prevents duplicate processing. An empty `lastMessageUid` in the trigger is normal.
- The Telegram message is plain text on purpose. With Markdown formatting, special characters in the reporter name could make delivery fail.
- DMARC reports contain IP addresses and domain names. Restrict access to the table accordingly.
- The workflow contains no credentials. They are assigned in n8n after the import.
- The notes and the Telegram message inside the workflow are in English, as in the original.

## License

The adaptations in this folder are licensed under the MIT license, like the rest of the repository. The original template is not covered by it, the terms of n8n and its author apply to it. The adapted version is shared with the author's permission. The reference to the original and its author must be kept when redistributing.

---

<p align="center">Erstellt im Oktober 2026 · Clear Consulting LLC · <a href="https://klare-beratung.de">klare-beratung.de</a></p>
