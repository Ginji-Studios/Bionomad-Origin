// O2RIGIN - collegamento senza fili con il tablet (UNO R4 WiFi)
//
// L'Arduino entra nella rete Wi-Fi scritta in arduino_secrets.h e apre un server WebSocket
// sulla porta 81. Il gioco (anche aperto da GitHub Pages sul tablet) si collega a
//   ws://<indirizzo dell'Arduino>:81
// e si scambiano le stesse righe di testo della porta seriale (START, IR:0,AR:1,..., K, E1...).
// Un solo tablet alla volta: se se ne collega un altro (o la pagina viene ricaricata) il nuovo
// prende il posto del vecchio.
//
// Se la rete non si trova entro 20 s l'Arduino crea una rete sua (RETE_DI_SCORTA, indirizzo 192.168.4.1).
//
// Nessuna libreria da installare: WiFiS3 è già nel pacchetto della scheda UNO R4.

#pragma once
#include <WiFiS3.h>
#include "arduino_secrets.h"

#ifndef RETE_DI_SCORTA
#define RETE_DI_SCORTA "BIODOM-PIANTA"
#endif
#ifndef PASSWORD_DI_SCORTA
#define PASSWORD_DI_SCORTA "biodom2026"
#endif

const int PORTA_WS = 81;
WiFiServer serverWs(PORTA_WS);
WiFiClient tablet;
bool tabletPronto = false;            // handshake fatto: si possono mandare messaggi
unsigned long tabletUltimo = 0;       // ultimo messaggio ricevuto dal tablet
unsigned long tControlloWifi = 0, tControlloClient = 0;
bool reteDiScorta = false;
bool tabletVisto = false;            // un tablet si è collegato almeno una volta

// ---------------------------------------------------------------- SHA-1 + base64 (solo per l'handshake)
static uint32_t ruota(uint32_t x, int n) { return (x << n) | (x >> (32 - n)); }

static void sha1(const uint8_t* dati, size_t len, uint8_t out[20]) {
  uint32_t h[5] = {0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0};
  uint64_t bit = (uint64_t)len * 8;
  size_t tot = ((len + 8) / 64 + 1) * 64;
  uint8_t blocco[64];
  for (size_t off = 0; off < tot; off += 64) {
    for (int i = 0; i < 64; i++) {
      size_t p = off + i;
      if (p < len) blocco[i] = dati[p];
      else if (p == len) blocco[i] = 0x80;
      else if (p >= tot - 8) blocco[i] = (uint8_t)(bit >> (8 * (tot - 1 - p)));
      else blocco[i] = 0;
    }
    uint32_t w[80];
    for (int i = 0; i < 16; i++)
      w[i] = (uint32_t)blocco[4 * i] << 24 | (uint32_t)blocco[4 * i + 1] << 16 | (uint32_t)blocco[4 * i + 2] << 8 | blocco[4 * i + 3];
    for (int i = 16; i < 80; i++) w[i] = ruota(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    uint32_t a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];
    for (int i = 0; i < 80; i++) {
      uint32_t f, k;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5A827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; }
      else { f = b ^ c ^ d; k = 0xCA62C1D6; }
      uint32_t t = ruota(a, 5) + f + e + k + w[i];
      e = d; d = c; c = ruota(b, 30); b = a; a = t;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e;
  }
  for (int i = 0; i < 20; i++) out[i] = (uint8_t)(h[i / 4] >> (24 - 8 * (i % 4)));
}

static String base64(const uint8_t* d, size_t n) {
  const char* A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  String s;
  for (size_t i = 0; i < n; i += 3) {
    uint32_t v = (uint32_t)d[i] << 16 | (i + 1 < n ? (uint32_t)d[i + 1] << 8 : 0) | (i + 2 < n ? d[i + 2] : 0);
    s += A[(v >> 18) & 63];
    s += A[(v >> 12) & 63];
    s += i + 1 < n ? A[(v >> 6) & 63] : '=';
    s += i + 2 < n ? A[v & 63] : '=';
  }
  return s;
}

