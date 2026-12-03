import { describe, expect, it } from "vitest";
import { giorniAllaScadenza, ordina, passa, profiloVuoto } from "../src/lib/filtri";
import { importo, numero } from "../src/lib/formato";
import type { Bando, Profilo } from "../src/lib/tipi";

function bando(parte: Partial<Bando>): Bando {
  return {
    id: "1",
    titolo: "Voucher digitali",
    ente: "Camera di Commercio di Vicenza",
    cose: "Contributi per la digitalizzazione",
    chi: "",
    cosa: "",
    apertura: "2026-10-01",
    chiusura: "2026-12-15",
    notaScadenza: "",
    regioni: ["Veneto"],
    nazionale: false,
    ambito: [],
    dimensioni: ["Microimpresa", "Piccola Impresa"],
    soggetti: ["Impresa"],
    settori: ["Meccanica", "Commercio"],
    finalita: ["Digitalizzazione"],
    costi: ["Servizi, brevetti e licenze"],
    forme: ["Contributo/Fondo perduto"],
    ateco: "",
    agevolazioneMax: 10000,
    spesaMax: 20000,
    dotazione: 500000,
    link: null,
    linkDomanda: null,
    scheda: "https://www.incentivitalia.gov.it/incentivo/1",
    ...parte,
  };
}

const profilo = (p: Partial<Profilo>): Profilo => ({ ...profiloVuoto, ...p });

describe("passa", () => {
  it("senza filtri passa tutto", () => {
    expect(passa(bando({}), profiloVuoto)).toBe(true);
  });

  it("la regione esclude i bandi di altre regioni ma tiene i nazionali", () => {
    expect(passa(bando({}), profilo({ regione: "Lombardia" }))).toBe(false);
    expect(passa(bando({ ente: "Ministero delle Imprese", nazionale: true, regioni: [] }), profilo({ regione: "Lombardia" }))).toBe(true);
    expect(passa(bando({}), profilo({ regione: "Veneto" }))).toBe(true);
  });

  it("la dimensione conta solo se il bando ne indica almeno una", () => {
    expect(passa(bando({}), profilo({ dimensione: "Media Impresa" }))).toBe(false);
    expect(passa(bando({ dimensioni: [] }), profilo({ dimensione: "Media Impresa" }))).toBe(true);
    expect(passa(bando({ dimensioni: ["Non classificabile/classificato"] }), profilo({ dimensione: "Media Impresa" }))).toBe(true);
  });

  it("gli obiettivi passano se il bando ne tocca almeno uno", () => {
    expect(passa(bando({}), profilo({ obiettivi: ["export"] }))).toBe(false);
    expect(passa(bando({}), profilo({ obiettivi: ["export", "digitale"] }))).toBe(true);
  });

  it("software e consulenze e ricerca contano solo se il testo parla di digitale", () => {
    const agricolo = bando({ titolo: "Bando frutticoltura", cose: "Acquisto di attrezzature agricole", cosa: "", finalita: ["Innovazione e ricerca"] });
    expect(passa(agricolo, profilo({ obiettivi: ["servizi"] }))).toBe(false);
    expect(passa(agricolo, profilo({ obiettivi: ["digitale"] }))).toBe(false);
    const ricercaDigitale = bando({ titolo: "Ricerca su intelligenza artificiale", cose: "", finalita: ["Innovazione e ricerca"] });
    expect(passa(ricercaDigitale, profilo({ obiettivi: ["digitale"] }))).toBe(true);
    expect(passa(bando({ finalita: ["Digitalizzazione"] }), profilo({ obiettivi: ["digitale"] }))).toBe(true);
    const generico = bando({
      titolo: "Agevolazione credito bancario a favore delle imprese",
      cose: `L'intervento è destinato ad imprese che stipulano un finanziamento con garanzia del confidi. ${"Investimenti materiali. ".repeat(12)} Spese ammesse anche digitali.`,
      finalita: ["Digitalizzazione", "Start up", "Transizione ecologica", "Sostegno liquidità", "Innovazione e ricerca"],
    });
    expect(passa(generico, profilo({ obiettivi: ["digitale"] }))).toBe(false);
    expect(passa(generico, profilo({ obiettivi: ["servizi"] }))).toBe(false);
    expect(passa(bando({ titolo: "Voucher software", cose: "" }), profilo({ obiettivi: ["servizi"] }))).toBe(true);
  });

  it("gli incentivi alle assunzioni escono, salvo si scelga Assunzioni", () => {
    const assunzioni = bando({
      titolo: "Incentivi all'assunzione di disoccupati",
      finalita: ["Formazione (lavoro, occupazione, riqualificazione professionale dei lavoratori)"],
      costi: ["Costo del personale"],
    });
    expect(passa(assunzioni, profilo({ obiettivi: ["formazione"] }))).toBe(false);
    expect(passa(assunzioni, profilo({ obiettivi: ["personale"] }))).toBe(true);
    expect(passa(assunzioni, profilo({}))).toBe(true);
    const corsi = bando({ titolo: "Voucher formazione", finalita: ["Formazione"], costi: ["Formazione Professionale"] });
    expect(passa(corsi, profilo({ obiettivi: ["formazione"] }))).toBe(true);
    const fiere = bando({ titolo: "Finanziamento agevolato per la partecipazione a fiere", cose: "", finalita: ["Internazionalizzazione"], costi: ["Formazione Professionale"] });
    expect(passa(fiere, profilo({ obiettivi: ["formazione"] }))).toBe(false);
  });

  it('la preposizione "ai" non vale come AI', () => {
    const lavoro = bando({ titolo: "Incentivi ai datori di lavoro", cose: "Contributi ai privati", finalita: ["Digitalizzazione"] });
    expect(passa(lavoro, profilo({ obiettivi: ["digitale"] }))).toBe(false);
    const ia = bando({ titolo: "Bando AI per le PMI", cose: "", finalita: ["Innovazione e ricerca"] });
    expect(passa(ia, profilo({ obiettivi: ["digitale"] }))).toBe(true);
  });

  it("l'etichetta Digitalizzazione da sola non basta", () => {
    const teatri = bando({ titolo: "Ecoefficienza nelle sale teatrali e nei cinema", cose: "Riduzione dei consumi energetici", finalita: ["Digitalizzazione"] });
    expect(passa(teatri, profilo({ obiettivi: ["digitale"] }))).toBe(false);
  });

  it("un bando di un comune segnato come nazionale vale solo per il territorio che nomina", () => {
    const cividale = bando({
      ente: "COMUNE DI CIVIDALE DEL FRIULI",
      titolo: "Comune di Cividale del Friuli - Bando per la digitalizzazione dei processi produttivi",
      nazionale: true,
      regioni: ["Emilia-Romagna", "Veneto"],
    });
    expect(passa(cividale, profilo({ regione: "Emilia-Romagna" }))).toBe(false);
    const modena = bando({ ente: "Comune di Formigine", titolo: "Contributi alle imprese della provincia di Modena", nazionale: true });
    expect(passa(modena, profilo({ regione: "Emilia-Romagna" }))).toBe(true);
    expect(passa(bando({ ente: "Ministero delle Imprese", nazionale: true }), profilo({ regione: "Emilia-Romagna" }))).toBe(true);
  });

  it("il professionista non vede i bandi solo per imprese", () => {
    expect(passa(bando({}), profilo({ soggetto: "professionista" }))).toBe(false);
    expect(passa(bando({ soggetti: ["Impresa", "Professionista"] }), profilo({ soggetto: "professionista" }))).toBe(true);
  });

  it("solo fondo perduto toglie prestiti e garanzie", () => {
    expect(passa(bando({ forme: ["Prestito/Anticipo rimborsabile"] }), profilo({ soloFondoPerduto: true }))).toBe(false);
  });

  it("la ricerca ignora maiuscole e accenti", () => {
    expect(passa(bando({ titolo: "Città più digitali" }), profilo({ cerca: "citta PIU" }))).toBe(true);
    expect(passa(bando({}), profilo({ cerca: "turismo" }))).toBe(false);
  });

  it("salta i filtri indicati, per contare le voci della barra", () => {
    expect(passa(bando({}), profilo({ regione: "Lombardia" }), ["regione"])).toBe(true);
  });
});

