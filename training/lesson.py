"""The lesson: every beat is one screen state. pre = what happens just before (JS or Playwright), tgt = what is highlighted,
say = Hindi/English for the voice, cap = the same line in English letters, click = show a click at the end of the beat."""
B=[]; CH=[]
def ch(title,sub): CH.append((title,sub))
def b(tgt,say,cap,pre=None,click=False,zoom=None,kind='shot'): B.append(dict(ch=len(CH)-1,tgt=tgt,say=say,cap=cap,pre=pre,click=click,zoom=zoom,kind=kind))
def card(say,cap): b(None,say,cap,kind='card')
M='#modal .sheet '
def click(s): return lambda g:g.locator(s).first.click()
def fill(**kw):
    def f(g):
        for k,v in kw.items():
            l=g.locator(f'{M}[name={k}]').first
            l.select_option(v) if l.evaluate('e=>e.tagName')=='SELECT' else l.fill(v)
            l.evaluate("e=>e.dispatchEvent(new Event('change',{bubbles:true}))")
    return f
def seq(*fs):
    def f(g):
        for x in fs: x(g); g.wait_for_timeout(120)
    return f
def tab(t): return lambda g:g.evaluate(f"location.hash='#{t}'")
def close(g):
    g.evaluate("document.querySelector('#modal').hidden||document.querySelector('#modal [data-x]').click()")
def openb(name,status=''):
    return lambda g:g.evaluate("""([n,s])=>{const b=H.state.bookings.filter(b=>b.guest.name===n&&(!s||b.status===s)).at(-1);const x=document.createElement('button');x.dataset.open=b.id;document.body.append(x);x.click();x.remove()}""",[name,status])
def js(s): return lambda g:g.evaluate(s)
RK='.side .mini:has-text("Rajesh Khatri") '

ch('Front Desk System','Training for the front desk manager')
card('नमस्ते। यह Elementa Farms के front desk system की पूरी training है। Login से लेकर check-out, bill और report तक, हर चीज़ एक-एक करके देखेंगे।','Namaste. Yeh Elementa Farms ke front desk system ki poori training hai. Login se lekar check-out, bill aur report tak, har cheez ek-ek karke dekhenge.')
card('Video में दिखने वाले सारे guests सिर्फ sample हैं। जब चाहें video रोककर, अपने computer पर साथ-साथ करके देखिए।','Video mein dikhne wale saare guests sirf sample hain. Jab chahein video rokkar, apne computer par saath-saath karke dekhiye.')

ch('Login','Opening and locking the system')
card('पहला chapter, login।','Pehla chapter, login.')
b('#lock .card','Reception computer पर link खोलते ही यह login page आएगा। यहाँ अपना login ID और password डालिए।','Reception computer par link kholte hi yeh login page aayega. Yahan apna login ID aur password daaliye.',pre=js("APP_LOCK()"))
b('#lock button[type=submit]','फिर Open front desk दबाइए। Password किसी guest या बाहर वाले को मत बताइए।','Phir Open front desk dabaiye. Password kisi guest ya bahar wale ko mat bataiye.',pre=lambda g:(g.fill('#lock [data-p0]','FRONT DESK'),g.fill('#lock [data-p1]','sample-only')),click=True)
b('.tabs','ऊपर सात buttons हैं: Rooms, Calendar, Bookings, Guests, Payments, Reports और Settings। सारा काम यहीं से होता है।','Upar saat buttons hain: Rooms, Calendar, Bookings, Guests, Payments, Reports aur Settings. Saara kaam yahin se hota hai.',pre=js("APP_UNLOCK()"),zoom=1.45)
b('[data-act=lock]','Desk छोड़कर जाएँ तो यह ताला दबा दीजिए। Screen lock हो जाएगी, और data safe रहेगा।','Desk chhodkar jayein to yeh taala daba dijiye. Screen lock ho jayegi, aur data safe rahega.')

