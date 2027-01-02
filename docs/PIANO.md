# Piano di sviluppo

Stato del progetto e passi previsti. Aggiornalo quando un passo è fatto, cambia priorità o viene scartato. Le tecniche e le fonti di quanto già fatto sono in [TECNICHE.md](TECNICHE.md).

Ultimo aggiornamento: 26 dicembre 2026.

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
- **0.32.1:** statistiche anonime con pannello `/admin/`, pagina Privacy, registri senza indirizzi IP; astronavi ferme disegnate a ogni fotogramma.
- **0.32.2:** licenze: AGPL-3.0 per il codice, CC BY-SA 4.0 per i testi, elenco del materiale di terzi in `LICENSES.md`, regola per i contributi in `CONTRIBUTING.md`.
- **0.33.0:** Apollo 12, 13, 14, 15, 16 e 17 tra le missioni reali, ricostruite dai rapporti NASA; 13 foto; pagina "Missioni Apollo".
- **0.34.0:** sonde in viaggio adesso: Europa Clipper, JUICE, BepiColombo e Lucy; "Dov'è adesso", prossime tappe, elenco delle missioni diviso; percorsi di Juno, Parker, Webb, Hayabusa2 e OSIRIS-APEX prolungati; pagina "Dove sono adesso le sonde spaziali".
- **0.35.0:** Apollo 8 e Apollo 10 tra le missioni reali e tra le navicelle da visitare; 6 foto; pagina "Earthrise"; indirizzo diretto a una tappa. Con queste ci sono tutte le missioni Apollo andate alla Luna.

- **0.40.0:** Apollo 7 e 9, Hubble, MESSENGER, Sojuz TMA-15M e Crew Dragon Demo-2 tra le missioni reali; Sojuz e Dragon visitabili dentro e fuori; 19 foto; pagine "Dentro la Soyuz", "Dentro la Crew Dragon", "Dove si trova Hubble". Ci sono tutte le missioni Apollo con equipaggio.
- **0.41.0:** telescopio Nancy Grace Roman tra le missioni reali, con dove si trova adesso, modello 3D e tre delle sue prime foto; voce narrante registrata per i tour guidati e per tutte le missioni reali, in italiano e in inglese, spenta all'inizio.

- **0.42.0:** passaggi di Hubble, asteroidi che passano vicino alla Terra, Apophis con il passaggio del 2029 in 3D e nel cielo, nebulose e galassie in "Mondi a confronto", Dinkinesh, Selam e Donaldjohanson in 3D nella missione Lucy; voce narrante anche nei filmati di nascita e fine e in quello della cometa di Halley; guida per installare l'app, con un disegno e una freccia per ogni pulsante da premere; simboli da lettore sui pulsanti di pausa, indietro e avanti; pagine "Asteroidi vicini alla Terra" e "Apophis 2029".

- **0.43.0:** quattro tour nuovi (pianeti di altre stelle; vita delle stelle; Marte da vicino; Urano, Nettuno, Plutone), dodici tappe in più in grandi paesaggi, lune e buchi neri, approfondimenti a richiesta a ogni tappa di tutti i tour, una pagina web per ogni tour nuovo; asteroidi vicini con titoli e pulsante più evidenti; frecce, barra spaziatrice e scorrimento delle foto; copia senza rete che non resta più a una versione vecchia; attesa della scheda grafica con un limite.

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
   - Fatto nella 0.40.0: "Mondi a confronto", trenta corpi in fila nella stessa scala. Dalla 0.42.0 anche nebulose e galassie. Possibile aggiunta: scelta libera dei corpi da mettere accanto.
   - Fatti nella 0.21.0: Sole, confine dell'universo, Terra, grandi paesaggi, lune di Giove e Saturno, buchi neri. Se ne aggiungono altri in `src/data/tours.ts`, con filmati, voli consigliati o scene commentate.
   - Fatti nella 0.43.0: pianeti di altre stelle, vita delle stelle, Marte da vicino, Urano Nettuno Plutone; "Saperne di più" a ogni tappa. Possibile aggiunta: un quiz alla fine.
   - Fatta: voce narrante, nella 0.41.0 per tour e missioni, nella 0.42.0 anche per i filmati di nascita e fine.
3. **Foto dal suolo.**
   - Fatte nella 0.21.0: 18 panorami di Luna e Marte (8 MB) da `src/data/ground.ts`. Se ne aggiungono altri in `scripts/ground.mjs`.
   - Possibili aggiunte: missioni cinesi e Venere (Venera, scartata nella 0.23.0 perché la licenza è incerta), solo se si trovano immagini con una licenza chiara.
4. **Foto delle missioni.**
   - Fatte nella 0.22.0: 33 foto di sonde e telescopi per 26 corpi (9 MB), con quattro tappe nei tour.
   - Aggiunte nella 0.23.0: 23 immagini (8 MB) per 21 corpi, cioè galassie e nebulose da ESA/Hubble, ESA/Webb ed ESO, i due buchi neri dell'Event Horizon Telescope, il suolo di Titano, Rea e Maat Mons su Venere.
   - Mancano Eris, Haumea, Makemake e Proxima, mai visti da vicino, e pochi oggetti lontani come IC 1101.
   - Possibili aggiunte: uomini e macchine nello spazio (i selfie dei rover, la Stazione Spaziale).
