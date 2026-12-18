// O2RIGIN - prototipo con i pezzi del kit (Arduino UNO R4 WiFi)
// Parla lo stesso protocollo che il gioco legge in src/input/PlantSensors.js, su due strade insieme:
//   - internet (tablet, anche iPad): server MQTT pubblico, vedi internet.h e arduino_secrets.h
//   - Wi-Fi locale (tablet Android): server WebSocket sulla porta 81, vedi websocket.h
//   - cavo USB (PC): Web Serial, 9600 baud
// All'avvio la matrice di LED fa scorrere il codice della pianta (6 cifre) da scrivere nel gioco.
// Libreria da installare: ArduinoMqttClient.
//
// Verso il gioco:
//   START                      tasto avvio premuto e lasciato: conferma
//   PAUSA                      tasto avvio tenuto premuto (0,8 s): pausa / riprendi
//   DESTRA / STOP              foglia toccata / lasciata (il personaggio va a destra)
//   IR:0/1,AR:0/1              tasto irrigazione, tasto aria
//   TK:0-100,LK:0-100          manopola temperatura (A0) e manopola luce (A1), nella stessa riga di IR/AR
//                              (si possono usare anche i comandi del PC: vince l'ultimo che si muove)
// Dal gioco, luci dei tasti:
//   T:SIA     accende la luce dei tasti di cui è il turno (S avvio, I irrigazione, A aria);
//             "T:" da solo le spegne tutte. Il gioco la ripete ogni secondo.
// Dal gioco (il buzzer suona SOLO in questi tre casi):
//   E1 / E0   emergenza: bip veloce continuo finché non arriva E0
//   B1 / B0   respiro basso (barra rossa, sotto il 30%): sirena a intermittenza finché non arriva B0
//   L         partita persa (respiro a 0): suono continuo che sale fino al culmine e si spegne
//   K         "ci sono", ogni secondo: se non arriva per 3 s il buzzer si spegne (gioco chiuso)
//   X         spegni tutto (uscita, menu, nuova partita)   Q / R  pausa: muto / riprendi
//   (N, G arrivano ma vengono ignorati)
//
// Sulla matrice di LED della scheda all'avvio scorre "biodom+", poi resta fisso il logo b+.
//
// Collegamenti: avvio D2, irrigazione D6, aria D5 (altro piedino a GND)
//               luci dei tasti (LED integrato): + avvio D3, + irrigazione D7, + aria D9 (− della luce a GND)
//               manopola temperatura A0, manopola luce A1 (filo centrale; esterni a 5V e GND)
//               buzzer D8, foglia D0


#include "Arduino_CapacitiveTouch.h"
#include "Arduino_LED_Matrix.h"
#include "websocket.h"
#include "internet.h"

ArduinoLEDMatrix matrice;
// logo b+ (12 x 8): "b" a sinistra, "+" in apice come in biodom+
uint8_t logo[8][12] = {
  {0,1,0,0,0,0,0,0,0,1,0,0},
  {0,1,0,0,0,0,0,0,1,1,1,0},
  {0,1,0,0,0,0,0,0,0,1,0,0},
  {0,1,1,1,1,0,0,0,0,0,0,0},
  {0,1,0,0,0,1,0,0,0,0,0,0},
  {0,1,0,0,0,1,0,0,0,0,0,0},
  {0,1,0,0,0,1,0,0,0,0,0,0},
  {0,1,1,1,1,0,0,0,0,0,0,0}
};

// scritta "biodom+" che scorre all'avvio (8 righe, 1 = LED acceso)
const char* LETTERE[][8] = {
  {"1000","1000","1000","1110","1001","1001","1001","1110"},        // b
  {"0","1","0","1","1","1","1","1"},                                // i
  {"0000","0000","0000","0110","1001","1001","1001","0110"},        // o
  {"0001","0001","0001","0111","1001","1001","1001","0111"},        // d
  {"0000","0000","0000","0110","1001","1001","1001","0110"},        // o
  {"00000","00000","00000","11110","10101","10101","10101","10101"}, // m
  {"010","111","010","000","000","000","000","000"}                 // + (in apice, come nel logo)
};
const char* SIMBOLI = "biodom+";
// cifre e punto per l'indirizzo Wi-Fi (alte 5, in basso come le minuscole)
const char* CIFRE[][8] = {
  {"000","000","000","111","101","101","101","111"},   // 0
  {"000","000","000","010","110","010","010","111"},   // 1
  {"000","000","000","111","001","111","100","111"},   // 2
  {"000","000","000","111","001","111","001","111"},   // 3
  {"000","000","000","101","101","111","001","001"},   // 4
  {"000","000","000","111","100","111","001","111"},   // 5
  {"000","000","000","111","100","111","101","111"},   // 6
  {"000","000","000","111","001","010","010","010"},   // 7
  {"000","000","000","111","101","111","101","111"},   // 8
  {"000","000","000","111","101","111","001","111"},   // 9
  {"0","0","0","0","0","0","0","1"}                    // .
};
const int MAX_COL = 90;
uint8_t nastro[8][MAX_COL];   // tutte le colonne della scritta, con spazi prima e dopo
uint8_t schermo[8][12];

