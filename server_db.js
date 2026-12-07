/* server_db.js - Archivio utenti registrati su GitHub Gist */
const utentiRegistrati = new Map();
const GIST_ID = process.env.GIST_ID || "";
const GH_TOKEN = process.env.GH_TOKEN || "";
const punto = String.fromCharCode(46);
const API_GIST = "https://api" + punto + "github" + punto + "com/gists/" + GIST_ID;

async function caricaUtentiDB() {
  if (!GIST_ID) return;
  try {
    const r = await fetch(API_GIST, { headers: { "User-Agent": "ChatAlleanza" } });
    const dati = await r.json();
    const testo = dati.files && dati.files["utenti.json"] ? dati.files["utenti.json"].content.trim() : "";
    if (!testo) return;
    const obj = JSON.parse(testo);
    for (const [k, v] of Object.entries(obj)) {
      utentiRegistrati.set(k.toLowerCase(), v);
    }
  } catch (e) { console.log("Errore caricamento utenti:", e.message); }
}

async function salvaUtentiDB() {
  if (!GIST_ID || !GH_TOKEN) return;
  try {
    const obj = Object.fromEntries(utentiRegistrati);
    await fetch(API_GIST, {
      method: "PATCH",
      headers: {
        "Authorization": "Bearer " + GH_TOKEN,
        "Accept": "application/vnd.github+json",
        "User-Agent": "ChatAlleanza",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ files: { "utenti.json": { content: JSON.stringify(obj) } } })
    });
  } catch (e) { console.log("Errore salvataggio utenti:", e.message); }
}

caricaUtentiDB();

module.exports = { utentiRegistrati, salvaUtentiDB };