ch('Rooms','What each box and colour means')
card('दूसरा chapter, Rooms page। दिन भर सबसे ज़्यादा यही page खुला रहेगा।','Doosra chapter, Rooms page. Din bhar sabse zyada yahi page khula rahega.')
b('.stats','सबसे ऊपर आज का हिसाब है: कितने guests अंदर हैं, कितने आने वाले हैं, कितने जाने वाले हैं, और आज रात कितने rooms खाली हैं।','Sabse upar aaj ka hisaab hai: kitne guests andar hain, kitne aane wale hain, kitne jaane wale hain, aur aaj raat kitne rooms khaali hain.')
b('.legend','हर रंग का एक मतलब है। हरा यानी guest अंदर है। सुनहरा यानी आज आने वाला है। लाल यानी check-out का समय निकल चुका है।','Har rang ka ek matlab hai. Hara yaani guest andar hai. Sunehra yaani aaj aane wala hai. Laal yaani check-out ka samay nikal chuka hai.',zoom=1.6)
b('[data-room=sd1]','हर box एक room है। इसमें guest का नाम, किस दिन तक रुकना है, और कितना पैसा लेना बाकी है, सब दिखता है।','Har box ek room hai. Isme guest ka naam, kis din tak rukna hai, aur kitna paisa lena baaki hai, sab dikhta hai.')
b('.side','दाईं तरफ आज की list है: कौन आ रहा है, कौन जा रहा है, और कौन से rooms साफ करने हैं। यहीं से check in और check out भी हो जाता है।','Daayin taraf aaj ki list hai: kaun aa raha hai, kaun ja raha hai, aur kaun se rooms saaf karne hain. Yahin se check in aur check out bhi ho jaata hai.')
b('.side .mini:has([data-clean=dx4]) button','Room साफ हो जाए तो Clean दबाइए। Room फिर से Free हो जाएगा।','Room saaf ho jaaye to Clean dabaiye. Room phir se Free ho jaayega.',click=True)
b('.page-head .row','किसी और दिन की हालत देखनी हो, तो यहाँ से date बदलिए। पुरानी date भी देख सकते हैं।','Kisi aur din ki haalat dekhni ho, to yahan se date badaliye. Purani date bhi dekh sakte hain.',pre=click('.side [data-clean=dx4]'),zoom=1.6)
b(M+'.acts','किसी room पर click करने से यह panel खुलता है। यहाँ से उसी room की नई booking कर सकते हैं, या cleaning का निशान लगा सकते हैं।','Kisi room par click karne se yeh panel khulta hai. Yahan se usi room ki nayi booking kar sakte hain, ya cleaning ka nishaan laga sakte hain.',pre=click('[data-room=dx10]'))
b(M,'Room में repair चल रही हो, तो Block room दबाकर date और reason लिखिए। Block किया हुआ room कोई book नहीं कर पाएगा। काम पूरा होने पर Unblock कर दीजिए।','Room mein repair chal rahi ho, to Block room dabakar date aur reason likhiye. Block kiya hua room koi book nahi kar payega. Kaam poora hone par Unblock kar dijiye.',pre=seq(click(M+'[data-block]'),fill(reason='AC repair')))

