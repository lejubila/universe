# Universe: note per lavorare sul progetto

Esploratore 3D dell'universo nel browser, in italiano e inglese. Il proprietario scrive in italiano: rispondi in italiano.

**Leggi `docs/TECNICHE.md`** prima di toccare rendering, dati, immagini, filmati o astronavi. Tienilo aggiornato in ogni modifica che cambia una tecnica, una fonte di dati, il modo in cui un'immagine è prodotta o il confine tra reale e inventato. Le fonti nuove vanno anche nei Crediti dell'app (`Credits` in `src/ui/App.tsx`) e in `LICENSES.md`, con la licenza. Non usare materiale "non commerciale" o dalla licenza incerta: il proprietario vuole poter fare un'app per gli store o mettere pubblicità.

**Leggi `docs/PIANO.md`** per sapere cosa è fatto e cosa viene dopo. Aggiornalo quando un passo è fatto, cambia priorità o viene scartato.

## Ambiente

- **Node:** sull'host c'è solo Node 12. Build, test e script girano in Docker: `node:22-alpine` e `mcr.microsoft.com/playwright:v1.48.2-noble` (versione uguale a quella in `package.json`).
- **Macchina condivisa (4 core):**
  - limita sempre le CPU dei container (`--cpus 2` o `3`);
  - ferma solo i container e i processi che hai avviato tu;
  - misura le prestazioni da solo, con niente altro in esecuzione, e sempre per confronto con la versione precedente: la GPU software di Playwright non dà fps reali.
- **Permessi:** esegui i container con `-u $(id -u):$(id -g) -e HOME=/tmp`, altrimenti i file creati appartengono a root.

## Build e test

    docker run --rm --cpus 3 -u $(id -u):$(id -g) -e HOME=/tmp -v $PWD:/app -w /app node:22-alpine \
      sh -c 'npx tsc --noEmit && npx vitest run && npx vite build --outDir raw/dist --emptyOutDir'

Prova la build su un server temporaneo. Avvialo solo dopo che `raw/dist` esiste, altrimenti Docker crea la cartella come root:

    docker run -d --rm --name universe-test -p 127.0.0.1:8098:80 -v $PWD/raw/dist:/usr/share/nginx/html:ro \
      -v $PWD/nginx.conf:/etc/nginx/conf.d/default.conf:ro nginx:alpine

Gli script Playwright si eseguono così:

    docker run --rm --cpus 2 --network host -u $(id -u):$(id -g) -e HOME=/tmp -v $PWD:/app:ro -v <cartella-uscita>:/out \
      -w /app mcr.microsoft.com/playwright:v1.48.2-noble node scripts/<nome>.mjs http://127.0.0.1:8098 /out

- L'elenco degli script e cosa controlla ciascuno è nel README, sezione Sviluppo.
- Dopo una modifica esegui quelli toccati dalla modifica, più `live.mjs`.
- Sono lenti: il rendering è software.
- Guarda anche gli screenshot, non solo l'esito.

## Pubblicazione

