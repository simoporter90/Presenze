# Presenze

Web app per iPhone che registra le presenze mensili e calcola la retribuzione:
giornate × paga giornaliera (con moltiplicatori per sabato, domenica e festivi) + Extra.

## Funzioni
- **Mese**: un giorno per riga, con presenza, Extra (€) e Note. Sabato, domenica e festivi nazionali italiani hanno colori diversi.
- **Riepilogo**: totale di ogni mese dell'anno, totale annuo e media dei mesi compilati.
- **Parametri**: nominativo, paga giornaliera, moltiplicatori; backup ed importazione dei dati.
- **PDF** del mese con nominativo, mese e anno, condivisibile da iPhone (Mail, File, WhatsApp…).

Regole di calcolo: un festivo che cade di domenica usa il moltiplicatore della domenica.
Ogni mese conserva i parametri con cui è stato compilato.

## Installazione su iPhone
1. Apri in Safari l'indirizzo della app (GitHub Pages).
2. Tocca **Condividi** → **Aggiungi alla schermata Home**.

I dati sono salvati solo sul dispositivo: usa **Parametri → Esporta backup** periodicamente.

## Struttura
File statici, nessuna compilazione: `index.html`, `style.css`, `app.js`, `sw.js` (funzionamento offline),
`manifest.webmanifest`, `icons/`, `vendor/jspdf.umd.min.js` ([jsPDF](https://github.com/parallax/jsPDF), licenza MIT).
