// O2RIGIN - collegamento con il tablet passando da internet (funziona anche su iPad)
//
// Su iPad (Safari e Chrome) una pagina https come GitHub Pages non può aprire un ws:// verso
// l'Arduino nella rete locale. Allora sia l'Arduino sia il gioco si collegano a un server MQTT
// pubblico su internet, in modo cifrato, e si scambiano lì le stesse righe della seriale:
//   o2rigin/<codice>/da-pianta   righe dall'Arduino al gioco (START, IR:0,AR:1,...)
//   o2rigin/<codice>/da-gioco    righe dal gioco all'Arduino (K, E1, T:SI...)
// Il <codice> sono 6 cifre (dalla scheda Wi-Fi, sempre uguali per la stessa scheda): scorrono sulla
// matrice di LED all'avvio e si scrivono una volta sola nel gioco ("COLLEGA LA PIANTA").
//
// Serve internet nella rete Wi-Fi (l'hotspot del telefono va benissimo).
// Libreria da installare una volta: "ArduinoMqttClient" (Strumenti > Gestisci librerie).

#pragma once
#include <WiFiS3.h>
#include <ArduinoMqttClient.h>
#include "arduino_secrets.h"

#ifndef SERVER_MQTT
#define SERVER_MQTT "broker.hivemq.com"   // server pubblico gratuito: deve essere lo stesso del gioco
#endif
const int PORTA_MQTT = 8883;              // MQTT cifrato (TLS)
#ifndef CODICE_PIANTA
// codice fisso, uguale a PLANT_CODE in src/input/PlantSensors.js: così il gioco si collega da solo,
// senza scrivere niente. Se lo cambi qui, cambialo anche lì.
#define CODICE_PIANTA "730418"
#endif

WiFiSSLClient connessioneSicura;
MqttClient mqtt(connessioneSicura);
String codice = "";
String argomentoDaPianta, argomentoDaGioco;
unsigned long tTentativoMqtt = 0;
int tentativiFalliti = 0;
unsigned long giocoInternetUltimo = 0;    // ultimo messaggio del gioco arrivato via internet
bool giocoInternet = false;               // il gioco è collegato via internet (ha scritto da poco)
void (*riceviInternet)(String) = nullptr;

// 6 cifre ricavate dall'indirizzo MAC della scheda Wi-Fi: sempre le stesse per questa scheda
String codicePianta() {
#ifdef CODICE_PIANTA
  return String(CODICE_PIANTA);
#else
  uint8_t mac[6];
  WiFi.macAddress(mac);
  unsigned long n = ((unsigned long)mac[3] << 16 | (unsigned long)mac[4] << 8 | mac[5]) % 1000000UL;
  if (n < 100000UL) n += 100000UL;        // sempre 6 cifre, senza zeri davanti
  return String(n);
#endif
}

static void messaggioMqtt(int quanti) {
  String riga = "";
  while (mqtt.available()) {
    char ch = (char)mqtt.read();
    if (ch == '\n') { if (riceviInternet) riceviInternet(riga); riga = ""; }
    else if (ch != '\r') riga += ch;
  }
  if (riga.length() && riceviInternet) riceviInternet(riga);
  giocoInternetUltimo = millis();
  giocoInternet = true;
}

static bool collegaMqtt() {
  if (WiFi.status() != WL_CONNECTED) return false;
  if (codice.length() == 0) {
    codice = codicePianta();
    argomentoDaPianta = "o2rigin/" + codice + "/da-pianta";
    argomentoDaGioco = "o2rigin/" + codice + "/da-gioco";
  }
  Serial.print("# internet: mi collego a "); Serial.println(SERVER_MQTT);
  mqtt.setId("o2rigin-pianta-" + codice);
  mqtt.setKeepAliveInterval(15 * 1000L);
  mqtt.setConnectionTimeout(8 * 1000L);
  if (!mqtt.connect(SERVER_MQTT, PORTA_MQTT)) {
    Serial.print("# internet: non riesco a collegarmi (errore "); Serial.print(mqtt.connectError()); Serial.println(")");
    tentativiFalliti++;
    return false;
  }
  mqtt.onMessage(messaggioMqtt);
  mqtt.subscribe(argomentoDaGioco);
  Serial.print("# internet: pronto, codice pianta "); Serial.println(codice);
  tentativiFalliti = 0;
  return true;
}

// da chiamare in setup() dopo avviaWifi()
void avviaInternet(void (*ricevi)(String)) {
  riceviInternet = ricevi;
  codice = codicePianta();
  argomentoDaPianta = "o2rigin/" + codice + "/da-pianta";
  argomentoDaGioco = "o2rigin/" + codice + "/da-gioco";
  tTentativoMqtt = millis();
  Serial.print("# internet: codice pianta "); Serial.println(codice);   // subito, anche senza internet
  collegaMqtt();
}

// manda una riga al gioco via internet (solo se il gioco si è fatto sentire da poco).
// Lo stato di tasti e manopole (IR:...) arriva 4 volte al secondo: su internet si manda solo
// quando cambia (al massimo 10 volte al secondo) e comunque una volta al secondo.
String ultimoStato = "";
unsigned long tUltimoStato = 0;
void internetInvia(const String& riga) {
  if (!giocoInternet || !mqtt.connected()) return;
  if (riga.startsWith("IR:")) {
    unsigned long ora = millis();
    if (riga == ultimoStato && ora - tUltimoStato < 1000) return;
    if (riga != ultimoStato && ora - tUltimoStato < 100) return;
    ultimoStato = riga;
    tUltimoStato = ora;
  }
  mqtt.beginMessage(argomentoDaPianta);
  mqtt.print(riga);
  mqtt.endMessage();
}

// da chiamare a ogni giro di loop()
void internetLoop() {
  unsigned long ora = millis();
  // il gioco manda "K" ogni secondo: niente per 5 s = gioco chiuso
  if (giocoInternet && ora - giocoInternetUltimo > 5000) {
    giocoInternet = false;
    Serial.println("# internet: gioco scollegato");
  }
  if (!mqtt.connected()) {
    giocoInternet = false;
    // collegamento al server: si riprova ogni 15 s, poi sempre più di rado se internet non c'è
    // (ogni tentativo ferma il resto per qualche secondo; intanto seriale e rete locale vanno)
    unsigned long attesa = 15000UL * (tentativiFalliti < 8 ? tentativiFalliti + 1 : 8);
    if (ora - tTentativoMqtt > attesa) { tTentativoMqtt = ora; collegaMqtt(); }
    return;
  }
  mqtt.poll();
}
