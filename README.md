# Universe
Esploratore 3D dell'universo nel browser (italiano/inglese). App statica: TypeScript, Three.js (WebGL2), React.

## Avvio
`docker compose up -d` serve `dist/` su http://<host>:8099 (`PORT=…` cambia porta, `BIND=127.0.0.1` limita a questa macchina).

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
- `scripts/births.mjs <url> <cartella> [phone] [filtro]`: tutti i filmati di nascite e fini, elenchi, rallentamento automatico.
- `scripts/wheel.mjs <url> <cartella>`: rotella del mouse e pausa sui comandi del tempo.
- `scripts/ships.mjs <url> <cartella> [phone]`: navi, cabina, wormhole, guida manuale, suono. `scripts/nebula.mjs`: nebulose ferme e in movimento.
- `src/engine/ships.ts`: modelli delle navi e cabine. `src/engine/sound.ts`: suono sintetizzato nel browser, senza file audio.
- `src/engine/shipLayer.ts`: disegna la nave a risoluzione piena sopra lo sfondo; sui dispositivi lenti si alleggerisce da solo.
- `scripts/shots.mjs`: scatti di controllo con Playwright. Parametri URL: `?lang=it|en&q=low|med|high`.

Fonti e licenze: vedi Crediti nell'app.
