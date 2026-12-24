// tools/view.mjs serves no assets: hand the packed people over inside the bundle. Must be imported before character.js.
import people from '../../../assets/people/people.json';
globalThis.__people=people;
