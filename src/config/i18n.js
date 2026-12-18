// lingue del gioco: italiano (testi originali nel codice) e inglese.
// Il gioco è scritto in italiano; con la lingua "en" ogni testo Phaser viene tradotto nel momento
// in cui viene scritto (setText), cercando la frase intera nel dizionario EN, poi i modelli con
// numeri (PM2.5, percentuali, orari…) e infine i pezzi separati da " · ", ": " o a capo.
// La lingua si sceglie nella schermata città (registry "lang"); cambiandola i testi già a schermo
// vengono riscritti.

let LANG = "it";
export const getLang = () => LANG;

const EN = {
  // ---- menu, tutorial, pausa, caricamento ----
  "Each breath is a choice": "Each breath is a choice",
  "PREMI START O TOCCA UNA FOGLIA": "PRESS START OR TOUCH A LEAF",
  "Pianta collegata": "Plant connected",
  "Pianta collegata ✓": "Plant connected ✓",
  "Pianta scollegata": "Plant disconnected",
  "Collegamento non riuscito": "Connection failed",
  "PIANTA COLLEGATA ✓": "PLANT CONNECTED ✓",
  "COLLEGA LA PIANTA": "CONNECT THE PLANT",
  "GIOCA": "PLAY",
  "CREDITI": "CREDITS",
  "CARICAMENTO…": "LOADING…",
  "RIPRENDI ▶": "RESUME ▶",
  "NUOVO GIOCATORE ↺": "NEW PLAYER ↺",
  "FOGLIE PER SCEGLIERE · START PER CONFERMARE": "LEAVES TO CHOOSE · START TO CONFIRM",
  "PAUSA": "PAUSE",
  "TOCCA PER SALTARE": "TAP TO SKIP",
  "Tocca la foglia destra della pianta per andare avanti, quella sinistra per tornare indietro.": "Touch the plant's right leaf to go forward, the left one to go back.",
  "PIANTA VERA": "REAL PLANT",
  "Foglia destra · sinistra": "Right leaf · left leaf",
  "Tieni premuto ▶ o ◀": "Hold ▶ or ◀",
  "Sali sul cerchio": "Step on the circle",
  "Il cerchio a terra indica dove andare. Quando ci sei sopra, l'azione parte da sola.": "The circle on the ground shows where to go. Stand on it and the action starts by itself.",
  "Foglia destra": "Right leaf",
  "Tieni premuto ▶": "Hold ▶",
  "Annaffia la pianta": "Water the plant",
  "La terra è secca. Premi ACQUA una volta sola: con due la terra si allaga.": "The soil is dry. Press WATER only once: twice floods the soil.",
  "Premi ACQUA 1 volta": "Press WATER once",
  "Pulisci l'aria": "Clean the air",
  "L'aria nel vetro è viziata. Tieni premuto ARIA: la ventola gira finché non lo lasci.": "The air in the glass is stale. Hold AIR: the fan spins until you let go.",
  "Tieni premuto ARIA": "Hold AIR",
  "Tieni premuto V": "Hold V",
  "Tieni il dito qui": "Keep your finger here",
  "Regola la luce": "Set the light",
  "Gira la manopola LUCE e porta l'indicatore nella fascia chiara della barra.": "Turn the LIGHT knob and bring the marker into the light band of the bar.",
  "Gira la manopola LUCE": "Turn the LIGHT knob",
  "L più luce · K meno": "L more light · K less",
  "Scalda lo zaino": "Warm up the backpack",
  "Fuori fa freddo. Gira la manopola TEMP finché il display segna tra 17 e 25 °C.": "It's cold outside. Turn the TEMP knob until the display reads between 17 and 25 °C.",
  "Gira la manopola TEMP": "Turn the TEMP knob",
  "W più caldo · S freddo": "W warmer · S colder",
  "Pronto a partire": "Ready to go",
  "Premi START per scegliere la città. Durante la partita START mette in pausa.": "Press START to choose the city. During the game START pauses.",
  "Premi START": "Press START",
  "Premi INVIO": "Press ENTER",
  "Tocca qui": "Tap here",
  "SALTA ▶▶": "SKIP ▶▶",

  // ---- scelta città e personaggio ----
  "ARIA PULITA": "CLEAN AIR",
  "CONSIGLIATA PER INIZIARE": "RECOMMENDED TO START",
  "ZONA ROSSA": "RED ZONE",
  "ALLERTA LIV. 3": "ALERT LEVEL 3",
  "EMERGENZA SANITARIA": "HEALTH EMERGENCY",
  "Scegli la città": "Choose the city",
  "PIÙ SMOG, PIÙ DIFFICILE RESPIRARE": "MORE SMOG, HARDER TO BREATHE",
  "← →   CAMBIA CITTÀ": "← →   CHANGE CITY",
  "Scegli il personaggio": "Choose the character",
  "← →   CAMBIA PERSONAGGIO": "← →   CHANGE CHARACTER",
  "Gioca con questo personaggio": "Play as this character",
  "BASSO": "LOW",
  "MEDIO": "MEDIUM",
  "ALTO": "HIGH",
  "FACILE": "EASY",
  "MEDIA": "MEDIUM",
  "DIFFICILE": "HARD",
  "Milano": "Milan",
  "MILANO": "MILAN",
  "Nuova Delhi": "New Delhi",
  "NUOVA DELHI": "NEW DELHI",
  "ITALIA": "ITALY",
  "ISLANDA": "ICELAND",
  "INDIA": "INDIA",
  "Duomo di Milano": "Milan Cathedral",
  "Colonne di San Lorenzo": "Columns of San Lorenzo",
  "Basilica di San Lorenzo": "Basilica of San Lorenzo",

  // ---- cutscene ----
  "NOTIZIE DEL MATTINO": "MORNING NEWS",
  "PRONTI PER USCIRE": "GETTING READY",
  "INDOSSA IL BIONOMAD": "PUT ON THE BIONOMAD",
  "CONFERMA ▶": "CONFIRM ▶",
  "CONFERMA per iniziare la giornata": "CONFIRM to start the day",
  "LA GAZZETTA DELL'ARIA": "THE AIR GAZETTE",
  "PM2.5 OGGI": "PM2.5 TODAY",
  "limite OMS": "WHO limit",
  "sotto il limite OMS": "below the WHO limit",
  "Consiglio del giorno: fuori casa respira solo con il BIONOMAD.": "Tip of the day: outdoors, breathe only with your BIONOMAD.",
  "Reykjavík respira, per ora": "Reykjavík breathes, for now",
  "Aria quasi pulita, ma il vento porta polveri dal continente. Meglio non rischiare.": "Almost clean air, but the wind brings dust from the mainland. Better not risk it.",
  "Milano sotto la cappa di smog": "Milan under a blanket of smog",
  "Traffico e riscaldamenti tengono le polveri sottili alte su tutta la città.": "Traffic and heating keep fine dust high across the whole city.",
  "Nuova Delhi, aria irrespirabile": "New Delhi, unbreathable air",
  "Allerta massima: smog fitto dall'alba, scuole chiuse e visibilità ridotta.": "Highest alert: thick smog since dawn, schools closed and low visibility.",
  "Un'altra giornata là fuori…": "Another day out there…",
  "Aria quasi pulita… quasi. Lo zaino lo porto lo stesso.": "Almost clean air… almost. I'm taking the backpack anyway.",
  "Un'altra giornata nello smog…": "Another day in the smog…",
  "Cappotto, sciarpa, maschera… ogni mattina la stessa storia.": "Coat, scarf, mask… same story every morning.",
  "Non si vede neanche il palazzo di fronte…": "I can't even see the building across the street…",
  "Maschera ben stretta. Oggi l'aria è davvero pesante.": "Mask on tight. The air is really heavy today.",
  "Prima sistemo l'hub di casa.": "First, let me set up the home hub.",
  "HUB DI CASA": "HOME HUB",
  "Zaino in carica · 100%": "Backpack charging · 100%",
  "Pianta controllata": "Plant checked",
  "Hub collegato al BIONOMAD": "Hub linked to the BIONOMAD",
  "Pronto. Si esce!": "Ready. Let's go!",

  // ---- eventi (titoli, passi, istruzioni) ----
  "BUS": "BUS",
  "AFFOLLATO": "CROWDED",
  "Il bus è pieno e le persone coprono il tuo BIONOMAD: accendi la luce in tempo.": "The bus is packed and people cover your BIONOMAD: turn on the light in time.",
  "SALI SUL BUS": "GET ON THE BUS",
  "Sali sul bus": "Get on the bus",
  "Il bus è pieno: le persone coprono il BIONOMAD, la pianta è al buio!": "The bus is packed: people cover the BIONOMAD, the plant is in the dark!",
  "LA PIANTA È AL BUIO": "THE PLANT IS IN THE DARK",
  "La pianta è al buio": "The plant is in the dark",
  "Il bus è pieno e le persone coprono lo zaino.": "The bus is packed and people cover the backpack.",
  "FERMATA": "BUS STOP",
  "BUS PERSO": "MISSED BUS",
  "Perdi il bus e fuori fa freddo: porta la temperatura dello zaino al valore giusto.": "You miss the bus and it's cold outside: bring the backpack to the right temperature.",
  "ASPETTA IL BUS": "WAIT FOR THE BUS",
  "FA FREDDO: SCALDA LO ZAINO": "IT'S COLD: WARM UP THE BACKPACK",
  "Fuori ci sono 3 °C e la pianta sta gelando.": "It's 3 °C outside and the plant is freezing.",
  "UFFICIO": "OFFICE",
  "RISCALDAMENTO SPENTO": "HEATING OFF",
  "Si spegne il riscaldamento dell'ufficio: alza la temperatura del BIONOMAD.": "The office heating turns off: raise the BIONOMAD's temperature.",
  "APPOGGIA IL BIONOMAD SULL'HUB": "PUT THE BIONOMAD ON THE HUB",
  "AL LAVORO": "AT WORK",
  "Il riscaldamento dell'ufficio si è spento: il BIONOMAD ha freddo": "The office heating went off: the BIONOMAD is cold",
  "RAGGIUNGI IL BIONOMAD": "GO TO THE BIONOMAD",
  "IL BIONOMAD HA FREDDO": "THE BIONOMAD IS COLD",
  "In ufficio il riscaldamento si è spento.": "The office heating went off.",
  "RIUNIONE COL CAPO": "MEETING WITH THE BOSS",
  "Devi parlare con il capo: pulisci il BIONOMAD perché sia smagliante.": "You have to talk to the boss: clean the BIONOMAD so it shines.",
  "Il capo vuole vederti: il BIONOMAD deve essere smagliante": "The boss wants to see you: the BIONOMAD must shine",
  "PULISCI IL BIONOMAD": "CLEAN THE BIONOMAD",
  "Le foglie sono coperte di polvere. La ventola la soffia via.": "The leaves are covered in dust. The fan blows it away.",
  "PARLA CON IL CAPO": "TALK TO THE BOSS",
  "Ottimo lavoro: sembra appena uscito dalla serra!": "Great job: it looks fresh out of the greenhouse!",
  "MENSA": "CANTEEN",
  "PAUSA PRANZO": "LUNCH BREAK",
  "Pausa pranzo: raggiungi la mensa e siediti al tavolo.": "Lunch break: go to the canteen and sit at the table.",
  "Pausa pranzo: si va in mensa": "Lunch break: off to the canteen",
  "SIEDITI AL TAVOLO": "SIT AT THE TABLE",
  "BUON APPETITO": "ENJOY YOUR MEAL",
  "Si torna al lavoro": "Back to work",
  "TORNA IN UFFICIO": "BACK TO THE OFFICE",
  "POMERIGGIO": "AFTERNOON",
  "Si torna a lavorare: riappoggia il BIONOMAD sull'hub dell'ufficio.": "Back to work: put the BIONOMAD back on the office hub.",
  "RIAPPOGGIA IL BIONOMAD SULL'HUB": "PUT THE BIONOMAD BACK ON THE HUB",
  "Di nuovo al lavoro": "Back at work",
  "CASA": "HOME",
  "RISCALDAMENTO ACCESO": "HEATING ON",
  "Entri in casa e il riscaldamento è acceso: abbassa la temperatura del BIONOMAD.": "You get home and the heating is on: lower the BIONOMAD's temperature.",
  "SEI A CASA": "YOU'RE HOME",
  "In casa ci sono 28 °C: il riscaldamento è al massimo": "It's 28 °C at home: the heating is at full blast",
  "In casa ci sono 28 °C: il riscaldamento è al massimo.": "It's 28 °C at home: the heating is at full blast.",
  "FA CALDO: RAFFREDDA LO ZAINO": "IT'S HOT: COOL DOWN THE BACKPACK",
  "EMERGENZA": "EMERGENCY",
  "BIONOMAD COMPROMESSO": "BIONOMAD COMPROMISED",
  "Il BIONOMAD è stato compromesso: torna subito a casa tenendolo in vita.": "The BIONOMAD has been compromised: go straight home and keep it alive.",
  "TORNA A CASA": "GO HOME",
  "È ora di pranzo": "It's lunchtime",
  "RIPRENDI IL BIONOMAD": "PICK UP THE BIONOMAD",
  "VAI IN MENSA": "GO TO THE CANTEEN",
  "Fine giornata: fuori è già buio": "End of the day: it's already dark outside",
  "ACCENDI LA LUCE PRIMA DI USCIRE": "TURN ON THE LIGHT BEFORE LEAVING",
  "Fuori è già buio e la pianta resterebbe senza luce.": "It's already dark outside and the plant would be left without light.",
  "LA GIORNATA SCORRE": "THE DAY GOES BY",
  "TORNA DAL BIONOMAD": "GO BACK TO THE BIONOMAD",
  "ESCI DALL'UFFICIO": "LEAVE THE OFFICE",
  "Il BIONOMAD ti sveglia: la terra è secca": "The BIONOMAD wakes you up: the soil is dry",
  "IRRIGA IL BIONOMAD": "WATER THE BIONOMAD",
  "La terra nel vaso è secca.": "The soil in the pot is dry.",
  "Il BIONOMAD ti sveglia: l'aria nel vetro è viziata": "The BIONOMAD wakes you up: the air in the glass is stale",
  "ARIEGGIA IL BIONOMAD": "AIR OUT THE BIONOMAD",
  "L'aria dentro il vetro è viziata.": "The air inside the glass is stale.",
  "VAI A DORMIRE": "GO TO SLEEP",
  "DORMI…": "SLEEP…",
  "Il BIONOMAD ha bisogno di essere irrigato": "The BIONOMAD needs watering",
  "Il BIONOMAD ha bisogno di essere ventilato": "The BIONOMAD needs fresh air",
  "Smog e polvere hanno sporcato il vetro.": "Smog and dust have dirtied the glass.",
  "! ACCENDI LA LUCE": "! TURN ON THE LIGHT",
  "La lampada si è spenta.": "The lamp went out.",
  "! SCALDA LO ZAINO": "! WARM UP THE BACKPACK",
  "La temperatura sta crollando.": "The temperature is dropping fast.",
  "! RAFFREDDA LO ZAINO": "! COOL DOWN THE BACKPACK",
  "Lo zaino si sta surriscaldando.": "The backpack is overheating.",
  "! IRRIGA": "! WATER",
  "La terra si è seccata.": "The soil has dried out.",
  "! ARIEGGIA": "! AIR OUT",
  "Il vetro si è riempito di smog.": "The glass has filled with smog.",

  // ---- scena evento e viaggio ----
  "EVENTO": "EVENT",
  "EVENTO FALLITO": "EVENT FAILED",
  "si riparte tra un attimo…": "restarting in a moment…",
  "BIONOMAD STABILE": "BIONOMAD STABLE",
  "VAI A CASA": "GO HOME",
  "TROPPO TARDI": "TOO LATE",
  "NEGLIGENZA": "NEGLIGENCE",
  "NON L'HAI CURATO IN TEMPO": "YOU DIDN'T CARE FOR IT IN TIME",
  "IL BIONOMAD È RIMASTO AL BUIO": "THE BIONOMAD WAS LEFT IN THE DARK",
  "TROPPA ACQUA": "TOO MUCH WATER",
  "TEMPERATURA SBAGLIATA": "WRONG TEMPERATURE",
  "SEI INTERVENUTO TROPPO TARDI": "YOU ACTED TOO LATE",
  "IL BUS È PARTITO": "THE BUS HAS LEFT",
  "FUORI FA FREDDO": "IT'S COLD OUTSIDE",
  "IL BIONOMAD È COMPROMESSO": "THE BIONOMAD IS COMPROMISED",
  "EVENTO COMPLETATO": "EVENT COMPLETE",
  "OSSIGENO ESAURITO": "OUT OF OXYGEN",
  "TASK FALLITA": "TASK FAILED",
  "GIORNATA CONCLUSA": "DAY COMPLETE",
  "PRIMA METTI IN SICUREZZA IL BIONOMAD": "FIRST MAKE THE BIONOMAD SAFE",
  "FERMATA DEL BUS": "BUS STOP",
  "FOOD TRUCK": "FOOD TRUCK",
  "ARRIVO": "ARRIVAL",
  "OSSIGENO": "OXYGEN",
  "TASK IN ARRIVO": "TASK INCOMING",
  "IL BIONOMAD HA SETE": "THE BIONOMAD IS THIRSTY",
  "IL BIONOMAD HA BISOGNO D'ARIA": "THE BIONOMAD NEEDS AIR",
  "TROPPO FREDDO": "TOO COLD",
  "TROPPO CALDO": "TOO HOT",
  "ora": "now",

  // ---- titolone dell'evento ----
  "Illuminazione insufficiente!": "Not enough light!",
  "Regola la luminosità per consentire la fotosintesi al tuo BIONOMAD": "Adjust the brightness so your BIONOMAD can photosynthesize",
  "Temperatura troppo bassa!": "Temperature too low!",
  "Gira la manopola e scalda il tuo BIONOMAD prima che la pianta geli": "Turn the knob and warm up your BIONOMAD before the plant freezes",
  "Temperatura troppo alta!": "Temperature too high!",
  "Gira la manopola e raffredda il tuo BIONOMAD prima che la pianta soffra": "Turn the knob and cool down your BIONOMAD before the plant suffers",
  "Terreno secco!": "Dry soil!",
  "Irriga il tuo BIONOMAD: basta una sola pressione": "Water your BIONOMAD: one press is enough",
  "Aria viziata!": "Stale air!",
  "Ventila il tuo BIONOMAD per ripulire l'aria dentro il vetro": "Air out your BIONOMAD to clean the air inside the glass",
  "CONFERMA per intervenire": "CONFIRM to act",

  // ---- pannello della task ----
  "MANOPOLA LUCE": "LIGHT KNOB",
  "MANOPOLA TEMP": "TEMP KNOB",
  "TASTO ACQUA": "WATER BUTTON",
  "TASTO ARIA": "AIR BUTTON",
  "LUCE": "LIGHT",
  "TEMPERATURA": "TEMPERATURE",
  "ACQUA": "WATER",
  "ARIA": "AIR",
  "Gira la manopola LUCE ": "Turn the LIGHT knob",
  "Premi ACQUA una volta": "Press WATER once",
  "Tieni premuto ARIA ": "Hold AIR",
  "Gira TEMP verso il freddo": "Turn TEMP toward cold",
  "Gira TEMP verso il caldo": "Turn TEMP toward warm",
  "◀  Gira TEMP verso il freddo": "◀  Turn TEMP toward cold",
  "Gira TEMP verso il caldo  ▶": "Turn TEMP toward warm  ▶",
  "Una volta sola, o la terra si allaga": "Only once, or the soil floods",
  "Finché la barra non è piena": "Until the bar is full",
  "Porta il cursore nella zona chiara": "Move the marker into the light zone",
  "TIENI QUI": "HOLD HERE",
  "TOCCA": "TAP",
  "Intervieni prima che sia troppo tardi!": "Act before it's too late!",
  "COMPLIMENTI!": "WELL DONE!",
  "TROPPA ACQUA!": "TOO MUCH WATER!",
  "NON CE L'HAI FATTA IN TEMPO": "YOU DIDN'T MAKE IT IN TIME",
  "Il tuo BIONOMAD respira di nuovo": "Your BIONOMAD breathes again",
  "La pianta ha sofferto": "The plant suffered",
  "FATTO": "DONE",
  "TEMPO SCADUTO": "TIME'S UP",
  "La terra è secca.": "The soil is dry.",
  "L'aria nel vetro è viziata.": "The air in the glass is stale.",

  // ---- fine giornata ----
  "FINE GIORNATA": "END OF THE DAY",
  "Giornata conclusa": "Day complete",
  "Ossigeno esaurito": "Out of oxygen",
  "Task fallita": "Task failed",
  "Sei pronto ad adoperare dispositivi BIONOMAD!": "You're ready to use BIONOMAD devices!",
  "Riprova la simulazione per acquisire esperienza.": "Try the simulation again to gain experience.",
  "✓  OPERATORE PRONTO": "✓  OPERATOR READY",
  "✗  SERVE PIÙ ESPERIENZA": "✗  MORE EXPERIENCE NEEDED",
  "CURE RIUSCITE": "SUCCESSFUL CARE",
  "OSSIGENO FINALE": "FINAL OXYGEN",
  "RIGIOCA  ▶": "PLAY AGAIN  ▶",
  "RIPROVA  ▶": "TRY AGAIN  ▶",
  "INVIO rigioca": "ENTER play again",
  "ESC menu": "ESC menu",
  "START menu": "START menu",
  "DI NUOVO A DORMIRE": "BACK TO SLEEP",
  "FINE SERATA": "END OF THE EVENING",
  "RIENTRO A CASA": "BACK HOME",
  "BIONOMAD SULL'HUB": "BIONOMAD ON THE HUB",
  "IN RICARICA": "CHARGING",
  "LA CITTÀ RESPIRA ANCORA. ANCHE GRAZIE A TE.": "THE CITY STILL BREATHES. PARTLY THANKS TO YOU.",
  "BUONANOTTE. DOMANI SI RIPARTE.": "GOOD NIGHT. TOMORROW WE GO AGAIN.",
  "GIORNATA COMPLETATA": "DAY COMPLETE",

  // ---- altri testi corti ----
  "FUNZIONE": "FUNCTION",
  "SUBSTRATO": "SUBSTRATE",
  "COLLEGAMENTO": "CONNECTION",
  "MANUTENZIONE": "MAINTENANCE",
  "CONTINUA": "CONTINUOUS",
  "AUTONOMIA": "BATTERY LIFE",
  "AGGANCIO": "ATTACHMENT",
  "RAPIDO": "QUICK",
  "RICARICA": "RECHARGE",
  "UTENZA": "USERS",
  "FAMIGLIA": "FAMILY",
  "DIFFICOLTÀ": "DIFFICULTY",
  "USCITA": "EXIT",
  "CAPO": "BOSS",
  "DIVANO": "SOFA",
  "STRADA": "STREET",
  "Avanti  →": "Next  →",
  "Ragazzo": "Boy",
  "Ragazza": "Girl",
  "Seleziona": "Select",
  "Cammina": "Walk",
  "TASTIERA": "KEYBOARD",
  "Frecce → e ←": "Arrows → and ←",
  "SCHERMO": "SCREEN",
  "Freccia →": "Arrow →",
  "Premi R 1 volta": "Press R once",
  "Tocca 1 volta": "Tap once",
  "Tocca ◀ meno · più ▶": "Tap ◀ less · more ▶",
  "Tocca ◀ freddo · caldo ▶": "Tap ◀ cold · warm ▶",
  "Milano, Italia": "Milan, Italy",
  "New Delhi, India": "New Delhi, India",
  "Reykjavík, Islanda": "Reykjavík, Iceland",
  "Interagisci": "Interact",
  "ORA": "NOW",
  "NOTIFICA": "NOTIFICATION",

  // ---- crediti ----
  "OSSIGENO PERSONALE": "PERSONAL OXYGEN",
  "BIOMASSA VEGETALE": "PLANT BIOMASS",
  "TUBO": "TUBE",
  "MASCHERA": "MASK",
  "RISERVA SGANCIABILE": "DETACHABLE RESERVE",
  "1-2 ORE": "1-2 HOURS",
  "ARIA DOMESTICA": "HOME AIR",
  "SERRA D'INTERNO": "INDOOR GREENHOUSE",
  "MODULI INDOSSABILI": "WEARABLE MODULES",
  "START o PIANTA SINISTRA": "START or LEFT LEAF",
  "TORNA AL MENU": "BACK TO MENU",
  "IL TEAM": "THE TEAM",
  "Chi ha dato forma a O₂RIGIN": "The people who shaped O₂RIGIN",
  "Una macchina comunicativa per BIODOM+": "A communication machine for BIODOM+",
  "Laboratorio di Sintesi": "Synthesis Studio",
  "Grazie per aver giocato": "Thanks for playing"
};

