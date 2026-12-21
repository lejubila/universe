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
   - pubblicazione su VPS (`b6be3d4`);
   - nascita dei buchi neri: Cygnus X-1, Sagittarius A\*, supernova con buco nero oltre circa 20 masse solari (`d9297b5`);
   - schede che seguono l'epoca mostrata: fase del corpo, età e valori che cambiano con la data (`45bbcc3`);
   - Mercurio nitido da vicino (`f008e9e`);
   - nomi dei luoghi su 17 corpi, Terra compresa: nomi sulla superficie, scheda Luoghi e ricerca (`0a89bf2`);
   - Cerere reale: mosaico Dawn, riquadri da vicino, orientamento IAU, nomi sulla superficie (`1f045fd`);
   - numero di versione e registro delle modifiche nell'app (0.14.0).

## Prossimi passi

In ordine di priorità consigliata. Il proprietario può cambiarlo.

1. **Più dettaglio su altri corpi.**
   - Riquadri ravvicinati per le lune di Giove e di Saturno, Plutone, dove esistono mappe NASA pubbliche.
   - Il repository cresce: va stimato e comunicato prima di generare i riquadri.
2. **Volo radente e rilievo vero.**
   - Scendere fino a pochi km dalla superficie, con il rilievo in 3D dai modelli di elevazione e non solo disegnato.
   - Prima su Terra, Luna e Marte, dove ci sono i dati.
   - Atterrare e camminare resta fuori: sarebbe un progetto a parte.
3. **Viaggi più ricchi.**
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
