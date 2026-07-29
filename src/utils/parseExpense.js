// Reusable expense parsing - multilingual
const EN_NUMBERS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  hundred: 100, thousand: 1000,
};
const UR_ROMAN_NUMBERS = {
  ek: 1, aik:1, do:2, teen:3, tin:3, char:4, chaar:4, paanch:5, panch:5,
  che:6, chey:6, chay:6, saat:7, sat:7, aath:8, ath:8, nau:9, no:9,
  das:10, bees:20, tees:30, chalees:40, pachaas:50, pachas:50,
  saath:60, sattar:70, assi:80, nabbe:90,
  sau:100, so:100, hazar:1000, hazaar:1000,
};
const ALL_WORD_NUMS = { ...EN_NUMBERS, ...UR_ROMAN_NUMBERS };

export function parseWordsToNumber(text) {
  const tokens = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  let total = 0, current = 0, found = false;
  for (const t of tokens) {
    const v = ALL_WORD_NUMS[t];
    if (v === undefined) continue;
    found = true;
    if (v < 100) current += v;
    else if (v === 100) { if (current === 0) current = 1; current *= 100; }
    else if (v === 1000) { if (current === 0) current = 1; current *= 1000; total += current; current = 0; }
  }
  total += current;
  return found && total > 0 ? total : null;
}

export function parseExpenseFromText(text) {
  if (!text) return { title: 'Expense', amount: 0, category: 'Other', rawText: '' };
  const lower = text.toLowerCase().trim();
  let amount = null;
  let amountMatchStr = null;
  const amountRegex = /(\d[\d,]*\.?\d*)\s*(rs|rupees|rupay|rupe|rupaye|pkr|\$)?/i;
  const m = lower.match(amountRegex);
  if (m) {
    const num = parseFloat(m[1].replace(/,/g, ''));
    if (!isNaN(num) && num > 0) { amount = num; amountMatchStr = m[0]; }
  }
  if (amount === null) {
    const wn = parseWordsToNumber(lower);
    if (wn) amount = wn;
  }
  let title = text.trim();
  if (amountMatchStr) {
    const idx = lower.indexOf(amountMatchStr.toLowerCase());
    if (idx !== -1) {
      const before = text.substring(0, idx).trim();
      const after = text.substring(idx + amountMatchStr.length).trim();
      const cleanedAfter = after.replace(/^(rs|rupees|rupay|rupe|rupaye|pkr|ka|ki|ke|ko|for|on|par|in|at|my|mera|meri)\s*/i, '').trim();
      if (cleanedAfter.length > 2) title = cleanedAfter;
      else {
        const cleanedBefore = before.replace(/(rs|rupees|rupay|rupe|rupaye|pkr|ka|ki|ke|ko|for|on|par|in|at|my|mera|meri)\s*$/i, '').trim();
        if (cleanedBefore.length > 0) title = cleanedBefore;
      }
    }
  } else if (amount !== null) {
    let tmp = title;
    Object.keys(ALL_WORD_NUMS).forEach(w => { tmp = tmp.replace(new RegExp(`\\b${w}\\b`, 'gi'), ''); });
    tmp = tmp.replace(/\b(rs|rupees|rupay|pkr)\b/gi, '').trim().replace(/\s+/g, ' ');
    if (tmp.length > 2) title = tmp;
  }
  title = title.replace(/^(spent|paid|spend|kharacha|kharcha|expenses|expense)\s+/i, '').trim();
  if (!title) title = 'Expense';
  title = title.charAt(0).toUpperCase() + title.slice(1);

  const categoryKeywords = {
    Food: ['food','eat','lunch','dinner','breakfast','restaurant','pizza','burger','biryani','tea','chai','chaay','coffee','kfc','cafe','khana','roti','samosa','mithai','nashta','salan','juice','cold drink','water','snack','paratha','anda'],
    Transport: ['transport','fuel','petrol','diesel','cab','uber','careem','indrive','taxi','bus','train','auto','ride','rickshaw','rikshaw','kiraya','fare','bike','travel','safar'],
    Shopping: ['shopping','cloth','kapde','kapray','dress','shoe','joota','gadget','mobile','watch','shirt','pant','clothes','suit','buy','kharid'],
    Bills: ['bill','electricity','water','gas','internet','phone','utility','wifi','recharge','bijli','paani','load','light'],
    Entertainment: ['movie','cinema','game','concert','netflix','music','gaming','match','film','fun','party'],
    Health: ['medicine','doctor','hospital','clinic','health','checkup','pharmacy','tabs','dawa','dawai','sehat','tablet'],
    Education: ['fee','fees','school','college','university','course','book','stationery','tuition','tution','copy','kitab','pen'],
    Grocery: ['grocery','vegetable','subzi','sabzi','fruit','meat','gosht','chicken','mutton','store','mart','supermarket','sauda','rashan','ration','milk','doodh','bread','atta','cheeni','oil','ghee'],
    Salary: ['salary','income','tankh','kamai'],
  };
  let category = 'Other';
  for (const [cat, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(k => lower.includes(k))) { category = cat; break; }
  }
  return { title: title.length>40?title.substring(0,40):title, amount: amount||0, category, rawText: text };
}
