import { todayIstDateString, rupeesToPaise } from '../../lib/formatters';
import type { PaymentMode } from '../../types/domain';

export function normalize(text: string) {
  return text.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[౦-౯]/g, c => String(c.charCodeAt(0) - 0x0c66))
    .replace(/[’‘]/g, "'").replace(/\s+/gu, ' ').trim().toLowerCase();
}

// Lossy sound key for suggestions only. Never use it to authorize a payment.
function soundKey(value:string) {
  const letters='కఖగఘఙచఛజఝఞటఠడఢణతథదధనపఫబభమయరలవశషసహళ';
  const sounds='kkggnccjjnttddnttddnpfbbmyrlvssshl';
  return normalize(value).replace(/[క-హళ]/g,c=>sounds[letters.indexOf(c)]??'')
    .replace(/ం/g,'m').replace(/ch/g,'c').replace(/sh/g,'s').replace(/ph/g,'f')
    .replace(/[^a-z]|[aeiouh]/g,'').replace(/(.)\1+/g,'$1');
}
export function similarName(input:string, candidate:string) {
  const key=soundKey(input);
  if(/^[a-z]+ [a-z]+$/i.test(input)){
    const joined=soundKey(input.replace(/ay /i,'a').replace(' ',''));
    if(joined.length>=3&&joined===soundKey(candidate))return true;
  }
  if(key.length>=3 && key===soundKey(candidate)) return true;
  const fold=(s:string)=>normalize(s).replaceAll('.','').replace(/aa/g,'a').replace(/ee/g,'i')
    .replace(/oo/g,'u').replace(/ph/g,'f').replace(/sh/g,'s').replace(/th/g,'t')
    .replace(/[\s-]+/g,' ').trim();
  const parts=fold(candidate).split(' ');
  const query=fold(input).split(' ');
  return query.every((w,i)=>w.length===1 ? parts[i]?.startsWith(w) :
    parts.some(p=>p===w || w.length>=5 && p[0]===w[0] && similarity(w,p)>=0.72));
}

const numbers = new Map<string, number>();
for (const [i, group] of [
  'zero sunna సున్నా', 'one oka okati ఒక ఒకటి', 'two rendu రెండు', 'three moodu మూడు',
  'four nalugu నాలుగు', 'five aidu ఐదు', 'six aaru ఆరు', 'seven edu ఏడు',
  'eight enimidi ఎనిమిది', 'nine tommidi తొమ్మిది', 'ten padi పది', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen padihenu పదిహేను', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
].entries()) for (const word of group.split(' ')) numbers.set(word, i);
for (const [i, group] of ['twenty iravai ఇరవై','thirty muppai ముప్పై','forty nalabhai నలభై',
  'fifty yabhai yabai yaabhai యాభై','sixty aravai అరవై','seventy డెబ్బై','eighty ఎనభై','ninety తొంభై'].entries())
  for (const word of group.split(' ')) numbers.set(word, (i+2)*10);
const units: Record<string, number> = {};
for (const [unit, aliases] of [[100,'hundred hundreds vandalu vanda వంద వందలు'],
  [1000,'k thousand thousands velu vela వేలు వేల'],[100000,'l lakh lakhs lac lacs laksha lakshalu లక్ష లక్షలు']] as const)
  for (const alias of aliases.split(' ')) units[alias] = unit;

// Consume the entire money expression. Multiple competing amounts are invalid.
export function moneyPaise(raw: string): number | null {
  const s = normalize(raw).replace(/^(?:₹|rs\.?|inr)\s*/, '').replace(/\s*(?:rupees?|రూపాయలు|rs)$/,'')
    .replace(/(\d)(k|l|lakh|lakhs)\b/g,'$1 $2');
  let sum = 0, part = 0, limit = Infinity, previous = -1;
  for (const token of s.split(' ')) {
    const factor = Object.hasOwn(units, token) ? units[token] : 0;
    if (factor) {
      if (!part || factor >= limit || part * factor >= limit * 100) return null;
      sum += part * factor;
      part = 0;
      previous = -1;
      limit = factor;
      continue;
    }
    const word = numbers.get(token);
    const value = word !== undefined ? word * 100 :
      /^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(token)
        ? rupeesToPaise(token.replaceAll(',','')) : null;
    if (!value || (part && !(previous >= 20 && previous % 10 === 0 && word && word < 10))) return null;
    part += value;
    previous = word ?? -1;
  }
  const total = sum + part;
  return part < limit*100 && total > 0 && total <= 10_000_000_000 && Number.isSafeInteger(total) ? total : null;
}

export function readDenomination(query: string) {
  const matches: number[] = [];
  let current: string[] = [];
  for (const word of normalize(query).replace(/[?!]/g,'').split(' ').concat('')) {
    if (numbers.has(word) || Object.hasOwn(units,word) || /^₹?\d[\d,.]*(?:k|l|lakhs?)?$/.test(word)) current.push(word);
    else if (current.length) {
      const text = current.join(' ');
      const value = moneyPaise(text);
      if (value && !/^(?:19|20)\d\d$/.test(text) && value >= 50000) matches.push(value/100);
      current = [];
    }
  }
  return matches.length === 1 ? matches[0] : null;
}

