// Strings for screens added in 2.5.1 and later: the to-do list, assessment history, exports and
// the profile menu. Merged into the main table in i18n.js; missing keys fall back to English.

const KEYS = [
  "nav_todos", "todo_sub", "add_task", "view_all", "view_active", "view_today", "view_upcoming", "view_overdue", "view_done",
  "my_assessments", "retake", "review_btn", "export_pdf", "open_todos", "my_progress",
];

const ROWS = {
  en: ["To-do list", "Homework, revision and reminders in one place.", "Add task", "All", "To do", "Today", "Upcoming", "Overdue", "Completed",
    "My assessments", "Retake", "Review", "Export PDF", "Open to-do list", "My progress"],
  hi: ["टू-डू सूची", "होमवर्क, दोहराई और रिमाइंडर एक जगह।", "काम जोड़ें", "सभी", "करना है", "आज", "आने वाले", "समय निकल गया", "पूरे हुए",
    "मेरे मूल्यांकन", "फिर से दें", "समीक्षा", "PDF निर्यात करें", "टू-डू सूची खोलें", "मेरी प्रगति"],
  bn: ["করণীয় তালিকা", "হোমওয়ার্ক, পুনরাবৃত্তি ও রিমাইন্ডার এক জায়গায়।", "কাজ যোগ করুন", "সব", "বাকি", "আজ", "আসন্ন", "সময় পেরিয়েছে", "সম্পন্ন",
    "আমার মূল্যায়ন", "আবার দিন", "পর্যালোচনা", "PDF রপ্তানি", "করণীয় তালিকা খুলুন", "আমার অগ্রগতি"],
  mr: ["करायच्या कामांची यादी", "गृहपाठ, उजळणी आणि आठवणी एकाच ठिकाणी.", "काम जोडा", "सर्व", "बाकी", "आज", "येणारी", "मुदत संपली", "पूर्ण",
    "माझी मूल्यमापने", "पुन्हा द्या", "आढावा", "PDF निर्यात", "यादी उघडा", "माझी प्रगती"],
  te: ["చేయాల్సిన పనులు", "హోంవర్క్, పునశ్చరణ, రిమైండర్లు ఒకే చోట.", "పని జోడించు", "అన్నీ", "చేయాల్సినవి", "ఈరోజు", "రాబోయేవి", "గడువు దాటినవి", "పూర్తయినవి",
    "నా మూల్యాంకనాలు", "మళ్లీ రాయండి", "సమీక్ష", "PDF ఎగుమతి", "పనుల జాబితా తెరవండి", "నా ప్రగతి"],
  ta: ["செய்ய வேண்டியவை", "வீட்டுப்பாடம், திருப்புதல், நினைவூட்டல்கள் ஒரே இடத்தில்.", "பணியைச் சேர்", "அனைத்தும்", "செய்ய வேண்டியவை", "இன்று", "வரவிருப்பவை", "காலம் கடந்தவை", "முடிந்தவை",
    "என் மதிப்பீடுகள்", "மீண்டும் எழுது", "மறுபார்வை", "PDF ஏற்றுமதி", "பட்டியலைத் திற", "என் முன்னேற்றம்"],
  gu: ["કરવાના કામ", "ગૃહકાર્ય, પુનરાવર્તન અને રિમાઇન્ડર એક જગ્યાએ.", "કામ ઉમેરો", "બધા", "બાકી", "આજે", "આવનારા", "મુદત વીતી", "પૂર્ણ",
    "મારાં મૂલ્યાંકન", "ફરી આપો", "સમીક્ષા", "PDF નિકાસ", "યાદી ખોલો", "મારી પ્રગતિ"],
  kn: ["ಮಾಡಬೇಕಾದ ಕೆಲಸಗಳು", "ಮನೆಗೆಲಸ, ಪುನರಾವರ್ತನೆ ಮತ್ತು ಜ್ಞಾಪನೆಗಳು ಒಂದೇ ಕಡೆ.", "ಕೆಲಸ ಸೇರಿಸಿ", "ಎಲ್ಲಾ", "ಬಾಕಿ", "ಇಂದು", "ಮುಂಬರುವ", "ಗಡುವು ಮೀರಿದ", "ಪೂರ್ಣಗೊಂಡ",
    "ನನ್ನ ಮೌಲ್ಯಮಾಪನಗಳು", "ಮತ್ತೆ ಬರೆಯಿರಿ", "ಪರಿಶೀಲನೆ", "PDF ರಫ್ತು", "ಪಟ್ಟಿಯನ್ನು ತೆರೆಯಿರಿ", "ನನ್ನ ಪ್ರಗತಿ"],
  ml: ["ചെയ്യാനുള്ളവ", "ഗൃഹപാഠം, പുനരവലോകനം, ഓർമ്മപ്പെടുത്തലുകൾ ഒരിടത്ത്.", "ജോലി ചേർക്കുക", "എല്ലാം", "ബാക്കി", "ഇന്ന്", "വരാനിരിക്കുന്നവ", "സമയം കഴിഞ്ഞവ", "പൂർത്തിയായവ",
    "എന്റെ മൂല്യനിർണയങ്ങൾ", "വീണ്ടും എഴുതുക", "അവലോകനം", "PDF എക്സ്പോർട്ട്", "പട്ടിക തുറക്കുക", "എന്റെ പുരോഗതി"],
  pa: ["ਕਰਨ ਵਾਲੇ ਕੰਮ", "ਹੋਮਵਰਕ, ਦੁਹਰਾਈ ਅਤੇ ਯਾਦ-ਦਹਾਨੀਆਂ ਇੱਕ ਥਾਂ।", "ਕੰਮ ਜੋੜੋ", "ਸਾਰੇ", "ਬਾਕੀ", "ਅੱਜ", "ਆਉਣ ਵਾਲੇ", "ਸਮਾਂ ਲੰਘ ਗਿਆ", "ਪੂਰੇ",
    "ਮੇਰੇ ਮੁਲਾਂਕਣ", "ਦੁਬਾਰਾ ਦਿਓ", "ਸਮੀਖਿਆ", "PDF ਨਿਰਯਾਤ", "ਸੂਚੀ ਖੋਲ੍ਹੋ", "ਮੇਰੀ ਤਰੱਕੀ"],
  or: ["କରିବାକୁ ଥିବା କାମ", "ଗୃହକାର୍ଯ୍ୟ, ପୁନରାବୃତ୍ତି ଓ ସ୍ମାରକ ଗୋଟିଏ ସ୍ଥାନରେ।", "କାମ ଯୋଡ଼ନ୍ତୁ", "ସବୁ", "ବାକି", "ଆଜି", "ଆଗାମୀ", "ସମୟ ବିତିଗଲା", "ସମ୍ପୂର୍ଣ୍ଣ",
    "ମୋ ମୂଲ୍ୟାୟନ", "ପୁଣି ଦିଅନ୍ତୁ", "ସମୀକ୍ଷା", "PDF ରପ୍ତାନି", "ତାଲିକା ଖୋଲନ୍ତୁ", "ମୋ ପ୍ରଗତି"],
  as: ["কৰিবলগীয়া কাম", "গৃহকাৰ্য, পুনৰাবৃত্তি আৰু সোঁৱৰণী এঠাইতে।", "কাম যোগ কৰক", "সকলো", "বাকী", "আজি", "আগন্তুক", "সময় পাৰ হৈছে", "সম্পূৰ্ণ",
    "মোৰ মূল্যায়ন", "পুনৰ দিয়ক", "পৰ্যালোচনা", "PDF ৰপ্তানি", "তালিকা খোলক", "মোৰ অগ্ৰগতি"],
  ur: ["کرنے کے کام", "ہوم ورک، دہرائی اور یاد دہانیاں ایک جگہ۔", "کام شامل کریں", "سب", "باقی", "آج", "آنے والے", "وقت گزر گیا", "مکمل",
    "میرے جائزے", "دوبارہ دیں", "جائزہ", "PDF برآمد", "فہرست کھولیں", "میری پیش رفت"],
};

