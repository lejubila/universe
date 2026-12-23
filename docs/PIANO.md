# Piano di sviluppo

Stato del progetto e passi previsti. Aggiornalo quando un passo è fatto, cambia priorità o viene scartato. Le tecniche e le fonti di quanto già fatto sono in [TECNICHE.md](TECNICHE.md).

Ultimo aggiornamento: 23 dicembre 2026.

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
2. **Tour guidati.**
   - Fatti nella 0.21.0: Sole, confine dell'universo, Terra, grandi paesaggi, lune di Giove e Saturno, buchi neri. Se ne aggiungono altri in `src/data/tours.ts`, con filmati, voli consigliati o scene commentate.
   - Possibili aggiunte: voce narrante, un indirizzo web per aprire un tour direttamente.
3. **Foto dal suolo.**
   - Fatte nella 0.21.0: 18 panorami di Luna e Marte (8 MB) da `src/data/ground.ts`. Se ne aggiungono altri in `scripts/ground.mjs`.
   - Possibili aggiunte: asteroide Ryugu, missioni cinesi e Venere (Venera, scartata nella 0.23.0 perché la licenza è incerta), solo se si trovano immagini con una licenza chiara.
4. **Foto delle missioni.**
   - Fatte nella 0.22.0: 33 foto di sonde e telescopi per 26 corpi (9 MB), con quattro tappe nei tour.
   - Aggiunte nella 0.23.0: 23 immagini (8 MB) per 21 corpi, cioè galassie e nebulose da ESA/Hubble, ESA/Webb ed ESO, i due buchi neri dell'Event Horizon Telescope, il suolo di Titano, Rea e Maat Mons su Venere.
   - Mancano Eris, Haumea, Makemake e Proxima, mai visti da vicino, e pochi oggetti lontani come IC 1101.
   - Possibili aggiunte: uomini e macchine nello spazio (Aldrin, il sorgere della Terra, i selfie dei rover, la Stazione Spaziale). Le foto di comete e asteroidi arrivano con il punto 5.
5. **Comete e asteroidi (prossimo passo, chiesto dal proprietario il 23 dicembre 2026).**
   - Oggi non esistono nell'app: vanno aggiunti come corpi, con orbita e scheda in due lingue.
   - Insieme ai corpi vanno aggiunte le loro foto, nella scheda come per gli altri: Vesta (Dawn), Eros (NEAR Shoemaker), Bennu (OSIRIS-REx), 67P (Rosetta), Arrokoth (New Horizons), Halley (Giotto o foto da terra). Licenza da controllare una per una, soprattutto per quelle ESA di Rosetta e Giotto.
   - Candidati: Vesta, Eros, Bennu, la cometa 67P e Arrokoth, già visitati da sonde; in più la cometa di Halley.
   - Da decidere: forme vere, che sono irregolari (servono modelli 3D con licenza chiara), code delle comete vicino al Sole, fascia degli asteroidi e fascia di Kuiper.
6. **Viaggi più ricchi.**
   - Diario di viaggio: tappe, tempo a bordo e sulla Terra, distanze.
   - Più destinazioni proposte, per esempio TRAPPIST-1 e la Nebulosa di Orione, con tempi per ogni nave.

## Da valutare

- **Continenti del passato**, solo se si trovano ricostruzioni con una licenza adatta.
- **Visori VR (WebXR):** per ultimo. Richiede molta più potenza grafica di quella dei dispositivi su cui si prova oggi.

## Vincoli da ricordare

- **Dispositivi di prova:** un telefono e un PC con grafica integrata Intel HD 5500 a 1080p. Ogni novità deve restare fluida su entrambi, anche durante trascinamenti lunghi.
- **Prestazioni:** qui si misura solo con il rendering software, quindi la fluidità reale la conferma il proprietario.
- **Peso:** il sito è fatto di soli file statici. Le mappe nuove pesano sul repository e sul traffico della VPS.
