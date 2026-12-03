// Gare d'appalto dalla Piattaforma di Pubblicità a Valore Legale di ANAC.
// Qui c'è tutto quello che serve sia al Worker (per leggere gli avvisi) sia al browser (per filtrarli).

export interface Gara {
  /** idAvviso di ANAC */
  id: string;
  titolo: string;
  ente: string;
  /** Servizi, Forniture, Lavori */
  nature: string[];
  /** Descrizione del CPV, per esempio "Servizi di consulenza informatica" */
  cpv: string[];
  cig: string[];
  /** Importo stimato più alto tra i lotti, in euro */
  valore: number | null;
  /** Province (o regioni, se l'avviso indica solo quelle) */
  luoghi: string[];
  /** Regioni ricavate dai luoghi; vuoto se non riconosciute */
  regioni: string[];
  /** Vale per tutta Italia: il luogo è "Italia", una macro-area o manca */
  nazionale: boolean;
  procedura: string;
  pubblicazione: string | null;
  scadenza: string | null;
  linkDocumenti: string | null;
  linkAvviso: string;
  linkTed: string | null;
}

export interface RispostaGare {
  aggiornato: string;
  giorni: number;
  gare: Gara[];
}

export const PORTALE_ANAC = "https://pubblicitalegale.anticorruzione.it";

const REGIONI_PER_LUOGO: Record<string, string[]> = {
  Piemonte: ["Torino", "Vercelli", "Novara", "Cuneo", "Asti", "Alessandria", "Biella", "Verbano-Cusio-Ossola"],
  "Valle d'Aosta/Vallée d'Aoste": [],
  Liguria: ["Imperia", "Savona", "Genova", "La Spezia"],
  Lombardia: [
    "Varese", "Como", "Sondrio", "Milano", "Bergamo", "Brescia", "Pavia", "Cremona", "Mantova", "Lecco", "Lodi",
    "Monza e della Brianza",
  ],
  "Trentino-Alto Adige/Südtirol": ["Bolzano/Bozen", "Trento"],
  Veneto: ["Verona", "Vicenza", "Belluno", "Treviso", "Venezia", "Padova", "Rovigo"],
  "Friuli-Venezia Giulia": ["Udine", "Gorizia", "Trieste", "Pordenone"],
  "Emilia-Romagna": [
    "Piacenza", "Parma", "Reggio nell'Emilia", "Modena", "Bologna", "Ferrara", "Ravenna", "Forlì-Cesena", "Rimini",
  ],
  Marche: ["Pesaro e Urbino", "Ancona", "Macerata", "Ascoli Piceno", "Fermo"],
  Toscana: [
    "Massa-Carrara", "Lucca", "Pistoia", "Firenze", "Livorno", "Pisa", "Arezzo", "Siena", "Grosseto", "Prato",
  ],
  Umbria: ["Perugia", "Terni"],
  Lazio: ["Viterbo", "Rieti", "Roma", "Latina", "Frosinone"],
  Campania: ["Caserta", "Benevento", "Napoli", "Avellino", "Salerno"],
  Abruzzo: ["L'Aquila", "Teramo", "Pescara", "Chieti"],
  Molise: ["Isernia", "Campobasso"],
  Puglia: ["Foggia", "Bari", "Taranto", "Brindisi", "Lecce", "Barletta-Andria-Trani"],
  Basilicata: ["Potenza", "Matera"],
  Calabria: ["Cosenza", "Catanzaro", "Reggio Calabria", "Crotone", "Vibo Valentia"],
  Sicilia: [
    "Trapani", "Palermo", "Messina", "Agrigento", "Caltanissetta", "Enna", "Catania", "Ragusa", "Siracusa",
  ],
  Sardegna: ["Sassari", "Nuoro", "Cagliari", "Oristano", "Sud Sardegna", "Gallura Nord-Est Sardegna", "Medio Campidano", "Ogliastra", "Sulcis Iglesiente"],
};

const chiave = (s: string) =>
  s
    .toLocaleLowerCase("it")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]/g, "");

const LUOGO_A_REGIONE = new Map<string, string>(
  Object.entries(REGIONI_PER_LUOGO).flatMap(([regione, luoghi]) => [
    [chiave(regione), regione] as [string, string],
    ...luoghi.map((l) => [chiave(l), regione] as [string, string]),
  ]),
);

const LUOGHI_GENERICI = new Set(["italia", "nord", "centro", "sud", "isole", "nordovest", "nordest", "extraregionuts"]);