ch('New booking','Taking a booking step by step')
card('तीसरा chapter, नई booking।','Teesra chapter, nayi booking.')
b('.top-r [data-act=new]','Phone आए या guest सामने खड़ा हो, ऊपर New booking दबाइए।','Phone aaye ya guest saamne khada ho, upar New booking dabaiye.',pre=close,click=True)
b([M+'[name=type]',M+'[name=from]',M+'[name=to]'],'पहले room का type चुनिए, Deluxe या Super Deluxe। फिर check-in और check-out की date डालिए।','Pehle room ka type chuniye, Deluxe ya Super Deluxe. Phir check-in aur check-out ki date daaliye.',pre=seq(click('.top-r [data-act=new]'),fill(to='2026-12-26')))
b(M+'[data-pick]','नीचे उन dates के rooms आ जाते हैं। जिस पर Free लिखा है, उसे चुनिए। Booked room चुना ही नहीं जा सकता, इसलिए double booking नहीं होगी।','Neeche un dates ke rooms aa jaate hain. Jis par Free likha hai, use chuniye. Booked room chuna hi nahi ja sakta, isliye double booking nahi hogi.',pre=lambda g:g.locator(M+'label:has(input[value=dx1])').click())
b([M+'[name=rate]',M+'[name=children]'],'Rate अपने आप आ जाता है। Discount देना हो तो यहाँ लिखिए, और adults व children की गिनती भरिए।','Rate apne aap aa jaata hai. Discount dena ho to yahan likhiye, aur adults va children ki ginti bhariye.')
b([M+'[name=phone]',M+'[name=city]'],'अब guest का mobile number और पूरा नाम। Guest पहले आ चुका हो, तो number डालते ही उसकी details अपने आप भर जाती हैं।','Ab guest ka mobile number aur poora naam. Guest pehle aa chuka ho, to number daalte hi uski details apne aap bhar jaati hain.',pre=fill(phone='9800000001',name='Rajesh Khatri',city='Rohtak'))
b([M+'[name=idType]',M+'[name=address]'],'ID और address अभी हों तो भर दीजिए। नहीं तो check-in के समय भी भर सकते हैं।','ID aur address abhi hon to bhar dijiye. Nahi to check-in ke samay bhi bhar sakte hain.')
b([M+'[name=source]',M+'[name=notes]'],'Booking कहाँ से आई, यह ज़रूर चुनिए: walk-in, phone, website, या कोई booking site। इसी से report में पता चलता है कि guests कहाँ से आ रहे हैं।','Booking kahan se aayi, yeh zaroor chuniye: walk-in, phone, website, ya koi booking site. Isi se report mein pata chalta hai ki guests kahan se aa rahe hain.',pre=fill(source='Phone call'))
b([M+'[name=advance]',M+'[name=method]',M+'[data-sum]'],'Advance मिला हो तो amount और तरीका लिखिए, Cash, UPI या Card। नीचे total दिखता है, और पाँच percent GST इसी rate के अंदर शामिल है।','Advance mila ho to amount aur tareeka likhiye, Cash, UPI ya Card. Neeche total dikhta hai, aur paanch percent GST isi rate ke andar shaamil hai.',pre=fill(advance='2000',method='UPI'))
b(M+'.sf','सब check करके Save booking दबाइए। Guest अभी सामने हो, तो Save and check in से दोनों काम एक साथ हो जाते हैं।','Sab check karke Save booking dabaiye. Guest abhi saamne ho, to Save and check in se dono kaam ek saath ho jaate hain.',zoom=1.5)
b(M+'[data-wa]','Booking बन गई। WhatsApp confirmation दबाने पर guest का chat तैयार message के साथ खुलता है। बस Send दबाना है।','Booking ban gayi. WhatsApp confirmation dabane par guest ka chat taiyaar message ke saath khulta hai. Bas Send dabana hai.',pre=click(M+'[data-save="1"]'),zoom=1.5)

ch('Check-in','When the guest arrives')
card('चौथा chapter, check-in। Check-in का समय सुबह ग्यारह बजे है।','Chautha chapter, check-in. Check-in ka samay subah gyarah baje hai.')
b(RK+'button','Rooms page पर Arrivals today में guest का नाम ढूँढिए, और Check in दबाइए।','Rooms page par Arrivals today mein guest ka naam dhoondhiye, aur Check in dabaiye.',pre=seq(close,tab('rooms')),click=True)
b([M+'[name=idType]',M+'[name=idNo]'],'Photo ID देखकर उसका type और number भरिए। ID number के बिना check-in नहीं होगा।','Photo ID dekhkar uska type aur number bhariye. ID number ke bina check-in nahi hoga.',pre=seq(click(RK+'[data-in]'),fill(idNo='XXXX XXXX 1234')))
b(M+'[name=address]','नीचे वही address लिखिए जो ID पर है। यह bill पर भी छपता है।','Neeche wahi address likhiye jo ID par hai. Yeh bill par bhi chhapta hai.',pre=fill(address='House 12, Model Town, Rohtak, Haryana'))
b([M+'[name=adv]',M+'[name=method]'],'Guest अभी पैसे दे रहा हो, तो amount और payment का तरीका भरिए। नहीं दे रहा, तो zero रहने दीजिए।','Guest abhi paise de raha ho, to amount aur payment ka tareeka bhariye. Nahi de raha, to zero rehne dijiye.')
b(M+'[data-go]','फिर Check in now दबाइए।','Phir Check in now dabaiye.',click=True)
b('[data-room=dx1]','Room का box हरा हो गया। यानी guest अब अंदर है, और बाकी पैसा भी यहीं दिख रहा है।','Room ka box hara ho gaya. Yaani guest ab andar hai, aur baaki paisa bhi yahin dikh raha hai.',pre=click(M+'[data-go]'))

