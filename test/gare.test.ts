import { describe, expect, it } from "vitest";
import { gareInCsv } from "../src/lib/csv";
import { compilaParole, decodificaEntita, leggiAvviso, ordinaGare, passaGara, regioneDelLuogo, filtroGareVuoto } from "../src/lib/gare";
import { dataAnac, giorniValidi, scaricaGare } from "../worker/gare";

// Avviso con la stessa forma di quelli restituiti da pubblicitalegale.anticorruzione.it
const avviso = {
  idAvviso: "fb16e357-c4be-4ac2-ab0e-b55ed1723fe1",
  codiceScheda: "P1_16",
  tipologia: "BANDI",
  dataScadenza: "2026-12-20T12:00:00.000+00:00",
  dataPubblicazione: "2026-12-03T09:00:00.000+00:00",
  templates: [
    {
      template: {
        metadata: {
          link_eform_ted: "https://ted.europa.eu/udl?uri=TED:NOTICE:840167-2026:TEXT:IT",
          titolo: "Sviluppo del nuovo portale web dell'ente",
          descrizione: "Sviluppo portale",
        },
        sections: [
          { name: "SEZ. A", fields: { soggetti_sa: [{ denominazione_amministrazione: "COMUNE DI FORLÌ" }] } },
          {
            name: "SEZ. B",
            fields: { tipo_procedura_aggiudicazione: "Aperta", documenti_di_gara_link: "https://appalti.esempio.it/gara/1" },
          },
          {
            name: "SEZ. C",
            items: [
              {
                tipo_oggetto: "lotto",
                cig: "BD913AC369",
                natura_principale: "Servizi",
                cpv: "Servizi di sviluppo di software",
                valore_complessivo_stimato: 120000,
                luogo_nuts: "Forlì-Cesena",
                termine_ricezione: "2026-12-18+01:00",
              },
              { cig: "BD913AC370", natura_principale: "Servizi", valore_complessivo_stimato: 80000, luogo_nuts: "Rimini" },
            ],
          },
        ],
      },
    },
  ],
};

/** Lo stesso avviso, con un solo luogo. */
function conLuogo(luogo: string) {
  const a = structuredClone(avviso);
  const item = a.templates[0].template.sections[2].items![0] as Record<string, unknown>;
  delete item.luogo_nuts;
  item.luogo_istat = luogo;
  a.templates[0].template.sections[2].items!.length = 1;
  return a;
}

describe("regioneDelLuogo", () => {
  it("riconosce tutti i luoghi che ANAC ha usato nell'ultimo mese, province e regioni", () => {
    const luoghi = [
      "Abruzzo", "Agrigento", "Alessandria", "Ancona", "Arezzo", "Ascoli Piceno", "Asti", "Avellino", "Bari",
      "Barletta-Andria-Trani", "Belluno", "Benevento", "Bergamo", "Biella", "Bologna", "Bolzano/Bozen", "Brescia",
      "Brindisi", "Cagliari", "Calabria", "Caltanissetta", "Campania", "Campobasso", "Caserta", "Catania", "Catanzaro",
      "Chieti", "Como", "Cosenza", "Cremona", "Crotone", "Cuneo", "Enna", "Fermo", "Ferrara", "Firenze", "Foggia",
      "Forlì-Cesena", "Frosinone", "Genova", "Gorizia", "Grosseto", "Imperia", "Isernia", "L'Aquila", "La Spezia",
      "Latina", "Lecce", "Lecco", "Livorno", "Lodi", "Lombardia", "Lucca", "Macerata", "Mantova", "Marche",
      "Massa-Carrara", "Matera", "Messina", "Milano", "Modena", "Monza e della Brianza", "Napoli", "Novara", "Nuoro",
      "Oristano", "Padova", "Palermo", "Parma", "Pavia", "Perugia", "Pesaro e Urbino", "Pescara", "Piacenza", "Pisa",
      "Pistoia", "Pordenone", "Potenza", "Prato", "Puglia", "Ragusa", "Ravenna", "Reggio Calabria",
      "Reggio nell'Emilia", "Rieti", "Rimini", "Roma", "Rovigo", "Salerno", "Sardegna", "Sassari", "Savona", "Sicilia",
      "Siena", "Siracusa", "Sondrio", "Sud Sardegna", "Taranto", "Teramo", "Terni", "Torino", "Toscana", "Trapani",
      "Trento", "Treviso", "Trieste", "Udine", "Valle d'Aosta/Vallée d'Aoste", "Varese", "Venezia",
      "Verbano-Cusio-Ossola", "Vercelli", "Verona", "Vibo Valentia", "Vicenza", "Viterbo",
    ];
    expect(luoghi.filter((l) => !regioneDelLuogo(l))).toEqual([]);
    expect(regioneDelLuogo("Forlì-Cesena")).toBe("Emilia-Romagna");
    expect(regioneDelLuogo("Bolzano/Bozen")).toBe("Trentino-Alto Adige/Südtirol");
  });

  it("lascia vuoti i luoghi generici", () => {
    for (const l of ["ITALIA", "Nord", "Extra-Regio NUTS 3"]) expect(regioneDelLuogo(l)).toBeNull();
  });
});

