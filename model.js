function score(row,trees){
 let total=0;
 for(let t of trees){
 while(Array.isArray(t)) t=Math.fround(row[t[0]])<=t[1]?t[2]:t[3];
 total+=t
 }
 return total/trees.length
}
