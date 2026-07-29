export interface KurdistanLocation {
  id: string;
  city: string;
  cityKurdish: string;
  governorate: string;
  aliases: string[]; // all accepted spellings (lowercase)
  locationName: string;
  description: string;
  hint: string; // shown when player clicks Hint
  funFact: string;
  imageUrl: string;
  difficulty: "easy" | "medium" | "hard";
}

export const LOCATIONS: KurdistanLocation[] = [
  {
    id: "erbil-citadel",
    city: "Erbil",
    cityKurdish: "هەولێر",
    governorate: "Erbil",
    aliases: ["erbil", "hawler", "hewler", "hewlêr", "arbil", "irbil", "arbela"],
    locationName: "Erbil Citadel",
    description: "The ancient Erbil Citadel — one of the oldest continuously inhabited places on Earth, UNESCO World Heritage Site.",
    hint: "This is the capital city of the Kurdistan Region 🏛️",
    funFact: "The Erbil Citadel has been continuously inhabited for over 6,000 years!",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/The_Citadel_of_Erbil%2C_Hawler%2C_Erbil_Governorate%2C_Iraq.jpg/1024px-The_Citadel_of_Erbil%2C_Hawler%2C_Erbil_Governorate%2C_Iraq.jpg",
    difficulty: "easy",
  },
  {
    id: "erbil-citadel-panorama",
    city: "Erbil",
    cityKurdish: "هەولێر",
    governorate: "Erbil",
    aliases: ["erbil", "hawler", "hewler", "hewlêr", "arbil", "irbil"],
    locationName: "Erbil Citadel Panorama",
    description: "A panoramic view of the famous Erbil Citadel rising above the city — Kurdistan's most iconic landmark.",
    hint: "The capital of Iraqi Kurdistan 🌆",
    funFact: "The citadel mound rises about 32 meters above the surrounding plain.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c4/Panorama_view_of_the_Erbil_Citadel%2C_Erbil_Governorate%2C_Iraqi_Kurdistan.jpg/1024px-Panorama_view_of_the_Erbil_Citadel%2C_Erbil_Governorate%2C_Iraqi_Kurdistan.jpg",
    difficulty: "easy",
  },
  {
    id: "pira-delal",
    city: "Zakho",
    cityKurdish: "زاخۆ",
    governorate: "Duhok",
    aliases: ["zakho", "zako", "zacho", "zakhu"],
    locationName: "Pira Delal (Beautiful Bridge)",
    description: "Pira Delal — an ancient Roman-era stone arch bridge in Zakho, one of the oldest bridges in Kurdistan.",
    hint: "This city is on the border with Turkey in Duhok governorate 🌉",
    funFact: "Pira Delal is believed to be over 2,000 years old and is still used by locals today.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/20/Pira_Delal%2C_Kurdistan.jpg/1024px-Pira_Delal%2C_Kurdistan.jpg",
    difficulty: "medium",
  },
  {
    id: "dukan-lake",
    city: "Sulaymaniyah",
    cityKurdish: "سلێمانی",
    governorate: "Sulaymaniyah",
    aliases: ["sulaymaniyah", "sulaimani", "slemani", "sulaimaniyah", "sulaymania", "suleimaniya"],
    locationName: "Dukan Lake",
    description: "Dukan Lake — a stunning turquoise reservoir in Sulaymaniyah governorate, formed by the Dukan Dam on the Little Zab River.",
    hint: "This lake is in the second-largest city of the Kurdistan Region 🏞️",
    funFact: "Dukan Dam was completed in 1959 and the lake stretches over 270 km².",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/2._Lake_Dukan%2C_Sulaymaniyah_Governorate%2C_Iraqi_Kurdistan.jpg/1024px-2._Lake_Dukan%2C_Sulaymaniyah_Governorate%2C_Iraqi_Kurdistan.jpg",
    difficulty: "medium",
  },
  {
    id: "lalish-temple",
    city: "Shekhan",
    cityKurdish: "شێخان",
    governorate: "Duhok",
    aliases: ["shekhan", "sheikhan", "lalish", "duhok"],
    locationName: "Lalish Temple",
    description: "Lalish — the holiest shrine of the Yazidi people, nestled in a sacred valley in Shekhan district, Duhok governorate.",
    hint: "This sacred valley is the spiritual center of the Yazidi faith 🕌",
    funFact: "Every Yazidi must visit Lalish at least once in their lifetime — it is their holy land.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Lalish_temple_in_northern_Iraq.jpg/1024px-Lalish_temple_in_northern_Iraq.jpg",
    difficulty: "hard",
  },
  {
    id: "shaqlawa",
    city: "Shaqlawa",
    cityKurdish: "شەقڵاوە",
    governorate: "Erbil",
    aliases: ["shaqlawa", "shaqlaawa", "shaklawa", "saqlaw", "erbil"],
    locationName: "Shaqlawa Town Center",
    description: "Shaqlawa — a beloved mountain resort town in the Safeen Mountain range, famous for cool summers and fresh pomegranates.",
    hint: "This mountain resort is about 60 km from Erbil city ⛰️",
    funFact: "Shaqlawa sits at about 1,000 m above sea level and is one of Kurdistan's most popular tourist destinations.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/Shaqlawa_Downtown.jpg/1024px-Shaqlawa_Downtown.jpg",
    difficulty: "easy",
  },
  {
    id: "rawanduz",
    city: "Rawanduz",
    cityKurdish: "ڕەوەندز",
    governorate: "Erbil",
    aliases: ["rawanduz", "ruwandiz", "rowanduz", "rawandiz", "ruwanduz", "ranya", "soran"],
    locationName: "Rawanduz Gorge",
    description: "The breathtaking Rawanduz gorge — a dramatic canyon carved through the Zagros mountains, one of Kurdistan's most spectacular natural wonders.",
    hint: "This city in Erbil governorate sits inside a deep mountain gorge 🏔️",
    funFact: "The Rawanduz gorge is so deep and narrow that sunlight only reaches the riverbed for a few hours each day.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/1/18/Rawanduz_-_Kurdistan.jpg",
    difficulty: "medium",
  },
  {
    id: "bekhal-waterfall",
    city: "Soran",
    cityKurdish: "سۆران",
    governorate: "Erbil",
    aliases: ["soran", "sorane", "bekhal", "erbil"],
    locationName: "Bekhal Waterfall",
    description: "Bekhal Waterfall — a stunning year-round cascade near Soran city, fed by snowmelt from Halgurd Mountain.",
    hint: "This waterfall is near Kurdistan's highest mountain peak 💧",
    funFact: "Bekhal is one of the very few waterfalls in Kurdistan that flows throughout the entire year.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/.Bekhal_Waterfall_01.jpg/1024px-.Bekhal_Waterfall_01.jpg",
    difficulty: "medium",
  },
  {
    id: "darbandikhan-dam",
    city: "Darbandikhan",
    cityKurdish: "دەربەندیخان",
    governorate: "Sulaymaniyah",
    aliases: ["darbandikhan", "darband", "derbendixan", "sulaymaniyah", "slemani"],
    locationName: "Darbandikhan Dam",
    description: "Darbandikhan Dam — a massive earth-fill dam on the Diyala River in Sulaymaniyah governorate, creating a vast lake near the Iranian border.",
    hint: "This dam is in Sulaymaniyah governorate, near the Iranian border 🌊",
    funFact: "Darbandikhan Dam was built in 1962 and the lake behind it extends all the way to the Iranian border.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/76/Darbandikhan_Dam_USACE_NWD.jpg/1024px-Darbandikhan_Dam_USACE_NWD.jpg",
    difficulty: "hard",
  },
  {
    id: "akre",
    city: "Akre",
    cityKurdish: "عەقرە",
    governorate: "Duhok",
    aliases: ["akre", "aqrah", "aqra", "aqura", "akra"],
    locationName: "Akre Old Town",
    description: "Akre — a stunning ancient town in Duhok governorate, built dramatically into a rugged hillside, famous for its spectacular Newroz fire celebrations.",
    hint: "This ancient town in Duhok governorate is famous for rolling fire torches during Newroz 🔥",
    funFact: "Every Newroz, people in Akre roll lit torches down the mountain — a tradition thousands of years old.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Akre%2C_Iraq.jpg/1024px-Akre%2C_Iraq.jpg",
    difficulty: "hard",
  },
  {
    id: "halgurd-mountain",
    city: "Soran",
    cityKurdish: "سۆران",
    governorate: "Erbil",
    aliases: ["soran", "halgurd", "choman", "erbil"],
    locationName: "Halgurd Mountain",
    description: "Halgurd Mountain (3,607 m) — the highest peak in Iraq, sitting on the Iran-Iraq border near Soran, a trekkers' paradise.",
    hint: "This is the highest mountain in Iraq 🏔️",
    funFact: "Halgurd at 3,607 m is Iraq's highest peak and sits on the border between Iraq and Iran.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Halgurd_Mountain.jpg/1024px-Halgurd_Mountain.jpg",
    difficulty: "hard",
  },
  {
    id: "koya",
    city: "Koya",
    cityKurdish: "کۆیە",
    governorate: "Erbil",
    aliases: ["koya", "koye", "koi sanjaq", "koisanjaq", "erbil"],
    locationName: "Koya City",
    description: "Koya — a charming town in Erbil governorate known for its traditional bazaar, Ottoman-era architecture, and nearby mountain scenery.",
    hint: "This town in Erbil governorate has a famous university 🎓",
    funFact: "Koya hosts the University of Koya, one of the leading academic institutions in the Kurdistan Region.",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e4/Koya_city.jpg/1024px-Koya_city.jpg",
    difficulty: "hard",
  },
];

/** Return 3 random decoy city names different from the correct city */
export function getDecoys(correctCity: string): string[] {
  const all = [...new Set(LOCATIONS.map((l) => l.city))].filter((c) => c !== correctCity);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all.slice(0, 3);
}

/** Fuzzy-match a player's text guess against the correct location.
 *
 *  Accepts:
 *  - Exact alias / city / Kurdish name match
 *  - Guess that CONTAINS a valid alias or city name as a whole word
 *    (handles "it's erbil!", "erbil city", "definitely zakho", etc.)
 */
export function isCorrectGuess(raw: string, location: KurdistanLocation): boolean {
  // Normalize: lowercase, strip everything except letters, digits, Kurdish/Arabic script, spaces
  const g = raw.trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06ff\s]/g, "").trim();

  // Collect all accepted forms
  const accepted = [
    ...location.aliases,
    location.city.toLowerCase(),
    location.cityKurdish,
  ];

  for (const form of accepted) {
    if (!form) continue;
    // Exact match
    if (g === form) return true;
    // Whole-word containment: "it's erbil" → "its erbil" contains word "erbil"
    const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(g)) return true;
  }

  return false;
}
