// webapp/static/js/i18n.js

const languages = Object.freeze({ en: 0, hi: 1, mr: 2 });

// Each entry follows the same order: English, Hindi, Marathi.
const messages = {
  title: [
    "Cattle breed identification",
    "गोवंश की नस्ल पहचान",
    "गोवंशाची जात ओळखा",
  ],
  intro: [
    "Upload photos of your animal to see predictions for five supported breeds.",
    "पाँच समर्थित नस्लों के अनुमान देखने के लिए अपने पशु की तस्वीरें अपलोड करें।",
    "पाच समर्थित जातींसाठी अंदाज पाहण्यासाठी तुमच्या जनावराचे फोटो अपलोड करा.",
  ],
  photos: [
    "Add photos of one animal",
    "एक ही पशु की तस्वीरें जोड़ें",
    "एकाच जनावराचे फोटो जोडा",
  ],
  instruction: [
    "For better results, we recommend uploading front, left and right photographs of the same animal. However, you can continue with any number of photographs from any angle.",
    "बेहतर परिणाम के लिए एक ही पशु की सामने से और उसके बाईं और दाईं ओर से ली गई तस्वीरें अपलोड करने की सलाह दी जाती है। आप किसी भी कोण से ली गई एक या अधिक तस्वीरों के साथ आगे बढ़ सकते हैं।",
    "चांगल्या निकालासाठी एकाच जनावराचे समोरून आणि त्याच्या डाव्या व उजव्या बाजूने घेतलेले फोटो अपलोड करण्याची शिफारस करतो. तुम्ही कोणत्याही कोनातून घेतलेला एक किंवा अधिक फोटो वापरू शकता.",
  ],
  tips: ["Photo tips", "तस्वीर लेने के सुझाव", "फोटो काढण्याच्या सूचना"],
  tipText: [
    "Use daylight, keep the animal in focus and leave other cattle out of the frame. Left and right refer to the animal’s sides.",
    "दिन की रोशनी में पशु की साफ़ तस्वीर लें। ध्यान रखें कि तस्वीर में कोई दूसरा पशु न हो। बायाँ और दायाँ पशु की अपनी दिशा के अनुसार है।",
    "दिवसाच्या उजेडात जनावराचा स्पष्ट फोटो घ्या. फोटोत दुसरे जनावर येणार नाही याची काळजी घ्या. डावी आणि उजवी बाजू जनावराच्या दृष्टीने ठरते.",
  ],

  front: ["Front View", "सामने से", "समोरून"],
  left: ["Left View", "बाईं ओर से", "डावीकडून"],
  right: ["Right View", "दाईं ओर से", "उजवीकडून"],
  angle: ["Any angle accepted", "किसी भी कोण से तस्वीर लें", "कोणत्याही कोनातून फोटो चालेल"],
  photo: ["Photo {n}", "तस्वीर {n}", "फोटो {n}"],
  count: ["Photos ready: {n}", "तैयार तस्वीरें: {n}", "तयार फोटो: {n}"],
  choose: ["Choose photos", "तस्वीरें चुनें", "फोटो निवडा"],
  camera: ["Take photo", "कैमरा खोलें", "कॅमेरा उघडा"],
  replace: ["Replace", "बदलें", "बदला"],
  remove: ["Remove", "हटाएँ", "काढा"],
  add: ["Add More Photos", "और तस्वीरें जोड़ें", "आणखी फोटो जोडा"],
  limits: [
    "Drop photos on a card · JPG, PNG, WebP · Up to {count} photos, {each} MiB each, {total} MiB total",
    "तस्वीरें खींचकर कार्ड पर छोड़ें · JPG, PNG, WebP · अधिकतम {count} तस्वीरें, प्रत्येक {each} MiB तक, कुल {total} MiB तक",
    "फोटो ओढून कार्डवर सोडा · JPG, PNG, WebP · कमाल {count} फोटो, प्रत्येकी {each} MiB पर्यंत, एकूण {total} MiB पर्यंत",
  ],
  privacy: [
    "When you select Identify Breed, your photos are sent to the PashuAI server for prediction. Uploaded photos are not kept after the request.",
    "“नस्ल पहचानें” चुनने पर आपकी तस्वीरें अनुमान के लिए PashuAI सर्वर पर भेजी जाती हैं। अनुरोध पूरा होने के बाद सर्वर पर तस्वीरें सहेजकर नहीं रखी जातीं।",
    "“जात ओळखा” निवडल्यावर तुमचे फोटो अंदाजासाठी PashuAI सर्व्हरवर पाठवले जातात. विनंती पूर्ण झाल्यावर सर्व्हरवर फोटो साठवून ठेवले जात नाहीत.",
  ],
  identify: ["Identify Breed", "नस्ल पहचानें", "जात ओळखा"],
  checking: ["Checking photos…", "तस्वीरों की जाँच हो रही है…", "फोटो तपासत आहोत…"],
  analysing: [
    "Analysing photos…",
    "तस्वीरों का विश्लेषण हो रहा है…",
    "फोटोंचे विश्लेषण सुरू आहे…",
  ],

  // Local upload validation. uploads.js supplies the filename and configured limits.
  duplicate: [
    "{name}: this photo is already selected. It will count once.",
    "{name}: यह तस्वीर पहले से चुनी गई है। इसे एक बार ही गिना जाएगा।",
    "{name}: हा फोटो आधीच निवडला आहे. तो एकदाच मोजला जाईल.",
  ],
  invalid: [
    "{name}: choose a readable JPG, PNG or WebP photo.",
    "{name}: ऐसी JPG, PNG या WebP तस्वीर चुनें जिसे खोला जा सके।",
    "{name}: उघडता येईल असा JPG, PNG किंवा WebP फोटो निवडा.",
  ],
  big: [
    "{name}: this file exceeds {each} MiB. Choose a smaller photo.",
    "{name}: यह फ़ाइल {each} MiB से बड़ी है। छोटी तस्वीर चुनें।",
    "{name}: ही फाइल {each} MiB पेक्षा मोठी आहे. लहान फोटो निवडा.",
  ],
  full: [
    "{name}: the limit is {count} photos. Remove a photo before adding another.",
    "{name}: अधिकतम {count} तस्वीरें चुन सकते हैं। नई तस्वीर जोड़ने से पहले एक तस्वीर हटाएँ।",
    "{name}: कमाल {count} फोटो निवडता येतात. आणखी फोटो जोडण्यापूर्वी एक फोटो काढा.",
  ],
  total: [
    "{name}: adding this photo would exceed the total limit of {total} MiB.",
    "{name}: यह तस्वीर जोड़ने पर कुल आकार {total} MiB की सीमा से अधिक हो जाएगा।",
    "{name}: हा फोटो जोडल्यास एकूण आकार {total} MiB च्या मर्यादेपेक्षा जास्त होईल.",
  ],
  secure: [
    "Open the app on localhost or HTTPS to check for duplicate photos.",
    "एक जैसी तस्वीरों की जाँच के लिए ऐप को localhost या HTTPS पर खोलें।",
    "एकसारखे फोटो तपासण्यासाठी ॲप localhost किंवा HTTPS वर उघडा.",
  ],

  // Prediction results and per-photo advisories.
  likely: [
    "Most likely supported breed",
    "समर्थित नस्लों में सबसे संभावित नस्ल",
    "समर्थित जातींपैकी सर्वाधिक संभाव्य जात",
  ],
  distribution: ["Breed probabilities", "नस्लों की संभावनाएँ", "जातींच्या संभाव्यता"],
  individual: [
    "Individual photo results",
    "हर तस्वीर का परिणाम",
    "प्रत्येक फोटोचा निकाल",
  ],
  agreement: [
    "{agree} of {n} photos favour {breed}.",
    "{n} में से {agree} तस्वीरों में {breed} सबसे संभावित नस्ल है।",
    "{n} पैकी {agree} फोटोंमध्ये {breed} ही सर्वाधिक संभाव्य जात आहे.",
  ],
  low: [
    "Low confidence for photo {n}. Check that the animal is clearly visible and well lit.",
    "तस्वीर {n} के अनुमान पर मॉडल का भरोसा कम है। देखें कि पशु साफ़ दिख रहा है और रोशनी पर्याप्त है।",
    "फोटो {n} साठी मॉडेलची खात्री कमी आहे. जनावर स्पष्ट दिसते का आणि पुरेसा प्रकाश आहे का ते पाहा.",
  ],
  disagree: [
    "The photos favour different breeds. Review the individual predictions below.",
    "अलग-अलग तस्वीरों में अलग नस्लें सबसे संभावित हैं। नीचे हर तस्वीर का अनुमान देखें।",
    "वेगवेगळ्या फोटोंमध्ये वेगवेगळ्या जाती सर्वाधिक संभाव्य दिसतात. खाली प्रत्येक फोटोचा अंदाज पाहा.",
  ],
  meaning: [
    "What do the percentages mean?",
    "प्रतिशत का क्या अर्थ है?",
    "टक्केवारीचा अर्थ काय?",
  ],
  explain: [
    "The percentages show how the model distributes probability across five supported breeds. With multiple photos, each unique photo has equal weight. These scores cannot establish genetic ancestry, breed purity or crossbreeding. An unsupported breed can receive a high score. Multi-photo accuracy has not been independently verified.",
    "प्रतिशत बताते हैं कि मॉडल पाँच समर्थित नस्लों में संभावना कैसे बाँटता है। कई तस्वीरें देने पर हर अलग तस्वीर को बराबर महत्व मिलता है। इन अंकों से आनुवंशिक वंश, नस्ल की शुद्धता या संकरण सिद्ध नहीं होता। असमर्थित नस्ल को भी उच्च अंक मिल सकते हैं। कई तस्वीरों के संयुक्त अनुमान की सटीकता की स्वतंत्र पुष्टि नहीं हुई है।",
    "या टक्केवाऱ्या पाच समर्थित जातींसाठी मॉडेलने दिलेल्या संभाव्यता दाखवतात. अनेक फोटो दिल्यास प्रत्येक वेगळ्या फोटोला समान महत्त्व दिले जाते. या गुणांवरून आनुवंशिक वंश, जातीची शुद्धता किंवा संकर ठरत नाही. असमर्थित जातीलाही जास्त गुण मिळू शकतात. अनेक फोटोंच्या एकत्रित अंदाजाची अचूकता स्वतंत्रपणे पडताळलेली नाही.",
  ],
  edit: ["Edit Photos", "तस्वीरें बदलें", "फोटो बदला"],
  reset: [
    "Identify Another Animal",
    "दूसरे पशु की नस्ल पहचानें",
    "दुसऱ्या जनावराची जात ओळखा",
  ],

  // Flask error codes and client-side request errors.
  missing_images: [
    "Choose at least one photo.",
    "कम से कम एक तस्वीर चुनें।",
    "किमान एक फोटो निवडा.",
  ],
  invalid_image: [
    "An image could not be read. Replace it with a still JPG, PNG or WebP photo.",
    "एक तस्वीर पढ़ी नहीं जा सकी। उसकी जगह JPG, PNG या WebP की स्थिर तस्वीर चुनें।",
    "एक फोटो वाचता आला नाही. त्याऐवजी JPG, PNG किंवा WebP स्वरूपातील स्थिर फोटो निवडा.",
  ],
  upload_limit_exceeded: [
    "The upload exceeds a server limit. Try fewer photos, smaller files or lower-resolution images.",
    "अपलोड सर्वर की सीमा से अधिक है। कम तस्वीरें, छोटी फ़ाइलें या कम रिज़ॉल्यूशन वाली तस्वीरें चुनें।",
    "अपलोड सर्व्हरच्या मर्यादेपेक्षा मोठा आहे. कमी फोटो, लहान फाइल किंवा कमी रिझोल्यूशनचे फोटो निवडा.",
  ],
  unsupported_media_type: [
    "Choose the photos again and submit them using Identify Breed.",
    "तस्वीरें दोबारा चुनें और “नस्ल पहचानें” दबाकर भेजें।",
    "फोटो पुन्हा निवडा आणि “जात ओळखा” दाबून पाठवा.",
  ],
  bad_request: [
    "The server could not read the upload. Select the photos again and retry.",
    "सर्वर अपलोड पढ़ नहीं सका। तस्वीरें दोबारा चुनकर कोशिश करें।",
    "सर्व्हरला अपलोड वाचता आला नाही. फोटो पुन्हा निवडून प्रयत्न करा.",
  ],
  network_error: [
    "Could not reach PashuAI. Check your connection and try again.",
    "PashuAI से संपर्क नहीं हो सका। कनेक्शन जाँचकर फिर कोशिश करें।",
    "PashuAI शी संपर्क झाला नाही. जोडणी तपासून पुन्हा प्रयत्न करा.",
  ],
  invalid_response: [
    "The prediction response could not be verified. Open the app from the Flask server and try again.",
    "अनुमान का उत्तर सत्यापित नहीं हो सका। ऐप Flask सर्वर से खोलकर फिर कोशिश करें।",
    "अंदाजाचे उत्तर पडताळता आले नाही. ॲप Flask सर्व्हरवरून उघडून पुन्हा प्रयत्न करा.",
  ],
  endpoint_error: [
    "The prediction service is unavailable. Open the app from the Flask server.",
    "अनुमान सेवा उपलब्ध नहीं है। ऐप Flask सर्वर से खोलें।",
    "अंदाज सेवा उपलब्ध नाही. ॲप Flask सर्व्हरवरून उघडा.",
  ],
  server_error: [
    "Prediction failed on the server. Your photos are still selected. Please try again.",
    "सर्वर पर अनुमान नहीं हो सका। आपकी तस्वीरें अभी भी चुनी हुई हैं। फिर कोशिश करें।",
    "सर्व्हरवर अंदाज मिळाला नाही. तुमचे फोटो अजूनही निवडलेले आहेत. पुन्हा प्रयत्न करा.",
  ],

  // These keys match the exported model class names exactly.
  Gir: ["Gir", "गिर", "गीर"],
  Sahiwal: ["Sahiwal", "साहीवाल", "साहीवाल"],
  Kankrej: ["Kankrej", "कांकरेज", "कांकरेज"],
  Holstein_Friesian: ["Holstein Friesian", "होल्स्टीन फ़्रीज़ियन", "होल्स्टीन फ्रिजियन"],
  Jersey: ["Jersey", "जर्सी", "जर्सी"],
};

