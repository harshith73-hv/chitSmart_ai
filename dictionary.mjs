import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {lexicon,normalize,phonetic} from './integration/lexicon.mjs'
import {createHash} from 'node:crypto'
const root='private/language/',file=root+'lookup.sqlite'
const read=p=>fs.readFileSync(p,'utf8')
const grams=s=>Array.from(new Set([...s].slice(1).map((_,i)=>s.slice(i,i+2))))
function build(){
 const meta=JSON.parse(read(root+'origin.json'))
 const raw=read(root+'te.jsonl')
 if(createHash('sha256').update(raw).digest('hex')!==meta.sha256)throw Error('Changed dictionary')
 const key=createHash('sha256').update(meta.sha256).update(read('dictionary.mjs')).update(JSON.stringify(lexicon)).update(read('private/external/train.jsonl')).digest('hex')
 if(fs.existsSync(file)&&fs.existsSync('results/dictionary.json')){
  const old=JSON.parse(read('results/dictionary.json'))
  if(old.key===key&&old.bytes===fs.statSync(file).size){console.log('Reused local dictionary');return}
 }
 const db=new DatabaseSync(file)
 db.exec(`BEGIN; DROP TABLE IF EXISTS entry; DROP TABLE IF EXISTS term; DROP TABLE IF EXISTS gram;
 CREATE TABLE entry(id INTEGER PRIMARY KEY,body TEXT UNIQUE);
 CREATE TABLE term(token TEXT,sound TEXT,kind TEXT,id INTEGER,PRIMARY KEY(token,kind,id));
 CREATE TABLE gram(g TEXT,t TEXT,PRIMARY KEY(g,t)) WITHOUT ROWID;`)
 const insert=db.prepare('INSERT OR IGNORE INTO entry(body) VALUES(?)')
 const index=db.prepare('INSERT OR IGNORE INTO term VALUES(?,?,?,?)')
 const gram=db.prepare('INSERT OR IGNORE INTO gram VALUES(?,?)')
 const seen=new Set()
 function add(body,forms){
  const row=insert.run(JSON.stringify(body))
  if(!row.changes)return
  for(const [kind,words] of Object.entries(forms))for(const word of words){
   const key=normalize(word||'')
   if(!key||key.length>64)continue
   index.run(key,phonetic(key),kind,row.lastInsertRowid)
   if(!seen.has(key)){
    seen.add(key)
    for(const g of grams(key))gram.run(g,key)
   }
  }
 }
 for(const r of lexicon)add({...r,source:'ChitSmart authored vocabulary'},rForms(r))
 for(const line of read('private/external/train.jsonl').trim().split('\n')){
  const [roman,te,origin,id]=JSON.parse(line)
  add({te,roman,source:'Aksharantar training / '+origin+' / '+id},{te:[te],roman:[roman]})
 }
 for(const line of raw.trim().split('\n')){
  const r=JSON.parse(line)
  if(r.lang_code!=='te'||!r.word)continue
  const forms=(r.forms||[]).map(f=>f.form).filter(Boolean)
  for(const s of r.senses||[]){
   if(!s.glosses?.length)continue
   const relations=k=>[...(s[k]||[]),...(r[k]||[])].map(x=>x.word).filter(Boolean)
   const synonyms=relations('synonyms'),antonyms=relations('antonyms')
   const body={te:r.word,pos:r.pos,gloss:s.glosses,synonyms,antonyms,examples:(s.examples||[]).filter(e=>!e.ref).slice(0,1).map(e=>e.text),tags:s.tags,source:'Kaikki / English Wiktionary contributors CC BY-SA 4.0',page:'https://en.wiktionary.org/wiki/'+encodeURIComponent(r.word)+'#Telugu'}
   const en=s.glosses.flatMap(x=>normalize(x).split(' ')).filter(w=>/^[a-z]{3,}$/.test(w))
   add(body,{te:[r.word,...forms.filter(x=>/[ఀ-౿]/u.test(x)),...synonyms],roman:forms.filter(x=>/^[a-zA-Zāēīōūṭḍṇḷṁṃ śṣñṅ]+$/u.test(x)),en})
  }
 }
 db.exec('CREATE INDEX sound ON term(sound); COMMIT')
 const stats=Object.fromEntries(db.prepare('SELECT kind,count(distinct token) AS n FROM term GROUP BY kind').all().map(r=>[r.kind,r.n]))
 stats.entries=db.prepare('SELECT count(*) n FROM entry').get().n
 stats.senses=db.prepare("SELECT count(*) n FROM entry WHERE json_extract(body,'$.gloss') IS NOT NULL").get().n
 db.close()
 const report={key,...stats,bytes:fs.statSync(file).size,meta}
 fs.writeFileSync('results/dictionary.json',JSON.stringify(report,null,2)+'\n')
 console.log(report)
}
function rForms({en,te,roman,regional}){return {en,te,roman,regional}}
export function lookup(text,context=''){
 const word=normalize(text)
 if(!word||word.length>64)return []
 const db=new DatabaseSync(file,{readOnly:true})
 try{
 const rows=db.prepare('SELECT DISTINCT body,token FROM term JOIN entry USING(id) WHERE token=? OR sound=? LIMIT 80').all(word,phonetic(word))
 if(!rows.length&&word.length>=3){
 const g=grams(word)
 const near=db.prepare('SELECT t,count(*) n FROM gram WHERE g IN ('+g.map(()=>'?').join(',')+') GROUP BY t ORDER BY n DESC LIMIT 12').all(...g)
 for(const {t,n} of near)if(2*n/(g.length+grams(t).length)>=.45)rows.push(...db.prepare('SELECT body,token FROM term JOIN entry USING(id) WHERE token=? LIMIT 3').all(t))
 }
 return rows.map(r=>{
 const info=JSON.parse(r.body)
 const rank=(r.token===word?4:phonetic(r.token)===phonetic(word)?2:1)+(info.tool?1:0)+(context&&JSON.stringify(info).includes(context)?2:0)
 return {rank,matched:r.token,...info}
 }).sort((a,b)=>b.rank-a.rank).slice(0,8)
 }finally{db.close()}
}
if(process.argv[1]?.endsWith('dictionary.mjs'))build()