- **Casa** (http://192.168.50.116:8099, container `universe-web-1`, che serve `dist/`):
  1. copia `raw/dist/.` in `dist/`;
  2. togli da `dist/assets` i file vecchi;
  3. confronta le due cartelle;
  4. ferma `universe-test`, cancella `raw/dist` e controlla il sito sulla porta 8099.
  - Se cambia `nginx.conf`: `docker exec universe-web-1 nginx -s reload`.
- **Prima di ogni push** che aggiunge file letti dalla build (fuori da `src/` e `public/`): aggiungili a `Dockerfile` e `.dockerignore`: la build di casa usa tutta la cartella e non se ne accorge. Non costruire l'immagine della VPS per provarla: il proprietario non lo vuole (riempie il disco con la cache di Docker).
- **Sito pubblico** (https://universe.4allis.it, una VPS con aaPanel e Apache come reverse proxy): lo aggiorna il proprietario con `git pull && docker compose -f docker-compose.vps.yml up -d --build`. Istruzioni complete nel README.

## Git

- Fai commit e push solo quando il proprietario lo chiede.
- **Ogni commit pubblicato è una versione.** Nello stesso commit:
  - alza la versione in `package.json` e `package-lock.json`: il numero di mezzo per una novità, l'ultimo per una correzione;
  - aggiungi in cima a `CHANGELOG.md` una voce in inglese, scritta per chi usa l'app (cosa vede di nuovo, non come è fatto), divisa in Added, Changed, Fixed;
  - dopo il push crea e pubblica il tag: `git tag v<versione> && git push origin v<versione>`.
  - L'app mostra versione e registro in Impostazioni → Novità.
- Il remote è `origin` e il ramo è `main`.
- `raw/` (file originali; i dati grandi in `raw/hd` e `raw/dem` si riscaricano quando servono, gli indirizzi sono negli script), `dist/` e `node_modules/` sono fuori da git.
- `public/tiles/` è in git ed è grande: rigeneralo solo se serve e avvisa di quanto cresce il repository.

## Convenzioni

- **Testi per l'utente:** sempre in italiano e in inglese (`src/i18n.ts`, oppure `{ it, en }` nei dati). Distingui sempre ciò che è misurato da ciò che è stimato o illustrativo, come fanno le schede e i filmati.
- **Pagine per i motori di ricerca:** ogni novità o modifica dell'app deve avere la sua controparte nelle pagine web, in italiano e in inglese, nello stesso commit (`src/seo/pages.ts`, vedi `docs/TECNICHE.md`, sezione 13).
  - Corpi celesti e missioni nuovi hanno la pagina da soli, dai testi delle schede: controlla che compaia e che la descrizione si legga bene.
  - Una funzione nuova va scritta a mano: una pagina sua se qualcuno potrebbe cercarla, altrimenti un paragrafo in quella più vicina. Aggiungi anche l'indirizzo diretto che la apre (`?…`).
  - Se una funzione cambia o sparisce, correggi le pagine che ne parlano.
  - **Tutto va ottimizzato per i motori di ricerca**, pagine nuove e modifiche a quelle esistenti:
    - titolo unico, che cominci con le parole che la gente cerca davvero (circa 60 caratteri), e descrizione unica (fino a 158);
    - un solo `h1`, titoli `h2` chiari, testo utile e originale: niente pagine quasi vuote, doppioni o parole ripetute per i motori;
    - indirizzo breve e leggibile, che poi non cambia: se deve cambiare, il vecchio rimanda al nuovo;
    - versione italiana e inglese collegate tra loro, indirizzo canonico, dati strutturati dove hanno senso;
    - **mappa del sito** sempre completa: `sitemap.xml` nasce a ogni build da `siteFiles` in `src/seo/pages.ts`, con le due lingue e le foto. Una pagina fatta in un altro modo va aggiunta lì; una tolta deve sparire anche da lì. Un test controlla che elenco e pagine coincidano;
    - collegamenti da e verso le pagine vicine; immagini leggere, con testo alternativo;
    - pagine veloci, leggibili sul telefono e senza bisogno di JavaScript.
  - Esegui `scripts/seo.mjs`. Fanno eccezione le correzioni che chi usa l'app non vede.
- **Privacy:** le statistiche sono anonime (`docs/TECNICHE.md`, sezione 14). Non raccogliere altro senza chiedere al proprietario; se cambia che cosa si conta, si conserva sul dispositivo o si scarica da altri siti, aggiorna la pagina Privacy in `src/seo/topics.ts`, in italiano e in inglese. Una funzione nuova che vale la pena contare si annota con `note` di `src/stats.ts` e il suo nome va in `server/admin.html`.
- **Stile del codice:** il codice è compatto, con commenti brevi in inglese sopra le funzioni. Segui lo stile dei file esistenti.
- **Corpi celesti:** nascita, crescita e fine stanno in `src/sim/life.ts` come funzioni pure del tempo. I test in `src/sim/cosmos.test.ts` controllano che oggi ogni corpo sia esattamente come a catalogo.