/** "ITALIA", "Nord", "Extra-Regio NUTS 3": luoghi che non indicano una regione. */
export const luogoGenerico = (luogo: string) => LUOGHI_GENERICI.has(chiave(luogo).replace(/s$/, ""));

/** Una provincia o una regione, come la scrive ANAC, diventa il nome della regione. Null se non si riconosce. */
export function regioneDelLuogo(luogo: string): string | null {
  return LUOGO_A_REGIONE.get(chiave(luogo)) ?? null;
}

/** La regione di cui si parla in un testo (nome della regione o di una provincia), se ce n'è una sola. */
export function regioneNelTesto(testo: string): string | null {
  const parole = (s: string) =>
    ` ${s.toLocaleLowerCase("it").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]+/g, " ").trim()} `;
  const t = parole(testo);
  const trovate = new Set<string>();
  for (const [regione, luoghi] of Object.entries(REGIONI_PER_LUOGO)) {
    if ([regione, ...luoghi].some((nome) => t.includes(parole(nome)))) trovate.add(regione);
  }
  return trovate.size === 1 ? [...trovate][0] : null;
}

// ---------- Lettura degli avvisi ANAC ----------

type Oggetto = Record<string, unknown>;
const oggetto = (v: unknown): Oggetto => (v && typeof v === "object" && !Array.isArray(v) ? (v as Oggetto) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const NOMINATE: Record<string, string> = {
  amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ",
  agrave: "à", egrave: "è", eacute: "é", igrave: "ì", ograve: "ò", ugrave: "ù",
  Agrave: "À", Egrave: "È", Eacute: "É", Igrave: "Ì", Ograve: "Ò", Ugrave: "Ù",
};

/** Alcune stazioni appaltanti scrivono i titoli con entità HTML (&#192;, &amp;): si riportano a testo normale. */
export function decodificaEntita(t: string): string {
  return t.replace(/&(?:#(\d{1,6})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (tutto, dec, hex, nome) => {
    if (nome) return NOMINATE[nome] ?? tutto;
    const codice = dec ? Number(dec) : Number.parseInt(hex, 16);
    return codice > 0 && codice <= 0x10ffff ? String.fromCodePoint(codice) : tutto;
  });
}

const testo = (v: unknown, max = 500): string =>
  typeof v === "string" ? decodificaEntita(v.trim()).slice(0, max) : "";

/** Solo indirizzi http(s): i link arrivano da testi scritti dalle stazioni appaltanti. */
export function linkSicuro(v: unknown): string | null {
  const t = testo(v, 600);
  if (!t) return null;
  try {
    const u = new URL(t);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

function giorno(v: unknown): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(testo(v, 40));
  return m ? m[1] : null;
}

const unici = <T,>(v: T[]) => [...new Set(v)];

/** Un avviso di ANAC in una gara. Null se manca l'identificativo o non c'è niente da mostrare. */
export function leggiAvviso(avviso: unknown): Gara | null {
  const a = oggetto(avviso);
  const id = testo(a.idAvviso, 80);
  if (!id) return null;

  let titolo = "";
  let ente = "";
  let procedura = "";
  let linkDocumenti: string | null = null;
  let linkTed: string | null = null;
  const nature: string[] = [];
  const cpv: string[] = [];
  const cig: string[] = [];
  const luoghi: string[] = [];
  const descrizioni: string[] = [];
  let valore: number | null = null;
  let termine: string | null = null;

  for (const t of lista(a.templates)) {
    const modello = oggetto(oggetto(t).template);
    const meta = oggetto(modello.metadata);
    titolo ||= testo(meta.titolo, 300) || testo(meta.descrizione, 300);
    linkTed ??= linkSicuro(meta.link_eform_ted);
    for (const s of lista(modello.sections)) {
      const sezione = oggetto(s);
      const campi = oggetto(sezione.fields);
      for (const sa of lista(campi.soggetti_sa)) ente ||= testo(oggetto(sa).denominazione_amministrazione, 200);
      procedura ||= testo(campi.tipo_procedura_aggiudicazione, 80);
      linkDocumenti ??= linkSicuro(campi.documenti_di_gara_link);
      for (const i of lista(sezione.items)) {
        const voce = oggetto(i);
        const natura = testo(voce.natura_principale, 40);
        if (natura) nature.push(natura);
        const c = testo(voce.cpv, 200);
        if (c) cpv.push(c);
        const codice = testo(voce.cig, 20);
        if (codice) cig.push(codice);
        const luogo = testo(voce.luogo_nuts, 80) || testo(voce.luogo_istat, 80);
        if (luogo) luoghi.push(luogo);
        const d = testo(voce.descrizione, 300);
        if (d) descrizioni.push(d);
        const v = voce.valore_complessivo_stimato;
        if (typeof v === "number" && Number.isFinite(v) && v > 0) valore = Math.max(valore ?? 0, v);
        termine ??= giorno(voce.termine_ricezione);
      }
    }
  }

  titolo ||= descrizioni[0] ?? "";
  if (!titolo) return null;
  // La descrizione dei lotti serve anche alla ricerca per parole: si tiene nel titolo solo se è diversa.
  const luoghiUnici = unici(luoghi);
  const regioniGara = unici(luoghiUnici.map(regioneDelLuogo).filter((r): r is string => Boolean(r)));
  return {
    id,
    titolo,
    ente: ente || "Stazione appaltante non indicata",
    nature: unici(nature),
    cpv: unici(cpv),
    cig: unici(cig),
    valore,
    luoghi: luoghiUnici,
    regioni: regioniGara,
    nazionale: regioniGara.length === 0 && luoghiUnici.every(luogoGenerico),
    procedura,
    pubblicazione: giorno(a.dataPubblicazione),
    scadenza: giorno(a.dataScadenza) ?? termine,
    linkDocumenti,
    linkAvviso: `${PORTALE_ANAC}/bandi/${encodeURIComponent(id)}`,
    linkTed,
  };
}

// ---------- Filtri ----------

export interface FiltroGare {
  natura: string | null;
  regione: string | null;
  /**
   * Con una regione scelta le gare "Italia" restano sempre. Questo tiene anche quelle con un luogo che non si
   * riconosce (spesso solo il nome di un comune): di norma no, perché quasi sempre sono di altre regioni.
   */
  senzaLuogo: boolean;
  /** Espressioni regolari (sul testo senza accenti e in minuscolo): la gara passa se ne soddisfa almeno una */
  parole: string[];
  cerca: string;
  valoreMin: number | null;
  soloAperte: boolean;
}

export const filtroGareVuoto: FiltroGare = {
  natura: null,
  regione: null,
  senzaLuogo: false,
  parole: [],
  cerca: "",
  valoreMin: null,
  soloAperte: true,
};

export function senzaAccenti(s: string) {
  return s.toLocaleLowerCase("it").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Le espressioni vengono da config.ts: se una è sbagliata si salta, senza rompere la pagina. */
export function compilaParole(parole: string[]): RegExp[] {
  return parole.flatMap((p) => {
    try {
      return [new RegExp(p, "i")];
    } catch {
      return [];
    }
  });
}

export function passaGara(g: Gara, f: FiltroGare, oggi: string, parole: RegExp[] = compilaParole(f.parole)): boolean {
  if (f.natura && !g.nature.includes(f.natura)) return false;
  // Con una regione scelta: quelle di quella regione, quelle "Italia", e le altre solo se lo si chiede.
  if (f.regione) {
    if (g.regioni.length > 0 ? !g.regioni.includes(f.regione) : !g.nazionale && !f.senzaLuogo) return false;
  }
  if (f.soloAperte && g.scadenza && g.scadenza < oggi) return false;
  if (f.valoreMin != null && (g.valore ?? 0) < f.valoreMin) return false;
  const pagliaio = senzaAccenti(`${g.titolo} ${g.cpv.join(" ")}`);
  if (parole.length > 0 && !parole.some((r) => r.test(pagliaio))) return false;
  const cerca = senzaAccenti(f.cerca).split(/\s+/).filter(Boolean);
  if (cerca.length > 0) {
    const testoGara = senzaAccenti(`${g.titolo} ${g.ente} ${g.cpv.join(" ")} ${g.cig.join(" ")}`);
    if (!cerca.every((w) => testoGara.includes(w))) return false;
  }
  return true;
}

/** Prima quelle che scadono a breve, poi quelle senza scadenza. */
export function ordinaGare(gare: Gara[], regione: string | null = null): Gara[] {
  // Con una regione scelta, quelle della regione vengono prima, le altre (Italia, non riconosciute) in fondo.
  const gruppo = (g: Gara) => (regione && !g.regioni.includes(regione) ? 1 : 0);
  return [...gare].sort(
    (a, b) => gruppo(a) - gruppo(b) || (a.scadenza ?? "9999").localeCompare(b.scadenza ?? "9999"),
  );
}