5. **Comete e asteroidi.**
   - Fatti nella 0.24.0: Vesta, Eros, Bennu, Halley, 67P e Arrokoth, con orbita, scheda, otto foto, forme misurate, code delle comete, due epoche (1986 e 2061), un tour e il filmato del passaggio di Halley.
   - Fascia degli asteroidi e fascia di Kuiper: fatte nella 0.31.0, 18.352 oggetti veri con scheda, ricerca, grafico delle lacune e pagine web. Dalla 0.32.0 anche nell'elenco del sistema solare. Possibile aggiunta: gli asteroidi che passano vicino alla Terra.
   - Halley: il modello del nucleo (Stooke, pubblico dominio) sta su un archivio che blocca gli accessi automatici. Se il proprietario lo scarica a mano, può sostituire la superficie inventata.
   - Possibili aggiunte: Ryugu aggiunto nella 0.25.0; altri corpi (Itokawa, Ida con la luna Dattilo, Didimo e Dimorfo); ombre proiettate dai lobi; getti vicino al nucleo.
6. **Installazione come app.**
   - Fatta nella 0.24.0 (manifest e icone). Uso senza rete aggiunto nella 0.28.0 (Impostazioni, a richiesta, 34 MB).
7. **Viaggi più ricchi.**
   - Diario di viaggio: tappe, tempo a bordo e sulla Terra, distanze.
   - Più destinazioni proposte, per esempio TRAPPIST-1 e la Nebulosa di Orione, con tempi per ogni nave.
8. **Missioni reali.**
   - Fatte nella 0.25.0: quindici missioni (Voyager 1 e 2, Pioneer 10, Galileo, Cassini, New Horizons, Rosetta, Dawn, Hayabusa2, OSIRIS-REx, Juno, Parker, Webb, Apollo 11 ricostruita, Artemis II), con modelli 3D della NASA, foto, schede tecniche. Se ne aggiungono altre in `scripts/missions.mjs`, `src/data/journeys.ts`, `src/data/craft.ts` e, per il modello, `scripts/craft.mjs`.
   - Sonde in viaggio (Europa Clipper, JUICE, BepiColombo, Lucy): fatte nella 0.34.0. **Da ricontrollare:** scudo di BepiColombo e sua sorte (metà gennaio 2027), rinuncia di JUICE ai sorvoli di Europa (inizio 2027), percorsi in scadenza (`docs/TECNICHE.md`). Possibile seguito: Dinkinesh, Donaldjohanson e i troiani di Lucy come corpi in 3D.
   - MESSENGER, Hubble, Apollo 7 e 9: fatti nella 0.40.0. **Da ricontrollare:** il futuro di Hubble (richiesta NASA 80GSFC27RFIHSTS, risposte entro il 30 novembre 2026) e la sua orbita, una volta l'anno. Possibile aggiunta: passaggi di Hubble nel cielo; il rover e il telescopio sul posto.
   - Interni delle navicelle Apollo (modulo di comando e modulo lunare) e di Orion: fatti nella 0.33.0, con le parti viste da fuori. Sojuz e Crew Dragon: fatte nella 0.40.0. Possibili aggiunte: differenze tra le missioni (auto lunare, scorte), Shenzhou, Starliner.
9. **Costellazioni.**
   - Fatte nella 0.26.0: 88 figure dalla Terra, di lato e nel tempo, zodiaco con il percorso del Sole, confini ufficiali, tour del cielo, cielo di stasera con luogo e ora, puntamento con bussola e giroscopio, calendario del cielo (0.27.0), schede, ricerca, linee sempre accese a scelta.
   - "Aggiungi al calendario" per gli eventi (file .ics): fatto nella 0.29.0.
   - Stazione Spaziale in 3D, con scheda e visita dei moduli: fatta nella 0.32.0. Con due racconti: la costruzione (1998-2021) e un giro del mondo in 93 minuti.
   - Interno della Stazione: fatto nella 0.32.0, tutti i diciassette moduli abitabili (Unity, Destiny, Harmony, Columbus, Kibo, Quest, Tranquility, Leonardo, Cupola, Zarya, Zvezda, Nauka, Poisk, Rassvet, Prichal, BEAM, Bishop).
   - Passaggi della Stazione Spaziale: fatti nella 0.32.0. Tiangong: passaggi nella 0.37.0; modello 3D, visita delle parti e racconto della costruzione nella 0.38.0; interno, sei stanze, nella 0.39.0.
   - Avvisi prima di un evento, con notifiche ad app chiusa: fatti nella 0.36.0. Provati dal vero su Android (30 dicembre 2026). **Da provare** con un iPhone aggiornato.
   - "Da non perdere" nel calendario del cielo: fatto nella 0.37.0 (`grand` in `src/sim/events.ts`).
   - Possibili aggiunte: immagine della fotocamera dietro le linee mentre si punta; la Luna nello zodiaco.
   - Possibili aggiunte: disegni delle figure e costellazioni di altre culture, solo con licenze libere.

## Da valutare

- **Continenti del passato**, solo se si trovano ricostruzioni con una licenza adatta.
- **Visori VR (WebXR):** per ultimo. Richiede molta più potenza grafica di quella dei dispositivi su cui si prova oggi.
- **Tastiera su iPadOS 15**, con l'app aggiunta alla schermata Home: a volte non compare nelle caselle. È un difetto noto di Apple (WebKit 235243). Rimandato: la soluzione più semplice è far aprire l'icona dentro Safari su quei dispositivi.

## Vincoli da ricordare

- **Dispositivi di prova:** un telefono, un PC con grafica integrata Intel HD 5500 a 1080p e un iPad Air 2 fermo a iPadOS 15. Ogni novità deve restare fluida su entrambi, anche durante trascinamenti lunghi.
- **Prestazioni:** qui si misura solo con il rendering software, quindi la fluidità reale la conferma il proprietario.
- **Peso:** il sito è fatto di file statici, più il piccolo servizio delle statistiche. Le mappe nuove pesano sul repository e sul traffico della VPS.
