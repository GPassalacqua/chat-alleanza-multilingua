# Chat Alleanza Multilingua

Chat web multilingua con traduzione automatica in tempo reale, stanze pubbliche e private, sussurri 1-a-1 e lista amici salvata sul client.

## Funzioni principali
* **Identità protetta:** ogni nickname è legato al browser di registrazione e mantiene fisso l'avatar scelto.
* **Accesso rapido:** generazione di un file `.html` locale con profilo e lista amici inclusi.
* **Multilingua:** traduzione istantanea dei messaggi e dell'interfaccia, con protezione dei termini tra parentesi o con `Ctrl + Spazio`.
* **Responsive:** utilizzabile sia da PC che da smartphone.

## Struttura dei file
* `server.js` / `server_db.js`: server Node.js + Socket.IO e salvataggio utenti su GitHub Gist.
* `chat_identita.js`: gestione avatar, ID browser e profilo locale.
* `chat_amici.js`: lista amici e stato online.
* `chat_avvio.js`: file di accesso `.html` e login automatico.
* `chat_modale.js` / `chat_core.js` / `chat_messaggi.js` / `chat_ui.js`: interfaccia, stanze e messaggistica.
