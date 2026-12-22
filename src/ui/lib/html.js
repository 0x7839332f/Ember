// htm templates rendered by Preact: html`<div class=${x}>…</div>`.
import {h,Component} from '../vendor/preact.module.js';
import htm from '../vendor/htm.module.js';
export const html=htm.bind(h);
export {h};

// Redraw a component only when one of its props changes (shallow compare).
export function memo(render){
 class Memo extends Component{
  shouldComponentUpdate(next){for(const key in next)if(next[key]!==this.props[key])return true;for(const key in this.props)if(!(key in next))return true;return false;}
  render(props){return render(props);}
 }
 Memo.displayName='Memo('+(render.name||'component')+')';
 return Memo;
}
