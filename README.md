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
- `scripts/shots.mjs`: scatti di controllo con Playwright. Parametri URL: `?lang=it|en&q=low|med|high`.

Fonti e licenze: vedi Crediti nell'app.