describe("ordina e scadenze", () => {
  it("pertinenza: prima la propria regione, poi i nazionali", () => {
    const nazionale = bando({ id: "n", nazionale: true, regioni: [], chiusura: "2026-12-01" });
    const veneto = bando({ id: "v", chiusura: "2027-01-01" });
    expect(ordina([nazionale, veneto], profilo({ regione: "Veneto" }), "pertinenza").map((b) => b.id)).toEqual(["v", "n"]);
  });

  it("scadenza: gli sportelli senza data vanno in fondo", () => {
    const sportello = bando({ id: "s", chiusura: null });
    const presto = bando({ id: "p", chiusura: "2026-11-30" });
    expect(ordina([sportello, presto], profiloVuoto, "scadenza").map((b) => b.id)).toEqual(["p", "s"]);
  });

  it("conta i giorni alla scadenza", () => {
    expect(giorniAllaScadenza(bando({ chiusura: "2026-12-03" }), "2026-11-23")).toBe(10);
    expect(giorniAllaScadenza(bando({ chiusura: null }), "2026-11-23")).toBeNull();
  });
});

describe("formato", () => {
  it("raggruppa le migliaia anche sotto 10.000", () => {
    expect(numero(6095)).toBe("6.095");
    expect(importo(5000)).toBe("€ 5.000");
  });

  it("scrive i milioni in breve", () => {
    expect(importo(1_500_000)).toBe("€ 1,5 mln");
    expect(importo(34_200_000)).toBe("€ 34 mln");
    expect(importo(null)).toBe("—");
  });
});
