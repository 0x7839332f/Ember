// Release notes come as Markdown from GitHub. The update window shows only the
// short list of what changed: the bullet points, as plain text.
export function noteLines(notes,limit=5){
 const clean=line=>line.replace(/^[-*+]\s+/,'').replace(/\*\*|__|`/g,'').replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').trim();
 const lines=String(notes||'').split(/\r?\n/).map(line=>line.trim());
 const bullets=lines.filter(line=>/^[-*+]\s+\S/.test(line)).map(clean).filter(Boolean);
 const picked=bullets.length?bullets:lines.filter(line=>line&&!/^#|^---|^\|/.test(line)).map(clean).filter(Boolean);
 return picked.slice(0,limit).map(line=>line.length>140?line.slice(0,139)+'…':line);
}

// The startup offer opens the window once per version and session.
const offered=new Set();
export function shouldOffer(update,overlay){
 if(!update?.offer||update.status!=='available'||!update.latestVersion||overlay||offered.has(update.latestVersion))return false;
 offered.add(update.latestVersion);return true;
}
