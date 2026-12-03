import type { Impresa } from "./lib/tipi";

// Chi pubblica l'app cambia solo questo file.
export const CONFIG = {
  nome: "Bandes",
  codice: "https://github.com/Martes-AI/bandes",
  autore: { nome: "Martes AI", url: "https://martes-ai.com" },
  /**
   * Invito mostrato sui bandi che pagano digitale, AI, software o formazione.
   * Mettilo a null per toglierlo.
   */
  invito: {
    testo: "Questo bando può pagare un progetto di AI o la formazione del tuo team. Axterisco può esserne il fornitore",
    azione: "Parliamone",
    url: "https://www.axterisco.it",
  } as { testo: string; azione: string; url: string } | null,
  /**
   * Voci di "Cosa vuoi finanziare" (chiavi di OBIETTIVI in src/lib/filtri.ts) che il fornitore
   * suggerito sa eseguire. Il pulsante "Cerca bandi per il fornitore" le seleziona senza cliente.
   */
  serviziFornitore: ["digitale", "servizi", "formazione"],
  /**
   * Gare d'appalto dalla pagina "Gare e affidamenti". Ogni ricerca è un'espressione regolare
   * applicata a titolo e CPV, in minuscolo e senza accenti; una gara passa se ne soddisfa almeno una.
   */
  gare: {
    natura: "Servizi" as string | null,
    regione: null as string | null,
    ricerche: [
      { etichetta: "Software e app", espressione: "software|applicativ|applicazion|\\bapp\\b|gestionale" },
      { etichetta: "Siti web e portali", espressione: "sito web|siti web|portale|portali|\\bweb\\b" },
      { etichetta: "Servizi informatici", espressione: "informatic|\\bict\\b|digitale|digitalizzazion" },
      { etichetta: "E-commerce", espressione: "e-commerce|ecommerce|commercio elettronico" },
      { etichetta: "AI e dati", espressione: "intelligenza artificiale|\\bai\\b|machine learning|chatbot|big data" },
      { etichetta: "Cloud e server", espressione: "cloud|\\bserver\\b|hosting|housing|sistemistic" },
      { etichetta: "Comunicazione digitale", espressione: "social media|\\bseo\\b|comunicazione digitale|marketing" },
    ],
  },
  /**
   * Il fornitore già impostato nella valutazione con l'AI, che l'utente può cambiare.
   * Mettilo a null per partire senza fornitore.
   */
  fornitoreSuggerito: {
    impresa: {
      piva: "03152720409",
      nome: "Axterisco",
      comune: "Forlì",
      provincia: "FC",
      regione: "Emilia-Romagna",
      sito: "https://www.axterisco.it",
    },
    cosa: "Sviluppo web e software, marketing digitale, e-commerce, amministrazione server e consulenza sull'AI",
  } as { impresa: Impresa; cosa: string } | null,
};
