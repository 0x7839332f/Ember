// Geometry of the clip grid. Only the rows inside the visible window are
// drawn, so a folder of thousands of clips scrolls like one of ten.

export const DENSITY={small:190,medium:260,large:380};// smallest card width
export const GAP=20;
const HEADER=46,GROUP_SPACE=12,TEXT=49,TOP=6,BOTTOM=40;

export function pagePadding(width){return width>=1500?40:28;}

export function columns(width,density='medium'){
 const min=DENSITY[density]||DENSITY.medium;
 return Math.max(1,Math.floor((width+GAP)/(min+GAP)));
}

// groups: [{key,clips}] -> rows with their top and height, and the total height.
export function gridRows(groups,width,density='medium'){
 const cols=columns(width,density),card=(width-GAP*(cols-1))/cols,cardHeight=Math.round(card*9/16)+TEXT,rows=[];
 let top=TOP;
 groups.forEach((group,index)=>{
  if(index)top+=GROUP_SPACE;
  rows.push({type:'header',key:'h:'+group.key,group,top,height:HEADER});top+=HEADER;
  for(let i=0;i<group.clips.length;i+=cols){
   rows.push({type:'cards',key:'r:'+group.key+':'+i,clips:group.clips.slice(i,i+cols),top,height:cardHeight});
   top+=cardHeight+(i+cols<group.clips.length?GAP:0);
  }
 });
 return{rows,cols,card,cardHeight,height:top+BOTTOM};
}

// Rows that touch [scrollTop - overscan, scrollTop + viewport + overscan].
export function visibleRows(rows,scrollTop,viewport,overscan=600){
 const from=scrollTop-overscan,to=scrollTop+viewport+overscan;
 let low=0,high=rows.length;
 while(low<high){const mid=(low+high)>>1;if(rows[mid].top+rows[mid].height<from)low=mid+1;else high=mid;}
 const out=[];for(let i=low;i<rows.length&&rows[i].top<=to;i++)out.push(rows[i]);
 return out;
}

// The clip a keyboard arrow moves to, in reading order across groups.
export function neighbour(rows,id,direction){
 const cards=rows.filter(row=>row.type==='cards');
 for(let r=0;r<cards.length;r++){
  const c=cards[r].clips.findIndex(clip=>clip.id===id);if(c<0)continue;
  if(direction==='left')return c>0?cards[r].clips[c-1].id:r>0?cards[r-1].clips.at(-1).id:id;
  if(direction==='right')return c<cards[r].clips.length-1?cards[r].clips[c+1].id:r<cards.length-1?cards[r+1].clips[0].id:id;
  const target=cards[r+(direction==='up'?-1:1)];if(!target)return id;
  return target.clips[Math.min(c,target.clips.length-1)].id;
 }
 return cards[0]?.clips[0]?.id;
}
