# Universe

Explore the universe in 3D in your browser: planets, stars, galaxies, real space missions, guided tours and tonight's sky. In Italian and English, free, without ads or accounts.

**Open it: https://universe.4allis.it**

- Fly from the Earth to the edge of the observable universe, and move time by billions of years.
- Ride beside real probes on their true paths, and go inside the International Space Station, the Apollo ships, Orion, the Soyuz and Crew Dragon.
- See the constellations, the planets and the Station's passes above your own town.

Built with TypeScript, Three.js and React. What is measured and what is imagined is always said, in the app and in [docs/TECNICHE.md](docs/TECNICHE.md). The code is under the [AGPL-3.0](LICENSE), the texts under CC BY-SA 4.0, material by others under its own terms: see [LICENSES.md](LICENSES.md). To take part, read [CONTRIBUTING.md](CONTRIBUTING.md).

The rest of this page is in Italian.

---

Esploratore 3D dell'universo nel browser (italiano/inglese). App statica: TypeScript, Three.js (WebGL2), React.

## Avvio
In casa: `docker compose up -d` serve `dist/` su http://<host>:8099 (`PORT=…` cambia porta, `BIND=127.0.0.1` limita a questa macchina). `dist/` va prima generata, vedi Sviluppo. Per un server pubblico vedi la sezione seguente.

## Pubblicazione su VPS (Docker + Apache, per esempio con aaPanel)
Schema: Internet → Apache con HTTPS → `127.0.0.1:8099` → container nginx. Il sito è fatto di file statici; un secondo container, piccolo, tiene le statistiche anonime. Servono Git, Docker con il plugin compose e circa 2 GB liberi su disco per la compilazione.

**1. DNS.** Crea un record `A` (e `AAAA` se la VPS ha IPv6) per un sottodominio, per esempio `universo.example.com`, verso l'IP della VPS.

**2. Container.**

    git clone git@github.com:lejubila/universe.git
    cd universe
    docker compose -f docker-compose.vps.yml up -d --build
    curl -I http://127.0.0.1:8099          # deve rispondere 200

- Se il repository è privato, crea una chiave sulla VPS (`ssh-keygen -t ed25519`) e aggiungi la parte pubblica su GitHub in Settings → Deploy keys, in sola lettura.
- Porta 8099 occupata: `echo PORT=8101 > .env`, poi ripeti `up` e usa la nuova porta anche nel proxy.
- **Utente e password del pannello statistiche:** nel file `.env` della cartella del progetto scrivi due righe, `ADMIN_USER=il-tuo-utente` e `ADMIN_PASSWORD=una-frase-lunga-solo-tua` (almeno 10 caratteri), poi ripeti `up`. Senza la prima riga l'utente è `admin`; maiuscole e minuscole nell'utente non contano. Il pannello è all'indirizzo del sito più `/admin/`. Senza password resta chiuso, ma le visite si contano.
- Il container ascolta solo su `127.0.0.1`. Non cambiarlo in `0.0.0.0`: le porte pubblicate da Docker di solito scavalcano il firewall.

