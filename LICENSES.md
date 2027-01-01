# Licences

Universe is made of three things, each with its own terms. (In italiano: il codice è AGPL-3.0, i testi e le immagini dell'autore sono CC BY-SA 4.0, il materiale di altri conserva la sua licenza.)

## 1. Code: AGPL-3.0-only

Copyright (C) 2026 David Bigagli (lejubila)

The source code (`src/`, `server/`, `scripts/`, `public/sw.js`, `index.html` and the configuration files) is under the [GNU Affero General Public License, version 3 only](LICENSE), except for the data listed in section 3. You may use, study, change and share it, also commercially. If you put a changed version online, you must offer its source code to the people who use it, under the same licence. There is no warranty.

## 2. Texts and pictures by the author: CC BY-SA 4.0

Copyright (C) 2026 David Bigagli (lejubila)

The words of the cards, tours, missions and web pages, the documentation, the icons, `public/og.jpg`, the design of the imaginary starships and pictures taken of the app are under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). Credit: "Universe by David Bigagli, https://universe.4allis.it". Pictures that show third-party material must carry its credit too. Where these words are inside source files they may also be used under the licence of the code.

## 3. Material by others: its own terms

Nothing here changes these terms. If you reuse the material, follow them. The files were converted, reduced or processed for the app: how is written in [docs/TECNICHE.md](docs/TECNICHE.md) (in Italian).

### With attribution

