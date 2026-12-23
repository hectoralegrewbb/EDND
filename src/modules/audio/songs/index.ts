import type { SongDef } from '../songTypes';
import { finalA, finalB, titleA, titleB } from './menuSongs';
import { worldSongs } from './worldSongs';

export const allSongs: SongDef[] = [titleA, titleB, ...worldSongs, finalA, finalB];

export const songById = new Map(allSongs.map((song) => [song.id, song]));
