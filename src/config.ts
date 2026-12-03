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
