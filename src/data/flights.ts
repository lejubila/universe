/** Suggested low flights over the bodies with real relief: lat, lon east (degrees) and height (km over the mean radius) of the sight;
 *  the camera stands back km away from it, at bearing az + 180, and alt km over the mean radius, looking along az (degrees east of north). */
export interface Flight { lat: number; lon: number; h: number; az: number; back: number; alt: number; name: { it: string; en: string }; text: { it: string; en: string } }

/** Length of the solar day in Earth days: the clock moves at most half of it to find a low Sun. */
export const SOLAR_DAY: Record<string, number> = { earth: 1, moon: 29.53, mars: 1.0275, mercury: 175.94 }
/** Height of the Sun sought, in degrees: higher where air dims a low Sun. */
export const LOW_SUN: Record<string, [number, number]> = { earth: [10, 30], mars: [14, 32] }

const F = (lat: number, lon: number, h: number, az: number, back: number, alt: number, it: string, en: string, ti: string, te: string): Flight => ({ lat, lon, h, az, back, alt, name: { it, en }, text: { it: ti, en: te } })

export const FLIGHTS: Record<string, Flight[]> = {
  moon: [
    F(-43.3, -11.22, -2.5, 180, 55, 6, 'Tycho', 'Tycho', 'Oltre l’orlo del cratere, verso il picco centrale', 'Over the crater rim, towards the central peak'),
    F(9.62, -20.08, -3, 270, 60, 5, 'Copernico', 'Copernicus', 'Le pareti a terrazze e i picchi del fondo', 'The terraced walls and the peaks on the floor'),
    F(26.16, -51.58, -1.6, 60, 45, 3, 'Valle di Schröter', 'Schröter’s Valley', 'Dentro la valle sinuosa, scavata dalla lava', 'Inside the winding valley carved by lava'),
    F(19.92, -2.86, 1.5, 90, 45, -.5, 'Mons Huygens', 'Mons Huygens', 'Dalla pianura del Mare Imbrium al monte più alto degli Appennini lunari', 'From the plain of Mare Imbrium to the highest peak of the lunar Apennines'),
    F(-89.67, 129.78, -2.5, 0, 30, 1.5, 'Shackleton', 'Shackleton', 'Il cratere sul polo sud: il Sole radente non arriva mai sul fondo', 'The crater on the south pole: the grazing Sun never reaches its floor'),
  ],
  mars: [
    F(-13.37, -60.74, -5, 180, 60, 6.5, 'Coprates Chasma', 'Coprates Chasma', 'Dall’altopiano giù nel canyon di Valles Marineris, profondo 8 km', 'From the plateau down into the Valles Marineris canyon, 8 km deep'),
    F(-6.49, -85, 2, 0, 35, -.5, 'Ius Chasma', 'Ius Chasma', 'Sul fondo del canyon, davanti a una parete alta 6 km', 'On the canyon floor, facing a wall 6 km high'),
    F(-6.53, -70.78, .5, 180, 60, -1.5, 'Candor Chasma', 'Candor Chasma', 'Sul fondo del canyon, verso le montagne stratificate al centro', 'On the canyon floor, towards the layered mountains in its middle'),
    F(18.5, -138.25, 4, 90, 80, 1.5, 'Olympus Mons', 'Olympus Mons', 'Verso la scarpata alta chilometri che circonda il vulcano più grande del Sistema solare', 'Towards the cliff, kilometres high, around the largest volcano in the Solar System'),
    F(-5.08, 137.85, .3, 180, 40, -3, 'Monte Sharp (Gale)', 'Mount Sharp (Gale)', 'Dal fondo del cratere Gale, dove viaggia Curiosity, verso il monte', 'From the floor of Gale crater, where Curiosity roams, towards the mountain'),
  ],
  mercury: [
    F(-3.22, 100.76, -1.2, 90, 60, .5, 'Beagle Rupes', 'Beagle Rupes', 'Verso la scarpata lunga 600 km, nata quando Mercurio si è ristretto', 'Towards the 600 km cliff, raised as Mercury shrank'),
    F(-54.7, -37.24, -2.3, 90, 60, 1.5, 'Discovery Rupes', 'Discovery Rupes', 'Una delle scarpate più lunghe del pianeta, circa 650 km', 'One of the longest cliffs on the planet, about 650 km'),
    F(27.66, 57.37, -5.6, 270, 120, -1.5, 'Rachmaninoff', 'Rachmaninoff', 'Sopra l’anello interno del bacino, verso il punto più basso del pianeta', 'Over the inner ring of the basin, towards the lowest point of the planet'),
    F(31.46, -174.15, .4, 270, 80, 2, 'Caloris Montes', 'Caloris Montes', 'I monti al bordo del grande bacino Caloris', 'The mountains on the rim of the great Caloris basin'),
  ],
  earth: [
    F(27.98, 86.92, 7.4, 20, 40, 7, 'Everest', 'Everest', 'Dal Nepal verso la vetta più alta della Terra', 'From Nepal towards the highest summit on Earth'),
    F(35.88, 76.51, 6.5, 180, 35, 6, 'K2', 'K2', 'Dal versante cinese verso la seconda vetta del mondo', 'From the Chinese side towards the second highest summit'),
    F(45.83, 6.87, 3.6, 160, 25, 3, 'Monte Bianco', 'Mont Blanc', 'Dalla valle di Chamonix verso il tetto delle Alpi', 'From the Chamonix valley towards the roof of the Alps'),
    F(-32.65, -70.01, 5.3, 270, 40, 4.5, 'Aconcagua', 'Aconcagua', 'Dall’Argentina verso la vetta più alta delle Americhe', 'From Argentina towards the highest summit in the Americas'),
    F(-3.07, 37.35, 5, 330, 45, 2.5, 'Kilimangiaro', 'Kilimanjaro', 'Dalla savana verso il vulcano isolato più alto della Terra', 'From the savannah towards the highest free-standing volcano on Earth'),
  ],
}
