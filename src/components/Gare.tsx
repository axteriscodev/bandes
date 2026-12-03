import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Download, LoaderCircle } from "lucide-react";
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

export function Gare({ oggi, regioni }: Props) {
  const ricerche = CONFIG.gare.ricerche;
  const [giorni, setGiorni] = useState(14);
  const [risposta, setRisposta] = useState<RispostaGare | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [natura, setNatura] = useState<string | null>(CONFIG.gare.natura);
  const [regione, setRegione] = useState<string | null>(CONFIG.gare.regione);
  const [scelte, setScelte] = useState<string[]>(ricerche.map((r) => r.etichetta));
  const [cerca, setCerca] = useState("");
  const [valoreMin, setValoreMin] = useState(0);
  const [soloAperte, setSoloAperte] = useState(true);
  const [mostrate, setMostrate] = useState(PAGINA);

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
      natura,
      regione,
      parole: ricerche.filter((r) => scelte.includes(r.etichetta)).map((r) => r.espressione),
      cerca,
      valoreMin: valoreMin || null,
      soloAperte,
    }),
    [natura, regione, scelte, cerca, valoreMin, soloAperte, ricerche],
  );

  const ordinate = useMemo(() => {
    if (!risposta) return [];
    const parole = compilaParole(filtro.parole);
    return ordinaGare(risposta.gare.filter((g) => passaGara(g, filtro, oggi, parole)));
  }, [risposta, filtro, oggi]);

  const scambia = (etichetta: string) => {
    setScelte((s) => (s.includes(etichetta) ? s.filter((x) => x !== etichetta) : [...s, etichetta]));
    setMostrate(PAGINA);
  };
  const cambia = <T,>(imposta: (v: T) => void) => (v: T) => {
    imposta(v);
    setMostrate(PAGINA);
  };

  return (
    <div className="pagina">
      <h1 className="titolo-pagina">
        {risposta ? numero(ordinate.length) : "Gare"} <span className="muto">gare per i tuoi servizi</span>
      </h1>
      <p className="sottotitolo secondario">
        Bandi e avvisi di indizione dalla Piattaforma di Pubblicità a Valore Legale di ANAC. Scegli i servizi che
        offri: la lista si stringe sulle gare che li riguardano. Controlla sempre i requisiti sul bando ufficiale.
      </p>

      <section className="scheda gare-filtri" aria-label="Filtri delle gare">
        <div className="campo">
          <span className="campo-etichetta">Cosa offri</span>
          <div className="chips">
            {ricerche.map((r) => (
              <button
                key={r.etichetta}
                className={scelte.includes(r.etichetta) ? "chip attivo" : "chip"}
                aria-pressed={scelte.includes(r.etichetta)}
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
              value={cerca}
              placeholder="Es. comune, CIG, parola"
              onChange={(e) => cambia(setCerca)(e.target.value)}
            />
          </label>
          <label className="campo">
            <span className="campo-etichetta">Regione</span>
            <select value={regione ?? ""} onChange={(e) => cambia(setRegione)(e.target.value || null)}>
              <option value="">Tutta Italia</option>
              {regioni.map((r) => (
                <option key={r} value={r}>
                  {regioneBreve(r)}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span className="campo-etichetta">Natura</span>
            <select value={natura ?? ""} onChange={(e) => cambia(setNatura)(e.target.value || null)}>
              <option value="">Tutte</option>
              {NATURE.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span className="campo-etichetta">Importo</span>
            <select value={valoreMin} onChange={(e) => cambia(setValoreMin)(Number(e.target.value))}>
              {VALORI_MINIMI.map((v) => (
                <option key={v.valore} value={v.valore}>
                  {v.testo}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="gare-piede">
          <div className="segmenti piccoli" role="group" aria-label="Pubblicate negli ultimi">
            {GIORNI.map((g) => (
              <button
                key={g}
                className={giorni === g ? "segmento attivo" : "segmento"}
                aria-pressed={giorni === g}
                onClick={() => {
                  setGiorni(g);
                  setMostrate(PAGINA);
                }}
              >
                Ultimi {g} giorni
              </button>
            ))}
          </div>
          <button
            className={soloAperte ? "interruttore acceso" : "interruttore"}
            role="switch"
            aria-checked={soloAperte}
            onClick={() => cambia(setSoloAperte)(!soloAperte)}
          >
            <span className="voce-testo">Solo non scadute</span>
            <span className="levetta" aria-hidden />
          </button>
        </div>
      </section>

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