export const EXTRA_STRINGS = Object.fromEntries(
  Object.entries(ROWS).map(([code, values]) => [code, Object.fromEntries(KEYS.map((key, i) => [key, values[i]]))]),
);

// Main screens for the languages added in 2.6: Nepali, Sanskrit and Konkani.
const CORE = ["group_learn", "group_practice", "nav_overview", "nav_subjects", "nav_helpdesk", "nav_quiz", "nav_library",
  "nav_translate", "nav_progress", "hero_title", "hero_sub", "hero_placeholder", "ask", "ask_placeholder", "send", "new_chat",
  "all_subjects", "choose_subject", "settings", "language", "level", "listen", "start_quiz", "next", "correct", "incorrect",
  "your_score", "sign_in", "nav_todos", "my_progress"];

const CORE_ROWS = {
  ne: ["सिक्नुहोस्", "अभ्यास", "सिंहावलोकन", "विषयहरू", "TatvAI", "मूल्याङ्कन", "अध्ययन नोटहरू", "अनुवादक", "प्रगति",
    "जे पनि सिक्नुहोस्, आफ्नै भाषामा", "प्रश्न सोध्नुहोस्, मूल्याङ्कन दिनुहोस् र आफ्नो प्रगति हेर्नुहोस् — 16 भारतीय भाषामा, लेखेर वा बोलेर।",
    "पढाइसम्बन्धी कुनै पनि प्रश्न सोध्नुहोस्", "सोध्नुहोस्", "आफ्नो प्रश्न लेख्नुहोस्", "पठाउनुहोस्", "नयाँ सत्र", "सबै विषय", "विषयहरू",
    "सेटिङहरू", "भाषा", "स्तर", "सुन्नुहोस्", "मूल्याङ्कन सुरु गर्नुहोस्", "अर्को", "सही", "गलत", "तपाईंको अङ्क", "साइन इन",
    "गर्नुपर्ने कामहरू", "मेरो प्रगति"],
  sa: ["पठनम्", "अभ्यासः", "अवलोकनम्", "विषयाः", "TatvAI", "मूल्याङ्कनम्", "अध्ययनटिप्पण्यः", "अनुवादकः", "प्रगतिः",
    "किमपि पठत, स्वभाषायाम्", "प्रश्नान् पृच्छत, मूल्याङ्कनं कुरुत, स्वप्रगतिं पश्यत — 16 भारतीयभाषासु, लिखित्वा वा उक्त्वा।",
    "अध्ययनविषये कमपि प्रश्नं पृच्छत", "पृच्छत", "स्वप्रश्नं लिखत", "प्रेषयत", "नूतनं सत्रम्", "सर्वे विषयाः", "विषयाः",
    "विन्यासाः", "भाषा", "स्तरः", "शृणुत", "मूल्याङ्कनम् आरभत", "अग्रिमम्", "सम्यक्", "असम्यक्", "भवतः अङ्काः", "प्रविशत",
    "करणीयानि कार्याणि", "मम प्रगतिः"],
  gom: ["शिकप", "सराव", "आढावो", "विशय", "TatvAI", "मोलमापन", "अभ्यास टिपणां", "भाशांतरकार", "प्रगती",
    "कितेंय शिकात, तुमच्या भाशेंत", "प्रस्न विचारात, मोलमापन दियात आनी तुमची प्रगती पळयात — 16 भारतीय भाशांनी, बरोवन वा उलोवन.",
    "अभ्यासाविशीं खंयचोय प्रस्न विचारात", "विचारात", "तुमचो प्रस्न बरयात", "धाडात", "नवें सत्र", "सगळे विशय", "विशय",
    "सेटिंग्स", "भास", "पातळी", "आयकात", "मोलमापन सुरू करात", "फुडें", "बरोबर", "चूक", "तुमचे गूण", "सायन इन",
    "करपाचीं कामां", "म्हजी प्रगती"],
};

