import { cabins } from './cabins'
import { ROOMS, Room } from './inside'
import { PALACE } from './palace'
/** The rooms of a craft one can go into: a station, or a ship of the Moon missions. */
export const roomsOf = (craft: string): Room[] => craft === 'iss' ? ROOMS : craft === 'css' ? PALACE : cabins(craft)
/** Which station a room belongs to. */
export const houseOf = (room: string): 'iss' | 'css' => PALACE.some(r => r.id === room) ? 'css' : 'iss'
