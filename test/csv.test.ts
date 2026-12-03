import { describe, expect, it } from "vitest";
import { bandiInCsv } from "../src/lib/csv";
import type { Bando, Valutazione } from "../src/lib/tipi";

const base: Bando = {
  id: "1",
  titolo: 'Voucher "digitale"; 2026',
  ente: "=SOMMA(1;1)",
  cose: "",
  chi: "",
  cosa: "",
  apertura: "2026-10-01",
  chiusura: "2026-12-15",
  notaScadenza: "",
  regioni: ["Veneto"],
  nazionale: false,
  ambito: [],
  dimensioni: [],
  soggetti: [],
  settori: [],
  finalita: [],
  costi: [],
  forme: ["Contributo/Fondo perduto"],
  ateco: "",
  agevolazioneMax: 10000,
  spesaMax: null,
  dotazione: null,
  link: "https://esempio.it/bando",
  linkDomanda: null,
  scheda: "",
};

describe("bandiInCsv", () => {
  it("inizia con il BOM e ha una riga per bando più l'intestazione", () => {
    const csv = bandiInCsv([base], {}, "2026-12-03");
    expect(csv.startsWith("﻿\"Bando\"")).toBe(true);
    expect(csv.trim().split("\r\n")).toHaveLength(2);
  });

  it("raddoppia le virgolette e neutralizza le formule", () => {
    const riga = bandiInCsv([base], {}, "2026-12-03").trim().split("\r\n")[1];
    expect(riga).toContain('"Voucher ""digitale""; 2026"');
    expect(riga).toContain("\"'=SOMMA(1;1)\"");
  });

  it("aggiunge esito e regole sul fornitore quando c'è la valutazione", () => {
    const v: Valutazione = { id: "1", esito: "forse", perche: "Serve un albo", verifica: "Requisiti", fornitore: "Solo accreditati" };
    const riga = bandiInCsv([base], { "1": v }, "2026-12-03").trim().split("\r\n")[1];
    expect(riga).toContain('"Da verificare"');
    expect(riga).toContain('"Solo accreditati"');
  });
});