for (const [code, values] of Object.entries(CORE_ROWS)) {
  EXTRA_STRINGS[code] = Object.fromEntries(CORE.map((key, i) => [key, values[i]]));
}

// 2.6: review deck and teacher assignments.
const NAV_26 = {
  en: ["Review deck", "Assignments"], hi: ["दोहराई डेक", "असाइनमेंट"], bn: ["পুনরালোচনা", "অ্যাসাইনমেন্ট"], mr: ["उजळणी", "गृहपाठ"],
  te: ["పునశ్చరణ", "అసైన్‌మెంట్లు"], ta: ["மறுபார்வை", "ஒப்படைப்புகள்"], gu: ["પુનરાવર્તન", "સોંપણી"], kn: ["ಪುನರಾವರ್ತನೆ", "ಅಸೈನ್‌ಮೆಂಟ್‌ಗಳು"],
  ml: ["പുനരവലോകനം", "അസൈൻമെന്റുകൾ"], pa: ["ਦੁਹਰਾਈ", "ਅਸਾਈਨਮੈਂਟ"], or: ["ପୁନରାବୃତ୍ତି", "ଆସାଇନମେଣ୍ଟ"], as: ["পুনৰীক্ষণ", "এছাইনমেণ্ট"],
  ur: ["دہرائی", "اسائنمنٹس"], ne: ["दोहोर्याइ", "असाइनमेन्ट"], sa: ["पुनरावृत्तिः", "गृहकार्याणि"], gom: ["उजळणी", "असायनमेंट"],
};
for (const [code, [review, assignments]] of Object.entries(NAV_26)) {
  EXTRA_STRINGS[code] = { ...EXTRA_STRINGS[code], nav_review: review, nav_assignments: assignments };
}

