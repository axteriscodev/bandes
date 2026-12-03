import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowUpRight, ChevronDown, Download, LoaderCircle, Search } from "lucide-react";
import { CONFIG } from "../config";
import { gareInCsv, scaricaCsv } from "../lib/csv";
import { compilaParole, ordinaGare, passaGara, type FiltroGare, type Gara, type RispostaGare } from "../lib/gare";
import { data, importo, numero, regioneBreve } from "../lib/formato";
import { Timbro } from "./Timbro";

const PAGINA = 40;
const GIORNI = [7, 14, 30];
const NATURE = ["Servizi", "Forniture", "Lavori"];
const VALORI_MINIMI = [
  { valore: 0, testo: "Qualsiasi importo" },
  { valore: 5_000, testo: "Da 5.000 euro" },
  { valore: 40_000, testo: "Da 40.000 euro" },
  { valore: 140_000, testo: "Da 140.000 euro" },
];

interface Props {
  oggi: string;
  regioni: string[];
}

function giorniAlla(scadenza: string | null, oggi: string): number | null {
  if (!scadenza) return null;
  return Math.round((Date.parse(scadenza) - Date.parse(oggi)) / 86_400_000);
}

function dove(g: Gara) {
  if (g.regioni.length === 1) return regioneBreve(g.regioni[0]);
  if (g.regioni.length > 1) return `${g.regioni.length} regioni`;
  return g.luoghi[0] ?? "Non indicato";
}

/** Quello che si sceglie nei campi: la lista cambia solo quando si preme Cerca. */
interface Scelte {
  giorni: number;
  natura: string | null;
  regione: string | null;
  senzaLuogo: boolean;
  servizi: string[];
  cerca: string;
  valoreMin: number;
  soloAperte: boolean;
}

