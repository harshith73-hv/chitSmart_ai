import writeExcelFile from 'write-excel-file/universal-single-thread'
import {createWorker} from 'tesseract.js'
import path from 'node:path'
export async function names(image,lang){
 if(!['tel','eng'].includes(lang)||image.length<32||image.toString('hex',0,8)!=='89504e470d0a1a0a'||image.readUInt32BE(16)*image.readUInt32BE(20)>2400000)throw Error('Choose a small PNG')
 const w=await createWorker(lang,1,{langPath:path.resolve('.phase81-tools/node_modules/@tesseract.js-data',lang,'4.0.0_best_int'),cacheMethod:'none'})
 try{
 await w.setParameters({tessedit_pageseg_mode:'6'})
 const {data}=await w.recognize(image)
 return {reviewOnly:true,confidence:data.confidence,lines:data.text.trim().split(/\r?\n/).filter(Boolean)}
 }finally{await w.terminate()}
}
export async function spreadsheet(book,kind){
 const rows=kind?reportRows(book,kind):[['Receipt','Month','Day','Ticket','Member','Rupees','Method'],...book.receipts.map(r=>[r.ref,r.month,r.day||'',r.id,book.members[book.tickets[r.id].member],r.amount,r.method])]
 return Buffer.from(await writeExcelFile(rows.map(row=>row.map(value=>({value,type:typeof value==='number'?Number:String})))).toArrayBuffer())
}
export function reportRows(book,kind){
 const tickets=Object.entries(book.tickets)
 const cycles=[...book.history,book]
 if(kind==='groups')return [['Group','Collected','Paid','Outstanding'],...Object.keys(book.groups).map(g=>[
  g,book.receipts.filter(r=>book.tickets[r.id].group===g).reduce((n,r)=>n+r.amount,0),
  cycles.reduce((n,h)=>n+(h.prizes[g]?.paid?h.prizes[g].amount:0),0),
  tickets.reduce((n,[,t])=>n+(t.group===g?t.due:0),0)
 ])]
 if(kind==='installments')return [['Month','Ticket','Member','Due','Deadline'],...tickets.map(([id,t])=>[book.month,id,t.member,t.due,t.dueDate||'Unspecified'])]
 if(kind==='liftings')return [['Month','Group','Ticket','Rupees','Status'],...cycles.flatMap(h=>Object.entries(h.prizes).map(([g,p])=>[h.month,g,p.id,p.amount,p.paid?'Paid':'Pending']))]
 if(/^M\d+$/.test(kind)){
  if(!book.members[kind])throw Error('Unknown member')
  return [['Member','Name','Ticket','Month','Receipt','Amount','Method','Current due'],
   ...tickets.filter(([,t])=>t.member===kind).map(([id,t])=>[kind,book.members[kind],id,book.month,'','','',t.due]),
   ...book.receipts.filter(r=>book.tickets[r.id].member===kind).map(r=>[kind,book.members[kind],r.id,r.month,r.ref,r.amount,r.method,''])]
 }
 throw Error('Unknown report')
}
