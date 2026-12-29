# Asia Flight Tracker 2027

Tiene d'occhio il costo totale di tre voli: Italia → Corea o Giappone, il volo tra i due paesi e il rientro.

| Parte | Cartella | Dove gira |
|---|---|---|
| Dashboard | `docs/` | GitHub Pages |
| Raccolta dati, valutazione, avvisi | `collector/` | GitHub Actions, ogni giorno |
| Database | `docs/data/*.json` | File nel repository, con lo storico in git |

`docs/engine.js` calcola itinerari e costi ed è usato sia dalla pagina sia dalla raccolta. `voli-status.json`, nella cartella principale, è del widget iPhone: il tracker non lo tocca.

## Installazione

1. **Pages:** Settings → Pages → Deploy from a branch → `main`, cartella `/docs`.
2. **Fonte dei prezzi:** Settings → Secrets and variables → Actions → New repository secret. Attiva: Travelpayouts.
   - `TRAVELPAYOUTS_TOKEN`: token di app.travelpayouts.com/profile/api-token
   - `SERPAPI_KEY`: chiave di serpapi.com, facoltativa: aggiunge tutte le date e il prezzo del biglietto unico
3. **Telegram (facoltativo, non attivo):** gli avvisi si leggono nella pagina. Per riceverli anche lì, crea un bot con @BotFather, scrivigli un messaggio e salva `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID`.
4. **Primo controllo:** Actions → Raccolta prezzi → Run workflow.

Le chiavi stanno solo nei Secrets. Non scriverle mai nei file.

## Configurazione

Dalla dashboard, in Impostazioni → "Applica al controllo automatico". Si apre una issue già compilata; il workflow la esegue solo se la apre il proprietario del repository. Allo stesso modo funziona "Segui" sulle offerte.

La variabile `SERPAPI_MONTHLY_CAP` (Actions → Variables) cambia il tetto mensile di ricerche. Senza, è 240, sotto le 250 del piano gratuito.

## Costi

GitHub Actions e Pages su repository pubblico, Telegram e il piano gratuito di SerpApi: 0 € al mese. Facoltativo: SerpApi con 1.000 ricerche, 25 $ al mese.

## Limiti noti

- Gli scali devono durare al massimo 3 ore (modificabile). Travelpayouts non indica la durata dello scalo: quei voli restano "da verificare", ma quelli da e per l'Italia oltre 20 ore in tutto sono esclusi. È una stima, modificabile in Impostazioni.
- Il repository e la pagina sono pubblici: mai dati personali.
- Travelpayouts dà prezzi in cache dalle ricerche di altri utenti: date mancanti e nessun multitratta. Vanno confermati sul sito.
- Con SerpApi le rotte si aggiornano a turno, per restare nella quota.
- Il prezzo multitratta di SerpApi è segnato "da confermare": la documentazione non dice se copre tutto il viaggio.
- I prezzi segnati a mano restano sul dispositivo finché non premi "Salva per sempre".
- GitHub può ritardare l'avvio programmato.

## Sviluppo

Node 22, nessuna dipendenza.

    node --test
    SERPAPI_KEY=... DATA_DIR=/tmp/prova node collector/collect.js --force
    python3 -m http.server -d docs 8000