// ---------------------------------------------------------------- Wi-Fi
// scrive l'indirizzo sul Monitor seriale (e lo restituisce, per la matrice di LED)
String indirizzo() {
  IPAddress ip = WiFi.localIP();
  return String(ip[0]) + "." + ip[1] + "." + ip[2] + "." + ip[3];
}

void avviaWifi() {
  if (WiFi.status() == WL_NO_MODULE) {
    Serial.println("# wifi: modulo non trovato");
    return;
  }
#ifdef IP_FISSO
  // indirizzo sempre uguale (comodo: il tablet lo ricorda). Va scelto libero nella rete.
  IPAddress ip, gw, dns(8, 8, 8, 8), mask(255, 255, 255, 0);
  ip.fromString(IP_FISSO);
  gw = ip; gw[3] = 1;
  WiFi.config(ip, dns, gw, mask);
#endif
  Serial.print("# wifi: mi collego a "); Serial.println(SECRET_SSID);
  unsigned long t0 = millis();
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 20000) {
    delay(500);
    if (WiFi.status() != WL_CONNECTED) WiFi.begin(SECRET_SSID, SECRET_PASS);
  }
  if (WiFi.status() == WL_CONNECTED) {
    // con il DHCP l'indirizzo arriva qualche istante dopo la connessione
    for (int i = 0; i < 20 && WiFi.localIP() == IPAddress(0, 0, 0, 0); i++) delay(250);
    reteDiScorta = false;
  } else {
    Serial.println("# wifi: rete non trovata, creo la rete " RETE_DI_SCORTA);
    WiFi.beginAP(RETE_DI_SCORTA, PASSWORD_DI_SCORTA);
    delay(1500);
    reteDiScorta = true;
  }
  serverWs.begin();
  Serial.print("# wifi: indirizzo per il gioco ws://"); Serial.print(indirizzo()); Serial.print(":"); Serial.println(PORTA_WS);
}

// ---------------------------------------------------------------- messaggi
// manda una riga al tablet (frame di testo; le nostre righe sono sempre corte, < 126 byte)
void wsInvia(const String& riga) {
  if (!tabletPronto) return;
  size_t n = riga.length();
  if (n > 125) n = 125;
  uint8_t buf[127];
  buf[0] = 0x81;
  buf[1] = (uint8_t)n;
  memcpy(buf + 2, riga.c_str(), n);
  if (tablet.write(buf, n + 2) == 0) { tablet.stop(); tabletPronto = false; }   // tablet sparito
}

static void wsControllo(uint8_t op, const uint8_t* d, size_t n) {
  uint8_t buf[127];
  if (n > 125) n = 125;
  buf[0] = 0x80 | op;
  buf[1] = (uint8_t)n;
  if (n) memcpy(buf + 2, d, n);
  tablet.write(buf, n + 2);
}

static bool leggiEsatti(uint8_t* buf, size_t n, unsigned long attesa = 300) {
  unsigned long t0 = millis();
  size_t letti = 0;
  while (letti < n) {
    if (tablet.available()) {
      int k = tablet.read(buf + letti, n - letti);
      if (k > 0) letti += k;
    } else if (millis() - t0 > attesa) return false;
  }
  return true;
}

// handshake HTTP -> WebSocket del nuovo tablet
static bool stringiMano(WiFiClient& c) {
  String chiave = "", riga = "";
  unsigned long t0 = millis();
  bool fine = false;
  while (!fine && millis() - t0 < 1500) {
    while (c.available()) {
      char ch = c.read();
      if (ch == '\r') continue;
      if (ch != '\n') { riga += ch; continue; }
      if (riga.length() == 0) { fine = true; break; }       // riga vuota: fine delle intestazioni
      String l = riga; l.toLowerCase();
      if (l.startsWith("sec-websocket-key:")) { chiave = riga.substring(18); chiave.trim(); }
      riga = "";
    }
  }
  if (!fine || chiave.length() == 0) {
    c.print("HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n");
    return false;
  }
  String s = chiave + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
  uint8_t h[20];
  sha1((const uint8_t*)s.c_str(), s.length(), h);
  String risposta = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ";
  risposta += base64(h, 20);
  risposta += "\r\n\r\n";
  c.print(risposta);
  return true;
}