export function Gare({ oggi, regioni }: Props) {
  const ricerche = CONFIG.gare.ricerche;
  const iniziali: Scelte = {
    giorni: 14,
    natura: CONFIG.gare.natura,
    regione: CONFIG.gare.regione,
    senzaLuogo: false,
    servizi: ricerche.map((r) => r.etichetta),
    cerca: "",
    valoreMin: 0,
    soloAperte: true,
  };
  const [bozza, setBozza] = useState<Scelte>(iniziali);
  const [applicate, setApplicate] = useState<Scelte>(iniziali);
  const [risposta, setRisposta] = useState<RispostaGare | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [mostrate, setMostrate] = useState(PAGINA);
  const giorni = applicate.giorni;
  const daApplicare = JSON.stringify(bozza) !== JSON.stringify(applicate);
  const cambia = (parte: Partial<Scelte>) => setBozza((b) => ({ ...b, ...parte }));
  const avviaRicerca = (e?: FormEvent) => {
    e?.preventDefault();
    setApplicate(bozza);
    setMostrate(PAGINA);
  };
  useEffect(() => {
    let attivo = true;
    setRisposta(null);
    setErrore(null);
    fetch(`/api/gare?giorni=${giorni}`)
      .then(async (r) => {
        const dati = await r.json();
        if (!r.ok) throw new Error(dati.errore ?? "errore");
        return dati as RispostaGare;
      })
      .then((d) => attivo && setRisposta(d))
      .catch((e: Error) =>
        attivo &&
        setErrore(
          e.message === "troppe-richieste"
            ? "Troppe richieste in poco tempo. Riprova tra un minuto"
            : "Non riesco a leggere le gare da ANAC. Riprova tra poco",
        ),
      );
    return () => {
      attivo = false;
    };
  }, [giorni]);

  const filtro: FiltroGare = useMemo(
    () => ({
      natura: applicate.natura,
      regione: applicate.regione,
      senzaLuogo: applicate.senzaLuogo,
      parole: ricerche.filter((r) => applicate.servizi.includes(r.etichetta)).map((r) => r.espressione),
      cerca: applicate.cerca,
      valoreMin: applicate.valoreMin || null,
      soloAperte: applicate.soloAperte,
    }),
    [applicate, ricerche],
  );

  const ordinate = useMemo(() => {
    if (!risposta) return [];
    const parole = compilaParole(filtro.parole);
    return ordinaGare(risposta.gare.filter((g) => passaGara(g, filtro, oggi, parole)), filtro.regione);
  }, [risposta, filtro, oggi]);

  const scambia = (etichetta: string) =>
    cambia({
      servizi: bozza.servizi.includes(etichetta)
        ? bozza.servizi.filter((x) => x !== etichetta)
        : [...bozza.servizi, etichetta],
    });

  return (
    <div className="pagina">
      <h1 className="titolo-pagina">
        {risposta ? numero(ordinate.length) : "Gare"} <span className="muto">gare per i tuoi servizi</span>
      </h1>
      <p className="sottotitolo secondario">
        Bandi e avvisi di indizione dalla Piattaforma di Pubblicità a Valore Legale di ANAC. Scegli i servizi che
        offri: la lista si stringe sulle gare che li riguardano. Controlla sempre i requisiti sul bando ufficiale.
      </p>

      <form className="scheda gare-filtri" aria-label="Filtri delle gare" onSubmit={avviaRicerca}>
        <div className="campo">
          <span className="campo-etichetta">Cosa offri</span>
          <div className="chips">
            {ricerche.map((r) => (
              <button
                key={r.etichetta}
                type="button"
                className={bozza.servizi.includes(r.etichetta) ? "chip attivo" : "chip"}
                aria-pressed={bozza.servizi.includes(r.etichetta)}
                onClick={() => scambia(r.etichetta)}
              >
                {r.etichetta}
              </button>
            ))}
          </div>
        </div>

        <div className="gare-campi">
          <label className="campo">
            <span className="campo-etichetta">Cerca nel testo</span>
            <input
              className="testo"
              type="search"
              value={bozza.cerca}
              placeholder="Es. comune, CIG, parola"
              onChange={(e) => cambia({ cerca: e.target.value })}
            />
          </label>
          <label className="campo">
            <span className="campo-etichetta">Regione</span>
            <span className="scelta">
            <select value={bozza.regione ?? ""} onChange={(e) => cambia({ regione: e.target.value || null })}>
              <option value="">Tutta Italia</option>
              {regioni.map((r) => (
                <option key={r} value={r}>
                  {regioneBreve(r)}
                </option>
              ))}
            </select>
            <ChevronDown size={16} strokeWidth={1.5} aria-hidden />
          </span>
          </label>
          <label className="campo">
            <span className="campo-etichetta">Natura</span>
            <span className="scelta">
            <select value={bozza.natura ?? ""} onChange={(e) => cambia({ natura: e.target.value || null })}>
              <option value="">Tutte</option>
              {NATURE.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <ChevronDown size={16} strokeWidth={1.5} aria-hidden />
          </span>
          </label>
          <label className="campo">
            <span className="campo-etichetta">Importo</span>
            <span className="scelta">
            <select value={bozza.valoreMin} onChange={(e) => cambia({ valoreMin: Number(e.target.value) })}>
              {VALORI_MINIMI.map((v) => (
                <option key={v.valore} value={v.valore}>
                  {v.testo}
                </option>
              ))}
            </select>
            <ChevronDown size={16} strokeWidth={1.5} aria-hidden />
          </span>
          </label>
        </div>

        <div className="gare-piede">
          <div className="segmenti piccoli" role="group" aria-label="Pubblicate negli ultimi">
            {GIORNI.map((g) => (
              <button
                key={g}
                type="button"
                className={bozza.giorni === g ? "segmento attivo" : "segmento"}
                aria-pressed={bozza.giorni === g}
                onClick={() => cambia({ giorni: g })}
              >
                Ultimi {g} giorni
              </button>
            ))}
          </div>
          <button
            type="button"
            className={bozza.soloAperte ? "interruttore acceso" : "interruttore"}
            role="switch"
            aria-checked={bozza.soloAperte}
            onClick={() => cambia({ soloAperte: !bozza.soloAperte })}
          >
            <span className="voce-testo">Solo non scadute</span>
            <span className="levetta" aria-hidden />
          </button>
          <button
            type="button"
            className={bozza.senzaLuogo ? "interruttore acceso" : "interruttore"}
            role="switch"
            aria-checked={bozza.senzaLuogo}
            disabled={!bozza.regione}
            onClick={() => cambia({ senzaLuogo: !bozza.senzaLuogo })}
          >
            <span className="voce-testo">Includi luoghi non riconosciuti</span>
            <span className="levetta" aria-hidden />
          </button>
        </div>

        <div className="gare-azione">
          <span className="muto piccolo">{daApplicare ? "Hai cambiato i filtri: premi Cerca per aggiornare la lista" : ""}</span>
          <button type="submit" className="bottone primario" disabled={!risposta && !errore}>
            <Search size={16} strokeWidth={1.5} aria-hidden />
            Cerca
          </button>
        </div>
      </form>

      <section className="scheda lista" aria-labelledby="titolo-gare">
        <header className="lista-testa">
          <h2 id="titolo-gare">
            Gare <span className="muto mono">{risposta ? numero(ordinate.length) : "…"}</span>
            {risposta && <span className="muto mono piccolo"> su {numero(risposta.gare.length)} pubblicate</span>}
          </h2>
          <button
            className="bottone secondario"
            disabled={ordinate.length === 0}
            onClick={() => scaricaCsv(gareInCsv(ordinate), `gare-${oggi}.csv`)}
          >
            <Download size={16} strokeWidth={1.5} aria-hidden />
            Esporta CSV
          </button>
        </header>

        {!risposta && !errore && (
          <p className="vuoto">
            <LoaderCircle className="gira" size={16} strokeWidth={1.5} aria-hidden /> Leggo le gare da ANAC
          </p>
        )}
        {errore && <p className="vuoto errore">{errore}</p>}

        {risposta && (
          <div className="tabella">
            <div className="riga intestazione" aria-hidden>
              <span>Gara</span>
              <span>Dove</span>
              <span className="destra">Importo stimato</span>
              <span className="destra">Scadenza</span>
            </div>
            {ordinate.length === 0 && <p className="vuoto">Nessuna gara con questi filtri. Prova a toglierne uno.</p>}
            {ordinate.slice(0, mostrate).map((g) => {
              const giorniMancanti = giorniAlla(g.scadenza, oggi);
              return (
                <a key={g.id} className="riga bando" href={g.linkAvviso} target="_blank" rel="noreferrer">
                  <span className="bando-titolo">
                    <span className="titolo">{g.titolo}</span>
                    <span className="ente">
                      {g.ente}
                      {g.procedura ? ` · ${g.procedura}` : ""}
                    </span>
                  </span>
                  <span className="secondario">{dove(g)}</span>
                  <span className="destra mono">{importo(g.valore)}</span>
                  <span className="destra mono">
                    {g.scadenza ? (
                      <span className="scadenza">
                        <span>{data(g.scadenza)}</span>
                        {giorniMancanti !== null && giorniMancanti >= 0 && giorniMancanti <= 7 && (
                          <Timbro tono="neutro">
                            {giorniMancanti === 0 ? "oggi" : giorniMancanti === 1 ? "domani" : `${giorniMancanti} gg`}
                          </Timbro>
                        )}
                      </span>
                    ) : (
                      <span className="muto">Non indicata</span>
                    )}
                  </span>
                  <ArrowUpRight className="freccia" size={16} strokeWidth={1.5} aria-hidden />
                </a>
              );
            })}
          </div>
        )}
        {risposta && mostrate < ordinate.length && (
          <button className="bottone secondario altri" onClick={() => setMostrate((m) => m + PAGINA)}>
            Mostra altre {numero(Math.min(PAGINA, ordinate.length - mostrate))}
          </button>
        )}
      </section>
    </div>
  );
}