describe("leggiAvviso", () => {
  it("legge titolo, ente, importo massimo, luoghi, regioni e scadenza", () => {
    const g = leggiAvviso(avviso)!;
    expect(g.titolo).toBe("Sviluppo del nuovo portale web dell'ente");
    expect(g.ente).toBe("COMUNE DI FORLÌ");
    expect(g.valore).toBe(120000);
    expect(g.luoghi).toEqual(["Forlì-Cesena", "Rimini"]);
    expect(g.regioni).toEqual(["Emilia-Romagna"]);
    expect(g.cig).toEqual(["BD913AC369", "BD913AC370"]);
    expect(g.scadenza).toBe("2026-12-20");
    expect(g.linkAvviso).toContain("/dettaglio-avviso/fb16e357");
    expect(g.linkDocumenti).toBe("https://appalti.esempio.it/gara/1");
  });

  it("scarta avvisi senza id o senza titolo e link non http", () => {
    expect(leggiAvviso({})).toBeNull();
    expect(leggiAvviso({ idAvviso: "x", templates: [] })).toBeNull();
    const strano = structuredClone(avviso);
    strano.templates[0].template.sections[1].fields.documenti_di_gara_link = "javascript:alert(1)";
    expect(leggiAvviso(strano)?.linkDocumenti).toBeNull();
  });
});

