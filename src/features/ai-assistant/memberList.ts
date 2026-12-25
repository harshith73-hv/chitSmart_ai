import {bulkMembersSchema} from '../members/schemas';
import {normalize} from './language';

// Preserve digits exactly. Only remove separators from a complete mobile.
export function reviewedPrintedRows(lines:string[]){
  if(!lines.length||lines.length>20)throw Error('Review one to twenty printed rows.');
  const rows=lines.map(line=>{
    const match=line.trim().match(/^([\p{L}\p{M} .'-]+?)(?:(?:\s+|\s*[|:]\s*)(?:\+91[ -]?)?([6-9]\d{4}[ -]?\d{5}))?$/u);
    if(!match||/^(?:name|mobile|phone|member name|పేరు)$/iu.test(match[1].trim())||/\band\b|మరియు/iu.test(match[1]))
      throw Error('Review each printed name and phone. Do not guess missing digits.');
    return match[1].trim()+(match[2]?' '+match[2].replace(/[ -]/g,''):'');
  });
  const text=rows.join(', ');
  if(memberList(text).length!==rows.length)throw Error('Review printed row boundaries.');
  return text;
}

export function memberList(raw:string){
  const rows=raw.split(/\r?\n|,|&|\band\b|మరియు/iu).map(line=>{
    const parts=line.trim().match(/^([\p{L}\p{M} .'-]+?)(?:\s+([6-9]\d{9}))?$/u);
    if(!parts||!/\p{L}/u.test(parts[1])||/\b(?:except|exclude|not|to|group|paid|cancel)\b|వద్దు/i.test(parts[1]))
      throw Error('Check each name and optional ten-digit mobile number.');
    return {full_name:parts[1].trim(),phone:parts[2]??''};
  });
  const phones=rows.map(r=>r.phone).filter(Boolean);
  if(rows.length>20||new Set(rows.map(r=>normalize(r.full_name))).size!==rows.length||new Set(phones).size!==phones.length)
    throw Error('Provide distinct names and phones, up to 20 at once.');
  return bulkMembersSchema.parse(rows);
}

export async function exportMemberReview(raw:string){
  const rows=memberList(raw);
  const write=(await import('write-excel-file/browser')).default;
  const cells=[['Name','Mobile'],...rows.map(r=>[r.full_name,r.phone??''])];
  const blob=await write(cells.map(line=>line.map(value=>({type:String,value}))),{sheet:'Review'}).toBlob();
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='member-review.xlsx';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
