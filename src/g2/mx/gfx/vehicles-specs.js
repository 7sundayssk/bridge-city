// Which builder, wheels, driver seat and exhaust each car uses.
import {rally} from './vehicles-cars.js';
import {muscle, truck, superc, beater, ambulance, snowcat} from './vehicles-cars2.js';
export const CARS = {rally, muscle, truck, super: superc, beater, ambulance, snowcat};
const pair = (a, b) => [a, {...a, ...b}];
export const WH = {
  rally: {axles: [1.28, -1.30], x: .790, R: .328, w: .225, rim: .226, style: 'rally', tread: 'gravel', col: [.82, .83, .85]},
  muscle: pair({axles: [1.44, -1.32], x: .795, R: .345, w: .235, rim: .212, style: 'muscle', tread: 'road', col: [.20, .20, .21], lip: [.85, .86, .87]}, {w: .30, x: .785}),
  truck: {axles: [1.62, -1.72], x: .925, R: .475, w: .335, rim: .225, style: 'truck', tread: 'mud', col: [.035, .035, .038], rcol: [.75, .30, .02], lip: [.05, .05, .055]},
  super: pair({axles: [1.40, -1.32], x: .845, R: .35, w: .255, rim: .262, style: 'super', tread: 'road', col: [.05, .05, .055], lip: [.06, .06, .065]}, {w: .33, x: .83}),
  beater: {axles: [1.40, -1.28], x: .755, R: .312, w: .19, rim: .185, style: 'steel', tread: 'road', col: [.10, .095, .09], lip: [.3, .28, .26]},
  ambulance: {axles: [2.0, -1.70], x: .86, R: .38, w: .23, rim: .215, style: 'steel', tread: 'road', col: [.55, .56, .57], lip: [.6, .6, .61]},
  snowcat: {axles: [2.12, -1.95], x: 1.62, R: .82, w: .30, rim: .27, style: 'steel', tread: 'road', col: [.10, .10, .11], lip: [.3, .3, .3], noSteer: true, r: .345},
};
export const SEAT = {rally: [.36, .42, -.18], muscle: [.36, .38, -.22], truck: [.36, .82, -.10], super: [.36, .26, -.12], beater: [.36, .38, .02], ambulance: [.36, .80, .70], snowcat: [.36, 1.12, .72]};
export const EXH = {rally: [[.34, .315, -2.07]], muscle: [[.52, .235, -2.4], [-.52, .235, -2.4]], truck: [[.6, .7, -2.56], [-.6, .7, -2.56]], super: [[.1, .545, -2.26], [-.1, .545, -2.26]], beater: [[.45, .27, -2.32]], snowcat: [[.6, 2.1, -.6]]};
