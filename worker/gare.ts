// Gare d'appalto dalla Piattaforma di Pubblicità a Valore Legale di ANAC (dati pubblici, senza accesso).
// Stessa richiesta che fa il sito: bandi e avvisi di indizione, pubblicati in un intervallo di date.

import { PORTALE_ANAC, leggiAvviso, type Gara, type RispostaGare } from "../src/lib/gare";

export const GIORNI_MIN = 1;
export const GIORNI_MAX = 30;
const PER_PAGINA = 500;
const MAX_PAGINE = 12;

/** gg/mm/aaaa, il formato che vuole ANAC. */
export function dataAnac(d: Date): string {
  const due = (n: number) => String(n).padStart(2, "0");
  return `${due(d.getUTCDate())}/${due(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

export function giorniValidi(v: string | null): number {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) ? Math.min(GIORNI_MAX, Math.max(GIORNI_MIN, n)) : 14;
}

interface PaginaAnac {
  content?: unknown[];
  totalPages?: number;
}

export async function scaricaGare(giorni: number, oggi = new Date(), prendi: typeof fetch = fetch): Promise<RispostaGare> {
  const fine = dataAnac(oggi);
  const inizio = dataAnac(new Date(oggi.getTime() - (giorni - 1) * 86_400_000));
  const viste = new Set<string>();
  const gare: Gara[] = [];
  let pagine = 1;
  for (let pagina = 0; pagina < pagine && pagina < MAX_PAGINE; pagina++) {
    const url =
      `${PORTALE_ANAC}/api/v0/avvisi?dataPubblicazioneStart=${encodeURIComponent(inizio)}` +
      `&dataPubblicazioneEnd=${encodeURIComponent(fine)}&page=${pagina}&size=${PER_PAGINA}&codiceScheda=2,4`;
    const risposta = await prendi(url, {
      headers: { accept: "application/json", "user-agent": "Bandes (gare, uso interno)" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!risposta.ok) throw new Error(`ANAC: HTTP ${risposta.status}`);
    const dati = (await risposta.json()) as PaginaAnac;
    pagine = typeof dati.totalPages === "number" ? dati.totalPages : 1;
    for (const avviso of Array.isArray(dati.content) ? dati.content : []) {
      const gara = leggiAvviso(avviso);
      if (gara && !viste.has(gara.id)) {
        viste.add(gara.id);
        gare.push(gara);
      }
    }
  }
  return { aggiornato: oggi.toISOString(), giorni, gare };
}