ch('During the stay','Payments, food and other charges')
card('पाँचवाँ chapter, stay के दौरान। Payment लेना, और खाने या दूसरी चीज़ों का charge जोड़ना।','Paanchvaan chapter, stay ke dauraan. Payment lena, aur khaane ya doosri cheezon ka charge jodna.')
b([M+'.sb .grid2'],'Room पर click करके Details खोलिए। यहाँ booking की पूरी जानकारी है: stay और guest की details।','Room par click karke Details kholiye. Yahan booking ki poori jaankari hai: stay aur guest ki details.',pre=openb('Rajesh Khatri'))
b(M+'.panel:has([name=pamt])','Guest पैसे दे, तो amount लिखिए, Paid by में तरीका चुनिए, और Add payment दबाइए। Payment पहले किसी दिन मिली थी, तो date भी बदल सकते हैं।','Guest paise de, to amount likhiye, Paid by mein tareeka chuniye, aur Add payment dabaiye. Payment pehle kisi din mili thi, to date bhi badal sakte hain.',pre=fill(pamt='3000',pmethod='Cash'))
b(M+'.panel:has([name=xamt])','खाना, laundry या extra bed का पैसा Add a charge से जोड़िए। ध्यान रहे, amount GST मिलाकर लिखना है। जैसे पाँच सौ का खाना, तो पाँच सौ पच्चीस।','Khaana, laundry ya extra bed ka paisa Add a charge se jodiye. Dhyaan rahe, amount GST milakar likhna hai. Jaise paanch sau ka khaana, to paanch sau pachchees.',pre=seq(click(M+'[data-pay]'),fill(xt='Food & drinks',xamt='525')))
b(M+'.sum','बाईं तरफ पूरा हिसाब तुरंत बदल जाता है: room, खाना, total, जो मिल चुका है, और जो लेना बाकी है।','Baayin taraf poora hisaab turant badal jaata hai: room, khaana, total, jo mil chuka hai, aur jo lena baaki hai.',pre=click(M+'[data-addx]'))
b(M+'[data-refund]','पैसा वापस करना हो, तो amount लिखकर Refund दबाइए। गलत payment चढ़ गई हो, तो उसके आगे वाले cross से हटा दीजिए।','Paisa waapas karna ho, to amount likhkar Refund dabaiye. Galat payment chadh gayi ho, to uske aage wale cross se hata dijiye.')

ch('Check-out and bill','Closing the stay')
card('छठा chapter, check-out और bill। Check-out का समय भी ग्यारह बजे है।','Chhatha chapter, check-out aur bill. Check-out ka samay bhi gyarah baje hai.')
b('[data-room=dx2]','यह room लाल है, यानी guest का check-out time निकल चुका है। Leaving today की list में Check out दबाइए।','Yeh room laal hai, yaani guest ka check-out time nikal chuka hai. Leaving today ki list mein Check out dabaiye.',pre=seq(close,tab('rooms')))
b([M+'[name=odate]',M+'[name=otime]'],'Check-out की date और time अपने आप अभी की आती है। Guest पहले निकल गया था, तो यहाँ सही समय लिख दीजिए। Bill उसी के हिसाब से बनेगा।','Check-out ki date aur time apne aap abhi ki aati hai. Guest pehle nikal gaya tha, to yahan sahi samay likh dijiye. Bill usi ke hisaab se banega.',pre=click('.side [data-out]'))
b(M+'.panel:has([name=xamt])','कोई आखिरी charge बाकी हो, जैसे late check-out या खाना, तो यहाँ से जोड़ दीजिए।','Koi aakhri charge baaki ho, jaise late check-out ya khaana, to yahan se jod dijiye.')
b([M+'[data-sum]',M+'.panel:has([name=pay])'],'Bill guest को दिखाइए। बाकी amount पहले से भरी होती है। बस payment का सही तरीका चुनिए।','Bill guest ko dikhaiye. Baaki amount pehle se bhari hoti hai. Bas payment ka sahi tareeka chuniye.',pre=fill(method='UPI'))
b(M+'[data-go]','पैसा मिलने के बाद ही Check out दबाइए।','Paisa milne ke baad hi Check out dabaiye.',click=True)
b([M+'[data-print]',M+'[data-wa]'],'अब Print invoice से bill छापिए, या WhatsApp bill से guest को भेज दीजिए।','Ab Print invoice se bill chhaapiye, ya WhatsApp bill se guest ko bhej dijiye.',pre=click(M+'[data-go]'),zoom=1.5)
b(None,'Bill ऐसा दिखता है। इसमें hotel का GST number, guest का नाम, room का किराया, और total के अंदर GST, सब लिखा होता है।','Bill aisa dikhta hai. Isme hotel ka GST number, guest ka naam, room ka kiraya, aur total ke andar GST, sab likha hota hai.',pre=click(M+'[data-print]'),kind='print')
b(M+'[data-editout]','Check-out का समय बाद में गलत लगे, तो Edit check-out time से ठीक कर सकते हैं।','Check-out ka samay baad mein galat lage, to Edit check-out time se theek kar sakte hain.',zoom=1.5)
b('[data-room=dx2]','Guest के जाते ही room Cleaning में चला जाता है। सफाई होने पर Clean दबाना मत भूलिए।','Guest ke jaate hi room Cleaning mein chala jaata hai. Safaai hone par Clean dabana mat bhooliye.',pre=close)

