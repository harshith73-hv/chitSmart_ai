const corpus=[
["how much money came in today","who didn't given money","show pending payouts","payment history","show last month collections","Ramesh paid five thousand cash","Suresh paid five hundred UPI","show running chit groups","yesterday collections","show unpaid members"],
["ఈరోజు ఎంత డబ్బు వచ్చింది","ఇంకా ఎవరు కట్టలేదు","పెండింగ్ పేఅవుట్లు","చెల్లింపుల చరిత్ర","గత నెల వసూలు","రమేష్ ఐదు వేలు నగదు కట్టారు","సురేష్ ఐదు వందలు యూపీఐ కట్టారు","నడుస్తున్న చిట్టీలు","నిన్న వసూలు","బాకీ సభ్యులు"],
["ఈ రోజు collections ఎంత","pending ఎవరు","పాట payout status","payment చరిత్ర","గత నెల collections","Ramesh ఐదు వేలు cash paid","Suresh ఐదు వందలు UPI paid","running చిట్టీలు","నిన్న collections","unpaid సభ్యులు"]];
const expected=['today_collections','pending_installments','liftings_and_payouts','open_payment_history','monthly_collections','payment_preview','payment_preview','navigate_chit_groups','today_collections','pending_installments'];

export {corpus,expected};
