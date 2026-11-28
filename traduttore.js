const cacheTraduzioni = {}; // Memoria locale per risposte istantanee

async function traduciTesto(testo, daLingua, aLingua) {
  if (daLingua === aLingua) return testo;
  // Se non ci sono lettere da tradurre (es. solo emoji o slang), restituisce subito
  if (!/[a-zA-ZÀ-ÿ]/.test(testo.replace(/__T\d+__/g, ""))) return testo;
  
  // Controlla se abbiamo già tradotto questa identica frase
  const chiave = daLingua + "_" + aLingua + "_" + testo.toLowerCase();
  if (cacheTraduzioni[chiave]) {
    return cacheTraduzioni[chiave];
  }

  try {
    const dominio = "api.mymemory.translated.net";
    const parametri = "/get?q=" + encodeURIComponent(testo) + "&langpair=" + daLingua + "|" + aLingua;
    const urlCompleto = "https://" + dominio + parametri;

    const risposta = await fetch(urlCompleto);
    const dati = await risposta.json();
    
    // Pulisce eventuali virgolette aggiunte dal traduttore intorno ai segnaposto
    let pulito = dati.responseData.translatedText.replace(/^["«“]|["»”]$/g, "");
    
    cacheTraduzioni[chiave] = pulito; // Salva in cache per la prossima volta
    return pulito;
  } catch (errore) {
    return "(Errore: " + errore.message + ")";
  }
}


