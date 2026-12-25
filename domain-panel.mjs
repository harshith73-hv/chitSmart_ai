// Authored diagnostics. Never feed these rows to training or a routing fallback.
export default [
 ['English','Neha paid 3,500 bank transfer','payment',{member:'neha',amount:3500,method:'bank',day:'today',partial:false},true],
 ['English','yesterday payments','history',{day:'yesterday'},false],
 ['English','one crore group starting April 2026 outstanding installments','pending',{denomination:10000000,start:'2026-04'},false],
 ['English','Show receipts from Monday','history',{day:'Monday'},true],
 ['Roman','Sita rendu velu kattindu','payment',{member:'sita',amount:2000,day:'today',partial:false},true],
 ['Roman','ninna kattina payment chupinchu','history',{day:'yesterday'},false],
 ['Roman','vaddu','cancel',{},false],
 ['Roman','Raju padi veylu kattadu','payment',{member:'raju',amount:10000,day:'today',partial:false},true],
 ['Telugu','నిన్న అనిత మూడు వేలు నగదు కట్టారు','payment',{member:'అనిత',amount:3000,partial:false,method:'cash',day:'yesterday'},true],
 ['Telugu','ఐదు లక్షల చిట్టీ లో బకాయి సభ్యులు','pending',{denomination:500000},false],
 ['Telugu','గత నెల ఎంత ఇవ్వాలి','payoutDue',{period:'previous'},false],
 ['Telugu','రవి వెయ్యి ఇచ్చాడు','payment',{member:'రవి',amount:1000,day:'today',partial:false},true],
 ['Mixed','ninna Kiran aidhu velu upi ichindu','payment',{member:'kiran',day:'yesterday',amount:5000,partial:false,method:'upi'},true],
 ['Mixed','మూడు లక్షల group lo pending members','pending',{denomination:300000},false],
 ['Mixed','last month liftings','liftings',{period:'previous'},false],
 ['Mixed','Anu 500 cash లేదా upi kattadu','payment',{member:'anu',amount:500},true]
]