ch('Calendar','All rooms, all dates')
card('सातवाँ chapter, Calendar।','Saatvaan chapter, Calendar.')
b('.cal-wrap','यहाँ हर line एक room है, और हर खाना एक दिन। एक नज़र में दिख जाता है कि कौन सा room कब तक भरा है।','Yahan har line ek room hai, aur har khaana ek din. Ek nazar mein dikh jaata hai ki kaun sa room kab tak bhara hai.',pre=tab('calendar'))
b('.legend','सुनहरी पट्टी आने वाली booking है, हरी यानी guest अंदर है, और grey यानी check-out हो चुका है।','Sunehri patti aane wali booking hai, hari yaani guest andar hai, aur grey yaani check-out ho chuka hai.',zoom=1.7)
b('[data-cell="dx6|2026-12-28"]','खाली खाने पर click करते ही उसी room और उसी date की booking खुल जाती है। और किसी पट्टी पर click करें, तो उस guest की booking।','Khaali khaane par click karte hi usi room aur usi date ki booking khul jaati hai. Aur kisi patti par click karein, to us guest ki booking.')
b('.page-head .row','आगे या पीछे जाने के लिए arrows दबाइए, या सीधे date चुन लीजिए। Month दबाने पर पूरा महीना दिखता है।','Aage ya peeche jaane ke liye arrows dabaiye, ya seedhe date chun lijiye. Month dabane par poora mahina dikhta hai.',zoom=1.5)

ch('Back-dated booking','Entering a stay from an earlier date')
card('आठवाँ chapter, back date booking। कोई पुरानी booking system में चढ़ानी रह गई हो, तो ऐसे चढ़ाइए।','Aathvaan chapter, back date booking. Koi purani booking system mein chadhani reh gayi ho, to aise chadhaiye.')
b('[data-cell="dx6|2026-12-19"]','Calendar को पीछे ले जाइए, और पुरानी date के खाली खाने पर click कीजिए। New booking में पुरानी date डालने से भी यही होगा।','Calendar ko peeche le jaiye, aur purani date ke khaali khaane par click kijiye. New booking mein purani date daalne se bhi yahi hoga.',pre=js("document.querySelector('[data-calmove=\"-7\"]').click()"),click=True)
b(M+'[data-past]','System पूछता है कि guest जा चुका है, या अभी रुका हुआ है। सही चुनिए, और आने-जाने का समय लिखिए।','System poochhta hai ki guest ja chuka hai, ya abhi ruka hua hai. Sahi chuniye, aur aane-jaane ka samay likhiye.',pre=seq(click('[data-cell="dx6|2026-12-19"]'),fill(to='2026-12-21')))
b([M+'[name=phone]',M+'[name=city]'],'Mobile number डालिए। यह पुराना guest है, इसलिए नाम और शहर अपने आप भर गए।','Mobile number daaliye. Yeh purana guest hai, isliye naam aur shehar apne aap bhar gaye.',pre=fill(phone='9815487275'))
b([M+'[name=advance]',M+'[name=paidOn]'],'जितना पैसा मिला था वह लिखिए, और Paid on में वही date रखिए जिस दिन पैसा मिला था। इससे report सही बनेगी।','Jitna paisa mila tha woh likhiye, aur Paid on mein wahi date rakhiye jis din paisa mila tha. Isse report sahi banegi.',pre=fill(advance='7998',method='Cash'))
b(M+'[data-save="1"]','फिर Save past stay दबाइए।','Phir Save past stay dabaiye.',click=True)
b('.bar.out[title^="Priya Malik · 19 Dec – 21 Dec"]','पुरानी booking calendar में अपनी सही date पर आ गई।','Purani booking calendar mein apni sahi date par aa gayi.',pre=seq(click(M+'[data-save="1"]'),close))

