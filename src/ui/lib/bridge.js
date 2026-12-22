// The only way the interface talks to the main process (src/preload.js).
const native=()=>globalThis.klip;
export function call(name,...args){const klip=native();return klip?klip.call(name,...args):Promise.reject(new Error('Ember bridge is not available.'));}
export function onState(listener){const klip=native();return klip?klip.onState(listener):()=>{};}