// 2.8: phones. The bottom tab bar's "More" and the "TatvaX on your phone" entry.
const NAV_28 = {
  en: ["More", "On your phone"], hi: ["और", "फ़ोन पर"], bn: ["আরও", "ফোনে"], mr: ["आणखी", "फोनवर"],
  te: ["మరిన్ని", "ఫోన్‌లో"], ta: ["மேலும்", "தொலைபேசியில்"], gu: ["વધુ", "ફોન પર"], kn: ["ಇನ್ನಷ್ಟು", "ಫೋನ್‌ನಲ್ಲಿ"],
  ml: ["കൂടുതൽ", "ഫോണിൽ"], pa: ["ਹੋਰ", "ਫ਼ੋਨ 'ਤੇ"], or: ["ଅଧିକ", "ଫୋନରେ"], as: ["অধিক", "ফোনত"],
  ur: ["مزید", "فون پر"], ne: ["थप", "फोनमा"], sa: ["अधिकम्", "दूरवाण्याम्"], gom: ["आनीक", "फोनाचेर"],
};
for (const [code, [more, phone]] of Object.entries(NAV_28)) {
  EXTRA_STRINGS[code] = { ...EXTRA_STRINGS[code], nav_more: more, on_your_phone: phone };
}

// 2.8: TatvAI for teachers and school leaders (a staff assistant rather than a tutor).
const STAFF_KEYS = ["welcome_staff", "welcome_leader", "welcome_staff_subject", "staff_placeholder", "staff_composer_note",
  "staff_hero_eyebrow", "staff_hero_title", "staff_hero_sub", "staff_hero_placeholder"];
const STAFF_ROWS = {
  en: [
    "Hi, I'm TatvAI, your AI Companion for teaching. I can plan lessons, make worksheets with answer keys, write report card remarks and messages to parents, and show you how your students are doing.",
    "Hi, I'm TatvAI, your AI Companion for running the school. Ask me for performance summaries, the students and subjects that need attention, circulars, meeting agendas and plans.",
    "Teaching {subject}? I can plan a lesson, make a worksheet or test with an answer key, suggest activities and show you how your students are doing.",
    "Ask for a lesson plan, a class report, a message to parents…",
    "TatvAI can make mistakes. Check names, numbers and dates before you share anything.",
    "TatvAI for teachers and principals",
    "Plan, teach and lead, with your AI Companion",
    "Lesson plans, worksheets, report card remarks, messages to parents and your school's results, in 16 Indian languages.",
    "Ask for a lesson plan, a class report or a message to parents",
  ],
  hi: [
    "नमस्ते, मैं TatvAI हूँ, पढ़ाने में आपका AI साथी। मैं पाठ योजना, उत्तर कुंजी के साथ वर्कशीट, रिपोर्ट कार्ड टिप्पणियाँ और अभिभावकों के लिए संदेश बना सकता हूँ, और बता सकता हूँ कि आपके विद्यार्थी कैसा कर रहे हैं।",
    "नमस्ते, मैं TatvAI हूँ, स्कूल चलाने में आपका AI साथी। मुझसे प्रदर्शन सारांश, ध्यान देने वाले विद्यार्थी और विषय, परिपत्र, बैठक का एजेंडा और योजनाएँ माँगें।",
    "{subject} पढ़ा रहे हैं? मैं पाठ योजना, उत्तर कुंजी के साथ वर्कशीट या टेस्ट बना सकता हूँ और बता सकता हूँ कि विद्यार्थी कैसा कर रहे हैं।",
    "पाठ योजना, कक्षा रिपोर्ट या अभिभावकों के लिए संदेश माँगें…",
    "TatvAI से गलती हो सकती है। कुछ भी साझा करने से पहले नाम, अंक और तारीखें जाँच लें।",
    "स्कूल के काम में आपका AI साथी",
    "योजना बनाएँ, पढ़ाएँ और आगे बढ़ाएँ, TatvAI के साथ",
    "पाठ योजनाएँ, वर्कशीट, रिपोर्ट कार्ड टिप्पणियाँ, अभिभावकों के लिए संदेश और आपके स्कूल के परिणाम, 16 भारतीय भाषाओं में।",
    "पाठ योजना, कक्षा रिपोर्ट या अभिभावकों के लिए संदेश माँगें",
  ],
};
for (const [code, values] of Object.entries(STAFF_ROWS)) {
  EXTRA_STRINGS[code] = { ...EXTRA_STRINGS[code], ...Object.fromEntries(STAFF_KEYS.map((key, i) => [key, values[i]])) };
}
