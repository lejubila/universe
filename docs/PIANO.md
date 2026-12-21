# Piano di sviluppo

Stato del progetto e passi previsti. Aggiornalo quando un passo è fatto, cambia priorità o viene scartato. Le tecniche e le fonti di quanto già fatto sono in [TECNICHE.md](TECNICHE.md).

Ultimo aggiornamento: 21 dicembre 2026.

## Fatto

Le quattro fasi della proposta iniziale, con quello che contiene ciascuna oggi.

1. **Prima versione** (`3c11794`):
   - sistema solare nelle posizioni reali, con tempo accelerabile e invertibile;
   - circa 120.000 stelle HYG, ricerca per nome, schede in italiano e inglese;
   - viaggio verso Proxima.
2. **Viaggio completo** (`6ad060d`):
   - sei astronavi, dalla sonda reale alle navi di fantasia;
   - cabina, volo manuale, effetti relativistici (aberrazione, Doppler, dilatazione del tempo), suono.
3. **Spazio profondo** (`087c0ef`, `8638279`):
   - Via Lattea, nebulose, galassie con le loro stelle, quasar;
   - buchi neri con lente gravitazionale;
   - nebulose fluide anche su telefono e grafica integrata.
4. **Rifinitura** (in parte):
   - nascite e fini dei corpi come filmati (`ff4b193`);
   - superfici nitide da vicino per Terra, Luna e Marte (`0d47520`, `57f46ad`);
   - pubblicazione su VPS (`b6be3d4`).

**Da salvare con un commit:**
- nascita dei buchi neri: Cygnus X-1, Sagittarius A\*, supernova con buco nero per le stelle oltre circa 20 masse solari;
- `CLAUDE.md`, `docs/TECNICHE.md` e questo piano.

## Prossimi passi

In ordine di priorità consigliata. Il proprietario può cambiarlo.

1. **Schede legate all'epoca.**
   - Oggi la scheda descrive il corpo com'è adesso, anche quando sullo schermo il Sole è una gigante rossa o la Terra è coperta di magma.
   - Le schede dovrebbero seguire il tempo mostrato: protostella, Terra primordiale, Marte con l'acqua, resto di supernova.
   - I dati vengono già da `src/sim/life.ts`; vanno aggiunti i testi in due lingue, distinguendo ciò che è misurato da ciò che è stimato.
2. **Più dettaglio su altri corpi.**
   - Riquadri ravvicinati per Mercurio, le lune di Giove e di Saturno, Plutone, dove esistono mappe NASA pubbliche.
   - Il repository cresce: va stimato e comunicato prima di generare i riquadri.
3. **Volo radente e rilievo vero.**
   - Scendere fino a pochi km dalla superficie, con il rilievo in 3D dai modelli di elevazione e non solo disegnato.
   - Prima su Terra, Luna e Marte, dove ci sono i dati.
   - Atterrare e camminare resta fuori: sarebbe un progetto a parte.
4. **Viaggi più ricchi.**
   - Diario di viaggio: tappe, tempo a bordo e sulla Terra, distanze.
   - Più destinazioni proposte, per esempio TRAPPIST-1 e la Nebulosa di Orione, con tempi per ogni nave.

## Da valutare

- **Tour guidati** che concatenano i filmati, per esempio "Vita e morte del Sole" o "Dalla Terra al confine dell'universo".
- **Continenti del passato**, solo se si trovano ricostruzioni con una licenza adatta.
- **Visori VR (WebXR):** per ultimo. Richiede molta più potenza grafica di quella dei dispositivi su cui si prova oggi.

## Vincoli da ricordare

- **Dispositivi di prova:** un telefono e un PC con grafica integrata Intel HD 5500 a 1080p. Ogni novità deve restare fluida su entrambi, anche durante trascinamenti lunghi.
- **Prestazioni:** qui si misura solo con il rendering software, quindi la fluidità reale la conferma il proprietario.
- **Peso:** il sito è fatto di soli file statici. Le mappe nuove pesano sul repository e sul traffico della VPS.