// Preserve existing callers and map backend codes to actionable translations.
const aliases = Object.freeze({
  loading: "analysing",
  failure: "server_error",
  invalid_multipart: "bad_request",
  unexpected_field: "bad_request",
  not_found: "endpoint_error",
  method_not_allowed: "endpoint_error",
  inference_failed: "server_error",
  internal_error: "server_error",
  http_error: "server_error",
  low_single_image_confidence: "low",
  inconsistent_photo_predictions: "disagree",
});

export let language = "en";

export function setLanguage(value) {
  if (Object.hasOwn(languages, value)) {
    language = value;
  }
}

export function t(key, data = {}) {
  const resolved = Object.hasOwn(aliases, key) ? aliases[key] : key;
  if (!Object.hasOwn(messages, resolved)) {
    throw new Error(`Unknown translation key: ${key}`);
  }

  const template = messages[resolved][languages[language]];
  return template.replace(/\{(\w+)\}/g, (placeholder, name) =>
    Object.hasOwn(data, name) ? String(data[name]) : placeholder
  );
}

const percentFormats = Object.fromEntries(
  Object.keys(languages).map(code => [
    code,
    new Intl.NumberFormat(code, {
      style: "percent",
      maximumFractionDigits: 1,
    }),
  ])
);

export function percent(probability) {
  return percentFormats[language].format(probability);
}