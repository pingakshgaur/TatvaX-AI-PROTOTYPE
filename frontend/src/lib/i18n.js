// Interface strings. English is complete; other languages translate the most visible
// strings and fall back to English for the rest. Native-speaker review is welcome.

import { EXTRA_STRINGS } from "./i18n-extra.js";
import { transliterate } from "./transliterate.js";

const STRINGS = {
  en: {
    group_learn: "Learn", group_practice: "Practice", group_account: "You", group_admin: "Administration",
    nav_overview: "Overview", nav_subjects: "Subjects", nav_helpdesk: "TatvAI", nav_quiz: "Assessments",
    nav_library: "Study notes", nav_translate: "Translator", nav_progress: "Progress", nav_teacher: "Teacher console",
    hero_eyebrow: "Multilingual learning platform",
    hero_title: "Learn anything, in your language",
    hero_sub: "Ask questions, take assessments and track your progress in 16 Indian languages, by typing or speaking.",
    hero_placeholder: "Ask any study question",
    ask: "Ask",
    card_learn: "AI Companion", card_learn_desc: "Step-by-step explanations in mathematics, science, English and social studies.",
    card_helpdesk: "TatvAI", card_helpdesk_desc: "Your AI companion for school questions, study plans and quick help.",
    card_quiz: "Assessments", card_quiz_desc: "Short multiple-choice assessments with instant feedback.",
    card_library: "Study notes", card_library_desc: "The school's notes for every subject, available offline.",
    open: "Open",
    choose_subject: "Subjects", choose_subject_sub: "Choose a subject to start a session with your AI Companion.",
    all_subjects: "All subjects", all_subjects_desc: "Questions across every subject",
    ask_placeholder: "Ask a question", send: "Send", stop: "Stop", new_chat: "New session", history: "Sessions",
    no_history: "No sessions yet.",
    welcome_subject: "Ask anything about {subject}. TatvaX explains step by step, works through problems with you and checks your understanding.",
    welcome_helpdesk: "Hi, I am TatvAI. Ask me about admissions, fees, examinations, rules and facilities, or for help planning your studies.",
    try_asking: "Try asking",
    listening: "Listening. Speak now.", voice_input: "Speak your question",
    voice_unsupported: "Voice input isn't supported in this browser. Try Chrome or Edge.",
    answer_ready: "Answer ready", listen: "Listen", copy: "Copy", copied: "Copied to clipboard", quiz_me: "Assess me on this", delete: "Delete",
    ai_badge: "AI Companion", library_badge: "Study notes", you: "You",
    composer_note: "Your AI Companion can make mistakes. Check important facts with your teacher.",
    enter_to_send: "Enter to send, Shift + Enter for a new line",
    quiz_title: "Assessments", quiz_sub: "Choose a subject and test what you know. Every question includes an explanation.",
    topic_optional: "Topic (optional)", topic_placeholder: "For example: fractions, photosynthesis, tenses",
    questions: "Questions", difficulty: "Difficulty", easy: "Easy", medium: "Medium", hard: "Hard",
    start_quiz: "Start assessment", making_quiz: "Preparing your assessment", question_of: "Question {n} of {total}",
    next: "Next", see_results: "See results", correct: "Correct", incorrect: "Incorrect",
    your_score: "Your score", try_again: "New assessment", review: "Answer review", back_home: "Back to overview",
    great_job: "Excellent work", good_job: "Good effort", keep_going: "Keep practising",
    explain_mistakes: "Explain my mistakes",
    progress_title: "Progress", level: "Level", xp: "XP", day_streak: "Day streak", best_streak: "Longest streak: {n}",
    questions_asked: "Questions asked", quizzes_done: "Assessments", badges: "Achievements", activity: "Activity, last 14 days",
    by_subject: "Questions by subject", recent_quizzes: "Recent assessments", leaderboard: "Leaderboard, this week",
    leaderboard_empty: "No one is on the leaderboard yet this week.",
    xp_to_next: "{n} XP to level {level}",
    library_title: "Study notes", library_sub: "Read the school's notes for every subject. Notes you open stay available offline.",
    search_notes: "Search the notes", contents: "Contents", ask_about: "Ask AI Companion", no_results: "No matches found.",
    sign_in: "Sign in", sign_out: "Sign out", create_account: "Create account", settings: "Settings", account: "Account",
    guest: "Guest learner", guest_note: "You're learning as a guest. Create a free account to keep your progress on any device.",
    name: "Name", email: "Email", password: "Password", class_grade: "Class", theme: "Theme", language: "Language",
    show_leaderboard: "Show me on the class leaderboard", save: "Save", cancel: "Cancel", close: "Close",
    theme_system: "System", theme_light: "Light", theme_dark: "Dark", theme_warm: "Warm", theme_contrast: "High contrast",
    teacher_code: "Teacher code (optional)",
    feedback: "Feedback", feedback_title: "Share feedback", feedback_message: "What should we improve?", feedback_thanks: "Thank you for your feedback",
    translate: "Translate", translate_title: "Quick translate", translate_btn: "Translate",
    offline: "You're offline. Study notes you've already opened are still available.",
    xp_gained: "+{n} XP", badge_earned: "Achievement unlocked", level_up: "Level {level} reached",
    error_generic: "Something went wrong. Please try again.",
    teacher_title: "Teacher console", overview: "Overview", students: "Students", content: "Content", ai_settings: "AI settings", roles: "Roles",
    ai_online: "AI Companion online", ai_offline: "Notes mode",
  },

  hi: {
    group_learn: "सीखें", group_practice: "अभ्यास", group_account: "आप", group_admin: "प्रशासन",
    nav_overview: "अवलोकन", nav_subjects: "विषय", nav_helpdesk: "TatvAI", nav_quiz: "मूल्यांकन",
    nav_library: "अध्ययन नोट्स", nav_progress: "प्रगति", nav_teacher: "शिक्षक कंसोल",
    hero_eyebrow: "बहुभाषी शिक्षण मंच",
    hero_title: "कुछ भी सीखें, अपनी भाषा में",
    hero_sub: "सवाल पूछें, मूल्यांकन दें और अपनी प्रगति देखें — 16 भारतीय भाषाओं में, लिखकर या बोलकर।",
    hero_placeholder: "पढ़ाई से जुड़ा कोई भी सवाल पूछें", ask: "पूछें",
    card_learn: "AI Companion", card_learn_desc: "गणित, विज्ञान, अंग्रेज़ी और सामाजिक अध्ययन में कदम-दर-कदम व्याख्या।",
    card_helpdesk: "TatvAI", card_helpdesk_desc: "प्रवेश, फीस, परीक्षा, नियम और सुविधाएँ।",
    card_quiz: "मूल्यांकन", card_quiz_desc: "तुरंत प्रतिक्रिया के साथ छोटे बहुविकल्पीय मूल्यांकन।",
    card_library: "अध्ययन नोट्स", card_library_desc: "हर विषय के स्कूल नोट्स, ऑफ़लाइन भी उपलब्ध।",
    open: "खोलें", choose_subject: "विषय", choose_subject_sub: "सत्र शुरू करने के लिए विषय चुनें।", all_subjects: "सभी विषय",
    ask_placeholder: "अपना सवाल लिखें", send: "भेजें", stop: "रोकें", new_chat: "नया सत्र", history: "सत्र",
    welcome_subject: "{subject} के बारे में कुछ भी पूछें। TatvaX कदम-दर-कदम समझाता है और आपके साथ सवाल हल करता है।",
    welcome_helpdesk: "प्रवेश, फीस, परीक्षा, नियम या सुविधाओं के बारे में पूछें।", try_asking: "यह पूछकर देखें",
    listening: "सुन रहा हूँ। अब बोलिए।", answer_ready: "जवाब तैयार है", listen: "सुनें", copy: "कॉपी करें", copied: "कॉपी हो गया", quiz_me: "इस पर मूल्यांकन",
    ai_badge: "AI Companion", library_badge: "अध्ययन नोट्स", you: "आप",
    quiz_title: "मूल्यांकन", start_quiz: "मूल्यांकन शुरू करें", next: "आगे", see_results: "परिणाम देखें",
    correct: "सही", incorrect: "गलत", your_score: "आपका स्कोर", easy: "आसान", medium: "मध्यम", hard: "कठिन",
    questions: "प्रश्न", difficulty: "कठिनाई", progress_title: "प्रगति", level: "स्तर", day_streak: "लगातार दिन", badges: "उपलब्धियाँ",
    sign_in: "साइन इन", sign_out: "साइन आउट", create_account: "खाता बनाएँ", settings: "सेटिंग्स", account: "खाता", language: "भाषा",
    offline: "आप ऑफ़लाइन हैं। जो नोट्स आपने खोले हैं, वे अभी भी उपलब्ध हैं।",
    search_notes: "नोट्स में खोजें", feedback: "प्रतिक्रिया", translate: "अनुवाद", ai_online: "AI Companion", ai_offline: "नोट्स मोड",
  },

  bn: {
    group_learn: "শিখুন", group_practice: "অনুশীলন", group_account: "আপনি",
    nav_overview: "সংক্ষিপ্ত বিবরণ", nav_subjects: "বিষয়", nav_helpdesk: "TatvAI", nav_quiz: "মূল্যায়ন",
    nav_library: "পড়ার নোট", nav_progress: "অগ্রগতি", nav_teacher: "শিক্ষক কনসোল",
    hero_title: "যেকোনো কিছু শিখুন, নিজের ভাষায়",
    hero_sub: "প্রশ্ন করুন, মূল্যায়ন দিন আর নিজের অগ্রগতি দেখুন — ১৩টি ভারতীয় ভাষায়, লিখে বা বলে।",
    hero_placeholder: "পড়াশোনার যেকোনো প্রশ্ন করুন", ask: "জিজ্ঞাসা করুন",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "মূল্যায়ন", card_library: "পড়ার নোট",
    choose_subject: "বিষয়", all_subjects: "সব বিষয়", ask_placeholder: "আপনার প্রশ্ন লিখুন", send: "পাঠান", new_chat: "নতুন সেশন",
    welcome_subject: "{subject} নিয়ে যেকোনো প্রশ্ন করুন। TatvaX ধাপে ধাপে বুঝিয়ে দেবে।",
    welcome_helpdesk: "ভর্তি, ফি, পরীক্ষা, নিয়ম বা সুবিধা নিয়ে জিজ্ঞাসা করুন।",
    listen: "শুনুন", start_quiz: "মূল্যায়ন শুরু করুন", next: "পরবর্তী", correct: "সঠিক", incorrect: "ভুল",
    your_score: "আপনার স্কোর", level: "স্তর", progress_title: "অগ্রগতি", sign_in: "সাইন ইন", settings: "সেটিংস", language: "ভাষা",
  },

  mr: {
    group_learn: "शिका", group_practice: "सराव", group_account: "तुम्ही",
    nav_overview: "आढावा", nav_subjects: "विषय", nav_helpdesk: "TatvAI", nav_quiz: "मूल्यमापन",
    nav_library: "अभ्यास नोट्स", nav_progress: "प्रगती", nav_teacher: "शिक्षक कन्सोल",
    hero_title: "काहीही शिका, आपल्या भाषेत",
    hero_sub: "प्रश्न विचारा, मूल्यमापन द्या आणि आपली प्रगती पहा — 16 भारतीय भाषांमध्ये, लिहून किंवा बोलून.",
    hero_placeholder: "अभ्यासाचा कोणताही प्रश्न विचारा", ask: "विचारा",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "मूल्यमापन", card_library: "अभ्यास नोट्स",
    choose_subject: "विषय", all_subjects: "सर्व विषय", ask_placeholder: "तुमचा प्रश्न लिहा", send: "पाठवा", new_chat: "नवीन सत्र",
    welcome_subject: "{subject} बद्दल काहीही विचारा. TatvaX टप्प्याटप्प्याने समजावून सांगेल.",
    welcome_helpdesk: "प्रवेश, शुल्क, परीक्षा, नियम किंवा सुविधांबद्दल विचारा.",
    listen: "ऐका", start_quiz: "मूल्यमापन सुरू करा", next: "पुढे", correct: "बरोबर", incorrect: "चुकीचे",
    your_score: "तुमचे गुण", level: "स्तर", progress_title: "प्रगती", sign_in: "साइन इन", settings: "सेटिंग्ज", language: "भाषा",
  },

  te: {
    group_learn: "నేర్చుకోండి", group_practice: "సాధన", group_account: "మీరు",
    nav_overview: "అవలోకనం", nav_subjects: "విషయాలు", nav_helpdesk: "TatvAI", nav_quiz: "మూల్యాంకనాలు",
    nav_library: "చదువు నోట్స్", nav_progress: "ప్రగతి", nav_teacher: "ఉపాధ్యాయ కన్సోల్",
    hero_title: "ఏదైనా నేర్చుకోండి, మీ భాషలో",
    hero_sub: "ప్రశ్నలు అడగండి, మూల్యాంకనాలు రాయండి, మీ ప్రగతిని చూడండి — 16 భారతీయ భాషల్లో.",
    hero_placeholder: "చదువుకు సంబంధించిన ఏ ప్రశ్న అయినా అడగండి", ask: "అడగండి",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "మూల్యాంకనాలు", card_library: "చదువు నోట్స్",
    choose_subject: "విషయాలు", all_subjects: "అన్ని విషయాలు", ask_placeholder: "మీ ప్రశ్న రాయండి", send: "పంపండి", new_chat: "కొత్త సెషన్",
    welcome_subject: "{subject} గురించి ఏదైనా అడగండి. TatvaX దశలవారీగా వివరిస్తుంది.",
    welcome_helpdesk: "ప్రవేశాలు, ఫీజులు, పరీక్షలు, నియమాలు లేదా సౌకర్యాల గురించి అడగండి.",
    listen: "వినండి", start_quiz: "మూల్యాంకనం ప్రారంభించండి", next: "తరువాత", correct: "సరైనది", incorrect: "తప్పు",
    your_score: "మీ స్కోరు", level: "స్థాయి", progress_title: "ప్రగతి", sign_in: "సైన్ ఇన్", settings: "సెట్టింగ్‌లు", language: "భాష",
  },

  ta: {
    group_learn: "கற்க", group_practice: "பயிற்சி", group_account: "நீங்கள்",
    nav_overview: "கண்ணோட்டம்", nav_subjects: "பாடங்கள்", nav_helpdesk: "TatvAI", nav_quiz: "மதிப்பீடுகள்",
    nav_library: "படிப்புக் குறிப்புகள்", nav_progress: "முன்னேற்றம்", nav_teacher: "ஆசிரியர் பணியகம்",
    hero_title: "எதையும் கற்றுக்கொள்ளுங்கள், உங்கள் மொழியில்",
    hero_sub: "கேள்விகள் கேளுங்கள், மதிப்பீடுகள் எழுதுங்கள், உங்கள் முன்னேற்றத்தைப் பாருங்கள் — 16 இந்திய மொழிகளில்.",
    hero_placeholder: "படிப்பு தொடர்பான எந்தக் கேள்வியையும் கேளுங்கள்", ask: "கேளுங்கள்",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "மதிப்பீடுகள்", card_library: "படிப்புக் குறிப்புகள்",
    choose_subject: "பாடங்கள்", all_subjects: "அனைத்துப் பாடங்களும்", ask_placeholder: "உங்கள் கேள்வியை எழுதுங்கள்", send: "அனுப்பு", new_chat: "புதிய அமர்வு",
    welcome_subject: "{subject} பற்றி எதையும் கேளுங்கள். TatvaX படிப்படியாக விளக்கும்.",
    welcome_helpdesk: "சேர்க்கை, கட்டணம், தேர்வுகள், விதிகள் அல்லது வசதிகள் பற்றிக் கேளுங்கள்.",
    listen: "கேளுங்கள்", start_quiz: "மதிப்பீட்டைத் தொடங்கு", next: "அடுத்து", correct: "சரி", incorrect: "தவறு",
    your_score: "உங்கள் மதிப்பெண்", level: "நிலை", progress_title: "முன்னேற்றம்", sign_in: "உள்நுழை", settings: "அமைப்புகள்", language: "மொழி",
  },

  gu: {
    group_learn: "શીખો", group_practice: "અભ્યાસ", group_account: "તમે",
    nav_overview: "ઝાંખી", nav_subjects: "વિષયો", nav_helpdesk: "TatvAI", nav_quiz: "મૂલ્યાંકન",
    nav_library: "અભ્યાસ નોંધો", nav_progress: "પ્રગતિ", nav_teacher: "શિક્ષક કન્સોલ",
    hero_title: "કંઈ પણ શીખો, તમારી ભાષામાં",
    hero_sub: "પ્રશ્નો પૂછો, મૂલ્યાંકન આપો અને તમારી પ્રગતિ જુઓ — 16 ભારતીય ભાષાઓમાં, લખીને કે બોલીને.",
    hero_placeholder: "અભ્યાસનો કોઈ પણ પ્રશ્ન પૂછો", ask: "પૂછો",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "મૂલ્યાંકન", card_library: "અભ્યાસ નોંધો",
    choose_subject: "વિષયો", all_subjects: "બધા વિષયો", ask_placeholder: "તમારો પ્રશ્ન લખો", send: "મોકલો", new_chat: "નવું સત્ર",
    welcome_subject: "{subject} વિશે કંઈ પણ પૂછો. TatvaX પગલાં-દર-પગલાં સમજાવશે.",
    welcome_helpdesk: "પ્રવેશ, ફી, પરીક્ષા, નિયમો કે સુવિધાઓ વિશે પૂછો.",
    listen: "સાંભળો", start_quiz: "મૂલ્યાંકન શરૂ કરો", next: "આગળ", correct: "સાચું", incorrect: "ખોટું",
    your_score: "તમારો સ્કોર", level: "સ્તર", progress_title: "પ્રગતિ", sign_in: "સાઇન ઇન", settings: "સેટિંગ્સ", language: "ભાષા",
  },

  kn: {
    group_learn: "ಕಲಿಯಿರಿ", group_practice: "ಅಭ್ಯಾಸ", group_account: "ನೀವು",
    nav_overview: "ಅವಲೋಕನ", nav_subjects: "ವಿಷಯಗಳು", nav_helpdesk: "TatvAI", nav_quiz: "ಮೌಲ್ಯಮಾಪನ",
    nav_library: "ಅಧ್ಯಯನ ಟಿಪ್ಪಣಿಗಳು", nav_progress: "ಪ್ರಗತಿ", nav_teacher: "ಶಿಕ್ಷಕರ ಕನ್ಸೋಲ್",
    hero_title: "ಏನನ್ನಾದರೂ ಕಲಿಯಿರಿ, ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ",
    hero_sub: "ಪ್ರಶ್ನೆ ಕೇಳಿ, ಮೌಲ್ಯಮಾಪನ ಬರೆಯಿರಿ ಮತ್ತು ನಿಮ್ಮ ಪ್ರಗತಿಯನ್ನು ನೋಡಿ — 16 ಭಾರತೀಯ ಭಾಷೆಗಳಲ್ಲಿ.",
    hero_placeholder: "ಓದಿಗೆ ಸಂಬಂಧಿಸಿದ ಯಾವುದೇ ಪ್ರಶ್ನೆ ಕೇಳಿ", ask: "ಕೇಳಿ",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "ಮೌಲ್ಯಮಾಪನ", card_library: "ಅಧ್ಯಯನ ಟಿಪ್ಪಣಿಗಳು",
    choose_subject: "ವಿಷಯಗಳು", all_subjects: "ಎಲ್ಲಾ ವಿಷಯಗಳು", ask_placeholder: "ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಬರೆಯಿರಿ", send: "ಕಳುಹಿಸಿ", new_chat: "ಹೊಸ ಅವಧಿ",
    welcome_subject: "{subject} ಬಗ್ಗೆ ಏನಾದರೂ ಕೇಳಿ. TatvaX ಹಂತ ಹಂತವಾಗಿ ವಿವರಿಸುತ್ತದೆ.",
    welcome_helpdesk: "ಪ್ರವೇಶ, ಶುಲ್ಕ, ಪರೀಕ್ಷೆ, ನಿಯಮಗಳು ಅಥವಾ ಸೌಲಭ್ಯಗಳ ಬಗ್ಗೆ ಕೇಳಿ.",
    listen: "ಕೇಳಿಸಿಕೊಳ್ಳಿ", start_quiz: "ಮೌಲ್ಯಮಾಪನ ಪ್ರಾರಂಭಿಸಿ", next: "ಮುಂದೆ", correct: "ಸರಿ", incorrect: "ತಪ್ಪು",
    your_score: "ನಿಮ್ಮ ಅಂಕ", level: "ಹಂತ", progress_title: "ಪ್ರಗತಿ", sign_in: "ಸೈನ್ ಇನ್", settings: "ಸೆಟ್ಟಿಂಗ್‌ಗಳು", language: "ಭಾಷೆ",
  },

  ml: {
    group_learn: "പഠനം", group_practice: "പരിശീലനം", group_account: "നിങ്ങൾ",
    nav_overview: "അവലോകനം", nav_subjects: "വിഷയങ്ങൾ", nav_helpdesk: "TatvAI", nav_quiz: "മൂല്യനിർണയം",
    nav_library: "പഠന കുറിപ്പുകൾ", nav_progress: "പുരോഗതി", nav_teacher: "അധ്യാപക കൺസോൾ",
    hero_title: "എന്തും പഠിക്കാം, നിങ്ങളുടെ ഭാഷയിൽ",
    hero_sub: "ചോദ്യങ്ങൾ ചോദിക്കൂ, മൂല്യനിർണയങ്ങൾ എഴുതൂ, പുരോഗതി കാണൂ — 16 ഇന്ത്യൻ ഭാഷകളിൽ.",
    hero_placeholder: "പഠനവുമായി ബന്ധപ്പെട്ട ഏത് ചോദ്യവും ചോദിക്കൂ", ask: "ചോദിക്കൂ",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "മൂല്യനിർണയം", card_library: "പഠന കുറിപ്പുകൾ",
    choose_subject: "വിഷയങ്ങൾ", all_subjects: "എല്ലാ വിഷയങ്ങളും", ask_placeholder: "നിങ്ങളുടെ ചോദ്യം എഴുതൂ", send: "അയയ്ക്കൂ", new_chat: "പുതിയ സെഷൻ",
    welcome_subject: "{subject} നെക്കുറിച്ച് എന്തും ചോദിക്കൂ. TatvaX ഘട്ടം ഘട്ടമായി വിശദീകരിക്കും.",
    welcome_helpdesk: "പ്രവേശനം, ഫീസ്, പരീക്ഷ, നിയമങ്ങൾ, സൗകര്യങ്ങൾ എന്നിവയെക്കുറിച്ച് ചോദിക്കൂ.",
    listen: "കേൾക്കൂ", start_quiz: "മൂല്യനിർണയം തുടങ്ങൂ", next: "അടുത്തത്", correct: "ശരി", incorrect: "തെറ്റ്",
    your_score: "നിങ്ങളുടെ സ്കോർ", level: "നില", progress_title: "പുരോഗതി", sign_in: "സൈൻ ഇൻ", settings: "ക്രമീകരണങ്ങൾ", language: "ഭാഷ",
  },

  pa: {
    group_learn: "ਸਿੱਖੋ", group_practice: "ਅਭਿਆਸ", group_account: "ਤੁਸੀਂ",
    nav_overview: "ਸੰਖੇਪ", nav_subjects: "ਵਿਸ਼ੇ", nav_helpdesk: "TatvAI", nav_quiz: "ਮੁਲਾਂਕਣ",
    nav_library: "ਪੜ੍ਹਾਈ ਨੋਟਸ", nav_progress: "ਤਰੱਕੀ", nav_teacher: "ਅਧਿਆਪਕ ਕੰਸੋਲ",
    hero_title: "ਕੁਝ ਵੀ ਸਿੱਖੋ, ਆਪਣੀ ਭਾਸ਼ਾ ਵਿੱਚ",
    hero_sub: "ਸਵਾਲ ਪੁੱਛੋ, ਮੁਲਾਂਕਣ ਦਿਓ ਅਤੇ ਆਪਣੀ ਤਰੱਕੀ ਵੇਖੋ — 16 ਭਾਰਤੀ ਭਾਸ਼ਾਵਾਂ ਵਿੱਚ, ਲਿਖ ਕੇ ਜਾਂ ਬੋਲ ਕੇ।",
    hero_placeholder: "ਪੜ੍ਹਾਈ ਨਾਲ ਸੰਬੰਧਿਤ ਕੋਈ ਵੀ ਸਵਾਲ ਪੁੱਛੋ", ask: "ਪੁੱਛੋ",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "ਮੁਲਾਂਕਣ", card_library: "ਪੜ੍ਹਾਈ ਨੋਟਸ",
    choose_subject: "ਵਿਸ਼ੇ", all_subjects: "ਸਾਰੇ ਵਿਸ਼ੇ", ask_placeholder: "ਆਪਣਾ ਸਵਾਲ ਲਿਖੋ", send: "ਭੇਜੋ", new_chat: "ਨਵਾਂ ਸੈਸ਼ਨ",
    welcome_subject: "{subject} ਬਾਰੇ ਕੁਝ ਵੀ ਪੁੱਛੋ। TatvaX ਕਦਮ-ਦਰ-ਕਦਮ ਸਮਝਾਏਗਾ।",
    welcome_helpdesk: "ਦਾਖਲੇ, ਫੀਸ, ਪ੍ਰੀਖਿਆ, ਨਿਯਮਾਂ ਜਾਂ ਸਹੂਲਤਾਂ ਬਾਰੇ ਪੁੱਛੋ।",
    listen: "ਸੁਣੋ", start_quiz: "ਮੁਲਾਂਕਣ ਸ਼ੁਰੂ ਕਰੋ", next: "ਅੱਗੇ", correct: "ਸਹੀ", incorrect: "ਗਲਤ",
    your_score: "ਤੁਹਾਡਾ ਸਕੋਰ", level: "ਪੱਧਰ", progress_title: "ਤਰੱਕੀ", sign_in: "ਸਾਈਨ ਇਨ", settings: "ਸੈਟਿੰਗਾਂ", language: "ਭਾਸ਼ਾ",
  },

  or: {
    group_learn: "ଶିଖନ୍ତୁ", group_practice: "ଅଭ୍ୟାସ", group_account: "ଆପଣ",
    nav_overview: "ସାରାଂଶ", nav_subjects: "ବିଷୟ", nav_helpdesk: "TatvAI", nav_quiz: "ମୂଲ୍ୟାୟନ",
    nav_library: "ପଢ଼ା ନୋଟ୍ସ", nav_progress: "ପ୍ରଗତି", nav_teacher: "ଶିକ୍ଷକ କନ୍ସୋଲ",
    hero_title: "ଯାହା ବି ଶିଖନ୍ତୁ, ନିଜ ଭାଷାରେ",
    hero_sub: "ପ୍ରଶ୍ନ ପଚାରନ୍ତୁ, ମୂଲ୍ୟାୟନ ଦିଅନ୍ତୁ ଏବଂ ନିଜ ପ୍ରଗତି ଦେଖନ୍ତୁ — 13ଟି ଭାରତୀୟ ଭାଷାରେ।",
    hero_placeholder: "ପଢ଼ା ସମ୍ବନ୍ଧୀୟ ଯେକୌଣସି ପ୍ରଶ୍ନ ପଚାରନ୍ତୁ", ask: "ପଚାରନ୍ତୁ",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "ମୂଲ୍ୟାୟନ", card_library: "ପଢ଼ା ନୋଟ୍ସ",
    choose_subject: "ବିଷୟ", all_subjects: "ସମସ୍ତ ବିଷୟ", ask_placeholder: "ଆପଣଙ୍କ ପ୍ରଶ୍ନ ଲେଖନ୍ତୁ", send: "ପଠାନ୍ତୁ", new_chat: "ନୂଆ ସେସନ",
    welcome_subject: "{subject} ବିଷୟରେ ଯାହା ବି ପଚାରନ୍ତୁ। TatvaX ପାହାଚ ପାହାଚ କରି ବୁଝାଇବ।",
    welcome_helpdesk: "ନାମଲେଖା, ଫି, ପରୀକ୍ଷା, ନିୟମ କିମ୍ବା ସୁବିଧା ବିଷୟରେ ପଚାରନ୍ତୁ।",
    listen: "ଶୁଣନ୍ତୁ", start_quiz: "ମୂଲ୍ୟାୟନ ଆରମ୍ଭ କରନ୍ତୁ", next: "ପରବର୍ତ୍ତୀ", correct: "ଠିକ୍", incorrect: "ଭୁଲ",
    your_score: "ଆପଣଙ୍କ ସ୍କୋର", level: "ସ୍ତର", progress_title: "ପ୍ରଗତି", sign_in: "ସାଇନ୍ ଇନ୍", settings: "ସେଟିଂସ", language: "ଭାଷା",
  },

  as: {
    group_learn: "শিকক", group_practice: "অনুশীলন", group_account: "আপুনি",
    nav_overview: "আভাস", nav_subjects: "বিষয়", nav_helpdesk: "TatvAI", nav_quiz: "মূল্যায়ন",
    nav_library: "অধ্যয়নৰ টোকা", nav_progress: "অগ্ৰগতি", nav_teacher: "শিক্ষক কনচ'ল",
    hero_title: "যিকোনো কথা শিকক, নিজৰ ভাষাত",
    hero_sub: "প্ৰশ্ন সোধক, মূল্যায়ন দিয়ক আৰু নিজৰ অগ্ৰগতি চাওক — ১৩টা ভাৰতীয় ভাষাত।",
    hero_placeholder: "পঢ়া-শুনাৰ যিকোনো প্ৰশ্ন সোধক", ask: "সোধক",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "মূল্যায়ন", card_library: "অধ্যয়নৰ টোকা",
    choose_subject: "বিষয়", all_subjects: "সকলো বিষয়", ask_placeholder: "আপোনাৰ প্ৰশ্ন লিখক", send: "পঠিয়াওক", new_chat: "নতুন অধিবেশন",
    welcome_subject: "{subject}ৰ বিষয়ে যিকোনো প্ৰশ্ন সোধক। TatvaX-এ খোজে খোজে বুজাই দিব।",
    welcome_helpdesk: "নামভৰ্তি, মাচুল, পৰীক্ষা, নিয়ম বা সুবিধাৰ বিষয়ে সোধক।",
    listen: "শুনক", start_quiz: "মূল্যায়ন আৰম্ভ কৰক", next: "পৰৱৰ্তী", correct: "শুদ্ধ", incorrect: "ভুল",
    your_score: "আপোনাৰ স্ক'ৰ", level: "স্তৰ", progress_title: "অগ্ৰগতি", sign_in: "ছাইন ইন", settings: "ছেটিংছ", language: "ভাষা",
  },

  ur: {
    group_learn: "سیکھیں", group_practice: "مشق", group_account: "آپ",
    nav_overview: "جائزہ", nav_subjects: "مضامین", nav_helpdesk: "TatvAI", nav_quiz: "جانچ",
    nav_library: "مطالعہ نوٹس", nav_progress: "پیش رفت", nav_teacher: "استاد کنسول",
    hero_title: "کچھ بھی سیکھیں، اپنی زبان میں",
    hero_sub: "سوال پوچھیں، جانچ دیں اور اپنی پیش رفت دیکھیں — 16 ہندوستانی زبانوں میں، لکھ کر یا بول کر۔",
    hero_placeholder: "پڑھائی سے متعلق کوئی بھی سوال پوچھیں", ask: "پوچھیں",
    card_learn: "AI Companion", card_helpdesk: "TatvAI", card_quiz: "جانچ", card_library: "مطالعہ نوٹس",
    choose_subject: "مضامین", all_subjects: "تمام مضامین", ask_placeholder: "اپنا سوال لکھیں", send: "بھیجیں", new_chat: "نیا سیشن",
    welcome_subject: "{subject} کے بارے میں کچھ بھی پوچھیں۔ TatvaX قدم بہ قدم سمجھائے گا۔",
    welcome_helpdesk: "داخلہ، فیس، امتحان، قواعد یا سہولیات کے بارے میں پوچھیں۔",
    listen: "سنیں", start_quiz: "جانچ شروع کریں", next: "اگلا", correct: "درست", incorrect: "غلط",
    your_score: "آپ کا اسکور", level: "درجہ", progress_title: "پیش رفت", sign_in: "سائن ان", settings: "ترتیبات", language: "زبان",
  },
};

