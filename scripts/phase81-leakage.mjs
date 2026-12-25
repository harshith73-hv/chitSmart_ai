export function templateKey(query){
 return query.normalize('NFKC').toLowerCase()
  .replace(/[\p{N}][\p{N},.]*/gu,' number ')
  .replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
  .replace(/^(?:(?:please|kindly|umm|bro|hey|ok|actually|ante|sir|anna|అంటే|దయచేసి) )+/u,'')
  .replace(/(?: (?:please|now|once|sir|ok|కాస్త|చెప్పండి))+$/u,'');
}
function grams(text){
 const s=' '+text+' ';
 return new Set(Array.from({length:s.length-2},(_,i)=>s.slice(i,i+3)));
}
export function contaminationIndex(known){
 const index=new Map();
 function add(text,check){
   const key=templateKey(text),features=grams(key);
   if(!features.size)throw Error('Empty case');
   const counts=new Map();
   if(check)for(const feature of features)for(const candidate of index.get(feature)??[]){
     const hits=(counts.get(candidate)??0)+1;
     if(2*hits>=.88*(features.size+candidate.size))throw Error('Review overlapping template before evaluation');
     counts.set(candidate,hits);
   }
   for(const feature of features){
     if(!index.has(feature))index.set(feature,[]);
     index.get(feature).push(features);
   }
 }
 for(const query of new Set(known.map(templateKey)))if(query)add(query,false);
 return query=>add(query,true);
}