ch('Edit, cancel, erase','Correcting mistakes the right way')
card('नौवाँ chapter, गलती ठीक करना। इसके तीन तरीके हैं: Edit, Cancel और Erase।','Nauvaan chapter, galti theek karna. Iske teen tareeke hain: Edit, Cancel aur Erase.')
b(M+'.sf [data-edit]','नाम, address, date या room गलत हो गया हो, तो booking खोलकर Edit booking दबाइए। पुरानी booking में भी यह चलता है।','Naam, address, date ya room galat ho gaya ho, to booking kholkar Edit booking dabaiye. Purani booking mein bhi yeh chalta hai.',pre=openb('Priya Malik','out'),click=True,zoom=1.5)
b([M+'[name=phone]',M+'[name=address]'],'जो बदलना है उसे ठीक कीजिए। जैसे यहाँ address जोड़ा।','Jo badalna hai use theek kijiye. Jaise yahan address joda.',pre=seq(click(M+'.sf [data-edit]'),fill(address='45, Sector 14, Delhi')))
b(M+'[data-save="1"]','फिर Save changes दबाइए। क्या बदला गया, यह system में लिखा रहता है।','Phir Save changes dabaiye. Kya badla gaya, yeh system mein likha rehta hai.',click=True)
b(M,'Guest आने से मना कर दे, तो booking खोलकर Cancel दबाइए। बिना बताए नहीं आया, तो no-show चुनिए। Booking का record बना रहता है।','Guest aane se mana kar de, to booking kholkar Cancel dabaiye. Bina bataye nahi aaya, to no-show chuniye. Booking ka record bana rehta hai.',pre=seq(click(M+'[data-save="1"]'),openb('Nitin Sangwan','reserved'),click(M+'[data-cancel]')))
b(M,'Erase सिर्फ गलत या test entry के लिए है। इससे booking और उसकी payments हमेशा के लिए हट जाती हैं। असली guest की booking कभी erase मत कीजिए।','Erase sirf galat ya test entry ke liye hai. Isse booking aur uski payments hamesha ke liye hat jaati hain. Asli guest ki booking kabhi erase mat kijiye.',pre=seq(close,openb('Nitin Sangwan','reserved'),click(M+'[data-erase]')))

ch('Bookings and Guests','Finding anyone quickly')
card('दसवाँ chapter, booking या guest ढूँढना।','Dasvaan chapter, booking ya guest dhoondhna.')
b('.toolbar','Bookings page में नाम, mobile या room number लिखकर ढूँढिए। साथ में filters हैं: Upcoming, In house, Balance due, और बाकी।','Bookings page mein naam, mobile ya room number likhkar dhoondhiye. Saath mein filters hain: Upcoming, In house, Balance due, aur baaki.',pre=seq(close,tab('bookings')),zoom=1.35)
b('.tbl-wrap','Balance due दबाने पर वही guests आते हैं जिनसे पैसा लेना बाकी है। किसी भी line पर click करके booking खोलिए।','Balance due dabane par wahi guests aate hain jinse paisa lena baaki hai. Kisi bhi line par click karke booking kholiye.',pre=click('[data-bkf=dues]'))
b('.tbl-wrap','Guests page में हर guest एक बार आता है: कितनी बार रुका, कितना पैसा दिया, और आखिरी बार कब आया।','Guests page mein har guest ek baar aata hai: kitni baar ruka, kitna paisa diya, aur aakhri baar kab aaya.',pre=tab('guests'))