export type WindowDates = { from: string; to: string };
export function periodFor(text: string, today = todayIstDateString()): WindowDates | undefined {
  const day = (offset: number) => new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0,10);
  if (/yesterday|ninna|నిన్న/.test(text)) return { from: day(-1), to: day(-1) };
  if (/today|since (?:this )?morning|e+\s*roju|i+v+al+a|ఈ\s*రోజు|ఇవా[ళల]|నేడు/.test(text)) return { from: today, to: today };
  const explicit=text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (explicit && Number.isFinite(Date.parse(explicit[0])) && new Date(explicit[0]).toISOString().slice(0,10)===explicit[0])
    return {from:explicit[0],to:explicit[0]};
  const named=text.match(/(?:^|\s)([\p{L}\p{M}]+)\s+(20\d{2})\b/u);
  if (named) {
    for (const locale of ['en-IN','te-IN']) {
      for (let i=0;i<12;i++) {
        const monthName=new Date(Date.UTC(2020,i,1)).toLocaleString(locale,{month:'long',timeZone:'UTC'}).toLowerCase();
        if (named[1]===monthName) return {from:named[2]+'-'+String(i+1).padStart(2,'0')+'-01',
          to:new Date(Date.UTC(Number(named[2]),i+1,0)).toISOString().slice(0,10)};
      }
    }
  }
  const [year,month] = today.split('-').map(Number);
  const offset = /(?:last|previous) month|gatha nela|గత నెల|క్రితం నెల/.test(text) ? -1 :
    /next month|vache nela|వచ్చే నెల/.test(text) ? 1 :
    /this month|monthly|ee nela|ఈ\s*నెల/.test(text) ? 0 : undefined;
  if (offset === undefined) return;
  const iso = (date: number) => new Date(Date.UTC(year,month-1+offset,date)).toISOString().slice(0,10);
  return {from:iso(1),to:new Date(Date.UTC(year,month+offset,0)).toISOString().slice(0,10)};
}

