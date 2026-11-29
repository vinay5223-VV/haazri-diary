export const sites=[['🌊','तालाब'],['🌳','बाग़'],['🛤️','सड़क'],['🌾','खेत']];
export const L={
 brand:'हाज़िरी डायरी',latin:'HAAZRI DIARY',listen:'सुनें',back:'वापस',home:'मुखपृष्ठ',settings:'सेटिंग्स',
 welcome:'नमस्ते!',titleA:'आपका काम,',titleB:'आपकी डायरी।',intro:'बोलकर लिखें अपने काम, मज़दूरी और काम की जगह की बात।',
 start:'शुरू करें',demo:'डेमो देखें',peek:'डायरी में क्या है?',today:'आज',page:'मेरी डायरी',
 morning:'सुबह की हाज़िरी',evening:'आज का काम',diary:'मेरी डायरी',complaints:'शिकायत',
 morningSub:'दिन की शुरुआत दर्ज करें',eveningSub:'बोलकर अपना दिन लिखें',diarySub:'दिन और मज़दूरी देखें',complaintsSub:'अपनी बात तैयार करें',
 proof:'आपका अपना रिकॉर्ड, सरकारी प्रमाण नहीं।',scheme:'वीबी–जी राम जी',consent:'आपका रिकॉर्ड सर्वर पर रहेगा। सिर्फ़ आप दिखा सकते हैं। ठीक है?',
 accept:'हाँ, ठीक है',ready:'आज क्या करना है?',hello:'नमस्ते',ask:'आज कैसा रहा?',say:'बोलें',listening:'सुन रहे हैं…',pictures:'चित्र से चुनें',
 typed:'टाइप करके आज़माएँ',placeholder:'जैसे: पूरा दिन, पैसा नहीं आया',read:'पढ़कर सुनाएँ',empty:'दोबारा बोलिए।',quiet:'थोड़ा पास आकर बोलिए।',
 noMic:'चित्र चुनकर अपनी बात बताइए।',noVoice:'हिंदी आवाज़ उपलब्ध नहीं है। चित्र और शब्द देखें।', correct:'सही है?',yes:'हाँ, लिख लें',no:'बदलें',change:'क्या बदलना है?',
 dayFraction:'कितना काम?',payStatus:'पैसा मिला?',problems:'काम की जगह',date:'कौन सा दिन?',payScope:'किस हफ्ते का पैसा?',entry:'इस दिन का',lastWeek:'पिछले हफ्ते का',
 full:'पूरा दिन',half:'आधा दिन',off:'काम नहीं किया',paid:'पैसा मिला',unpaid:'पैसा बाकी',water:'पानी नहीं',shade:'छाया नहीं',first_aid:'दवा नहीं',far:'जगह दूर',
 none:'कोई दिक्कत नहीं',done:'आगे बढ़ें',saved:'लिख लिया।',when:'आज',yesterday:'कल',before:'परसों',dayPrompt:'पूरा दिन या आधा दिन?',payPrompt:'इस दिन का पैसा मिला?',problemPrompt:'कोई दिक्कत थी?',
 last30:'पिछले तीस दिन',allTotals:'कुल हिसाब',days:'काम के दिन',due:'कुल मज़दूरी',received:'मिल चुकी',pending:'पैसा बाकी',noEntry:'कोई दर्ज काम नहीं',checkOnly:'सुबह की हाज़िरी',rate:'रोज़ की मज़दूरी',sampleRate:'नमूना दर',rs:'रुपये',
 overdue:'पैसा देर से है। शिकायत तैयार करूँ?',draft:'मसौदा',create:'मसौदा बनाएँ',shared:'भेजी गई',resolved:'हल हुआ',pay:'बकाया मज़दूरी',facility:'काम की सुविधा',
 rule:'नमूना नियम। अपने राज्य की योजना से जाँचें।',emptyComplaints:'अभी कोई शिकायत दर्ज नहीं है।',sampleDate:'नमूना तारीख',realDate:'आज पर लौटें',sample:'नमूना डायरी',actual:'आज की डायरी',
 mismatch:'हाज़िरी में अंतर',simulated:'यह सिर्फ़ नमूना है (simulated)',invalid:'जानकारी फिर से जाँचें।',server:'अभी सेव नहीं हुआ। फिर कोशिश करें।',signin:'पहले खाता खोलें।',quota:'डायरी भर गई है।',noWeek:'इस हफ्ते का बकाया बदल गया है।',lastWeekInfo:'इस दिन का नया काम बकाया गिना जाएगा।',currency:'₹',demoConsent:'डेमो में नमूना जानकारी इस्तेमाल करें।',
 sampleWork:'दिन का काम',samplePay:'मज़दूरी',samplePlace:'काम की जगह',clear:'ठीक',prev:'पीछे',next:'आगे',
};
export const icon={morning:'🌅',evening:'🎙️',diary:'🗓️',complaints:'✉️',full:'☀️',half:'🌤️',off:'🌙',paid:'🪙',unpaid:'🚫',water:'💧',shade:'🌳',first_aid:'🩹',far:'🚶',draft:'✏️',shared:'📤',resolved:'✅',date:'🗓️',dayFraction:'☀️',payStatus:'🪙',problems:'💧',payScope:'📆',none:'👌'};
export const fractionKey=n=>n===1?'full':n===0.5?'half':'off';
export const num=n=>new Intl.NumberFormat('hi-IN',{maximumFractionDigits:2}).format(n);
export const dateLabel=(date,long=false)=>new Intl.DateTimeFormat('hi-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:long?'long':'short'}).format(new Date(date+'T12:00:00Z'));
export function complaintBody(w,problem,dates){
 if(!w) return `कार्यस्थल पर समस्या: ${L[problem]}। दिनांक: ${dates.join(', ')}। कृपया सुविधा की जाँच करें।\n\nWorksite issue: ${({water:'drinking water unavailable',shade:'no shade',first_aid:'no first aid',far:'distant worksite'})[problem]}. Dates: ${dates.join(', ')}.\nThis is the worker's own record, not official proof.`;
 return `मज़दूरी भुगतान का अनुरोध\nकाम की तारीखें: ${w.dates.join(', ')}। कुल ${num(w.days)} दिन। बकाया ₹${num(w.pending)}। देरी ${w.delayDays} दिन। अनुमानित मुआवज़ा ₹${num(w.estimate)}। कृपया जाँच करें।\n\nWage payment request\nWork dates: ${w.dates.join(', ')}. Days worked: ${w.days}. Pending: INR ${w.pending}. Delay: ${w.delayDays} days. Approximate compensation: INR ${w.estimate}.\nThis is the worker's own record, not official proof.`;
}

Object.assign(L,{
 account:'अपनी डायरी खोलें',newAccount:'नया खाता',login:'मेरा खाता खोलें',logout:'खाते से बाहर जाएँ',site:'काम की जगह चुनें',symbol:'अपना निशान चुनें',pin:'तीन गुप्त चित्र क्रम से चुनें',repeat:'वही तीन चित्र फिर चुनें',again:'चित्र नहीं मिले। फिर से चुनें।',wrong:'चित्र नहीं मिले। फिर कोशिश करें।',locked:'दस मिनट रुककर फिर कोशिश करें।',taken:'यह निशान लिया जा चुका है।',noSymbols:'यहाँ अभी कोई खाता नहीं है।',undo:'फिर से चुनें',savedMorning:'सुबह की हाज़िरी लिख ली।',check:'हाज़िरी लगाएँ',ownMorning:'आपका अपना रिकॉर्ड, सरकारी हाज़िरी नहीं।',meter:'डायरी की जगह',entries:'दिन दर्ज',delete:'मेरा डेटा मिटाओ',deleteAsk:'डायरी हमेशा के लिए मिट जाएगी। मिटाएँ?',erase:'हाँ, मिटाएँ',cancel:'रहने दें',setRate:'दर तय करें',fixRate:'दर एक बार तय करें।',less:'घटाएँ',more:'बढ़ाएँ',rateLocked:'मज़दूरी दर तय है।',sent:'शिकायत भेज दी',gotPay:'पैसा आ गया',fixed:'दिक्कत दूर हुई',voiceAction:'बोलकर स्थिति बदलें',follow:'दोबारा याद दिलाएँ',followText:'पहले भेजी शिकायत पर कार्रवाई का अनुरोध।',share:'साझा करें',print:'प्रिंट',shareAsk:'भेजने के बाद “शिकायत भेज दी” दबाएँ।',storage:'जगह',chooseAccount:'चित्रों से अपनी डायरी खोलें।',resetPin:'चित्र दोबारा चुनें।',rateSaved:'दर लिख ली।',noHindi:'हिंदी आवाज़ उपलब्ध नहीं है।'
});
export const pictures=[['🐘','हाथी'],['🐟','मछली'],['🦚','मोर'],['🐄','गाय'],['🌻','सूरजमुखी'],['🌳','पेड़'],['🌙','चाँद'],['☀️','सूरज'],['🍋','नींबू'],['🥭','आम'],['🪁','पतंग'],['🚲','साइकिल'],['🪷','कमल'],['🥁','ढोल'],['🦋','तितली'],['🐢','कछुआ']];
export const symbols=[...pictures,['🐅','बाघ'],['🐇','खरगोश'],['🐪','ऊँट'],['🐎','घोड़ा'],['🌴','नारियल'],['🍎','सेब'],['🍇','अंगूर'],['🍌','केला'],['🥕','गाजर'],['🌽','मक्का'],['🌼','फूल'],['🛶','नाव'],['⭐','तारा'],['🦜','तोता']];