// testi con numeri o nomi dentro: [modello, traduzione]
const PATTERNS = [
  [/^Edizione di (.+?) {2}· {2}bollettino del mattino \(simulazione\)$/, (m) => `${tr(m[1])} edition  ·  morning bulletin (simulation)`],
  [/^(\d+),(\d+)$/, (m) => `${m[1]}.${m[2]}`],
  [/^EVENTO (\d+\/\d+)$/, (m) => `EVENT ${m[1]}`],
  [/^VERSO L'EVENTO (\d+\/\d+)$/, (m) => `TO EVENT ${m[1]}`],
  [/^VAI A: (.+)$/, (m) => `GO TO: ${tr(m[1])}`],
  [/^TIENI IN VITA IL BIONOMAD$/, () => "KEEP THE BIONOMAD ALIVE"],
  [/^CURA RIUSCITA$/, () => "CARE DONE"],
  [/^NE MANCANO (\d+)$/, (m) => `${m[1]} TO GO`],
  [/^TUTORIAL$/, () => "TUTORIAL"],
  [/^TERRA (\d+)%$/, (m) => `SOIL ${m[1]}%`],
  [/^ARIA (\d+)%$/, (m) => `AIR ${m[1]}%`],
  [/^LUCE (\d+)%$/, (m) => `LIGHT ${m[1]}%`],
  [/^ZAINO (-?[\d.,]+) ?°C$/, (m) => `BACKPACK ${m[1]} °C`],
  [/^FUORI (-?[\d.,]+) ?°C$/, (m) => `OUTSIDE ${m[1]} °C`],
  [/^OSSIGENO A FINE GIORNATA$/, () => "OXYGEN AT DAY'S END"],
  [/^Edizione di (.+)$/, (m) => `${tr(m[1])} edition`],
  [/^bollettino del mattino \(simulazione\)$/, () => "morning bulletin (simulation)"],
  [/^([\d,]+)× il limite OMS$/, (m) => `${m[1].replace(",", ".")}× the WHO limit`],
  [/^(\d)\/3 {3}(.+)$/, (m) => `${m[1]}/3   ${tr(m[2])}`],
  [/^Porta lo zaino tra (\d+) e (\d+) °C$/, (m) => `Bring the backpack between ${m[1]} and ${m[2]} °C`],
  [/^Gira la manopola (LUCE|TEMP)$/, (m) => `Turn the ${m[1] === "LUCE" ? "LIGHT" : "TEMP"} knob`],
  [/^Premi (ACQUA|ARIA)$/, (m) => `Press ${m[1] === "ACQUA" ? "WATER" : "AIR"}`],
  [/^Tieni premuto (ACQUA|ARIA)$/, (m) => `Hold ${m[1] === "ACQUA" ? "WATER" : "AIR"}`],
  [/^(.+?) {1,2}✓$/, (m) => `${tr(m[1])}  ✓`]
];

const SEPS = ["\n", "  ·  ", " · ", ": "];
const cache = new Map();

export function tr(s) {
  if (LANG === "it" || typeof s !== "string" || !s) return s;
  const hit = cache.get(s);
  if (hit !== undefined) return hit;
  let out = translate(s);
  if (cache.size > 4000) cache.clear();
  cache.set(s, out);
  return out;
}

function translate(s) {
  if (EN[s] !== undefined) return EN[s];
  const t = s.trim();
  if (t !== s && EN[t] !== undefined) return s.replace(t, EN[t]);
  // un orario davanti ("10:40 · …") resta com'è
  const clock = s.match(/^(\d\d:\d\d) · (.+)$/);
  if (clock) return `${clock[1]} · ${tr(clock[2])}`;
  for (const [re, fn] of PATTERNS) {
    const m = s.match(re);
    if (m) return fn(m);
  }
  for (const sep of SEPS) {
    if (!s.includes(sep)) continue;
    const parts = s.split(sep);
    const done = parts.map((p) => tr(p));
    if (done.some((p, i) => p !== parts[i])) return done.join(sep);
  }
  return s;
}

// collega le traduzioni a Phaser: ogni testo scritto passa da tr(); cambiando lingua i testi
// già a schermo si riscrivono dal loro originale italiano
export function installI18n(Phaser, game) {
  const T = Phaser.GameObjects.Text.prototype;
  const set = T.setText;
  T.setText = function (value) {
    if (Array.isArray(value)) value = value.join("\n");
    if (value !== null && value !== undefined) value = String(value);
    this._src = value;
    return set.call(this, LANG === "it" ? value : tr(value));
  };
  const apply = (v) => {
    const next = v === "en" ? "en" : "it";
    if (next === LANG) return;
    LANG = next;
    cache.clear();
    const redo = (list) => list.forEach((o) => {
      if (o instanceof Phaser.GameObjects.Text && o._src !== undefined) o.setText(o._src);
      if (o.list) redo(o.list);
    });
    game.scene.scenes.forEach((sc) => sc.sys?.displayList && redo(sc.sys.displayList.list));
  };
  game.events.once("ready", () => {
    apply(game.registry.get("lang"));
    game.registry.events.on("changedata-lang", (_p, v) => apply(v));
    game.registry.events.on("setdata", (_p, k, v) => k === "lang" && apply(v));
  });
}