describe("passaGara", () => {
  const g = leggiAvviso(avviso)!;
  const parole = ["portale|\\bweb\\b"];

  it("filtra per parole, regione, natura, importo e scadenza", () => {
    const f = { ...filtroGareVuoto, parole };
    expect(passaGara(g, f, "2026-12-03")).toBe(true);
    expect(passaGara(g, { ...f, parole: ["cloud"] }, "2026-12-03")).toBe(false);
    expect(passaGara(g, { ...f, regione: "Veneto" }, "2026-12-03")).toBe(false);
    expect(passaGara(g, { ...f, regione: "Emilia-Romagna" }, "2026-12-03")).toBe(true);
    expect(passaGara(g, { ...f, natura: "Lavori" }, "2026-12-03")).toBe(false);
    expect(passaGara(g, { ...f, valoreMin: 200000 }, "2026-12-03")).toBe(false);
    expect(passaGara(g, f, "2026-12-21")).toBe(false);
    expect(passaGara(g, { ...f, soloAperte: false }, "2026-12-21")).toBe(true);
  });

  it("con una regione scelta tiene le gare Italia, esclude i comuni non riconosciuti salvo richiesta", () => {
    const veneto = { ...filtroGareVuoto, regione: "Veneto" };
    const italia = leggiAvviso(conLuogo("ITALIA"))!;
    const elmas = leggiAvviso(conLuogo("ELMAS"))!;
    expect(italia.nazionale).toBe(true);
    expect(elmas.nazionale).toBe(false);
    expect(elmas.regioni).toEqual([]);
    expect(passaGara(italia, veneto, "2026-12-03")).toBe(true);
    expect(passaGara(elmas, veneto, "2026-12-03")).toBe(false);
    expect(passaGara(elmas, { ...veneto, senzaLuogo: true }, "2026-12-03")).toBe(true);
    expect(passaGara(elmas, filtroGareVuoto, "2026-12-03")).toBe(true);
    expect(passaGara(g, { ...veneto, senzaLuogo: true }, "2026-12-03")).toBe(false);
    expect(passaGara(leggiAvviso(conLuogo("Rimini"))!, { ...veneto, senzaLuogo: true }, "2026-12-03")).toBe(false);
    expect(passaGara(g, { ...filtroGareVuoto, cerca: "forli bd913ac369" }, "2026-12-03")).toBe(true);
  });

  it("ignora un'espressione regolare sbagliata invece di rompersi", () => {
    expect(compilaParole(["(", "web"])).toHaveLength(1);
  });

  it("ordina per scadenza, quelle senza scadenza in fondo", () => {
    const a = { ...g, id: "a", scadenza: "2026-12-30" };
    const b = { ...g, id: "b", scadenza: null };
    const c = { ...g, id: "c", scadenza: "2026-12-10" };
    expect(ordinaGare([a, b, c]).map((x) => x.id)).toEqual(["c", "a", "b"]);
    const nazionale = { ...c, id: "n", regioni: [], nazionale: true };
    const veneta = { ...b, regioni: ["Veneto"] };
    expect(ordinaGare([nazionale, veneta], "Veneto").map((x) => x.id)).toEqual([veneta.id, "n"]);
  });
});

describe("scaricaGare", () => {
  it("scrive le date come vuole ANAC, scorre le pagine e toglie i doppioni", async () => {
    const chiamate: string[] = [];
    const prendi = (async (url: string) => {
      chiamate.push(url);
      const pagina = Number(/page=(\d+)/.exec(url)?.[1]);
      return new Response(JSON.stringify({ content: [avviso], totalPages: 2, number: pagina }), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await scaricaGare(7, new Date("2026-12-03T10:00:00Z"), prendi);
    expect(chiamate).toHaveLength(2);
    expect(chiamate[0]).toContain("dataPubblicazioneStart=27%2F11%2F2026");
    expect(chiamate[0]).toContain("dataPubblicazioneEnd=03%2F12%2F2026");
    expect(chiamate[0]).toContain("size=500");
    expect(r.gare).toHaveLength(1);
  });

  it("lancia un errore se ANAC non risponde", async () => {
    const prendi = (async () => new Response("no", { status: 503 })) as unknown as typeof fetch;
    await expect(scaricaGare(7, new Date(), prendi)).rejects.toThrow("HTTP 503");
  });

  it("limita i giorni tra 1 e 30", () => {
    expect(giorniValidi("500")).toBe(30);
    expect(giorniValidi("0")).toBe(1);
    expect(giorniValidi("abc")).toBe(14);
    expect(dataAnac(new Date("2026-01-05T00:00:00Z"))).toBe("05/01/2026");
  });
});

describe("gareInCsv", () => {
  it("scrive una riga per gara con le formule rese testo", () => {
    const g = { ...leggiAvviso(avviso)!, ente: "=CMD()" };
    const righe = gareInCsv([g]).trim().split("\r\n");
    expect(righe).toHaveLength(2);
    expect(righe[1]).toContain("\"'=CMD()\"");
  });
});

describe("decodificaEntita", () => {
  it("riporta a testo normale le entità HTML dei titoli", () => {
    expect(decodificaEntita("SERVIZIO DI VELOCIT&#192; &amp; CONTROLLO")).toBe("SERVIZIO DI VELOCITÀ & CONTROLLO");
    expect(decodificaEntita("citt&agrave; &#x2019;")).toBe("città ’");
    expect(decodificaEntita("&sconosciuta; &#0;")).toBe("&sconosciuta; &#0;");
  });
});