for (const [code, strings] of Object.entries(EXTRA_STRINGS)) STRINGS[code] = { ...STRINGS[code], ...strings };

// latin: write the language in English letters ("अवलोकन" -> "Avalokan"). Done before the {vars}
// go in, so names and numbers stay as they are.
export function translate(lang, key, vars = {}, latin = false) {
  let template = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  if (latin && STRINGS[lang]?.[key]) template = transliterate(template, lang);
  return template.replace(/\{(\w+)\}/g, (_m, name) => String(vars[name] ?? `{${name}}`));
}

// Starter prompts shown when a session is empty, keyed by subject slug.
export const SUGGESTIONS = {
  mathematics: ["Explain the BODMAS rule with an example", "How do I add 2/3 and 3/4?", "What is 15% of 240?", "Solve 3x − 5 = 16 step by step"],
  science: ["What are the three states of matter?", "Explain the water cycle", "Why can't sound travel in space?", "What is the difference between conduction and convection?"],
  english: ["What are the parts of speech?", "When do I use the present perfect tense?", "Give me five synonyms for 'happy'", "How do I write a good paragraph?"],
  "social-studies": ["Tell me about the Indus Valley Civilization", "Who was Ashoka the Great?", "What are our Fundamental Rights?", "Explain the Dandi March"],
  all: ["Help me make a study timetable", "Explain photosynthesis simply", "What is a noun?", "Why is the sky blue?"],
  helpdesk: ["How do I apply for admission?", "What documents are needed for admission?", "Are there any scholarships?", "How are examinations assessed?"],
};

