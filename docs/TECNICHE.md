# Come è fatto Universe

Questo documento spiega con quali tecniche è costruita l'app, da dove vengono i dati e le immagini, e che cosa è reale, che cosa è ricostruito e che cosa è inventato. Va tenuto aggiornato a ogni modifica che cambia una di queste cose.

Le licenze e i nomi delle fonti sono anche nella finestra **Crediti** dell'app (`src/ui/App.tsx`, funzione `Credits`).

## 1. Architettura

- **App statica:** non c'è un server applicativo né un database. Vite compila TypeScript e React in `dist/`, poi nginx serve i file.
- **Rendering:** Three.js con WebGL2, quasi tutto in shader scritti a mano (`src/engine/shaders.ts`, `deepShaders.ts`, `genesisShaders.ts`).
- **Profondità:** si va dai metri di un'astronave ai miliardi di anni luce. Per questo il depth buffer è logaritmico e le posizioni sono calcolate in km rispetto alla telecamera, così le schede grafiche non perdono precisione.
- **Post-produzione:** EffectComposer con bloom e tone mapping ACES.
- **Lingue:** italiano e inglese (`src/i18n.ts`, e testi `{ it, en }` direttamente nei dati).
- **Tempo:** tutto è funzione di un unico orologio (`day`, giorni da J2000). Posizioni, nascite, fini ed epoche si ricalcolano da quell'orologio, così linea del tempo, filmati e schede dicono sempre la stessa cosa.

## 2. Qualità e prestazioni

- **Installazione come app:** `public/manifest.webmanifest` e le icone di `scripts/icons.mjs`; il pulsante in Impostazioni (`src/install.ts`) appare solo quando il browser lo permette. Serve HTTPS. Non c'è un service worker, quindi senza rete non funziona.

- Tre livelli di qualità (Bassa, Media, Alta), con profili separati per PC e telefono (`PHONE` e `DESKTOP` in `src/engine/engine.ts`).
- **Risoluzione adattiva:** se i fotogrammi sono lenti mentre la vista si muove, l'app toglie l'antialiasing e poi abbassa la risoluzione, fino alla metà. Quando la vista è ferma da mezzo secondo (e il tempo non scorre più veloce di 5 minuti al secondo) ridisegna a risoluzione piena con antialiasing, fino al movimento successivo. Si può spegnere in Impostazioni ("Risoluzione automatica"): allora la risoluzione resta sempre quella della qualità scelta. Il valore attuale è in Impostazioni, alla voce "Risoluzione effettiva". Conta come lento anche un movimento in cui un fotogramma su quattro arriva in ritardo. Cambiando corpo si riprova da piena risoluzione, tranne nei tour, dove la vista si muove sempre e il calo si ripeterebbe a ogni tappa.
- **Disegno solo quando serve:** a vista ferma da mezzo secondo il ciclo del browser ridisegna la scena due volte al secondo invece che a ogni fotogramma, quanto basta per il tempo che scorre piano e per le immagini che arrivano. Disegna a ogni fotogramma mentre la vista si muove, con il tempo veloce, nei filmati e nei viaggi, vicino a una stella (la superficie ribolle), a un buco nero o a una nascita, nel volo radente con il tempo che scorre mentre si compone una nebulosa e con un'astronave che ha parti in moto o il motore che si spegne (`alive` in `src/engine/engine.ts`: anelli di Aurora e Soglia, motore di Meridiana), dove resta anche la risoluzione della vista in movimento. Gli script di prova, che chiamano `tick` a mano, disegnano sempre. Nel volo radente la soglia che distingue una vista ferma si misura sulla quota dal suolo e non sul raggio del corpo (`settle` in `src/engine/engine.ts`): pochi metri a fotogramma sono nulla per un pianeta, ma spostano l'immagine.
- **Computer lenti:** se a metà risoluzione i fotogrammi restano lenti, l'app passa da sola alla qualità bassa (solo se la qualità non è mai stata scelta) e poi si limita a 30 fotogrammi al secondo. Il limite si può anche attivare o togliere in Impostazioni. Serve sulle schede video vecchie, che altrimenti rallentano tutto il browser.
- **Voli sopra lo stesso corpo:** da un luogo all'altro, verso un volo radente o di ritorno in orbita la vista segue la curva del corpo con lo zoom di van Wijk e Nuij (`hopAt` in `src/sim/voyage.ts`, `overfly` in `src/engine/engine.ts`): sale poco tra luoghi vicini, di più tra luoghi lontani, e non entra mai nel rilievo. Tra corpi diversi resta il percorso rettilineo, che lascia o raggiunge le quote basse gradualmente.
- **Spostamenti senza scatti:** durante uno spostamento le immagini nitide della superficie si scaricano e si decodificano, ma entrano nella scheda video solo quando la vista si ferma (`hold` in `src/engine/surface.ts`); i loro contenitori si creano senza riempirli di dati. Il rilievo viene disegnato una volta di nascosto, a vista ferma, appena le altezze sono caricate (`warm` in `src/engine/engine.ts`): i driver preparano un programma grafico solo al primo disegno, e prima questo bloccava la discesa verso un volo radente.
- Le nebulose si disegnano a bassa risoluzione mentre la vista si muove e a piena risoluzione da ferme, a strisce, per non bloccare un fotogramma.
- Le mappe più grandi vengono caricate in un momento di calma, perché il caricamento sulla scheda grafica ferma un fotogramma. La mappa nuova sfuma nella vecchia in poco più di un secondo (`uMapO`, `uMapK`); i primi riquadri di dettaglio compaiono tutti insieme.
- **Altezze del rilievo:** si decodificano in un worker (`src/engine/dem.ts`, `dem.worker.ts`): sono milioni di punti e nel thread principale fermavano la discesa.
- **Immagini grandi a strisce:** le mappe oltre 2k e le altezze (fino a 33 MB) entrano nella scheda video 128 righe per fotogramma (`pour` in `src/engine/engine.ts`), e solo alla fine si calcolano le versioni ridotte.
- **Rumore da tabella:** sui corpi con il rilievo misurato (Luna, Mercurio, Marte, Terra) il dettaglio fine inventato legge i numeri casuali da una tabella 3D di 64 celle per lato (`noiseTable` in `src/engine/engine.ts`, `NTEX` negli shader) invece di ricalcolarli per ogni pixel. L'aspetto resta lo stesso; il guadagno si può misurare solo su una scheda grafica vera.
- **Salti di data:** all'inizio di un filmato, o quando un volo radente cambia giorno vicino al suolo, una copia dell'ultima immagine sfuma sopra la nuova (`dissolve`). Vicino al suolo la vista ruota insieme al globo, così il terreno sotto resta lo stesso.
- **Tour:** durante una tappa si preparano mappa, altezze o foto della successiva (`prepare`). Mentre una foto copre lo schermo la scena 3D non si disegna.
- **Buchi neri da vicino:** il cielo deviato copre tutta la vista, quindi lo sfondo della galassia dietro non si disegna e non si aggiorna.
- Dispositivi di riferimento: un telefono e un PC con Intel HD 5500 a 1080p.

## 3. Sistema solare

