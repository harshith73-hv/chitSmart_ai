// Synthetic, authored after freezing the parser. Ten surface contexts per stem.
const labels=['today_collections','pending_installments','liftings_and_payouts','monthly_collections','open_payment_history','navigate_chit_groups','overdue_installments','daily_briefing','open_members','targeted_reminders'];
const sets=[
[
'what came into the till today|money we took in since morning|today what did we receive|how much have people paid today|today how many rupees did we collect',
'who owes the business|anyone who has still not settled|whose money is yet to come|how many tickets with unpaid balances',
'which auctions have a payout left|what did we pay out|pending disbursement details',
'what came in during this month|what was collected last month',
'bring the payment ledger up|list historical receipts|show me my previous payments again',
'which chit groups have ended|any future chits planned',
'past due subscribers|which tickets went overdue',
'give me a daily summary','let me browse subscribers|show the member directory again','draft reminders for unpaid people'],
[
'ivala vasullu entha ayyay|ee roju enni paisalu vachayi|nenu eeroju entha collect chesa|ivvala entha sampadincham|ee roju jama entha',
'inka evarevaru kattali|dabbu ivvani vaallu evarabba|kattaleni vaalla perlu|baaki evaridi',
'paata evaru paadaru|payout ivvalsina varu|liftings em unnay',
'gatha nela vasoolu entha|ee nela total vachinda',
'naa rasidu chupistava|paatha payment records ivvu|payment charitra cheppu',
'vache nela chittilu|mugisina chitlu enni',
'gaduvu daati poyina vaallu|late ayina dues chupinchu',
'roju vivaralu','sabhyulu entha mandi|sabhyula perlu ivvu','bakayi vallaki gurthu chey'],
[
'నేడు డబ్బులు ఎంత వచ్చాయి|ఇవాళ జమ అయినది ఎంత|ఈ రోజు చందా ఎంత వసూలైంది|ఈరోజు మన ఆదాయం ఎంత|ఈ రోజు మొత్తంగా వచ్చింది ఎంత',
'కట్టని వారి పేర్లు|ఎంత మంది బకాయి ఉన్నారు|ఇంకా కట్టవలసిన వారు|ఎవరి దగ్గర డబ్బు రావాలి',
'పాట పాడిన వారికి ఎంత ఇవ్వాలి|పెండింగ్ పేఅవుట్లు|లిఫ్టింగ్ జాబితా',
'ఈ నెలలో వసూలైన మొత్తం|గత నెల వసూలు చూపించు',
'పాత రసీదులు కావాలి|చెల్లింపుల వివరాలు చూపు|కట్టిన డబ్బు చరిత్ర',
'ఇప్పటికే ముగిసిన చిట్టీలు|కొత్తగా రాబోయే చిట్టీలు',
'గడువు దాటిన బకాయి|గడువు ముగిసిన సభ్యులు',
'నాకు రోజువారీ సారాంశం','సభ్యుల పేర్లు కావాలి|సభ్యుల జాబితా చూపు','బాకీ వారికి గుర్తు చేయి'],
[
'ivvala how much we received|today vasulu ayyaya|ee roju cash entha vachindi|ఈ రోజు received ఎంత|today మన collections',
'payment cheyyani members|చందా pending names|still baaki evarunnaru|ఎవరు unpaid',
'inka amount payout cheyali|పాట payout status|auction details ivvandi',
'last month vasoolu cheppu|ee nela receipts collected entha',
'రసీదు details please|payment ledger chupinchu|past payments కావాలి',
'future chitlu open chey|completed గ్రూపులు చూపు',
'గడువు దాటిన accounts|overdue unnara',
'daily briefing cheppandi','members list చూపు|subscriber directory కావాలి','unpaid members ki reminders chey']
];
const wrappers=[
['Can we see','I was wondering about','would you mind checking','for my account','just check once'],
['anna','naaku okati cheppava','oka nimisham','ayya','nenu adigedi'],
['అన్నా','ఒక చిన్న సందేహం','చెప్పగలరా','దయచేసి చూడండి','నాకు తెలియాలి'],
['anna please','okasari check','అసలు','just cheppu','sir meeru']];
const endings=[' if possible',' ok na',' కాస్త చెప్పండి',' once please'];
export default sets.flatMap((groups,l)=>groups.flatMap((s,i)=>s.split('|').flatMap(stem=>
 wrappers[l].flatMap(w=>['?',endings[l]].map(end=>[l,w+', '+stem+end,labels[i]])))));
