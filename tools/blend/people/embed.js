// tools/view.mjs serves no assets: hand the packed people over inside the bundle. Must be imported before character.js.
import people from '../../../assets/people/people.bin' with {type:'bytes'};
globalThis.__people=people;