- **Posizioni:** [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT) calcola pianeti, Luna e lune galileiane (`src/sim/ephemeris.ts`). Le altre lune seguono orbite circolari medie. Le teorie analitiche valgono per circa ±1000 anni da J2000; oltre si usano orbite medie.
- **Mappe di base:** [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0) per Sole, pianeti, Luna, Eris, Haumea, Makemake, anelli e Via Lattea; le mappe di questi tre pianeti nani sono inventate, perché nessuna sonda li ha visitati. Mappe NASA/JPL/USGS (pubblico dominio) per Io, Europa, Encelado, Rea, Giapeto, Tritone, Plutone e Caronte; le zone mai fotografate sono riempite. Ganimede è di Björn Jónsson (uso libero, [chiede solo di citarlo](https://bjj.mmedia.is/acknow.html)); Callisto è di Askaniy Anpilogov e John van Vliet (CC BY-SA 3.0). `scripts/textures.mjs` le converte in WebP a 2k, 4k e 8k.
- **Cerere:** mosaico globale della sonda Dawn, camera FC, elaborato dal DLR (febbraio 2016, 140 m per pixel, pubblico dominio, distribuito dall'USGS). È in bianco e nero, come Cerere appare quasi grigia. Le ombre vicino ai poli sono quelle delle foto, scattate con il Sole basso. L'orientamento segue l'IAU (rapporto WGCCRE 2015): il meridiano zero passa per il cratere Kait, come nella mappa e nel catalogo dei nomi.
- **Asteroidi e comete** (Vesta, Eros, Bennu, Ryugu, Halley, 67P, Arrokoth), preparati da `scripts/small.mjs`:
  - **Orbite:** elementi del JPL (`KEP` in `src/sim/ephemeris.ts`), valide bene per qualche decennio. Non seguono le deviazioni dovute ai pianeti: per Bennu, prima del 1999, l'errore è di circa un decimo di unità astronomica. Halley usa le date vere dei passaggi vicino al Sole, dal 1066 al 2134. La posizione è controllata con gli incontri reali (`ephemeris.test.ts`).
  - **Forme misurate** (`public/shapes`, `src/engine/shapes.ts`): Vesta dal modello di altezze Dawn/DLR (USGS), Eros da NASA 3D Resources (due metà per la stampa 3D, ricongiunte dallo script), Bennu dal laser OLA di OSIRIS-REx (NASA SVS), 67P dal modello SHAP5 a 97.000 facce (Gaskell, Jorda e altri, NASA PDS), Arrokoth da Porter e altri 2024 (NASA PDS). I lobi non si fanno ombra a vicenda.
  - **Halley:** ellissoide di 15,3 × 7,2 × 7,2 km con superficie inventata. Il suo asse di rotazione non è reale.
  - **Ryugu:** forma misurata dalle foto di Hayabusa2 (Watanabe et al. 2019, JAXA), un solo colore medio, schiarito.
  - **Rotazione di 67P:** il periodo è quello del 2016 e la longitudine è regolata perché l'atterraggio finale di Rosetta avvenga sul lobo piccolo, come fu davvero; nel 2014 la faccia rivolta alla sonda non è garantita.
  - **Rotazione di Bennu:** la luce del Sole la accelera; il termine quadratico (`IAU` in `src/sim/ephemeris.ts`) in vent'anni vale oltre 100 gradi.
  - **Mappe:** Vesta mosaico Dawn, Bennu mosaico OSIRIS-REx dell'albedo (entrambi 8k). Il mosaico di Bennu è vuoto oltre circa 45-60° di latitudine: `fillPoles` in `small.mjs` riempie i poli con terreno vero preso vicino all'equatore, quindi lì l'aspetto è inventato. Il polo nord di Vesta è scuro nelle foto, perché era inverno. Gli altri hanno un colore uniforme medio, più chiaro del vero. L'allineamento fra mappa e forma di Bennu non è stato verificato punto per punto.
  - **Poli delle forme a griglia** (Vesta, Bennu, Halley): `even` in `small.mjs` media ogni riga sulla larghezza che un punto ha all'equatore, altrimenti il rumore diventa una raggiera.
  - **Mappe rifatte:** il browser le conserva fino a 7 giorni. Se una mappa cambia, va aggiunta a `REDONE` in `engine.ts`, che ne cambia l'indirizzo.
  - **Fasi di rotazione:** periodo e asse sono reali; l'angolo di oggi è approssimato.
  - **Chiome e code** (`src/engine/comet.ts`): la coda di gas punta lontano dal Sole; quella di polvere è calcolata dalla spinta della luce e dal ritardo lungo l'orbita. Lunghezza, luminosità e colori sono illustrativi. Si accendono entro circa 5 unità astronomiche. Viste da lontano sono disegnate più larghe e più luminose del vero, altrimenti sparirebbero.
  - **Nessun rilievo inventato da vicino:** sui corpi con forma misurata lo shader non aggiunge né crateri né grana (`SHAPE` in `shaders.ts`).
  - **Passaggio di Halley** (`PASSES` in `src/data/stories.ts`): filmato con posizioni e date reali, da novembre 1985 a giugno 1986.
- **Lune di Giove e Saturno, Tritone, Plutone e Caronte:** mappe a 8k preparate da `scripts/moonprep.mjs`.
  - Il dettaglio viene dai mosaici globali USGS in bianco e nero (pubblico dominio): Io e Ganimede 1 km per pixel (Galileo e Voyager), Callisto 1 km, Encelado 110 m (Cassini), Plutone e Caronte 300 m (New Horizons).
  - Il colore resta quello delle mappe già in uso, che hanno meno dettaglio ma colori uniformi: ogni punto è colore × (grigio / grigio sfocato alla risoluzione della mappa a colori). Io usa il mosaico USGS a colori; Encelado resta in bianco e nero, come appare a occhio.
  - Le longitudini sono riportate tutte a −180° sul bordo sinistro, leggendo il meridiano centrale di ogni GeoTIFF, e controllate con i nomi dei luoghi.
  - Io ed Europa hanno superfici giovani, rinnovate da vulcani e ghiaccio: da vicino non si aggiungono crateri inventati (`young` in `src/data/bodies.ts`).
  - Titano resta com'è: l'unica mappa dettagliata è radar e non mostra l'aspetto visibile.
- **Dettaglio da vicino (riquadri):** per Terra, Luna, Marte, Mercurio, Cerere, Europa, Ganimede, Callisto, Encelado, Tritone, Plutone e Caronte ci sono riquadri da 512 px caricati solo attorno al punto inquadrato (`src/engine/surface.ts`).
  - Terra: NASA GIBS Blue Marble Shaded Relief.
  - Luna: NASA Moon Trek, mosaico LRO WAC, fino a 64k (circa 166 m per pixel). Il livello più fine si costruisce a strisce direttamente dai riquadri scaricati, come per la Terra.
  - Marte: NASA Mars Trek, mosaico Viking MDIM 2.1.
  - Mercurio: NASA Mercury Trek, mosaico MESSENGER MDIS BDR a 166 m per pixel, in bianco e nero: il colore resta quello della mappa di base.
  - Cerere: lo stesso mosaico Dawn della mappa di base, a 16k (circa 180 m per pixel).
  - Lune: le mappe di `moonprep.mjs` a 16k. Plutone e Caronte sono nitidi solo sull'emisfero fotografato da vicino.
  - Sono tutte fonti di pubblico dominio. `scripts/hdprep.mjs` unisce i riquadri scaricati e `scripts/tiles.mjs` produce `public/tiles/`.
  - Dei riquadri si tiene solo il dettaglio che la mappa di base non contiene; i colori restano quelli della mappa di base, così non si vedono giunture. Nascono solo dove il dettaglio aggiunto conta. L'elenco di quelli esistenti è in `src/data/tiles.json`.
- **Atmosfere:** diffusione della luce (Rayleigh e Mie, singola diffusione) calcolata nello shader. I coefficienti sono in `src/data/bodies.ts`.
- **Nomi dei luoghi:** `scripts/names.py` produce `public/names/<corpo>.json`, caricato solo quando si visita il corpo (`src/data/places.ts`).
  - Fuori dalla Terra: Gazetteer of Planetary Nomenclature dell'IAU, curato dall'USGS (pubblico dominio), per 16 corpi. Sono i nomi ufficiali con tipo, coordinate, diametro misurato e origine del nome; si tralasciano i crateri minori indicati con una lettera (per esempio "Tycho R"). L'origine del nome esiste solo in inglese.
  - Terra: Natural Earth 10m (pubblico dominio): oceani e mari, regioni fisiche, vette, laghi, capitali e città sopra i 2 milioni di abitanti, con i nomi italiani del dataset. La dimensione usata per decidere quali nomi mostrare è stimata dal contorno, dall'altezza o dalla popolazione, e non compare nella scheda.
  - Sulla superficie si vedono i nomi dei luoghi abbastanza grandi sullo schermo e rivolti verso chi guarda, senza sovrapporsi. Compaiono solo per il corpo com'è oggi; le città solo tra il 1900 e il 2200.
  - Su Venere e Titano i nomi stanno sopra le nubi, perché la superficie è stata mappata con radar e infrarosso.
- **Volo radente sulla Luna (rilievo vero):** altezze dal modello globale LRO LOLA dell'USGS (128 punti per grado, pubblico dominio), ridotto da `scripts/demprep.mjs` a 16 punti per grado, circa 1,9 km, in `public/dem/moon.bin`. Ogni altezza è salvata come differenza da quella prevista dai vicini, poi compressa con gzip; l'app la decomprime con `DecompressionStream`.
  - Sotto i 210 km di quota, attorno al punto sotto la camera si disegna una griglia ad anelli, fitta vicino e rada verso l'orizzonte, sollevata dalle altezze vere nello shader (`src/engine/terrain.ts`, `terrainVert`). La griglia arriva oltre l'orizzonte, quindi prende il posto della sfera, che intanto non si disegna. Le altezze crescono gradualmente tra 210 e 120 km, senza salti.
  - La luce segue la pendenza reale del terreno a ogni distanza, anche dall'orbita. Per questo sulla Luna è spento il rilievo ricavato dai chiari e scuri della mappa: da vicino scambiava i mari scuri per buche.
  - La camera resta 300 m sopra il punto più alto lì attorno. Scendendo, la vista si alza verso l'orizzonte; lo zoom e il trascinamento si misurano dal suolo.
  - Non ci sono ombre proiettate: una montagna non oscura la valle accanto. Il dettaglio più fine di 1,9 km viene dalle foto (fino a circa 166 m per pixel); sotto, grana e piccoli crateri sono illustrativi.
- **Volo radente su Marte:** stessa tecnica della Luna, con le altezze dal modello globale MGS MOLA dell'USGS (463 m, pubblico dominio) ridotte a 16 punti per grado, circa 3,7 km, in `public/dem/mars.bin`. Le altezze MOLA sono misurate sull'areoide, la superficie di riferimento di Marte; nell'app la rappresenta l'ellissoide schiacciato ai poli, e l'altezza del suolo ne tiene conto.
  - **Cielo dal suolo:** l'atmosfera è un guscio calcolato per pixel (diffusione singola). Da dentro si disegna il suo lato lontano e il raggio parte dalla camera. I coefficienti tarati sul bordo visto dall'orbita danno da terra una polvere troppo sottile: entrando nell'aria la polvere cresce fino a un'opacità verticale di circa 0,5, il valore tipico misurato dai rover (`dust` e `tau` in `src/data/bodies.ts`). Un termine in più imita la luce diffusa molte volte, che schiarisce tutto il cielo; da terra l'attenuazione della polvere è grigia, così l'orizzonte resta color caramello. Le stelle spariscono quando il cielo è chiaro. Sono approssimazioni: colore e luminosità del cielo sono illustrativi, l'opacità è quella misurata.
  - **Foschia sul terreno:** si calcola quanta aria c'è tra l'occhio e ogni punto del suolo, con la densità che cala esponenzialmente con la quota: poca guardando in giù dall'alto, molta nelle valli profonde come Valles Marineris o Hellas. La polvere è più luminosa guardando verso il Sole, perché diffonde soprattutto in avanti.
  - Le foto reali (Viking) arrivano a circa 650 m per pixel; sotto, la grana del terreno è illustrativa. Marte non ha crateri inventati, perché la sua atmosfera ne cancella già molti dei piccoli.
- **Volo radente su Mercurio:** stessa tecnica della Luna, con le altezze dal modello globale MESSENGER dell'USGS (665 m, altimetro laser MLA più foto stereo MDIS, pubblico dominio) ridotte a 16 punti per grado, circa 2,7 km, in `public/dem/mercury.bin`. Vanno da −5,7 km (bacino di Rachmaninoff) a +4,2 km.
  - Il GeoTIFF ha il meridiano centrale a 180° e salva le altezze in mezzi metri (fattore di scala GDAL 0,5): `demprep.mjs` legge entrambe le cose dai metadati. Le altezze sono riferite a una sfera di 2439,4 km; lo script toglie 300 m per riferirle al raggio dell'app (2439,7 km).
  - Le foto reali arrivano a circa 470 m per pixel: i crateri inventati, consumati come sulla Luna, compaiono sotto circa 40 km di quota; la scheda lo dice.
- **Volo radente sulla Terra:** stessa tecnica, con le altezze del modello globale NOAA ETOPO 2022 (1 minuto d'arco, pubblico dominio: satelliti, rilievi e scandagli, con la superficie dei ghiacci) ridotte a 20 punti per grado, circa 5,6 km, in `public/dem/earth.bin`. Vanno da 0 a 7,4 km: il picco dell'Everest si abbassa perché ogni punto è la media di una cella di 3 km.
  - Sugli oceani l'altezza è quella del mare: i fondali sono esclusi perché l'acqua li copre e triplicherebbero il file (15 MB invece di 4,7). Così anche le terre sotto il livello del mare, come il Mar Morto, stanno a quota zero.
  - Il GeoTIFF è in numeri decimali compressi (deflate con predittore a virgola mobile): `demprep.mjs` lo decomprime da sé, senza librerie.
  - **Nuvole da vicino:** la mappa globale delle nuvole, che dall'orbita è dipinta sulla superficie con un piccolo spostamento di parallasse, da vicino diventa uno strato vero a 7 km di quota. Per ogni pixel si interseca il raggio con quella sfera: da sopra le nuvole coprono il terreno e proiettano la loro ombra lungo la luce del Sole; da sotto si vedono nel cielo, con la base più scura dove sono spesse, e sfumano nella foschia in lontananza. Tutte le nuvole stanno alla stessa quota e la mappa ha circa 10 km per pixel: la loro forma da vicino è illustrativa.
  - **Cielo dal suolo:** lo stesso guscio di Marte, con un termine in più per la luce diffusa più volte (che rende l'orizzonte biancastro e il cielo di giorno abbastanza chiaro da nascondere le stelle). Sotto un cielo di giorno spariscono anche i nomi delle stelle e dei pianeti, tranne Sole e Luna.
  - **Luci delle città:** da vicino il bagliore della mappa notturna si attenua e diventa irregolare (illustrativo), altrimenti coprirebbe tutto.
  - La foschia sul terreno è azzurrina, con spessore ottico verticale 0,2.
- **Voli consigliati:** per ogni corpo con il rilievo vero, una lista scelta a mano in `src/data/flights.ts` (luogo, quota della camera, distanza e direzione dello sguardo), con le coordinate dei nomi IAU e le quote controllate sul file di altezze. Un tocco porta la camera lì, girata verso il luogo (la rotazione `head` attorno alla verticale; il trascinamento segue gli assi ruotati) e inclinata per guardarlo, finché non si cambia quota. L'orologio va al momento più vicino, entro mezzo giorno solare, in cui sul luogo il Sole è basso (6–22°, 10–30° sulla Terra e 14–32° su Marte, dove l'aria lo attenua), preferendolo alle spalle o di lato; dove non sale mai abbastanza, come a Shackleton, al momento in cui è più alto. Poi il tempo si ferma.
- **Rilievo e crateri molto da vicino:** sono procedurali, cioè inventati con funzioni di rumore, e si attenuano dove arrivano i riquadri reali. Sulla Luna, che ha il rilievo vero, i crateri inventati sono più radi, deboli e consumati, con il bordo irregolare, e compaiono solo dove finiscono le foto reali (circa 166 m per pixel), cioè sotto i 15 km di quota; la scheda lo dice.
- **Nuvole terrestri:** mappa reale, con bordi resi più frastagliati dal rumore.
- **Dati delle schede:** valori fisici pubblicati (masse, raggi, periodi, temperature) in `src/data/bodies.ts` e `src/data/details.ts`.

- **Rotazione della Terra:** dal tempo siderale (`eqRotation`), non da `RotationAxis` di astronomy-engine: per la Terra quella funzione dà un angolo del polo che salta attorno al 2000 e girava il pianeta di mezzo giro nelle date precedenti.

### Fasce di asteroidi e di Kuiper

- **Dati:** `scripts/belts.py` interroga il catalogo NASA/JPL (Small-Body Database, dominio pubblico) e scrive `public/belts.bin` (330 KB) e `public/belts.txt` (nomi, 190 KB). Dentro l'orbita di Giove e tra i Troiani: tutti gli oggetti con magnitudine assoluta H sotto 13,5, cioè da circa 8 km in su. Oltre: tutti quelli osservati per più di un anno. In tutto 18.352. I corpi che l'app disegna già (Cerere, Vesta, Plutone…) sono esclusi.
- **Reale:** orbite e posizioni. I test le confrontano con JPL Horizons (Pallas e Sedna, 2026 e 2032). Le orbite sono ellissi fisse: precise per decenni, indicative dopo qualche secolo.
- **Inventato:** grandezza e luminosità dei punti, enormemente maggiori del vero, e i colori, che distinguono i gruppi. La scheda e le pagine lo dicono.
- **Gruppi:** Troiani, centauri e transnettuniani vengono dal JPL; plutini, classici e dispersi sono divisi qui solo per distanza media ed eccentricità, quindi in modo approssimato.
- **Diametri:** misurati se il JPL li ha; per sette oggetti grandi dagli articoli citati in `scripts/belts.py`. Per gli altri un intervallo dalla luminosità, tra superficie chiara e scura: un valore solo sarebbe ingannevole (Sedna risulterebbe grande il doppio).
- **Disegno:** `src/engine/belts.ts`. Un solo gruppo di punti; l'equazione di Keplero è risolta nella scheda grafica, il processore ricalcola solo l'anomalia media ogni 2.000 giorni simulati. Compaiono allontanandosi e spariscono vicino ai corpi, nel cielo delle costellazioni, a bordo e nei filmati (non nelle missioni). Il file si scarica solo la prima volta che servono.
- **Nell'elenco dei corpi** stanno nel sistema solare al loro posto: la fascia degli asteroidi prima di Cerere, quella di Kuiper prima di Plutone. Durante una ricerca vengono dopo i corpi trovati.
- **Calcolo:** `src/sim/belts.ts`, funzioni pure, anche per il grafico delle lacune di Kirkwood e per le pagine web.

## 4. Stelle, galassie e universo

- **Stelle:** [HYG Database 4.1](https://github.com/astronexus/HYG-Database) (CC BY-SA 4.0), 119.626 stelle con posizione, luminosità, colore e moto proprio (`scripts/stars.py`, `scripts/deepsky.py`). Il colore viene dall'indice B-V convertito in temperatura. Le stelle visitabili, Sole compreso, hanno il colore del corpo nero alla loro temperatura (`kToRgb` in `src/engine/engine.ts`): per questo il Sole appare bianco, com'è visto dallo spazio, e non giallo come lo fa sembrare l'atmosfera terrestre. La scheda del Sole lo spiega.
- **Costellazioni** (`src/sim/sky.ts`, `src/engine/sky.ts`, `src/ui/Heaven.tsx`):
  - **Linee:** cultura celeste "Modern (IAU)" di [Stellarium](https://github.com/Stellarium/stellarium/tree/master/skycultures/modern_iau) (CC BY-SA 4.0), figure di Sky & Telescope e IAU. `scripts/constellations.py` le converte in numeri di stella (`src/data/figures.ts`). Nomi e confini sono ufficiali, le linee no: la scheda lo dice.
  - **Testi:** scritti per l'app in `src/data/constellations.ts` (origine, autore, curiosità). Mese e latitudini di osservazione sono calcolati dalle stelle della figura.
  - **Distanze:** quelle di HYG. Dieci stelle delle figure non ne avevano (HYG le mette a 100.000 parsec): per sette si usa la media pesata delle parallassi di Hipparcos (nuova riduzione) e Gaia DR3, dall'[archivio ESA Gaia](https://gea.esac.esa.int/archive/); per Beta Phoenicis, Mu Sagittarii e Mu Cephei una stima. Oltre circa 800 anni luce l'app scrive "circa" e due cifre.
  - **Di lato:** la camera parte dal Sole e ruota attorno a un punto a metà della profondità della figura; le posizioni sono quelle vere in 3D. Lo sfondo della Via Lattea resta quello visto dalla Terra, attenuato.
  - **Nel tempo:** moto proprio misurato, in linea retta e a velocità costante, fino a 100.000 anni prima e dopo. È un'approssimazione: trascura l'orbita attorno alla galassia.
  - **Nascosti:** in questa vista non si disegnano Sole, Luna e pianeti. Nello Zodiaco Sole e pianeti sono segni luminosi: posizioni calcolate, dimensioni e luce no.
  - **Zodiaco:** il cammino del Sole è il piano dell'orbita terrestre (y = 0 nel sistema dell'app). Le date in cui il Sole sta in ogni costellazione vengono dalle effemeridi e dai confini ufficiali (`sunStays` in `src/sim/borders.ts`); quelle degli oroscopi sono le convenzionali.
  - **Cielo di stasera** (`src/sim/horizon.ts`, `src/engine/tonight.ts`): orizzonte, altezza e direzione dal tempo siderale e dalle coordinate del luogo; la Luna è vista dal punto esatto, con la fase calcolata. Un test confronta Sole, Luna, Venere e Giove con `Horizon` di astronomy-engine (entro 0,15°). Non c'è la rifrazione dell'aria (mezzo grado all'orizzonte). Sole, Luna e pianeti sono ingranditi. Il terreno è un velo disegnato: niente montagne o edifici.
  - **Calendario del cielo** (`src/sim/events.ts`, testi in `src/data/events.ts`, pannello `src/ui/Almanac.tsx`): tutto è calcolato sul dispositivo, in un worker, per il luogo scelto. Eclissi, elongazioni, opposizioni, fasi e stagioni da astronomy-engine; gli incontri tra Luna, pianeti e sei riferimenti luminosi sono cercati da noi. Per ogni evento si sceglie il momento migliore: buio e abbastanza alto sull'orizzonte. Quello che da lì non si vede è escluso, come le eclissi di Luna solo di penombra.
  - **Stazione Spaziale** (`src/station.ts`, `src/sim/station.ts`, pannello `src/ui/Station.tsx`):
    - **Orbita:** elementi medi letti direttamente dal browser quando si apre la Stazione o il cielo di stasera, al massimo ogni 3 ore. Tre fonti in ordine: ARISS (testo TLE), CelesTrak (JSON), Where the ISS at. Ne servono più d'una perché CelesTrak rifiuta (403) la seconda richiesta dallo stesso indirizzo entro due ore: in casa o su rete mobile capita spesso. Restano in `localStorage`, quindi l'elenco funziona anche senza rete; oltre 14 giorni non si usano. È l'unico dato dell'app preso da un altro sito: non parte alcuna informazione sul luogo.
    - **Calcolo:** SGP4 per orbite basse, scritto da noi (`satellite.js` porta con sé moduli WebAssembly, un rischio per iPadOS 15). Confrontato con `satellite.js` 7.2: 2 metri di differenza anche a 14 giorni. Confrontato con JPL Horizons da Roma: 0,2-0,4° al massimo, circa un secondo.
    - **Passaggi:** Stazione sopra 10°, illuminata (ombra conica della Terra), Sole sotto -5°, almeno 40 secondi. L'elenco copre 10 giorni.
    - **In 3D** (`src/engine/station.ts`, dati in `src/data/station.ts`, scheda `src/ui/IssCard.tsx`): il modello della NASA, da 44 MB a circa 3 (`scripts/stationmodel.mjs`), con ogni modulo separato e con nome. Ogni pezzo compare alla data del suo arrivo; P6, Leonardo e due adattatori cambiano posto come nella realtà. Nauka, Prichal, BEAM, Bishop e i pannelli arrotolabili sono nostri: dimensioni vere, dettagli semplificati, orientamento di Nauka indicativo.
    - **Posizione e assetto:** SGP4 fino a 14 giorni dalla misura; per altre date un'orbita tipica (forma giusta, punto indicativo, e la scheda lo dice). Muso nel verso del moto, ali girate verso il Sole attorno alla trave (l'inclinazione fine delle singole ali è trascurata). La telecamera è agganciata all'assetto della Stazione, così la Terra resta sempre in basso.
    - **Peso del disegno:** sotto la Stazione il suolo scorre di chilometri a fotogramma, quindi ogni fotogramma perso si vede. I pezzi che girano insieme sono fusi per materiale (`fuse` in `src/engine/station.ts`: ogni punto sa a che pezzo appartiene, posto e presenza stanno in un'uniforme): circa 100 disegni a fotogramma invece di 750. Quando c'è lo strato nitido la Stazione si disegna solo lì (`alone` in `shipLayer.ts`). Tutti i pezzi, il Sole e la Luna vanno alla scheda grafica prima di partire (`warmIss`), e nei racconti la durata dei fotogrammi è livellata. Con il tempo che scorre la vista della Stazione si ridisegna a ogni fotogramma, non due volte al secondo. Sul telefono, a qualità alta, la Terra in movimento usa i pixel della qualità media (`eased` nel motore); da ferma li riprende tutti.
    - **Pezzi al loro posto:** il modello NASA mostra la Stazione di oggi; i pezzi che prima stavano altrove (PMA-3, magazzino di Kibo, Canadarm2, Leonardo, prima coppia di ali) hanno il posto di allora, approssimato (`FIRST`, `MOVES`, `PMA3`). Nel racconto ogni pezzo finisce di arrivare entro la sua tappa, e anche i traslochi si vedono: P6 vola dalla cima all'estremità della trave, gli adattatori fanno posto al modulo che arriva e tornano sulla sua punta (percorsi illustrativi). `scripts/iss.mjs` controlla che a 25 date e alla fine di ogni tappa nessun pezzo resti staccato.
    - **Tocco:** toccando il modello si apre la scheda. `onStation` manda un raggio nel punto toccato e sei attorno, con tolleranza da dito.
    - **Visita delle parti:** ogni parte (`PARTS`) ha il giorno in cui era completa (`on`) e i suoi pezzi (`hot`). Durante la visita la Stazione è quella di quel giorno, qualunque sia la data scelta, e i pezzi sono tinti d'arancione nello shader (presenza 2 in `uP`): il colore è un'evidenziazione, non quello vero. Le ali contano dal 2009, quando c'erano tutte e otto.
    - **Interno** (`src/engine/inside.ts`, stanze e testi in `src/data/inside.ts`, `src/ui/Inside.tsx`, indirizzo `?inside=<stanza>`):
      - **Che cosa è vero:** posto, dimensioni e collegamenti dei moduli, presi dal modello esterno. Gli arredi sono nostri, semplificati, ispirati alle foto NASA; la loro disposizione è indicativa. Le foto (`ins…` in `src/data/missions.ts`, 8 MB in tutto) sono NASA, con il solo bordo bianco tagliato.
      - **Disegno:** ogni modulo è una sola maglia con una trama comune disegnata all'avvio su canvas. La luce delle lampade è calcolata una volta per vertice (`put`), senza ombre né luci in tempo reale: pochi disegni, adatti al telefono. Sta sullo strato nitido (`SHIP`), oppure anche nell'immagine principale se quello è spento.
      - **Finestre:** sono buchi nella maglia. Fuori si vede la Terra dell'app, con la data e la posizione vere. Il resto della Stazione si disegna solo da Cupola, Kibo e Nauka, senza i moduli in cui ci si trova (`BALCONY`). Quando nessuna finestra vicina può essere nell'inquadratura (`sees`), Terra, stelle e bagliori non si disegnano affatto (`blind`, `paint` nel motore): con la GPU simulata il fotogramma costa meno della metà.
      - **Finestre in vista, sul telefono:** prima si disegna la stanza (`ShipOutput.first`), poi la Terra, che salta i punti già coperti (`MASK` negli shader). Stanza e Stazione esterna usano una profondità normale invece di quella logaritmica (`plainDepth`): la scheda grafica scarta da sola ciò che è nascosto. Guardando attorno piano, lo sfondo si disegna metà per volta e l'altra metà si ruota verso la vista attuale (`halves`); muovendosi in fretta, si disegnano fino al 30% di punti in meno per lato (`soften`). Niente aloni (bloom) all'interno. Nella Cupola, con la GPU simulata, un fotogramma passa da circa 1240 a 840 ms.
      - **Moduli piccoli:** Poisk, Rassvet, Prichal, BEAM e Bishop hanno misure da Wikipedia e RussianSpaceWeb. La posizione dei due portelli di Poisk e gli arredi di Rassvet sono indicativi: le fonti lette danno numero e larghezza dei primi, e per i secondi il progetto.
      - **Scheda:** intera, senza testo (solo titolo e piantina) o ridotta a una riga (`slim` in `App.tsx`); con la riga la vista torna al centro dello schermo.
      - **Movimento:** le stanze formano un albero con radice Unity; `route` dà i punti da passare, `within` tiene chi galleggia nello spazio libero. Sguardo e corpo seguono una molla senza rimbalzo (`spring`); alzato il dito, la testa continua a girare un poco (`drop`). `src/data/inside.test.ts` controlla che nessun percorso attraversi una parete.
    - **Racconti** (`src/data/sagas.ts`, `stageIss` e `runIss` nel motore): "La costruzione" fa scorrere le date dei pezzi mentre la Stazione vola per cinque minuti sul lato illuminato (posizione indicativa; i pezzi scivolano al loro posto, i veicoli che li portavano non sono disegnati). "Il giro del mondo in 93 minuti" è un giro vero, dalle 04:10 alle 05:49 UTC del 28 dicembre 2026, calcolato dall'orbita misurata il 25 e scritta nel codice.
    - **Stimato:** la luminosità, da una magnitudine tipica di -1,8 a 1.000 km e dall'angolo con il Sole. Il punto disegnato è più grande del vero.
  - **Stelle cadenti:** nove sciami, con longitudine solare del massimo, radiante e frequenza dall'elenco dell'International Meteor Organization. La frequenza è quella tipica, ridotta per l'altezza del radiante: gli anni veri variano. Le scie disegnate sono illustrative.
  - **Eclissi disegnate:** la parte di Sole coperta è calcolata dal punto esatto sulla Terra e confrontata in un test con astronomy-engine. L'ombra sulla Luna ha posizione e larghezza calcolate; colore rossastro e corona solare sono illustrativi.
  - **Città:** 42.955 località di [GeoNames](https://www.geonames.org) (CC BY 4.0): nel mondo sopra i 15.000 abitanti, in Italia anche i centri piccoli, con i nomi italiani. `scripts/cities.py` produce `public/names/cities.bin` (556 KB), caricato solo aprendo la scelta del luogo.
  - **Puntamento** (`src/engine/sensors.ts`): angoli del dispositivo dall'evento `deviceorientation`; su iPhone e iPad il nord viene da `webkitCompassHeading`, altrove da `deviceorientationabsolute`. La bussola dà il nord magnetico: la correzione è il World Magnetic Model 2025 di NOAA e British Geological Survey (pubblico dominio, `src/data/wmm.ts`), provata sui valori ufficiali. Trascinando si corregge a mano. Vale fino al 2030, poi va aggiornato.
  - **Permessi:** posizione e sensori funzionano solo su https (o localhost). La posizione, arrotondata a 0,01°, resta in `localStorage`; senza permesso si parte dalla città del fuso orario.
  - **Confini:** quelli di Delporte (1930), adottati dall'IAU, dallo stesso file di Stellarium (elenco di P. Barbier, pbarbier.com). Sono archi nelle coordinate del 1875, portati al 2000 con la precessione IAU 1976. Un test controlla che le stelle con un nome cadano nella costellazione indicata da HYG.
  - Le nebulose e le galassie sono assegnate alla costellazione delle stelle di catalogo più vicine in cielo.
- **Galassie:** posizioni reali dal 2MASS Redshift Survey (43.412 galassie).
- **Quasar:** posizioni reali da un campione di SDSS DR16Q (40.584 quasar).
- **Esopianeti:** [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu), 6.451 pianeti in 4.842 sistemi. Orbite e dimensioni sono reali; l'aspetto della superficie è inventato in base a temperatura e dimensione.
- **Cosmologia:** modello ΛCDM piatto con i parametri Planck 2018 (`src/sim/cosmos.ts`). Lo usano espansione dell'universo, età, redshift e distanze comoventi.
- **Galassie viste da vicino:** non sono fotografie. Ogni galassia ha una mappa vista di faccia generata da parametri (bracci, barra, rigonfiamento, polvere), percorsa poi come un volume sottile. Le stelle al loro interno sono inventate una per una, ma con la densità giusta nel complesso.
- **Nebulose:** volumi di rumore 3D precalcolati e percorsi dal raggio di vista (ray marching). Le forme sono illustrative; colori e dimensioni seguono la descrizione dell'oggetto reale.
- **Buchi neri:** per ogni pixel si integra all'indietro il percorso della luce nello spazio curvo di un buco nero che non ruota (Schwarzschild), con il disco di accrescimento, l'effetto Doppler e lo spostamento verso il rosso gravitazionale. Lo sfondo piegato viene da una cubemap catturata attorno al buco nero. Masse e distanze sono reali; aspetto e luminosità del disco sono adattati per essere visibili.
- **Confine dell'universo osservabile:** la sfera è illustrativa.

## 5. Tempo, nascite e fini

- **Grandezza delle schede** (`src/ui/sheet.tsx`): normale, a tutto schermo o ridotta a una riga. A tutto schermo, scegliere qualcosa che si vede nella scena riporta la scheda alla grandezza normale; Esc e il tasto indietro anche. Tour, missioni e filmati a tutto schermo elencano le tappe.
- **Ora del giorno:** si cambia dalla barra del tempo (`Clock` in `App.tsx`), in UTC come l'ora mostrata, con accanto l'ora del dispositivo. Dopo il cambio il tempo riparte alla velocità reale, o resta fermo se era fermo.
- **Velocità del tempo:** fino a 1 anno al secondo le orbite seguono la data. Oltre avanzano piano, altrimenti la luce lampeggerebbe; a 10 anni al secondo seguono ancora la data se si guarda dal Sole, da un pianeta esterno o da una cometa.
- **Polvere attorno ai corpi nascenti:** il raggio si ferma sul contorno vero del corpo, irregolare o schiacciato (`body` in `genesisShaders.ts`), non su una sfera.
- **Buchi neri nei filmati:** compaiono sfumando (`seen` in `holeAt`, distanza da 3000 a 300 raggi in `deep.ts`).

- `src/sim/life.ts` descrive nascita, crescita e fine di ogni corpo come funzioni pure del tempo.
- `src/data/stories.ts` contiene le tappe e i testi dei filmati.
- `src/engine/genesis.ts` disegna nubi, dischi, getti, detriti ed esplosioni.
- **Date:** per il sistema solare vengono dalla cronologia delle meteoriti e dalla letteratura. Per le stelle sono età pubblicate o valori tipici. I filmati con date incerte sono segnati come "stima".
- **Aspetto durante la formazione:** è una ricostruzione basata sui modelli scientifici, non un'osservazione.
- **Buchi neri:**
  - Le stelle sopra circa 20 masse solari finiscono in un buco nero (`BH_MASS`); il confine reale è incerto.
  - Cygnus X-1 nasce da un collasso quasi senza esplosione, circa 5 milioni di anni fa (stima).
  - Sagittarius A\* cresce da un seme di circa 100.000 masse solari. Il seme e la sua crescita sono una ricostruzione indicativa.
- **Epoche della Terra:** oceano di magma, oceani, vita, luci delle città e glaciazioni globali (`earthAt` in `src/sim/cosmos.ts`). Nel passato i continenti restano nella posizione di oggi.
- **Schede nel tempo:** `src/data/epochs.ts` dice in che fase è il corpo alla data mostrata, con un nome e un breve testo in due lingue. Le fasi si ricavano dalle stesse funzioni di `life.ts` e `cosmos.ts` che decidono l'aspetto, quindi testo e immagine coincidono. Le fasi stimate sono segnate "stima".
  - Nei dati seguono la data l'età, le dimensioni, la luce ricevuta e, per le stelle, temperatura e luminosità.
  - Gli altri valori, come atmosfera, temperatura media e rotazione dei pianeti, sono quelli di oggi e sono segnati "oggi".
  - Le epoche della Terra seguono la scala geologica in forma semplificata; Marte con l'acqua e Saturno senza anelli sono ipotesi correnti e lo dicono.
- **Futuro:** è uno scenario plausibile. Per esempio, la fusione con Andromeda ha circa una probabilità su due.
- **Foto dal suolo:** 18 panorami veri di Luna (Apollo) e Marte (da Viking 1 a Perseverance), scaricati dalla NASA Image and Video Library e ridotti a 8000 px di larghezza al massimo con `scripts/ground.mjs`; nessun altro ritocco nostro.
  - Licenza: la NASA in genere non rivendica diritti sulle sue immagini e il JPL ne permette l'uso citando la fonte; autore e pagina originale sono accanto a ogni foto. Restano fuori le immagini JAXA, cinesi e sovietiche (Venera compresa), di cui non è chiara la licenza.
  - Dati in `src/data/ground.ts`: luogo (preciso a pochi chilometri), angolo coperto e altezza dell'orizzonte, letta a occhio sull'immagine. L'angolo è documentato dalla NASA per i panorami completi e pochi altri; dove è stimato (`est`) la foto lo dice.
  - La didascalia segnala i ritocchi della NASA: cielo nero ripulito (Apollo 15–17) e colori bilanciati o accentuati.
  - Le foto piatte stanno accanto al testo sugli schermi larghi, sopra il testo su telefoni e tablet in verticale.
  - Visore (`src/ui/Pano.tsx`): la foto è l'interno di un cilindro di angoli, disegnata da uno shader su una tela separata, solo quando qualcosa si muove.
- **Foto delle missioni:** 56 immagini di sonde e telescopi per 45 corpi (`src/data/missions.ts`): 36 dalla stessa raccolta NASA, 20 da ESA/Hubble, ESA/Webb ed ESO. Sono preparate dallo stesso script: al massimo 2600 px (2200 per il cielo profondo, 4000 per Andromeda, 4800 per Saturno), più una miniatura. Unico intervento nostro: riduzione e due ritagli, la versione a colori naturali di Venere e i margini bianchi della foto di Titano.
  - Maat Mons, su Venere, non è una fotografia ma una veduta calcolata dai dati radar di Magellano, con altezze esagerate e colori simulati: la didascalia lo dice.
  - Le due immagini dell'Event Horizon Telescope sono ricostruite da onde radio: il colore è aggiunto. Le galassie e i buchi neri che si esplorano in 3D restano ricostruzioni nostre.
  - Licenza: come sopra; la Grande Macchia Rossa è un'elaborazione di Kevin M. Gill con licenza CC BY, indicata accanto alla foto. Per Webb e Hubble si riporta il credito congiunto con ESA e CSA. Le immagini dei siti ESA/Hubble, ESA/Webb ed ESO (comprese quelle dell'Event Horizon Telescope) sono CC BY 4.0: credito completo, licenza e pagina originale sono accanto alla foto.
  - La didascalia dice quando i colori sono accentuati, aggiunti o rappresentano luce invisibile, e quando la foto è una composizione.
  - Si aprono in piano, su una tela 2D, con zoom e spostamento.
- **Tour guidati:** `src/data/tours.ts` mette in fila tre tipi di tappe: filmati già presenti (interi o solo alcuni capitoli), voli radenti consigliati e scene con un commento proprio. Il motore (`playTour`, `runTour` in `src/engine/engine.ts`) porta la vista da una all'altra; qualsiasi altro spostamento chiude il tour. Distanze, posizioni e rilievi sono quelli dell'app; le tappe ricostruite o stimate portano la dicitura "ricostruzione o stima". Nel tour delle lune ogni tappa inquadra un punto scelto della superficie (`at`): `litDay` sposta la data al momento più vicino, entro mezza orbita, in cui il Sole lo illumina bene, così pianeta e lune stanno dove l'app li calcola per quel giorno. I pennacchi di Io e i getti di Encelado non sono disegnati, e il commento lo dice.

## 6. Astronavi e viaggi

- **Modelli:** tutte le navi sono costruite nel codice con geometrie semplici (`src/engine/ships.ts`). Le texture degli scafi (pannelli, rivetti, tubi dei radiatori) sono disegnate su canvas, senza file esterni.
- **Fisica dei viaggi:** è in `src/sim/voyage.ts`.
  - Accelerazione propria costante con la relatività speciale: tempo a bordo e tempo sulla Terra sono calcolati separatamente.
  - Le stelle si spostano e cambiano colore per l'aberrazione e l'effetto Doppler.
  - Le navi con motore si girano a metà strada per frenare.
- **Tabella delle navi:**

| Nave | Tipo | Base |
|---|---|---|
| Pioniera | reale | sonda a 17 km/s, come Voyager 1 |
| Brezza | teorica | vela spinta da laser a 0,2 c; in realtà non potrebbe frenare |
| Dedalo | teorica | fusione a impulsi, 0,1 c, ispirata al Progetto Daedalus |
| Aurora | teorica | antimateria a 1 g costante |
| Meridiana | fantasia | curvatura a 1.000 c |
| Soglia | fantasia | wormhole, un minuto per qualsiasi distanza |

- **Interni:** cabine, tunnel del wormhole e bocca del wormhole sono inventati.
- **Suono:** sintetizzato nel browser (`src/engine/sound.ts`), senza file audio.

### Missioni reali

- **Traiettorie:** da [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), scaricate da `scripts/missions.mjs` e ridotte ai soli punti necessari (circa 450 KB in tutto). Posizione e velocità di ogni punto; in mezzo una curva di Hermite. Errore ammesso: un decimillesimo della distanza dal Sole, un millesimo di quella dal pianeta. Le date dopo quelle misurate, e tutto Pioneer 10 dopo il 2003, sono calcolate.
- **Hayabusa2 attorno a Ryugu:** Horizons lì segue solo l'asteroide. Si usano i file di navigazione della JAXA (kernel SPICE, CC BY 4.0), letti da `scripts/hayabusa2.py`. Si interrompono per uno o due giorni a ogni discesa: i due contatti sono aggiunti nel luogo e all'ora pubblicati.
- **Apollo 11** (`scripts/apollo.mjs`): nessun archivio ne conserva la traiettoria (Horizons ha solo il terzo stadio del razzo). È **ricostruita** dalle tabelle 7-II e 7-VII del Mission Report del 1969 e da Apollo by the Numbers. Tra un dato e il successivo la navicella cade liberamente sotto la gravità di Terra, Luna e Sole; la velocità di partenza è cercata in modo che arrivi dove dice il rapporto. Verifica: la velocità trovata coincide con quella scritta entro lo 0,3% e la direzione entro 0,2 gradi. Attorno alla Luna l'orbita è adattata ai dati; discesa e salita di Eagle sono curve regolari tra dati veri. Il percorso segue gli astronauti: Columbia, poi Eagle, poi di nuovo Columbia.
- **Vicino a un corpo** la traiettoria è misurata dal suo centro e sommata alla posizione che quel corpo ha nell'app, sfumando dentro e fuori (`src/sim/probes.ts`): così le distanze dei sorvoli sono giuste anche se il pianeta dell'app è qualche migliaio di chilometri fuori posto. Le lune con orbite medie (Titano, Encelado, Tritone) non sono dove la sonda le incontrò davvero. Vicino al suolo lunare la quota di Eagle segue il rilievo disegnato (`grounded` nel motore).
- **Modelli** (`public/craft`, 4,5 MB, preparati da `scripts/craft.mjs`): quelli pubblicati dalla NASA (NASA 3D Resources e science.nasa.gov, senza copyright), girati, alleggeriti e compressi; abbiamo cambiato qualche colore (Galileo, pannelli di Dawn e OSIRIS-REx) e reso lucide le parti metalliche. Columbia viene dal modello Apollo-Soyuz. Hayabusa2 e Orion sono costruiti da noi (`src/engine/probes.ts`), con dimensioni vere e dettagli semplificati, perché non esiste un modello libero. L'orientamento è semplificato: antenna verso la Terra, pannelli o scudo verso il Sole, Apollo nel verso del moto.
- **Inquadratura:** la vista si allontana da sola quando la sonda uscirebbe dalla parte di finestra lasciata libera dal pannello (`room`). Attorno ai pianeti il tempo rallenta dove la sonda è vicina e veloce (`beat`). Per il telescopio Webb la vista ruota con la Terra, altrimenti l'orbita attorno a L2 non si vedrebbe.
- **Foto:** elenco per missione e tappa in `pics` (`src/data/journeys.ts`). Le due di Ryugu sono ricavate da noi dai file FITS della camera ONC (JAXA, CC BY 4.0): solo contrasto. Le foto sul sito della JAXA non si possono usare: ne vieta la modifica e l'uso commerciale.
- **Schede tecniche:** `src/data/craft.ts`, valori arrotondati dalle pagine e dai press kit delle agenzie.
- **Tappe e testi:** `src/data/journeys.ts`. Accanto alla sonda il tempo rallenta attorno al punto più vicino. Controlli in `src/sim/probes.test.ts` e `scripts/journeys.mjs`.

## 7. Come sono state prodotte le immagini

Nessuna immagine è stata generata con intelligenza artificiale.

| Tipo di immagine | Provenienza |
|---|---|
| Mappe di pianeti e lune | mappe pubblicate (vedi sezione 3), solo convertite, ridimensionate e, per i riquadri, fuse con la mappa di base |
| Galassie, nebulose, buchi neri, nubi di formazione, dischi, getti ed esplosioni | calcolate in tempo reale dagli shader |
| Rilievo fine, crateri piccoli, superfici degli esopianeti, dettaglio delle nuvole | procedurali |
| Texture delle navi | disegnate dal codice su canvas |

## 8. Dati pesanti fuori da git

- **`raw/small/`** (circa 1,6 GB, cancellabile): originali di asteroidi e comete. Indirizzi: `planetarymaps.usgs.gov/mosaic/` (`Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.tif` come `vesta.tif`, `Vesta_Dawn_HAMO_DTM_DLR_Global_48ppd.tif` come `vesta_dtm.tif`), `svs.gsfc.nasa.gov/5069` (`bennu_OLA_v21_PTM_very-high.glb` come `bennu.glb`, mosaico dell'albedo come `bennu.tif`), `github.com/nasa/NASA-3D-Resources` (Eros), `pdssbn.astro.umd.edu/holdings` (67P `cg_spc_shap5_097k_cart.wrl` come `67p.wrl`, Arrokoth `arrokoth_porter_2024_v01.obj` come `arrokoth.obj`).

- **`raw/missions/`** (cancellabile): risposte di JPL Horizons; lo script le riscarica.
- **`raw/hyb2/`** (cancellabile): file della JAXA, indirizzi in testa a `scripts/hayabusa2.py`. **`raw/craft/`** (cancellabile): modelli originali della NASA, nomi in `scripts/craft.mjs`. `raw/small/ryugu.obj`: `SHAPE_SFM_49k_v20180804.obj` da `data.darts.isas.jaxa.jp/pub/hayabusa2/paper/Watanabe_2019/`.
- **`raw/`:** è escluso da git. Contiene i file originali scaricati: mappe, cataloghi e riquadri NASA (`raw/hd`, circa 2,7 GB). Gli indirizzi per riscaricarli sono in testa agli script che li usano.
- **`public/`:** contiene i file già pronti che l'app carica (`textures/`, `tiles/`, cataloghi `.bin`). Questi sono in git.

## 9. Browser supportati

- La build è tradotta per Safari 15, Chrome 100 e Firefox 100 (`build.target` in `vite.config.ts`). Senza, il codice di Three.js contiene sintassi che Safari capisce solo dalla 16.4 e la pagina resta nera. Serve comunque WebGL2.
- `src/gunzip.ts` scompatta altezze, forme e traiettorie: dove manca `DecompressionStream` (Safari prima della 16.4) carica la libreria fflate, inclusa in Three.js.
- Un piccolo script in `index.html`, in sintassi vecchia, mostra un messaggio se il programma non parte.
- Provato con il WebKit 15.4 di Playwright 1.22, che non ha WebGL2: tutto tranne il disegno 3D.

## 10. Avvisi di nuova versione

- La build scrive `version.json` con il numero di versione (`vite.config.ts`). `src/update.ts` lo legge quando si torna sulla pagina dopo almeno 10 minuti, o quando un pezzo del programma non si carica più. Se il numero è più alto compare la riga "Aggiorna", mai durante filmati, tour, viaggi o costellazioni.
- Ad app chiusa: `public/sw.js`, registrato solo da chi accende "Avvisami delle nuove versioni". Usa Periodic Background Sync, che esiste solo in Chrome e simili e solo per l'app installata su https; la frequenza la decide il browser. Non serve un server e non si raccoglie nulla. Per i soli avvisi il service worker non intercetta le richieste e non conserva pagine: nella cache c'è solo l'ultima versione aperta e la lingua.

## 11. Uso senza rete

- Si accende in Impostazioni; chi non lo chiede non scarica nulla in più. Serve https.
- **Cosa c'è nella copia:** la build scrive `offline.json` con percorso, peso e impronta dei file scelti (`KEEP` in `vite.config.ts`): programma, stelle, galassie, nomi, città, forme, missioni, modelli delle sonde, miniature, mappe a 2k e alcune a 4k. Restano fuori foto, mappe a 8k, riquadri da vicino (`tiles/`) e altezze (`dem/`). Un file nuovo in `public/` che serve all'avvio va aggiunto a `KEEP`.
- **Scaricamento** (`src/offline.ts`): in una cache nuova, che sostituisce la vecchia solo quando è completa. Con una versione nuova si riscaricano solo i file con impronta diversa.
- **Risposte** (`public/sw.js?offline`): la pagina arriva sempre dal sito se la rete risponde entro 6 secondi, altrimenti dalla copia; in quel caso anche gli altri file vengono dalla copia, per non mescolare due versioni. Una mappa che manca nella misura chiesta è sostituita dalla più grande presente.
- Il browser può cancellare la copia se lo spazio manca o, su Safari, se il sito non è installato e non si apre da giorni: l'app se ne accorge e la riscarica.

## 12. Tasto indietro

- `src/ui/nav.ts` tiene una pila di passi, ognuno con il modo di annullarlo, in parallelo alla cronologia del browser (`history.pushState`, senza cambiare indirizzo). Il gesto di Android usa la stessa cronologia, quindi non c'è un gesto nostro.
- Un pannello diventa un passo con `useStep(aperto, chiudi)`. I cambi di scena (corpo, cielo, tour, filmato, missione, viaggio) li riconosce `src/ui/scene.ts`: tour, filmati e missioni si riaprono dal punto in cui erano (`bookmark` in `engine.ts`) solo se si lasciano andando altrove, non se si chiudono; i viaggi non si riaprono. Un pannello nuovo a tutto schermo va collegato con `useStep`.
- "Avanti" del browser non ripete i passi. La freccia compare solo nell'app installata (`?alone` nell'indirizzo la simula).

## 13. Pagine per i motori di ricerca

- `src/seo/pages.ts`, chiamato da `vite.config.ts` a fine build, scrive l'app in `/it/` e `/en/`, una pagina per ogni corpo e missione (`/it/scopri/…`, `/en/explore/…`), `sitemap.xml` e `robots.txt`. I testi sono quelli delle schede: non c'è nulla da aggiornare a mano. Le pagine sulle funzioni (fasce di asteroidi, eclissi, stelle cadenti, zodiaco, astronavi, tour, volo radente, nascite) sono scritte in `src/seo/topics.ts`, con date e tempi calcolati a ogni build per Roma e Londra: invecchiano se non si pubblica per molti mesi.
- L'indirizzo del sito è `SITE` in quel file. `index.html` contiene i segnaposto `<!--head-->` e `<!--read-->`.
- Indirizzi diretti: `?go=<corpo>`, `?mission=<id>`, `?con=<sigla>`, `?sky`, `?night`, `?calendar`, `?iss`, `?eclipse=<aaaa-mm-gg>`, `?zodiac`, `?tours`, `?tour=<id>`, `?trip=<corpo>`, `?fly=<corpo>&n=<numero>`, `?story=<corpo>&film=<id>`, `?belt=<main|kuiper>` (con `&rock=<numero>` per un oggetto).
- `public/google….html` è la verifica di Google Search Console: va lasciato, altrimenti il proprietario perde l'accesso ai dati.

## 14. Statistiche anonime

Servono a capire che cosa piace e se chi visita ritorna, senza poter riconoscere nessuno e quindi senza banner. La pagina `privacy/` (testi in `src/seo/topics.ts`) dice le stesse cose a chi visita: **se cambia qualcosa qui, va corretta anche lì**.

- **Nel browser** (`src/stats.ts`):
  - Ogni visita ha un codice casuale che sta solo in memoria. Dopo mezz'ora senza toccare nulla ne comincia un'altra.
  - In `localStorage` (`visits`) restano numero di visite, prima e ultima data. Al server va solo il gruppo: 1ª, 2ª-5ª, 6ª-20ª, oltre; ritorno in giornata, entro una settimana, un mese, dopo; prima visita del giorno o del mese. Così si contano i visitatori diversi senza un identificativo. Dopo 13 mesi il conto riparte.
  - Si annota che cosa si apre, una volta per visita: un corpo dopo quattro secondi, la tappa raggiunta di tour e missioni, viaggi, funzioni. Le stelle del catalogo contano come una sola. **Mai** luogo, coordinate o parole cercate.
  - Niente conteggio con Do Not Track, Global Privacy Control, la scelta in Impostazioni (`stats` = 0) o un browser automatico (`navigator.webdriver`: gli script di prova non sporcano i dati).
- **Nelle pagine per i motori di ricerca:** una riga di JavaScript conta la lettura e il sito di provenienza, senza codice di visita.
- **Sul server** (`server/stats.mjs`, Node senza dipendenze, in un container a parte):
  - Accetta solo campi e valori previsti; non legge indirizzi IP e usa il nome del browser solo per scartare i robot.
  - Le visite aperte stanno in memoria. Finite da 40 minuti diventano numeri nella tabella `tot` (giorno, prima visita o ritorno, tipo, nome, quantità) e spariscono. Su disco (SQLite, volume `stats`) ci sono solo totali, cancellati dopo 25 mesi. Un'interruzione brusca perde le visite in corso.
  - Limiti contro chi invia dati inventati: 100 richieste al secondo, 5.000 visite aperte, 400 nomi diversi al giorno per tipo. Chi vuole può comunque gonfiare i numeri: sono indicativi.
- **Pannello** (`server/admin.html`, indirizzo `/admin/`): utente in `ADMIN_USER` (`admin` se manca) e password in `ADMIN_PASSWORD`, almeno 10 caratteri, nel file `.env`; senza password resta chiuso. Se l'accesso è sbagliato non dice quale dei due. L'accesso usa un cookie tecnico del solo proprietario, valido 30 giorni; cambiare utente o password lo annulla. I nomi vengono da `labels.json`, scritto a ogni build.
- **Registri di nginx:** senza indirizzi IP, browser e pagina di provenienza (`nginx.conf`). Quelli di Apache sulla VPS dipendono dal proprietario (README).
- **Base:** linee guida del Garante del 10 giugno 2021 (statistiche aggregate, un solo sito, nessuna individuazione del singolo). Un identificativo permanente per visitatore è stato scartato: richiederebbe il consenso. Non è un parere legale.