// For teachers and school leaders TatvAI is a staff assistant, so their starter prompts are about
// their work. The same requests work without an AI provider (answered from the school's data).
const STAFF_SUGGESTIONS = {
  teacher: ["How are my students doing this week?", "Which students need extra help?", "Who hasn't finished the latest assignment?",
    "Write a message to parents about the parent-teacher meeting"],
  leader: ["Give me a school-wide performance summary", "Which subjects need attention across the school?",
    "What does the latest feedback say?", "Plan an agenda for this week's staff meeting"],
};

// A topic from each subject's notes, so the staff examples work as they are.
const STAFF_TOPICS = { mathematics: "fractions", science: "photosynthesis", english: "tenses", "social-studies": "the freedom struggle" };

export function starterPrompts(persona, key, subjectTitle) {
  if (persona !== "teacher" && persona !== "leader") return SUGGESTIONS[key];
  if (key === "helpdesk" || key === "all") return STAFF_SUGGESTIONS[persona];
  const topic = STAFF_TOPICS[key] || subjectTitle.toLowerCase();
  return [`Make a lesson plan on ${topic} for Class 7`, `Create a 10-question worksheet on ${subjectTitle.toLowerCase()} with answers`,
    `How are my students doing in ${subjectTitle}?`, "Which students need extra help?"];
}