**3. Sito in aaPanel** (i nomi dei menu cambiano un po' tra le versioni).
1. Website → Add site: il sottodominio, sito statico, senza database.
2. SSL → Let's Encrypt: emetti il certificato, poi attiva Force HTTPS.
3. Reverse proxy: destinazione `http://127.0.0.1:8099`, cache del proxy spenta (le regole di cache le manda già il container).

Se il rinnovo del certificato fallisce, quasi sempre è il proxy che cattura la verifica: escludi `/.well-known/` come nell'esempio sotto.

Senza pannello, l'equivalente in Apache (moduli `proxy`, `proxy_http`, `ssl`):

    <VirtualHost *:443>
      ServerName universo.example.com
      SSLEngine on
      SSLCertificateFile    /percorso/fullchain.pem
      SSLCertificateKeyFile /percorso/privkey.pem
      ProxyPreserveHost On
      ProxyPass        /.well-known/ !
      ProxyPass        / http://127.0.0.1:8099/
      ProxyPassReverse / http://127.0.0.1:8099/
    </VirtualHost>

Funziona anche in una sottocartella di un sito esistente, se l'indirizzo finisce con `/`:

    RedirectMatch ^/universo$ /universo/
    ProxyPass        /universo/ http://127.0.0.1:8099/
    ProxyPassReverse /universo/ http://127.0.0.1:8099/

**Indirizzi IP nei log di Apache.** Il container non li registra, ma Apache sì. Per non conservarli, nella configurazione del sito in aaPanel commenta la riga `CustomLog …` (oppure sostituisci il formato con uno senza `%h`) e riavvia Apache. Se preferisci tenerli per sicurezza, fai in modo che si cancellino dopo pochi giorni: la pagina Privacy dice "per un tempo limitato".

**4. Aggiornare.**

    git pull && docker compose -f docker-compose.vps.yml up -d --build
    docker image prune -f                  # facoltativo: toglie le immagini senza nome di tutta la VPS

Se la compilazione fallisce, resta online la versione precedente. Per tornare indietro: `git checkout <commit>`, poi lo stesso comando `up`; `git checkout main` per riprendere.

**5. Controlli e problemi.**
- Stato e log: `docker compose -f docker-compose.vps.yml ps` (deve dire `healthy`) e `… logs --tail 50`. Le visite si vedono in `/admin/`.
- Copia delle statistiche: `docker compose -f docker-compose.vps.yml cp stats:/data/stats.db .`. Non usare `down -v`: cancella il volume con i totali e con gli avvisi del cielo (`notices.db`), che ogni dispositivo dovrebbe riaccendere.
- Avvisi del cielo: il container `stats` deve poter uscire su internet (HTTPS) per chiamare i servizi di notifica di Google, Apple, Mozilla e Microsoft. Non c'è nulla da configurare: la chiave si crea da sola al primo avvio.
- Errore 502/503 da Apache: il container è fermo o la porta del proxy è diversa.
- Compilazione interrotta con `Killed`: memoria finita. In prova la compilazione riesce con 1 GB; su una VPS più piccola aggiungi swap.
- Versione vecchia dopo un aggiornamento: spegni la cache del proxy in aaPanel e svuotala; `index.html` non va tenuto in cache.
- Il sito non ha login (solo il pannello `/admin/`): chi conosce l'indirizzo entra. Per limitarlo, metti una password al sito in aaPanel.
- Le mappe più dettagliate pesano fino a 11 MB l'una, e da vicino si aggiungono riquadri da circa 50 KB: con molte visite controlla il traffico incluso nella VPS.

## Sviluppo (Node 22 in Docker)
    alias n22='docker run --rm -it -u $(id -u):$(id -g) -e HOME=/tmp -v $PWD:/app -w /app node:22-alpine'
    n22 npm run build      # tipi + build in dist/
    n22 npm test           # fisica dei viaggi ed effemeridi

- `src/sim`: effemeridi, fisica dei viaggi. `src/engine`: rendering, astronavi. `src/data`: schede dei corpi. `src/ui`: interfaccia.
- `scripts/textures.mjs`, `scripts/stars.py`: rigenerano `public/` dai file originali in `raw/` (esclusi da git).
- `src/sim/cosmos.ts`: espansione dell'universo, evoluzione del Sole, epoche della Terra. `src/engine/deep.ts`, `deepShaders.ts`: galassie, nebulose, buchi neri, cataloghi. `src/data/deep.ts`: oggetti del cielo profondo ed eventi della linea del tempo.
- `scripts/deepsky.py`: rigenera galassie (2MRS), quasar (SDSS DR16Q), esopianeti (NASA Exoplanet Archive) e moti stellari; gli indirizzi dei dati sono nel file.
- `scripts/{live,layout,card,deepcheck,perf}.mjs <url> <cartella>`: controlli sull'app servita (perf va eseguito da solo).
- `src/sim/life.ts`: nascita, crescita e fine di ogni corpo come funzioni del tempo. `src/data/stories.ts`: tappe e testi dei filmati. `src/engine/genesis.ts`, `genesisShaders.ts`: nubi, dischi, getti, detriti, esplosioni.
- `scripts/hdprep.mjs`, `scripts/tiles.mjs`: rigenerano `public/tiles/` (dettaglio da vicino di Terra, Luna, Marte, Mercurio e Cerere) dai riquadri NASA e dal mosaico Dawn salvati in `raw/hd`; gli indirizzi sono nel primo file. `src/engine/surface.ts` carica solo i riquadri attorno al punto inquadrato.
- `scripts/surface.mjs <url> <cartella> [phone]`: caricamento e rilascio dei riquadri da vicino.
- `CHANGELOG.md`: le novità di ogni versione, in inglese; l'app le mostra in Impostazioni → Novità. La versione è in `package.json`.
- `scripts/moonprep.mjs`: prepara in `raw/hd` le mappe delle lune (colore delle mappe in uso e dettaglio dei mosaici USGS); poi `textures.mjs` e `tiles.mjs`. Gli indirizzi sono in testa allo script.
- `scripts/demprep.mjs [moon|mars|mercury|earth]`: rigenera `public/dem/<corpo>.bin` (altezze per il volo radente) dai modelli LOLA, MOLA, MESSENGER ed ETOPO salvati in `raw/dem`; gli indirizzi sono in testa allo script.
- `scripts/names.py`: rigenera `public/names/` (nomi dei luoghi) dai file IAU e Natural Earth salvati in `raw/names`; gli indirizzi sono in testa allo script.
- `scripts/births.mjs <url> <cartella> [phone] [filtro]`: tutti i filmati di nascite e fini, elenchi, rallentamento automatico (compresi i buchi neri: `cygx1,sgra,Rigel`).
- `scripts/ground-check.mjs <url> <cartella> [phone]`: apre tutte le foto dal suolo e delle missioni, le fotografa e prova i comandi. Le foto si preparano con `scripts/ground.mjs`.
- `scripts/small.mjs [id]`: rigenera forme e mappe di asteroidi e comete da `raw/small`. `scripts/sizepics.mjs`: immagini di nebulose e galassie per "Mondi a confronto". `scripts/neo.mjs <url> <cartella> [phone] [list lost sky hubble small]`: asteroidi vicini, Apophis, asteroidi di Lucy, passaggi di Hubble. `scripts/near.mjs`: passaggi dei grandi asteroidi nei prossimi dieci anni, da rifare una volta l'anno. `scripts/icons.mjs`: icone dell'app installata.
- `scripts/filmfit.mjs <url> <cartella>`: pannelli di nascite, fini e missioni su telefoni piccoli (375 e 320 punti): niente deve uscire dal riquadro.
- `scripts/flow.mjs <url> <cartella> [missioni]`: allunaggi e decolli Apollo, fotogramma per fotogramma: il suolo deve scorrere piano, senza salti di posizione, di quota o di inquadratura.
- `scripts/missions.mjs [id]`: scarica da JPL Horizons le traiettorie delle missioni reali (`public/missions`, serve la rete); `apollo.mjs` ricostruisce Apollo 8 e 10–17, `hayabusa2.py` legge i file della JAXA. `scripts/craft.mjs [id]`: prepara i modelli 3D delle sonde (`public/craft`). `scripts/journeys.mjs <url> <cartella> [phone] [id]`: prova le missioni e il filtro della ricerca.
- `scripts/almanac.mjs <url> <cartella> [phone]`: calendario del cielo ed eclissi, in una data finta.
- `scripts/stationmodel.mjs`: rifà `public/craft/iss.glb` dal modello NASA. `scripts/iss.mjs <url> <cartella> [phone]`: la Stazione in 3D. `scripts/inside.mjs <url> <cartella> [phone]`: il suo interno, stanza per stanza; `scripts/palace.mjs`, stessi argomenti, quello di Tiangong. `scripts/cabins.mjs <url> <cartella> [phone|pc] [missioni]`: le navicelle Apollo, Orion, Sojuz e Crew Dragon, dentro e fuori.
- `scripts/station.mjs <url> <cartella> [phone]`: passaggi della Stazione Spaziale e di Tiangong, con orbite e una data finte. `scripts/tiangong.mjs <url> <cartella> [phone]`: Tiangong in 3D, le sue parti e il suo racconto.
- `scripts/belts.mjs <url> <cartella> [phone]`: fasce di asteroidi e di Kuiper. `scripts/belts.py [cartella]`: riscarica il catalogo JPL e rifà `public/belts.bin` e `public/belts.txt`.
- `scripts/sheet.mjs <url> <cartella> [phone|pc|tablet]`: grandezza delle schede (normale, a tutto schermo, nascosta).
- `scripts/nav.mjs <url> <cartella> [phone]`: tasto indietro e file per il calendario. `scripts/seo.mjs <url> <cartella> [pages|a|b]`: pagine per i motori di ricerca e indirizzi diretti. `scripts/og.mjs`: rifà `public/og.jpg`.
- `scripts/find.mjs <url> <cartella> [phone]`: pianeti di altre stelle nella casella di ricerca.
- `scripts/keys.mjs <url> [phone]`: tasti freccia e barra spaziatrice, scorrimento delle foto con il dito o il mouse, pulsanti delle costellazioni.
- `scripts/offline.mjs <cartella della build> <cartella> [phone]`: uso senza rete; avvia da sé un server, lo spegne, pubblica una versione finta e interrompe uno scaricamento.
- `scripts/bell.mjs <url> <cartella> [phone]`: avvisi prima degli eventi del cielo, dall'interruttore alla notifica. Serve il servizio di `server/`, come per `stats.mjs`, ma su una rete Docker `--internal` a cui è collegato anche il server di prova: così non chiama davvero i servizi di notifica.
- `scripts/update.mjs <url> <cartella>`: avvisi di nuova versione, nella pagina e ad app chiusa.
- `scripts/cities.py`: rigenera l'elenco delle città (`public/names/cities.bin`) dai file GeoNames in `raw/geonames`.
- `scripts/constellations.py`: rigenera `src/data/figures.ts` (linee delle costellazioni). `scripts/sky.mjs <url> <cartella> [phone]`: prova le costellazioni dalla Terra, di lato e nel tempo. `scripts/night.mjs <url> <cartella> [phone]`: cielo di stasera e puntamento con un telefono simulato.
- `scripts/tours.mjs <url> <cartella> [phone] [id]`: percorre tutti i tour guidati, fotografa ogni tappa e prova i comandi e la voce narrante, anche nelle missioni e nei filmati di nascita e fine (`none` per provare solo quelli).
- `scripts/flash.mjs <url> <cartella> <tour:earth|mars/birth> [secondi]`: filmati di nascita e fine, quattro immagini al secondo: nessun lampo tra l'una e l'altra.
- `scripts/install.mjs <url> <cartella> [ios26,ios,ipad,leave,android,chrome,mac]`: guida per installare l'app, come la vede ogni browser.
- `scripts/voice.mjs`, `voice.py`, `voicecheck.py`: testi, registrazione e controllo della voce narrante (`docs/TECNICHE.md`, sezione 5).
- `scripts/wheel.mjs <url> <cartella>`: rotella del mouse e pausa sui comandi del tempo.
- `scripts/stats.mjs <url> <cartella>`: statistiche anonime, dalla visita al pannello. Serve anche il servizio, sulla stessa rete Docker del server di prova e con nome `stats`: `docker run -d --rm --network <rete> --network-alias stats -e QUICK=1 -e DATA=/tmp/d -e "ADMIN_PASSWORD=prova prova prova" -v $PWD/server:/srv:ro node:22-alpine node /srv/stats.mjs`. Con `QUICK=1` le visite si chiudono dopo un minuto.
- `scripts/ships.mjs <url> <cartella> [phone]`: navi, cabina, wormhole, guida manuale, suono. `scripts/nebula.mjs`: nebulose ferme e in movimento.
- `src/engine/ships.ts`: modelli delle navi e cabine. `src/engine/sound.ts`: suono sintetizzato nel browser, senza file audio.
- `src/engine/shipLayer.ts`: disegna la nave a risoluzione piena sopra lo sfondo; sui dispositivi lenti si alleggerisce da solo.
- `scripts/shots.mjs`: scatti di controllo con Playwright. Parametri URL: `?lang=it|en&q=low|med|high`.

Tecniche, fonti dei dati e delle immagini, cosa è reale e cosa è inventato: [docs/TECNICHE.md](docs/TECNICHE.md). Licenze: [LICENSES.md](LICENSES.md) e Crediti nell'app.

Piano di sviluppo, con cosa è fatto e cosa viene dopo: [docs/PIANO.md](docs/PIANO.md).
