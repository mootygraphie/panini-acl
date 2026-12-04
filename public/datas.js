/* ACL Sticker Album — V4 : dictionnaires de la page « Datas » (admins).
   Regroupe les réponses libres des fiches : marques de voitures, couleurs, sports, animaux, saisons, clubs,
   et devine le genre d'un film à partir de son titre. Tout est comparé sans accents ni majuscules. */
window.DATAS = (() => {
  "use strict";
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  // [groupe, mots-clés…] : un mot-clé est trouvé s'il apparaît comme mot (ou suite de mots) dans la réponse
  const CARS = [
    ["Porsche", "porsche", "911", "cayenne", "panamera", "macan", "taycan", "boxster", "cayman", "carrera"],
    ["Volkswagen", "volkswagen", "vw", "golf", "polo", "coccinelle", "beetle", "kafer", "kaefer", "passat", "combi", "bulli", "t1", "t2", "scirocco", "tiguan", "touareg", "id 3", "id 4", "id buzz"],
    ["BMW", "bmw", "m3", "m4", "m5", "z4", "x5", "x3", "serie 3", "3er", "e30", "i8"],
    ["Mercedes-Benz", "mercedes", "benz", "amg", "classe g", "g klasse", "sl", "slk", "gullwing", "300 sl"],
    ["Audi", "audi", "quattro", "r8", "rs6", "rs3", "a3", "a4", "tt", "e tron"],
    ["Ferrari", "ferrari", "testarossa", "f40", "enzo", "roma", "portofino"],
    ["Lamborghini", "lamborghini", "lambo", "countach", "huracan", "urus", "aventador", "miura"],
    ["Tesla", "tesla", "model s", "model 3", "model x", "model y", "cybertruck", "roadster tesla"],
    ["Ford", "ford", "mustang", "fiesta", "focus", "gt40", "bronco", "f 150", "model t", "escort", "capri"],
    ["Renault", "renault", "clio", "megane", "4l", "r5", "twingo", "alpine", "zoe", "espace", "kangoo"],
    ["Peugeot", "peugeot", "205", "206", "306", "308", "3008", "504", "404", "106"],
    ["Citroën", "citroen", "2cv", "deux chevaux", "ds", "traction", "c3", "c4", "saxo", "berlingo", "mehari", "ami"],
    ["Fiat", "fiat", "500", "panda", "punto", "uno", "abarth"],
    ["Toyota", "toyota", "supra", "corolla", "yaris", "land cruiser", "prius", "rav4", "celica", "gr86", "hilux"],
    ["Honda", "honda", "civic", "nsx", "s2000", "jazz"],
    ["Nissan", "nissan", "gt r", "gtr", "skyline", "micra", "qashqai", "leaf", "370z", "350z"],
    ["Mazda", "mazda", "mx 5", "mx5", "miata", "rx 7", "rx7", "rx 8"],
    ["Volvo", "volvo", "xc90", "xc60", "240", "v70"],
    ["Opel", "opel", "corsa", "astra", "manta", "kadett", "calibra", "mokka"],
    ["Mini", "mini", "cooper"],
    ["Land Rover", "land rover", "range rover", "defender", "discovery", "evoque"],
    ["Jeep", "jeep", "wrangler", "cherokee", "renegade"],
    ["Aston Martin", "aston martin", "aston", "db5", "db9", "vantage"],
    ["Jaguar", "jaguar", "type e", "e type", "f type"],
    ["Bugatti", "bugatti", "chiron", "veyron"],
    ["McLaren", "mclaren", "720s", "p1", "senna"],
    ["Maserati", "maserati", "ghibli", "levante", "quattroporte"],
    ["Alfa Romeo", "alfa romeo", "alfa", "giulia", "giulietta", "spider", "stelvio"],
    ["Rolls-Royce", "rolls royce", "rolls", "phantom", "ghost", "cullinan"],
    ["Bentley", "bentley", "continental"],
    ["Chevrolet", "chevrolet", "chevy", "corvette", "camaro", "impala"],
    ["Dodge", "dodge", "challenger", "charger", "viper"],
    ["Cadillac", "cadillac", "escalade"],
    ["Lotus", "lotus", "elise", "exige", "esprit"],
    ["Seat", "seat", "ibiza", "leon", "cupra"],
    ["Skoda", "skoda", "octavia", "fabia", "superb"],
    ["Dacia", "dacia", "duster", "sandero", "spring"],
    ["Kia", "kia", "ceed", "sportage", "ev6", "niro"],
    ["Hyundai", "hyundai", "ioniq", "tucson", "i30", "kona"],
    ["Subaru", "subaru", "impreza", "wrx", "forester"],
    ["Mitsubishi", "mitsubishi", "lancer", "evo", "pajero"],
    ["Lancia", "lancia", "delta", "stratos"],
    ["DeLorean", "delorean", "dmc"],
    ["Polestar", "polestar"], ["Lexus", "lexus"], ["Smart", "smart"], ["Saab", "saab"], ["Trabant", "trabant"], ["Lada", "lada", "niva"], ["Suzuki", "suzuki", "swift", "jimny", "vitara"], ["DS", "ds automobiles"],
  ];
  const COLORS = [
    ["Bleu", "bleu", "blue", "blau", "marine", "navy", "azur", "cyan", "ciel"], ["Rouge", "rouge", "red", "rot", "bordeaux", "carmin", "rubis", "cerise"],
    ["Vert", "vert", "green", "grun", "gruen", "kaki", "emeraude", "olive", "menthe"], ["Noir", "noir", "black", "schwarz"], ["Blanc", "blanc", "white", "weiss"],
    ["Jaune", "jaune", "yellow", "gelb", "moutarde"], ["Orange", "orange"], ["Rose", "rose", "pink", "rosa", "fuchsia", "magenta"], ["Violet", "violet", "purple", "lila", "mauve", "lavande", "pourpre"],
    ["Gris", "gris", "grey", "gray", "grau", "anthracite"], ["Marron", "marron", "brun", "brown", "braun", "chocolat"], ["Turquoise", "turquoise", "turkis", "tuerkis", "turquoise"],
    ["Doré", "dore", "or", "gold", "golden"], ["Argent", "argent", "silver", "silber", "argente"], ["Beige", "beige", "creme", "sable"],
  ];
  const SPORTS = [
    ["Vélo", "velo", "cyclisme", "vtt", "bike", "biking", "cycling", "rad", "radfahren", "fahrrad", "mountainbike", "gravel", "bmx"], ["Football", "foot", "football", "soccer", "fussball", "futsal"],
    ["Course à pied", "course", "course a pied", "running", "run", "jogging", "marathon", "trail", "laufen", "joggen"], ["Tennis", "tennis"], ["Padel", "padel"], ["Badminton", "badminton"], ["Squash", "squash"], ["Tennis de table", "ping pong", "tennis de table", "tischtennis"],
    ["Natation", "natation", "nage", "piscine", "swim", "swimming", "schwimmen"], ["Ski / snowboard", "ski", "skier", "snowboard", "ski de fond", "skifahren"], ["Randonnée", "randonnee", "rando", "marche", "hiking", "wandern", "trekking"],
    ["Fitness / muscu", "fitness", "musculation", "muscu", "gym", "salle", "crossfit", "hyrox", "krafttraining"], ["Yoga / pilates", "yoga", "pilates"], ["Golf", "golf"], ["Basket", "basket", "basketball"], ["Handball", "hand", "handball"],
    ["Volley", "volley", "volleyball", "beach volley"], ["Rugby", "rugby"], ["Sports de combat", "boxe", "boxing", "judo", "karate", "mma", "kickboxing", "taekwondo", "jiu jitsu", "escrime"], ["Danse", "danse", "dance", "tanzen", "zumba", "salsa"],
    ["Équitation", "equitation", "cheval", "reiten", "horse"], ["Escalade", "escalade", "bloc", "climbing", "klettern"], ["Sport auto", "formule 1", "f1", "karting", "rallye", "sport auto", "motorsport", "endurance"], ["Moto", "moto", "motocross", "motorrad"],
    ["Hockey", "hockey"], ["Voile / sports d'eau", "voile", "surf", "kitesurf", "aviron", "kayak", "canoe", "paddle", "plongee", "segeln"], ["Pétanque", "petanque", "boules"], ["Fléchettes", "flechettes", "darts"], ["Échecs", "echecs", "chess", "schach"],
  ];
  const PETS = [["Chien", "chien", "chienne", "dog", "hund", "labrador", "berger", "golden", "teckel", "chihuahua", "bouledogue", "beagle", "jack russell", "husky"], ["Chat", "chat", "chatte", "cat", "katze", "kater", "minou"],
    ["Lapin", "lapin", "rabbit", "hase", "kaninchen"], ["Cheval", "cheval", "horse", "pferd", "poney"], ["Poisson", "poisson", "fish", "fisch", "aquarium"], ["Oiseau", "oiseau", "perroquet", "perruche", "bird", "vogel"],
    ["Rongeur", "hamster", "cochon d inde", "souris", "rat", "gerbille", "chinchilla", "meerschweinchen"], ["Reptile", "tortue", "serpent", "lezard", "gecko", "reptile", "schildkrote"], ["Aucun", "aucun", "pas d animal", "non", "none", "keins", "rien"]];
  const SEASONS = [["Printemps", "printemps", "spring", "fruhling", "fruehling"], ["Été", "ete", "summer", "sommer"], ["Automne", "automne", "autumn", "fall", "herbst"], ["Hiver", "hiver", "winter"]];
  const CLUBS = [["Paris Saint-Germain", "psg", "paris saint germain", "paris sg"], ["Real Madrid", "real madrid", "real"], ["FC Barcelone", "barca", "barcelone", "barcelona"], ["Bayern Munich", "bayern", "fc bayern", "munich"],
    ["Liverpool", "liverpool"], ["Manchester United", "manchester united", "man utd", "man united"], ["Manchester City", "manchester city", "man city"], ["Juventus", "juventus", "juve"], ["Borussia Dortmund", "dortmund", "bvb"],
    ["Olympique de Marseille", "om", "marseille", "olympique de marseille"], ["Olympique lyonnais", "ol", "lyon", "olympique lyonnais"], ["AC Milan", "ac milan", "milan ac"], ["Inter Milan", "inter", "inter milan"], ["Arsenal", "arsenal"], ["Chelsea", "chelsea"],
    ["F91 Dudelange", "f91", "dudelange", "dudelange f91"], ["Jeunesse Esch", "jeunesse esch", "jeunesse"], ["Swift Hesperange", "swift", "hesperange"], ["Progrès Niederkorn", "progres", "niederkorn"], ["Racing Union", "racing union", "racing"],
    ["Ferrari (F1)", "scuderia", "ferrari"], ["Red Bull", "red bull"], ["Mercedes (F1)", "mercedes amg f1", "mercedes f1"], ["Los Angeles Lakers", "lakers"], ["Équipe de France", "equipe de france", "les bleus"], ["Luxembourg (Roud Léiwen)", "roud leiwen", "equipe nationale", "luxembourg"]];
  // films connus → genre (titres FR, EN et DE mêlés)
  const FILMS = {
    "Comédie": ["maman j ai rate l avion", "home alone", "les visiteurs", "le diner de cons", "bienvenue chez les ch tis", "intouchables", "la grande vadrouille", "le pere noel est une ordure", "les bronzes", "les bronzes font du ski", "astérix mission cleopatre", "asterix mission cleopatre", "oss 117", "qu est ce qu on a fait au bon dieu", "very bad trip", "the hangover", "la cite de la peur", "rrrrr", "le grand blond", "la chevre", "les trois freres", "mrs doubtfire", "madame doubtfire", "ace ventura", "the mask", "dumb and dumber", "la soupe aux choux", "le gendarme de saint tropez", "le corniaud", "les tuche", "camping", "taxi", "brice de nice", "superbad", "la vie est un long fleuve tranquille", "the big lebowski", "the grand budapest hotel", "le fabuleux destin d amelie poulain", "amelie", "kaamelott"],
    "Action": ["die hard", "piege de cristal", "mission impossible", "fast and furious", "fast furious", "john wick", "rambo", "terminator", "terminator 2", "top gun", "top gun maverick", "mad max", "mad max fury road", "james bond", "skyfall", "casino royale", "goldfinger", "gladiator", "braveheart", "300", "the dark knight", "batman", "heat", "speed", "point break", "kill bill", "le transporteur", "taken", "rocky", "le mans 66", "ford v ferrari", "rush", "gone in 60 seconds", "60 secondes chrono", "bullitt", "the italian job", "drive", "baby driver", "le grand bleu"],
    "Science-fiction": ["star wars", "la guerre des etoiles", "matrix", "the matrix", "interstellar", "inception", "blade runner", "retour vers le futur", "back to the future", "zuruck in die zukunft", "alien", "avatar", "e t", "et l extraterrestre", "2001 l odyssee de l espace", "dune", "jurassic park", "minority report", "le cinquieme element", "the fifth element", "independence day", "tron", "gravity", "the martian", "seul sur mars", "arrival", "premier contact", "star trek", "edge of tomorrow"],
    "Fantastique": ["le seigneur des anneaux", "lord of the rings", "der herr der ringe", "harry potter", "le hobbit", "the hobbit", "pirates des caraibes", "pirates of the caribbean", "le monde de narnia", "game of thrones", "les animaux fantastiques", "edward aux mains d argent", "willow", "highlander", "ghostbusters", "s o s fantomes"],
    "Super-héros": ["avengers", "endgame", "infinity war", "iron man", "spider man", "spiderman", "black panther", "thor", "captain america", "guardians of the galaxy", "les gardiens de la galaxie", "superman", "wonder woman", "deadpool", "joker", "x men", "logan", "man of steel"],
    "Animation": ["le roi lion", "the lion king", "toy story", "shrek", "le monde de nemo", "finding nemo", "cars", "ratatouille", "la reine des neiges", "frozen", "coco", "vice versa", "inside out", "wall e", "les indestructibles", "the incredibles", "monstres et cie", "le voyage de chihiro", "spirited away", "mon voisin totoro", "aladdin", "la belle et la bete", "kirikou", "zootopie", "zootopia", "moi moche et mechant", "despicable me", "l age de glace", "ice age", "kung fu panda", "dragons", "how to train your dragon", "vaiana", "moana", "encanto", "la haut"],
    "Drame": ["forrest gump", "les evades", "the shawshank redemption", "la ligne verte", "the green mile", "titanic", "le parrain", "the godfather", "der pate", "la liste de schindler", "schindler s list", "il faut sauver le soldat ryan", "saving private ryan", "fight club", "american beauty", "la vie est belle", "life is beautiful", "rain man", "the pursuit of happyness", "a la recherche du bonheur", "le cercle des poetes disparus", "dead poets society", "slumdog millionaire", "green book", "the revenant", "oppenheimer", "whiplash", "les choristes", "le pianiste", "the pianist", "into the wild", "will hunting", "good will hunting", "a star is born", "bohemian rhapsody", "the social network", "le loup de wall street", "the wolf of wall street", "apocalypse now", "full metal jacket", "1917", "dunkerque", "dunkirk"],
    "Thriller / policier": ["pulp fiction", "seven", "se7en", "le silence des agneaux", "the silence of the lambs", "shutter island", "les affranchis", "goodfellas", "scarface", "usual suspects", "the usual suspects", "memento", "gone girl", "the departed", "les infiltres", "zodiac", "prisoners", "reservoir dogs", "no country for old men", "le prestige", "the prestige", "inglourious basterds", "django unchained", "catch me if you can", "arrete moi si tu peux", "ocean s eleven", "knives out", "a couteaux tires", "le fugitif", "basic instinct", "parasite", "drive"],
    "Horreur": ["shining", "the shining", "l exorciste", "the exorcist", "halloween", "scream", "ca", "conjuring", "the conjuring", "saw", "get out", "psychose", "psycho", "les dents de la mer", "jaws", "der weisse hai", "the ring", "paranormal activity", "l orphelin", "annabelle", "la nuit des morts vivants"],
    "Romance": ["pretty woman", "notting hill", "coup de foudre a notting hill", "love actually", "nos etoiles contraires", "the fault in our stars", "n oublie jamais", "the notebook", "dirty dancing", "ghost", "la la land", "orgueil et prejuges", "pride and prejudice", "quand harry rencontre sally", "when harry met sally", "bridget jones", "le journal de bridget jones", "mamma mia", "grease", "casablanca", "dirty dancing", "out of africa", "the holiday", "coup de foudre a notting hill", "a walk to remember"],
    "Musical": ["the greatest showman", "west side story", "chicago", "moulin rouge", "les miserables", "the sound of music", "la melodie du bonheur", "cabaret", "fame", "footloose", "billy elliot", "rocketman", "elvis"],
    "Western": ["le bon la brute et le truand", "the good the bad and the ugly", "il etait une fois dans l ouest", "once upon a time in the west", "impitoyable", "unforgiven", "danse avec les loups", "dances with wolves", "true grit", "lucky luke", "the magnificent seven", "les sept mercenaires", "tombstone"],
    "Documentaire": ["la marche de l empereur", "home", "microcosmos", "senna", "free solo", "bowling for columbine", "une verite qui derange", "an inconvenient truth"],
  };
  const has = (n, kw) => (" " + n + " ").includes(" " + kw + " ");
  const findIn = (list, n) => { for (const [g, ...kws] of list) if (kws.some(k => has(n, k))) return g; return null; };
  const FILM_LIST = Object.entries(FILMS).map(([g, ts]) => [g, ...ts]);
  const pretty = n => n ? n.charAt(0).toUpperCase() + n.slice(1) : "";
  const DICT = { dreamcar: CARS, firstcar: CARS, color: COLORS, sport: SPORTS, pet: PETS, season: SEASONS, club: CLUBS };
  // groupe automatique d'une réponse : { g: libellé, guess: true si deviné par dictionnaire, unk: true si non reconnu }
  function auto(k, answer) {
    const n = norm(answer);
    if (!n) return null;
    if (k === "movie") { const g = findIn(FILM_LIST, n); return g ? { g, guess: true } : { g: null, unk: true }; }
    const L = DICT[k];
    if (L) { const g = findIn(L, n); if (g) return { g, guess: true }; }
    return { g: pretty(n) }; // pas dans le dictionnaire : regroupé avec les réponses identiques
  }
  // clé Firebase stable pour un regroupement fait à la main
  const slug = answer => norm(answer).replace(/ /g, "_").slice(0, 60) || "_";
  return { norm, auto, slug };
})();