| Material | Files | Source | Terms |
|---|---|---|---|
| Maps of the Sun, planets, Moon, Eris, Haumea, Makemake, Saturn's rings, Milky Way | `public/textures/` | [Solar System Scope](https://www.solarsystemscope.com/textures/) | CC BY 4.0 |
| Map of Ganymede | `public/textures/ganymede_*` | [Björn Jónsson](https://bjj.mmedia.is/data/ganymede/index.html), from NASA images | Free use, [naming the author](https://bjj.mmedia.is/acknow.html) |
| Map of Callisto | `public/textures/callisto_*` | [Askaniy Anpilogov, John van Vliet](https://commons.wikimedia.org/wiki/File:Callisto_map_by_Askaniy.png) | CC BY-SA 3.0 |
| Photographs by ESA/Hubble, ESA/Webb and ESO; those in `public/sizes/` are cropped and faded at the edges | `public/photos/`, `public/sizes/ring.webp`, `public/sizes/lmc.webp` | [ESA/Hubble](https://esahubble.org/copyright/), [ESA/Webb](https://esawebb.org/copyright/), [ESO](https://www.eso.org/public/copyright/) | CC BY 4.0 |
| NavCam photographs of comet 67P | `public/photos/67p*` | ESA/Rosetta/NavCam | CC BY-SA 3.0 IGO |
| Photographs by JUICE and BepiColombo | `public/photos/juice*`, `bepi*` | [ESA/Juice/JMC](https://www.esa.int/media/juice-images-earth-during-earth-flyby) (one processed by S. Schmauß), [ESA/BepiColombo/MTM](https://www.esa.int/media/mercury-s-sunlit-north-viewed-by-m-cam-1) | CC BY-SA 3.0 IGO |
| Photographs of the inside of Tiangong | `public/photos/tgwentian*`, `tgcrews*`, `tgrack*` | China Manned Space Engineering Office; Wang Xiang, Zhang Qiao, Wang Wei, [The China Space Station, 2023](https://doi.org/10.34133/space.0035), from Wikimedia Commons | CC BY 4.0 |
| The Great Red Spot | `public/photos/` | Kevin M. Gill, NASA/JPL-Caltech/SwRI/MSSS | CC BY 2.0 |
| Photographs of Ryugu; path of Hayabusa2 | `public/photos/`, `public/missions/hayabusa2.bin` | [ISAS/JAXA, DARTS](https://doi.org/10.17597/isas.darts/hyb2-00200) | CC BY 4.0 |
| Stars | `public/stars.bin`, `stars2.bin`, `stars.json` | [HYG Database](https://github.com/astronexus/HYG-Database), David Nash | CC BY-SA 4.0 |
| Lines and borders of the constellations | `src/data/figures.ts`, `borders.ts` | [Stellarium](https://github.com/Stellarium/stellarium/tree/master/skycultures/modern_iau), figures by Sky & Telescope and the IAU | CC BY-SA 4.0 |
| Towns | `src/data/cities.ts` | [GeoNames](https://www.geonames.org) | CC BY 4.0 |

Author, licence and original page of each photograph are in `src/data/missions.ts` and `ground.ts`, and beside the photograph in the app.

### Public domain, or generally free of copyright

NASA, JPL, USGS and NOAA images, 3D models and data: the other maps, `public/tiles/`, `public/dem/`, `public/ground/`, the other photographs (the Crab and Orion in `public/sizes/` too), `public/craft/`, most of `public/missions/`, the place names in `public/names/`, the World Magnetic Model; [Natural Earth](https://www.naturalearthdata.com). Please name the source. [NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/) does not allow its material to suggest that it endorses a product, does not license its logos, and warns that commercial use of pictures of recognisable people may need their permission.

The photographs `public/photos/tgconsole*`, `tgmedic*` and `tgkitchen*` (a full-size model of Tianhe in the National Museum of China) are by Shujianyang, [CC0](https://creativecommons.org/publicdomain/zero/1.0/), from Wikimedia Commons.

### Scientific data without an explicit licence that we could find

Please cite the source, and check before a commercial use: [2MASS Redshift Survey](https://tdc-www.harvard.edu/2mrs/) (`public/galaxies.*`), [SDSS DR16Q](https://www.sdss.org/dr16/algorithms/qso_catalog/) (`public/quasars.*`), [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu) (`public/systems.json`), shape models in `public/shapes/` (sources in the app's Credits), meteor showers from the [International Meteor Organization](https://www.imo.net/resources/calendar/).

### Services used while the app runs

The orbit of the Space Station is downloaded from [ARISS](https://live.ariss.org), [CelesTrak](https://celestrak.org/usage-policy.php) and [Where the ISS at](https://wheretheiss.at/w/developer), each with its own rules of use. That of the Chinese station Tiangong comes from CelesTrak: this site's own service asks for it once every few hours and passes it on to the visitors; the same for the Hubble telescope.

The asteroids passing close to the Earth come from the [close-approach tables](https://ssd-api.jpl.nasa.gov/doc/cad.html) of NASA/JPL's Center for Near-Earth Object Studies: this site's own service asks for them at most twice a day. The large ones of the coming years are in `src/data/near.json`.

### Made by us

The shapes of Dinkinesh, Selam, Donaldjohanson and Apophis in `public/shapes/` (from published measurements and pictures, with invented small details) and the drawings of the Milky Way, Andromeda and IC 1101 in `public/sizes/`.

### Installation guide

The Android robot is modified from work [created and shared by Google](https://developer.android.com/distribute/marketing-tools/brand-guidelines) and used according to terms described in the [Creative Commons 3.0 Attribution License](https://creativecommons.org/licenses/by/3.0/). Every other drawing and icon of the guide is ours; the Apple logo is not used.

### Narration

The recordings in `public/voice/` were made by us with two speech models. Italian: [Pocket TTS](https://huggingface.co/kyutai/pocket-tts) by Kyutai, CC BY 4.0, voice `giovanni`, from a recording of [Mozilla Common Voice](https://commonvoice.mozilla.org), CC0. English: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) by hexgrad, Apache 2.0, voice `am_michael`. They read the app's own texts; neither the models nor their code are part of the app.

### Libraries

Three.js, React and Astronomy Engine: MIT. Archivo typeface: SIL Open Font License 1.1. The tools used only to build the app are listed in `package-lock.json` with their licences.

## Name

These licences do not cover the author's name or the address of the site. If you publish a changed version, say clearly that it is not the original.