// fa scorrere una scritta (lettere di "biodom+", cifre e punto) da destra a sinistra
void scorri(const String& testo) {
  int n = 12;                                  // parte fuori schermo, da destra
  memset(nastro, 0, sizeof(nastro));
  for (unsigned int k = 0; k < testo.length(); k++) {
    char ch = testo[k];
    const char** g = nullptr;
    const char* p = strchr(SIMBOLI, ch);
    if (ch >= '0' && ch <= '9') g = CIFRE[ch - '0'];
    else if (ch == '.') g = CIFRE[10];
    else if (p) g = LETTERE[p - SIMBOLI];
    if (!g) { n += 3; continue; }              // carattere sconosciuto: spazio
    int w = strlen(g[0]);
    if (n + w + 13 > MAX_COL) break;
    for (int c = 0; c < w; c++)
      for (int r = 0; r < 8; r++) nastro[r][n + c] = g[r][c] == '1';
    n += w + 1;                                // una colonna vuota tra le lettere
  }
  n += 12;                                     // esce tutta a sinistra
  for (int off = 0; off + 12 <= n; off++) {
    for (int r = 0; r < 8; r++)
      for (int c = 0; c < 12; c++) schermo[r][c] = nastro[r][off + c];
    matrice.renderBitmap(schermo, 8, 12);
    delay(90);
  }
}

const int P_AVVIO = 2, P_IRR = 6, P_ARIA = 5, P_BUZZER = 8;
// luci dei tasti arcade: si accende quella del tasto da premere adesso
const int L_AVVIO = 3, L_IRR = 7, L_ARIA = 9;
bool luceS = false, luceI = false, luceA = false;

// tablet collegato in Wi-Fi: spunta per 2 s, poi il logo con un punto acceso in basso a destra
uint8_t spunta[8][12] = {
  {0,0,0,0,0,0,0,0,0,0,0,0},
  {0,0,0,0,0,0,0,0,0,0,1,0},
  {0,0,0,0,0,0,0,0,0,1,0,0},
  {0,0,0,0,0,0,0,0,1,0,0,0},
  {0,0,1,0,0,0,0,1,0,0,0,0},
  {0,0,0,1,0,0,1,0,0,0,0,0},
  {0,0,0,0,1,1,0,0,0,0,0,0},
  {0,0,0,0,0,0,0,0,0,0,0,0}
};
bool tabletPrima = false;
unsigned long tSpunta = 0;

void mostraLogo(bool collegato) {
  logo[7][11] = collegato ? 1 : 0;
  matrice.renderBitmap(logo, 8, 12);
}

void aggiornaMatrice() {
  bool ora = tabletPronto || giocoInternet;
  if (ora && !tabletPrima) { matrice.renderBitmap(spunta, 8, 12); tSpunta = millis(); }
  if (!ora && tabletPrima) { tSpunta = 0; mostraLogo(false); }
  if (tSpunta && millis() - tSpunta > 2000) { tSpunta = 0; mostraLogo(true); }
  tabletPrima = ora;
}

void luci(bool s, bool i, bool a) {
  luceS = s; luceI = i; luceA = a;
  digitalWrite(L_AVVIO, s ? HIGH : LOW);
  digitalWrite(L_IRR, i ? HIGH : LOW);
  digitalWrite(L_ARIA, a ? HIGH : LOW);
}

CapacitiveTouch foglia = CapacitiveTouch(D0);
const int SOGLIA = 500;           // abbassare per aumentare la sensibilità del touch

