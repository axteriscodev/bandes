import { giorniAllaScadenza } from "./filtri";
import type { Gara } from "./gare";
import type { Bando, Valutazione } from "./tipi";

const ESITI = { si: "Fa per te", forse: "Da verificare", no: "Non fa per te" } as const;

/** Un campo CSV tra virgolette; le formule di Excel (=, +, -, @) vengono rese testo. */
function campo(v: string | number | null | undefined): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/**
 * Bandi in CSV per Excel italiano: separatore punto e virgola, BOM UTF-8 per gli accenti.
 * Con le valutazioni dell'AI aggiunge esito, motivo e note sul fornitore.
 */
export function bandiInCsv(bandi: Bando[], valutazioni: Record<string, Valutazione>, oggi: string): string {
  const intestazione = [
    "Bando",
    "Ente",
    "Dove",
    "Contributo fino a (euro)",
    "Apertura",
    "Chiusura",
    "Giorni alla scadenza",
    "Fondo perduto",
    "Link",
    "Esito AI",
    "Perche",
    "Da verificare",
    "Regole sul fornitore",
  ];
  const righe = bandi.map((b) => {
    const v = valutazioni[b.id];
    const giorni = giorniAllaScadenza(b, oggi);
    return [
      b.titolo,
      b.ente,
      b.nazionale || b.regioni.length === 0 ? "Tutta Italia" : b.regioni.join(", "),
      b.agevolazioneMax,
      b.apertura,
      b.chiusura ?? "A sportello",
      giorni,
      b.forme.includes("Contributo/Fondo perduto") ? "Si" : "No",
      b.link ?? b.linkDomanda,
      v ? ESITI[v.esito] : "",
      v?.perche,
      v?.verifica,
      v?.fornitore,
    ]
      .map(campo)
      .join(";");
  });
  return `﻿${[intestazione.map(campo).join(";"), ...righe].join("\r\n")}\r\n`;
}

/** Scarica il file dal browser. */
export function scaricaCsv(contenuto: string, nome: string) {
  const url = URL.createObjectURL(new Blob([contenuto], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

/** Le gare in CSV per Excel italiano, come bandiInCsv. */
export function gareInCsv(gare: Gara[]): string {
  const intestazione = [
    "Gara",
    "Ente",
    "Luogo",
    "Regione",
    "Natura",
    "CPV",
    "Importo stimato (euro)",
    "Procedura",
    "Pubblicazione",
    "Scadenza",
    "CIG",
    "Avviso ANAC",
    "Documenti di gara",
  ];
  const righe = gare.map((g) =>
    [
      g.titolo,
      g.ente,
      g.luoghi.join(", "),
      g.regioni.join(", "),
      g.nature.join(", "),
      g.cpv.join(", "),
      g.valore,
      g.procedura,
      g.pubblicazione,
      g.scadenza ?? "",
      g.cig.join(", "),
      g.linkAvviso,
      g.linkDocumenti,
    ]
      .map(campo)
      .join(";"),
  );
  return `\uFEFF${[intestazione.map(campo).join(";"), ...righe].join("\r\n")}\r\n`;
}