ch('Payments','Matching the money every day')
card('ग्यारहवाँ chapter, Payments।','Gyarahvaan chapter, Payments.')
b('.kpis','आज कुल कितना पैसा आया, और Cash, UPI, Card से कितना, सब अलग-अलग दिखता है। Shift खत्म होने पर अपनी cash और UPI इससे मिलाइए।','Aaj kul kitna paisa aaya, aur Cash, UPI, Card se kitna, sab alag-alag dikhta hai. Shift khatam hone par apni cash aur UPI isse milaiye.',pre=tab('payments'))
b('.toolbar','ऊपर से दिन, हफ्ता, महीना या अपनी dates चुन सकते हैं। Excel button से यही list download हो जाती है।','Upar se din, hafta, mahina ya apni dates chun sakte hain. Excel button se yahi list download ho jaati hai.',zoom=1.35)
b('#view > .panel','सबसे नीचे Balances still to collect है, यानी किससे कितना लेना बाकी है। Collect दबाकर payment चढ़ाइए।','Sabse neeche Balances still to collect hai, yaani kisse kitna lena baaki hai. Collect dabakar payment chadhaiye.')

ch('Reports','How the rooms are doing')
card('बारहवाँ chapter, Reports।','Baarahvaan chapter, Reports.')
b('.kpis','यहाँ पूरे महीने का हाल है: कितने percent rooms भरे, room से कितनी कमाई हुई, और कितना पैसा मिला।','Yahan poore mahine ka haal hai: kitne percent rooms bhare, room se kitni kamaai hui, aur kitna paisa mila.',pre=tab('reports'))
b('.panel:has(.bars)','यह graph हर रात भरे हुए rooms दिखाता है।','Yeh graph har raat bhare hue rooms dikhata hai.')
b('[data-xls]','Download Excel दबाने से पूरी report file में मिल जाती है। यह owner या accountant को भेज सकते हैं।','Download Excel dabane se poori report file mein mil jaati hai. Yeh owner ya accountant ko bhej sakte hain.')

ch('Settings and backup','Keeping the data safe')
card('तेरहवाँ chapter, Settings और backup। इसे ध्यान से सुनिए।','Terahvaan chapter, Settings aur backup. Ise dhyaan se suniye.')
b('#view .panel:nth-of-type(2)','यहाँ room के rate, check-in का समय और GST set हैं। Owner से पूछे बिना इन्हें मत बदलिए।','Yahan room ke rate, check-in ka samay aur GST set hain. Owner se poochhe bina inhe mat badaliye.',pre=tab('settings'))
b('#view .panel:nth-of-type(3) .acts','सारा data सिर्फ इसी computer के इसी browser में है। इसलिए हर दो-तीन दिन में Download backup दबाइए, और file pen drive या Google Drive में रखिए।','Saara data sirf isi computer ke isi browser mein hai. Isliye har do-teen din mein Download backup dabaiye, aur file pen drive ya Google Drive mein rakhiye.')
b('#view [data-wipe]','Clear all data कभी मत दबाइए। Browser की history साफ करते समय site data भी मत हटाइए, वरना सारी bookings चली जाएँगी।','Clear all data kabhi mat dabaiye. Browser ki history saaf karte samay site data bhi mat hataiye, varna saari bookings chali jaayengi.')
b('#view .panel:nth-of-type(4) > div:last-child','Recent activity में हर काम लिखा रहता है: booking, payment, edit और erase। Owner इसे कभी भी देख सकते हैं।','Recent activity mein har kaam likha rehta hai: booking, payment, edit aur erase. Owner ise kabhi bhi dekh sakte hain.')

ch('Daily routine','What to do every day')
CHECK=[('Morning','Open Rooms. See who is arriving and leaving today.'),('On arrival','Check in with photo ID and address.'),('During the day','Enter every payment and charge at once.'),('11 AM check-out','Collect the balance, check out, give the bill.'),('After cleaning','Press Clean so the room is free again.'),('End of shift','Match cash and UPI on Payments.'),('Every 2-3 days','Download a backup file.')]
b(None,'आखिर में, रोज़ का काम याद रखिए। सुबह Rooms page देखिए। Guest आए तो ID के साथ check-in। हर payment उसी समय चढ़ाइए। ग्यारह बजे check-out और bill।','Aakhir mein, roz ka kaam yaad rakhiye. Subah Rooms page dekhiye. Guest aaye to ID ke saath check-in. Har payment usi samay chadhaiye. Gyarah baje check-out aur bill.',kind='check')
b(None,'सफाई के बाद Clean दबाइए। Shift के अंत में पैसा मिलाइए, और हर दो-तीन दिन में backup लीजिए। बस इतना ही। धन्यवाद।','Safaai ke baad Clean dabaiye. Shift ke ant mein paisa milaiye, aur har do-teen din mein backup lijiye. Bas itna hi. Dhanyavaad.',kind='check')
