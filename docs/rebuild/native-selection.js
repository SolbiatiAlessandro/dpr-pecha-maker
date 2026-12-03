// The caller validates the source and selection boundaries. This bounded model
// follows the original selected-deletion/cleanup routines, not exposed-code
// keyboard deletion. Original Windows dispatch and rendering remain unverified.
export function nativeSelectedDeletion(source,from,to) {
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<=from||to>source.tokens.length)return null;
  // The original EOF branch truncates without running global style cleanup.
  if(to===source.tokens.length)return {tokens:source.tokens.slice(0,from),at:from};
  let tokens=source.tokens.filter((t,i)=>i<from||i>=to||t.bytes[0]===17&&t.bytes[1]!==72),at=from;
  for(let op=32;op<=38;op++){
    const removed=new Set();let previous=-1,content=false,initialDefault=op>=34;
    for(let i=0;i<tokens.length;i++){
      const [c,property,a,b,d]=tokens[i].bytes;
      if(c===17){
        if(property!==op)continue;
        if(initialDefault){
          if(a===0&&(op!==34||b===0&&d===0)){removed.add(i);continue;}
          initialDefault=false;
        }
        if(previous>=0){
          if(!content)removed.add(previous);
          else if(tokens[previous].bytes.slice(2,5).every((v,k)=>v===tokens[i].bytes[k+2])){
            removed.add(i);continue;
          }
        }
        previous=i;content=false;
      }else if(c!==10&&c!==12)content=true;
    }
    // Caret affinity is before a token. Removing a code exactly there keeps the
    // boundary; removing one before it shifts the boundary with its survivors.
    const oldAt=at;at-=[...removed].filter(i=>i<oldAt).length;
    tokens=tokens.filter((_,i)=>!removed.has(i));
  }
  return {tokens,at};
}
