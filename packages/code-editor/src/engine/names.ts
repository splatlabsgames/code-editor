/**
 * Two names that the page's helper and the code that makes a page ready have
 * to agree on. They are not for anyone else, so the engine doesn't give them
 * out.
 */

/** How the address of a script starts. The name of its file comes after. */
export const SCRIPT_START = "data:text/javascript;charset=utf-8;file=";

/** The call in each loop of a script, which counts its turns. */
export const TURN = "__splatTurn";