bool avvioPrima = false, fogliaPrima = false, pausaInviata = false;
unsigned long tPremuto = 0;
const unsigned long TIENI_MS = 800;   // tenendo premuto START più di così: pausa
int irr = 0, aria = 0;
unsigned long ultimoInvio = 0, tAllarme = 0;
bool allarme = false;
int notaSirena = 0;
bool muto = false;
unsigned long ultimoDalGioco = 0;
bool bassoRespiro = false;         // il gioco manda B1 quando la barra del respiro diventa rossa, B0 quando risale
unsigned long tBasso = 0;
String rx = "";

// ---------------------------------------------------------------- manopole (potenziometri)
const int P_TEMP = A0, P_LUCE = A1;
// se girando a destra il valore scende invece di salire: metti true (oppure scambia i fili esterni)
const bool INVERTI_TEMP = false, INVERTI_LUCE = false;
const int SOGLIA_MANOPOLA = 1;
int tk = -100, lk = -100;   // ultimi valori mandati al gioco

// media di 8 letture: valore stabile anche con fili lunghi
int leggiManopola(int pin, bool inverti) {
  long somma = 0;
  for (int k = 0; k < 8; k++) somma += analogRead(pin);
  int v = somma / 8;
  if (inverti) v = 1023 - v;
  return map(v, 0, 1023, 0, 100);
}

// true se una manopola si è mossa abbastanza (e aggiorna il valore da mandare)
bool aggiornaManopole() {
  int t = leggiManopola(P_TEMP, INVERTI_TEMP);
  int l = leggiManopola(P_LUCE, INVERTI_LUCE);
  bool mossa = false;
  // ai due estremi si arriva sempre a 0 e 100 esatti, anche con la soglia
  if (abs(t - tk) > SOGLIA_MANOPOLA || ((t == 0 || t == 100) && t != tk)) { tk = t; mossa = true; }
  if (abs(l - lk) > SOGLIA_MANOPOLA || ((l == 0 || l == 100) && l != lk)) { lk = l; mossa = true; }
  return mossa;
}

// una riga verso il gioco: sul cavo USB e al tablet collegato in Wi-Fi
void invia(const String& riga) {
  Serial.println(riga);
  wsInvia(riga);
  internetInvia(riga);
}

void inviaStato() {
  invia("IR:" + String(irr) + ",AR:" + String(aria) + ",TK:" + String(tk) + ",LK:" + String(lk));
  ultimoInvio = millis();
}

void comando(String c) {
  c.trim(); c.toUpperCase();
  if (c.length() == 0) return;
  ultimoDalGioco = millis();
  if (c == "K") return;
  // luci dei tasti (arriva spesso: niente eco)
  if (c.startsWith("T:")) {
    String q = c.substring(2);
    luci(q.indexOf('S') >= 0, q.indexOf('I') >= 0, q.indexOf('A') >= 0);
    return;
  }
  Serial.print("# ricevuto: "); Serial.println(c);   // per controllare che i comandi arrivino
  if (c == "E1") allarme = true;
  else if (c == "E0") { allarme = false; noTone(P_BUZZER); }   // fine emergenza
  else if (c == "B1") { if (!bassoRespiro) tBasso = millis(); bassoRespiro = true; }
  else if (c == "B0") bassoRespiro = false;
  else if (c == "X") { allarme = false; bassoRespiro = false; muto = false; noTone(P_BUZZER); notaSirena = 0; luci(false, false, false); }
  else if (c == "Q") { muto = true; noTone(P_BUZZER); notaSirena = 0; }
  else if (c == "R") muto = false;
  else if (c == "L") {                                   // partita persa
    allarme = false; bassoRespiro = false;
    // suono continuo che sale fino al culmine (2 s), resta in cima un attimo e si spegne di colpo
    for (int f = 500; f <= 1800; f += 13) { tone(P_BUZZER, f); delay(20); }
    tone(P_BUZZER, 1800); delay(700);
    noTone(P_BUZZER);
  }
}

void setup() {
  Serial.begin(9600);
  pinMode(P_AVVIO, INPUT_PULLUP);
  pinMode(P_IRR, INPUT_PULLUP);
  pinMode(P_ARIA, INPUT_PULLUP);
  pinMode(P_BUZZER, OUTPUT);
  pinMode(L_AVVIO, OUTPUT);
  pinMode(L_IRR, OUTPUT);
  pinMode(L_ARIA, OUTPUT);
  luci(false, false, false);
  matrice.begin();
  scorri("biodom+");                 // "biodom+" scorre una volta...
  matrice.renderBitmap(logo, 8, 12);
  avviaWifi();                       // ...poi il codice da scrivere nel gioco sul tablet...
  if (WiFi.status() != WL_NO_MODULE) {
    avviaInternet(comando);
    scorri(codicePianta());
  }
  matrice.renderBitmap(logo, 8, 12); // ...poi resta fisso il logo b+
  if (!foglia.begin()) invia("# foglia: pin non supportato");
  foglia.setThreshold(SOGLIA);
  invia("# O2RIGIN pronto");
}

