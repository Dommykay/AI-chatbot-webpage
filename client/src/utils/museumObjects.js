/**
 * @file Museum objects to start a chat from (objects.json): a picture, what it is, and a question Alexander answers about it.
 * A link such as /?object=coin opens Welcome on that object, so a museum label or QR code can point straight to it.
 * Pictures are freely licensed Wikimedia Commons files; `credit` and `page` are the licence attribution, so keep them.
 */
import OBJECTS from '../data/objects.json';

/**
 * One museum object.
 * @typedef {object} MuseumObject
 * @property {string} id Used in links (?object=id).
 * @property {string} name What it is called.
 * @property {string} made Who made it, when and where it is now.
 * @property {string} about Why it matters to Alexander's story, in a sentence.
 * @property {string} question What "Ask about this" sends (answered in both modes; server/tests checks).
 * @property {string} image Picture on upload.wikimedia.org.
 * @property {string} alt What the picture shows, for screen readers.
 * @property {string} focus Where the important part is (CSS object-position, e.g. "55% 15%" for the herm's face), so a
 *   picture cropped to fill its frame keeps it in view.
 * @property {string} credit Author and licence, as the licence requires.
 * @property {string} page The file's Commons page, with its licence.
 */

/** @type {MuseumObject[]} */
export const MUSEUM_OBJECTS = OBJECTS;

/**
 * Finds a museum object by id.
 * @param {string | null | undefined} id An object id, e.g. from the page address.
 * @returns {MuseumObject | undefined} The object, or nothing for an unknown id.
 */
export function findObject(id) {
  return OBJECTS.find((object) => object.id === id);
}