// da chiamare a ogni giro di loop(): accetta il tablet e passa a `ricevi` ogni riga che manda
void wsLoop(void (*ricevi)(String)) {
  unsigned long ora = millis();

  // Wi-Fi caduto: si riprova ogni 10 s (le righe continuano ad andare anche sulla seriale)
  if (!reteDiScorta && ora - tControlloWifi > 10000) {
    tControlloWifi = ora;
    if (WiFi.status() != WL_CONNECTED) {
      Serial.println("# wifi: perso, mi ricollego");
      tablet.stop(); tabletPronto = false;
      WiFi.begin(SECRET_SSID, SECRET_PASS);
      serverWs.begin();
    }
  }

  // nuovo tablet in arrivo (si controlla ogni 100 ms: ogni domanda al modulo Wi-Fi costa tempo).
  // available() e non accept(): con il firmware Wi-Fi più vecchio della R4 accept() non esiste
  // e resta bloccata 10 s a ogni chiamata. available() restituisce anche il tablet già collegato
  // quando manda qualcosa: quello si salta.
  if (ora - tControlloClient > 100) {
    tControlloClient = ora;
    WiFiClient nuovo = serverWs.available();
    if (nuovo && !(tabletPronto && nuovo == tablet)) {
      if (stringiMano(nuovo)) {
        if (tabletPronto) tablet.stop();                    // il nuovo prende il posto del vecchio
        tablet = nuovo;
        tabletPronto = true;
        tabletUltimo = millis();
        tabletVisto = true;
        Serial.println("# wifi: tablet collegato");
        wsInvia("# O2RIGIN pronto");
      } else {
        nuovo.stop();
      }
    }
  }
  if (!tabletPronto) return;

  // il gioco manda "K" ogni secondo: niente per 5 s = tablet spento, chiuso o fuori portata
  static unsigned long tConnesso = 0;
  bool caduto = millis() - tabletUltimo > 5000;
  if (!caduto && ora - tConnesso > 500) { tConnesso = ora; caduto = !tablet.connected(); }
  if (caduto) {
    Serial.println("# wifi: tablet scollegato");
    tablet.stop();
    tabletPronto = false;
    return;
  }

  // messaggi del tablet: dal browser arrivano sempre mascherati
  while (tabletPronto && tablet.available() >= 2) {
    uint8_t testa[2];
    if (!leggiEsatti(testa, 2)) break;
    uint8_t op = testa[0] & 0x0F;
    size_t n = testa[1] & 0x7F;
    bool maschera = testa[1] & 0x80;
    if (n == 126) {
      uint8_t l[2];
      if (!leggiEsatti(l, 2)) break;
      n = (size_t)l[0] << 8 | l[1];
    } else if (n == 127) {                                   // messaggi enormi: non sono nostri
      tablet.stop(); tabletPronto = false; break;
    }
    uint8_t m[4] = {0, 0, 0, 0};
    if (maschera && !leggiEsatti(m, 4)) break;
    if (n > 512) { tablet.stop(); tabletPronto = false; break; }
    uint8_t dati[513];
    if (!leggiEsatti(dati, n)) break;
    for (size_t i = 0; i < n; i++) dati[i] ^= m[i % 4];
    tabletUltimo = millis();

    if (op == 0x8) {                                         // il tablet chiude
      wsControllo(0x8, nullptr, 0);
      tablet.stop(); tabletPronto = false;
      Serial.println("# wifi: tablet scollegato");
    } else if (op == 0x9) {                                  // ping -> pong
      wsControllo(0xA, dati, n);
    } else if (op == 0x1) {                                  // testo: una o più righe
      String riga = "";
      for (size_t i = 0; i < n; i++) {
        char ch = (char)dati[i];
        if (ch == '\n') { ricevi(riga); riga = ""; }
        else if (ch != '\r') riga += ch;
      }
      if (riga.length()) ricevi(riga);
    }
  }
}
