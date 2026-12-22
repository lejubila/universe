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
   - numero di versione e registro delle modifiche nell'app (0.14.0);
   - lune nitide: mappe a 8k e riquadri da vicino per le lune principali, Plutone e Caronte (0.15.0);
   - volo radente sulla Luna con il rilievo vero LRO LOLA a 1,9 km, vista che si alza verso l'orizzonte, sguardo attorno con due dita, riquadri LRO WAC a 64k (166 m per pixel) e crateri inventati più discreti (0.16.0);
   - volo radente su Marte con il rilievo MOLA, cielo e foschia visti dal suolo (0.17.0).

## Prossimi passi

In ordine di priorità consigliata. Il proprietario può cambiarlo.

1. **Volo radente e rilievo vero.**
   - Fatto sulla Luna (0.16.0), su Marte, con il cielo color caramello visto dal suolo (0.17.0), su Mercurio (0.18.0) e sulla Terra, con nuvole a strato e cielo azzurro (0.19.0).
   - Terra: si possono aggiungere i fondali (ETOPO li ha già, circa 10 MB in più) per una modalità "oceani asciutti". Le foto della Terra da vicino (circa 600 m per pixel) restano morbide.
   - Marte: si possono aggiungere riquadri a 64k dal mosaico Viking (circa 250 MB) se le foto attuali sembrano troppo morbide da vicino.
   - Per ogni corpo basta un file di altezze come `public/dem/moon.bin` e il suo id in `DEM_BODIES`.
   - Possibili miglioramenti: ombre proiettate dai rilievi, altezze più fitte caricate a riquadri vicino al suolo. Sotto i 15 km le foto globali della Luna non bastano: il mosaico Kaguya (circa 60 m) peserebbe diversi GB.
   - Comandi a schermo (0.20.0): levetta per spostarsi, levetta per guardarsi intorno, tasti per zoom, rotazione e "raddrizza". Sul telefono il pulsante c'è sempre, sul PC si attiva in Impostazioni.
   - Voli consigliati nella scheda (0.19.0): 4–5 per corpo, con il Sole basso. Se ne possono aggiungere in `src/data/flights.ts`.
   - Risoluzione: dalla 0.18.0 quella ridotta per fluidità vale solo durante il movimento; da ferma la vista torna piena. Interruttore "Risoluzione automatica" in Impostazioni.
   - Atterrare e camminare resta fuori: sarebbe un progetto a parte.
2. **Viaggi più ricchi.**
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
