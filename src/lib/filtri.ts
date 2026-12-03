import { regioneNelTesto } from "./gare";
import type { Bando, Profilo, TipoSoggetto } from "./tipi";

export const FONDO_PERDUTO = "Contributo/Fondo perduto";

/** Parole che dicono che un bando riguarda davvero il digitale, cercate in titolo e descrizione. */
// "AI" va cercata a parte e maiuscola: in italiano "ai" è la preposizione ("ai datori di lavoro").
const PAROLE_DIGITALE =
  /digital|software|intelligenza artificiale|informatic|\bict\b|cloud|e-?commerce|cyber|industria 4\.0|transizione 4\.0|tecnologie dell'informazione/;
const SIGLA_AI = /\bA\.?I\.?\b/;

/**
 * Il digitale è il tema del bando: se ne parla nel titolo o all'inizio della descrizione.
 * Citarlo più avanti (tra le spese ammesse, per esempio) non basta: molti bandi generici lo fanno.
 */
export function parlaDiDigitale(b: Bando): boolean {
  const testo = `${b.titolo} ${b.cose.slice(0, 250)}`;
  return PAROLE_DIGITALE.test(normalizzaTesto(testo)) || SIGLA_AI.test(testo);
}

const PAROLE_ASSUNZIONI = /assunzion|occupazion|apprendist|tirocin|disoccupat|inserimento lavorativo|inserimento nel mondo del lavoro/;

/** Il bando incentiva le assunzioni o l'occupazione: lo si capisce dal titolo o dall'inizio della descrizione. */
export function parlaDiAssunzioni(b: Bando): boolean {
  return PAROLE_ASSUNZIONI.test(normalizzaTesto(`${b.titolo} ${b.cose.slice(0, 250)}`));
}

/** Cosa vuoi finanziare: ogni voce è una regola sui campi del catalogo. */
export const OBIETTIVI: { chiave: string; etichetta: string; tocca: (b: Bando) => boolean }[] = [
  {
    chiave: "digitale",
    etichetta: "Digitale e AI",
    // "Innovazione e ricerca" da sola è troppo larga (ricerca industriale, brevetti): serve anche il testo.
    // Le etichette del catalogo sono larghe (anche teatri, impianti, crediti): il digitale deve essere nel testo.
    tocca: (b) =>
      parlaDiDigitale(b) && (b.finalita.includes("Digitalizzazione") || b.finalita.includes("Innovazione e ricerca")),
  },
  {
    chiave: "servizi",
    etichetta: "Software e consulenze",
    // "Servizi, brevetti e licenze" è nella quasi totalità dei bandi: conta solo se il testo parla di digitale.
    tocca: (b) => b.costi.includes("Servizi, brevetti e licenze") && parlaDiDigitale(b),
  },
  {
    chiave: "formazione",
    etichetta: "Formazione",
    // Il costo "Formazione Professionale" è su molti bandi generici (fiere, energia): conta se il testo parla di formazione.
    // "Formazione (lavoro, occupazione, ...)" indica incentivi all'assunzione, non corsi: la si lascia fuori.
    tocca: (b) =>
      (b.costi.includes("Formazione Professionale") ||
        b.finalita.some((f) => f.startsWith("Formazione") && !f.includes("occupazione"))) &&
      /formazion|formativ|\bcorsi?\b|competenze|upskilling|reskilling/.test(normalizzaTesto(`${b.titolo} ${b.cose.slice(0, 250)}`)),
  },
  {
    chiave: "macchinari",
    etichetta: "Macchinari e impianti",
    tocca: (b) => b.costi.includes("Impianti/Macchinari/Attrezzature"),
  },
  {
    chiave: "personale",
    etichetta: "Assunzioni",
    tocca: (b) => b.costi.includes("Costo del personale"),
  },
  {
    chiave: "green",
    etichetta: "Energia e green",
    tocca: (b) => b.finalita.includes("Transizione ecologica"),
  },
  {
    chiave: "export",
    etichetta: "Export",
    tocca: (b) => b.finalita.includes("Internazionalizzazione"),
  },
  {
    chiave: "avvio",
    etichetta: "Avviare un'impresa",
    tocca: (b) =>
      b.finalita.some((f) => f.startsWith("Start up") || f.startsWith("Imprenditoria")),
  },
  {
    chiave: "liquidita",
    etichetta: "Liquidità e credito",
    tocca: (b) => b.finalita.includes("Sostegno liquidità") || b.finalita.includes("Crisi d'impresa"),
  },
  {
    chiave: "immobili",
    etichetta: "Immobili",
    tocca: (b) => b.costi.includes("Fabbricati e terreni"),
  },
];

export const SOGGETTI: { chiave: TipoSoggetto; etichetta: string; valori: string[] }[] = [
  { chiave: "impresa", etichetta: "Impresa", valori: ["Impresa", "Consorzio", "Rete d'impresa"] },
  { chiave: "startup", etichetta: "Startup o PMI innovativa", valori: ["Impresa - SU/PMI innovativa", "Impresa"] },
  { chiave: "professionista", etichetta: "Libero professionista", valori: ["Professionista"] },
  { chiave: "nonprofit", etichetta: "Cooperativa o non profit", valori: ["Cooperative/Associazioni Non Profit"] },
  {
    chiave: "da-costituire",
    etichetta: "Impresa da costituire",
    valori: ["Impresa da costituire - Altro", "Impresa da costituire - Giovanile", "Impresa da costituire - Femminile"],
  },
];