export interface PaymentDraft { name: string; paise: number; mode: PaymentMode; startMonth?:number; paymentDate?:string }
export function paymentDraft(text: string): PaymentDraft | undefined {
  const source=normalize(text);
  const dated=source.match(/^(.+?) paid (.+?) yesterday,? (cash|upi|bank transfer|other)[.!]?$/);
  if(dated){
    if(/\b(?:today|yesterday|tomorrow|ninna|now|last)\b|నిన్న|నేడు|రేపు|ఈరోజు/.test(dated[1]+' '+dated[2]))return;
    const parsed=paymentDraft(dated[1]+' paid '+dated[2]+' '+dated[3]);
    return parsed?{...parsed,paymentDate:periodFor('yesterday')!.from}:undefined;
  }
  const group=source.match(/ today for ([a-z]+) (?:chit|group)[.!]?$/);
  const startMonth=group?Array.from({length:12},(_,i)=>new Date(2020,i,1).toLocaleString('en',{month:'long'}).toLowerCase()).indexOf(group[1])+1:undefined;
  if(group&&!startMonth)return;
  const s=group?source.slice(0,group.index):source.replace(/ today[.!]?$/,'');
  if (/\b(?:not|never|no|maybe|if|cancel|refund|reverse|due|pending|yesterday|tomorrow|last|without|or|and|did|has|will|should|can)\b|లేదు|వద్దు|నిన్న|\?/.test(s)) return;
  const match = s.match(/^(.+?)\s+(upi|cash|bank transfer|other|యూపీఐ|నగదు)(?:\s+(?:lo|లో|by))?\s+(?:pay chesadu|pay chesaru|paid|kattadu|కట్టారు|చెల్లించారు|చెల్లించాడు)[.!]?$/)
    ?? s.match(/^(.+?)\s+paid\s+(.+?)\s+(?:by |via |through |in )?(upi|cash|bank transfer|other)[.!]?$/);
  if (!match) return;
  const left = match[1].split(' ');
  const boundary = match[3] ? left.length : left.findIndex(w => /[₹\d]/.test(w) || numbers.has(w) || w==='rs');
  if (boundary < 1 || boundary > 5) return;
  const name = left.slice(0,boundary).join(' ');
  if (/^(?:i|i've|ive|he|she|they|we|you|someone|somebody|he's|she's|they've|we've|నేను|అతను|ఆమె|వాళ్లు|nenu|atanu|aame|vaallu)(?: |$)/u.test(name)) return;
  if (/(?:^|\s)(?:umm+|actually|ante|అంటే|కాదు|kaadu|kadu|instead|correction|vaddu|రద్దు)(?:\s|$)/u.test(name)) return;
  if (!/^[\p{L}\p{M}.' ]+$/u.test(name) || /\b(?:paid|upi|cash|pay|don't|didn't|never|hasn't|was|kattaledu|yesterday|ninna)\b/.test(name)) return;
  const paise = moneyPaise(match[3] ? match[2] : left.slice(boundary).join(' '));
  if (!paise) return;
  const method = match[3] ?? match[2];
  return {name,paise,...(startMonth?{startMonth}:{}),mode:/upi|యూపీఐ/.test(method)?'upi':/cash|నగదు/.test(method)?'cash':method==='other'?'others':'bank_transfer'};
}

// Small concept vectors. Spelling similarity is restricted to read vocabulary.
const vocabulary: Record<string,string[]> = {
  received: ['collect','collected','collection','collections','received','vasoolu','vasulu','vachindi','vacchindi','వచ్చింది','వసూలు','వసూలైంది','కలెక్షన్','కలెక్షన్లు'],
  debt: ['unpaid','pending','outstanding','dues','owe','owes','kattaledu','kattale','bakayi','baaki','బాకీ','బకాయి','పెండింగ్','కట్టలేదు','ఇవ్వని','చెల్లించలేదు'],
  payout: ['payout','payouts','disbursement','disbursements','పేఅవుట్'],
  lift: ['lifting','liftings','lifted','auction','పాట'],
  history: ['receipt','receipts','history','రసీదు'],
  expected: ['expected','receivable','payable','అంచనా'],
  people: ['members','subscribers','who','evaru','ఎవరు','సభ్యులు'],
};
function similarity(a:string,b:string) {
  const grams = (s:string) => new Set(Array.from(s.slice(1),(_,i)=>s.slice(i,i+2)));
  const x=grams(a), y=grams(b);
  return 2*[...x].filter(g=>y.has(g)).length/(x.size+y.size);
}
const entries = Object.entries(vocabulary);
export function concepts(s:string) {
  const features = new Set<string>();
  for (const token of s.match(/[\p{L}\p{M}]+/gu) ?? []) {
    const exact = entries.find(([,words])=>words.includes(token));
    if (exact) features.add(exact[0]);
    else if (/^[a-z]{7,18}$/.test(token)) {
      const near = entries.filter(([,words])=>words.some(w=>w[0]===token[0] && similarity(token,w)>=0.79));
      if (near.length===1) features.add(near[0][0]);
    }
  }
  if (/\b(?:not|hasn't|haven't|didn't|yet to|still to)\s+(?:paid|pay|settled|settle)|కట్టని/.test(s)) features.add('debt');
  if (/\b(?:came|come|coming) in\b|money in|cash inflow|డబ్బు వచ్చ|వచ్చిం|వసూ[లళ]|\b(?:members|subscribers|people|they) (?:have )?pay(?:ed)?\b/.test(s)) features.add('received');
  if (/\b(?:kattani|kattani?va\w*|kattal[eai]\w*|ivvani|ba+k[iy]+|unsettled|owing)\b|కట్టని|కట్టలే|ఇవ్వలే|చెల్లించని/.test(s)) features.add('debt');
  const money=/\b(?:money|cash|amount|pais[ae]l\w*|dabb\w*|rupees?)\b|డబ్బ|పైస/.test(s);
  const incoming=/\b(?:came|got|earned|received|[vo]a?c+h+in\w*|o+c+h+a\w*|vach\w+)\b|వచ్చ|అందిన/.test(s);
  const negated=/\b(?:didn'?t|hasn'?t|haven'?t|not|never|yet to|still to)\s+(?:yet\s+)?(?:giv\w*|gave|paid|pay\w*|sent|settle\w*)\b|\b(?:iya+l[eiu]\w*|ivval[e]\w*|kattale\w*)\b|ఇవ్వలే|కట్టలే/.test(s);
  if (negated || /\bpendi?ng\b/.test(s)) features.add('debt');
  if (!negated && ((money || /how much|entha/.test(s)) && incoming || /\bco+l+e?c+t(?:i?on|ed|ions)\b/.test(s))) features.add('received');
  if (/\bpaid out\b|disbursed|చెల్లించిన పాట/.test(s)) features.add('payout');
  if (/previous payments|past payments/.test(s)) features.add('history');
  if (periodFor(s)) features.add('time');
  if (/\btotal\b|మొత్తం/.test(s)) features.add('total');
  return features;
}

export interface IntentProvider {
  rank(features: ReadonlySet<string>): {intent:string;score:number}[];
}
const prototypes: Record<string,string[][]> = {
  collections:[['time','received'],['time','total']], pending:[['debt'],['debt','people']],
  payouts:[['payout'],['lift'],['payout','debt']], history:[['history']],
};
export const localProvider: IntentProvider = {
  rank(features) {
    return Object.entries(prototypes).map(([intent,patterns])=>({intent,
      score: Math.max(...patterns.map(p=>p.filter(x=>features.has(x)).length/Math.sqrt(p.length*Math.max(features.size,1))))
    })).sort((a,b)=>b.score-a.score);
  }
};
