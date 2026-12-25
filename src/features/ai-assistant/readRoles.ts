// Read-only semantic roles. Never transliterate member names, amounts or write commands.
const roles:Record<string,string[]> = {
  deposit:['jama','jamaa','జమ','income','ఆదాయం','sampadincham','sampaadincham','receipts-in'],
  person:['people','members','subscriber','subscribers','whose','who','ఎవరి','వారు','వాళ్లు'],
  instrument:['payment','payments','installment','installments','చెల్లింపుల','వాయిదాల'],
  incomplete:['cheyyani','cheyani','చేయని','కట్టవలసిన','రావాలి','బకాయిలు'],
  record:['charitra','charithra','చరిత్ర','వివరాలు','vivaralu','vivaraalu','history'],
  auction:['paata','పాట','పాటలు','auction'],
  bidder:['paadaru','padaru','పాడారు','bidder','winner'],
  list:['directory','list','జాబితా'],
  day:['roju','రోజు','daily'],
  amount:['amount','money','cash','entha','ఎంత','డబ్బు'],
};
const index=new Map(Object.entries(roles).flatMap(([role,words])=>words.map(w=>[w,role] as const)));
export function readRoles(q:string){
  const tokens=q.match(/[\p{L}\p{M}]+/gu)??[];
  const has=new Set(tokens.map(t=>index.get(t)));
  const frame=(...keys:string[])=>keys.every(k=>has.has(k));
  const unpaid=/\b(?:evaru|evvaru)\s+(?:inka\s+)?kattale(?:d[h]?u)?\b/.test(q)||
    /\b(?:who|everyone|members)\b.*\b(?:has|have|did)\s+not\s+(?:pay|paid)\b/.test(q)||frame('incomplete','person')||frame('incomplete','instrument')||
    (frame('person','amount')&&/\byet to (?:come|arrive|receive)\b/.test(q));
  const income=has.has('deposit')||/\b(?:came into|took in|taken in|paid in)\b/.test(q)||
    (has.has('person')&&/\b(?:have|has|did)\b.*\b(?:paid|pay)\b/.test(q)&&!/\b(?:not|never|out)\b/.test(q));
  const payout=frame('auction','bidder')||/\bpay(?:ing)? out\b/.test(q);
  return {unpaid,income,payout,history:frame('instrument','record'),directory:frame('person','list'),
    briefing:frame('day','record')&&!has.has('instrument')};
}