const CLASSI = new Set(["Microimpresa", "Piccola Impresa", "Media Impresa", "Grande Impresa"]);

export const profiloVuoto: Profilo = {
  regione: null,
  dimensione: null,
  soggetto: null,
  settore: null,
  obiettivi: [],
  soloFondoPerduto: false,
  cerca: "",
};

function normalizzaTesto(s: string) {
  return s.toLocaleLowerCase("it").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const ENTE_LOCALE = /^(comune|unione|provincia|citta metropolitana|camera di commercio|cciaa|gal |gruppo di azione locale)/;

/** Un bando di un comune, una provincia o una camera di commercio vale per il suo territorio, qualunque cosa dica il catalogo. */
export function enteLocale(b: Bando): boolean {
  return ENTE_LOCALE.test(normalizzaTesto(b.ente)) || ENTE_LOCALE.test(normalizzaTesto(b.titolo));
}

export function vaInRegione(b: Bando, regione: string | null) {
  if (!regione) return true;
  // Il catalogo segna a volte come "tutta Italia" i bandi di un comune: lì conta il territorio nominato nel testo.
  if (b.nazionale && enteLocale(b)) return regioneNelTesto(`${b.ente} ${b.titolo}`) === regione;
  return b.nazionale || b.regioni.length === 0 || b.regioni.includes(regione);
}

/** Tutti i filtri tranne quelli indicati in `salta`: serve a contare le voci della barra laterale. */
export function passa(b: Bando, p: Profilo, salta: (keyof Profilo)[] = []): boolean {
  const usa = (k: keyof Profilo) => !salta.includes(k);
  if (usa("regione") && !vaInRegione(b, p.regione)) return false;
  if (usa("dimensione") && p.dimensione) {
    const classi = b.dimensioni.filter((d) => CLASSI.has(d));
    if (classi.length > 0 && !classi.includes(p.dimensione)) return false;
  }
  if (usa("soggetto") && p.soggetto && b.soggetti.length > 0) {
    const valori = SOGGETTI.find((s) => s.chiave === p.soggetto)?.valori ?? [];
    if (!b.soggetti.some((s) => valori.includes(s))) return false;
  }
  if (usa("settore") && p.settore && b.settori.length > 0 && !b.settori.includes(p.settore)) return false;
  if (usa("obiettivi") && p.obiettivi.length > 0) {
    // Gli incentivi alle assunzioni escono, a meno che non si sia scelto proprio "Assunzioni".
    if (!p.obiettivi.includes("personale") && parlaDiAssunzioni(b)) return false;
    const regole = OBIETTIVI.filter((o) => p.obiettivi.includes(o.chiave));
    if (!regole.some((o) => o.tocca(b))) return false;
  }
  if (usa("soloFondoPerduto") && p.soloFondoPerduto && !b.forme.includes(FONDO_PERDUTO)) return false;
  if (usa("cerca") && p.cerca.trim()) {
    const parole = normalizzaTesto(p.cerca).split(/\s+/).filter(Boolean);
    const testo = normalizzaTesto(`${b.titolo} ${b.ente} ${b.cose}`);
    if (!parole.every((w) => testo.includes(w))) return false;
  }
  return true;
}

export function giorniAllaScadenza(b: Bando, oggi: string): number | null {
  if (!b.chiusura) return null;
  return Math.round((Date.parse(b.chiusura) - Date.parse(oggi)) / 86_400_000);
}

export type Ordine = "pertinenza" | "scadenza" | "importo";

/**
 * Pertinenza senza AI: prima i bandi della propria regione (più mirati dei nazionali),
 * poi quelli che toccano più obiettivi scelti, poi la scadenza più vicina.
 */
export function punteggio(b: Bando, p: Profilo): number {
  let punti = 0;
  if (p.regione && b.regioni.includes(p.regione) && !b.nazionale) punti += 4;
  punti += OBIETTIVI.filter((o) => p.obiettivi.includes(o.chiave) && o.tocca(b)).length * 2;
  if (b.forme.includes(FONDO_PERDUTO)) punti += 1;
  if (p.settore && b.settori.length > 0 && b.settori.length < 8 && b.settori.includes(p.settore)) punti += 2;
  return punti;
}

export function ordina(bandi: Bando[], p: Profilo, ordine: Ordine): Bando[] {
  const perScadenza = (a: Bando, b: Bando) => (a.chiusura ?? "9999").localeCompare(b.chiusura ?? "9999");
  const copia = [...bandi];
  if (ordine === "scadenza") return copia.sort(perScadenza);
  if (ordine === "importo") return copia.sort((a, b) => (b.agevolazioneMax ?? 0) - (a.agevolazioneMax ?? 0));
  return copia.sort((a, b) => punteggio(b, p) - punteggio(a, p) || perScadenza(a, b));
}