void loop() {
  // tasto avvio: breve = START (conferma), tenuto = PAUSA
  bool a = digitalRead(P_AVVIO) == LOW;
  if (a && !avvioPrima) { tPremuto = millis(); pausaInviata = false; }
  if (a && !pausaInviata && millis() - tPremuto >= TIENI_MS) { invia("PAUSA"); pausaInviata = true; }
  if (!a && avvioPrima && !pausaInviata) invia("START");
  avvioPrima = a;

  // irrigazione e aria: una riga quando cambiano (e comunque ogni 250 ms).
  // Un tasto conta solo quando la sua luce è accesa, cioè quando il gioco lo chiede (task
  // dell'acqua / dell'aria): premuto in qualsiasi altro momento non fa niente.
  // (Non si "toglie corrente" al tasto: un pin lasciato in INPUT senza pull-up leggerebbe valori a caso.)
  int i = (luceI && digitalRead(P_IRR) == LOW) ? 1 : 0;
  int r = (luceA && digitalRead(P_ARIA) == LOW) ? 1 : 0;
  bool cambio = (i != irr) || (r != aria);
  irr = i; aria = r;
  // manopole: una riga appena si muovono
  if (aggiornaManopole()) cambio = true;
  if (cambio || millis() - ultimoInvio > 250) inviaStato();

  // foglia: DESTRA quando la tocchi, STOP quando la lasci
  bool f = foglia.isTouched();
  if (f != fogliaPrima) invia(f ? "DESTRA" : "STOP");
  fogliaPrima = f;

  // comandi dal gioco: dal tablet (Wi-Fi)...
  wsLoop(comando);
  // ...dal tablet via internet...
  internetLoop();
  // ...e dal PC (cavo USB)
  while (Serial.available()) {
    char ch = Serial.read();
    if (ch == '\n') { comando(rx); rx = ""; }
    else if (ch != '\r') rx += ch;
  }

  // spunta / punto acceso quando il tablet si collega in Wi-Fi
  aggiornaMatrice();

  // finché nessun tablet si è collegato (e il gioco non è aperto sul PC) il codice
  // torna a scorrere sulla matrice ogni 20 s, così si può leggere con calma
  static unsigned long tScritta = 0;
  if (giocoInternet) tabletVisto = true;
  if (!tabletVisto && WiFi.status() != WL_NO_MODULE && millis() - ultimoDalGioco > 5000 && millis() - tScritta > 20000) {
    scorri(codicePianta());
    matrice.renderBitmap(logo, 8, 12);
    tScritta = millis();
  }

  // gioco chiuso: niente "K" da 3 secondi → luci dei tasti spente
  if ((luceS || luceI || luceA) && millis() - ultimoDalGioco > 3000) luci(false, false, false);

  // gioco chiuso o pagina ricaricata: niente "K" da 3 secondi → buzzer spento
  if ((allarme || bassoRespiro) && millis() - ultimoDalGioco > 3000) {
    allarme = false; bassoRespiro = false; noTone(P_BUZZER); notaSirena = 0;
  }

  // emergenza: bip veloce continuo finché il gioco non manda E0
  if (muto) { }
  else if (allarme && millis() - tAllarme > 500) { tone(P_BUZZER, 2400, 250); tAllarme = millis(); }
  // respiro basso: sirena a intermittenza (solo se non c'è già l'emergenza)
  // 1,2 s di sirena (due note che si alternano) + 0,8 s di pausa, e ricomincia
  else if (!allarme && bassoRespiro) {
    unsigned long t = (millis() - tBasso) % 2000;
    if (t < 1200) {
      int nota = ((t / 200) % 2 == 0) ? 1400 : 900;   // acuta / grave ogni 0,2 s
      if (nota != notaSirena) { tone(P_BUZZER, nota); notaSirena = nota; }
    } else if (notaSirena != 0) { noTone(P_BUZZER); notaSirena = 0; }
  } else if (notaSirena != 0) { noTone(P_BUZZER); notaSirena = 0; }

  delay(15);
}