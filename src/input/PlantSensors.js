// controlli del BIONOMAD (Arduino UNO R4 WiFi), su una di tre strade:
//   - internet (tablet, anche iPad): Arduino e gioco si collegano allo stesso server MQTT pubblico
//     (cifrato) e si scambiano le righe sull'argomento o2rigin/<codice>/... Il codice (6 cifre)
//     scorre sulla matrice di LED all'avvio; si scrive una volta in "COLLEGA LA PIANTA"
//     (o con ?pianta=482913 nell'indirizzo della pagina) e resta salvato: poi si ricollega da solo.
//   - Wi-Fi locale (solo Android/PC: iPad lo blocca): scrivendo l'indirizzo dell'Arduino
//     (es. 192.168.1.23) invece del codice, WebSocket diretto verso ws://<indirizzo>:81.
//   - cavo USB (PC): Web Serial, 9600 baud.
// Le righe scambiate sono le stesse sulle due strade.
// Dall'Arduino:
//   SINISTRA / DESTRA / STOP          foglie capacitive (movimento)
//   START                             pulsante di avvio (una riga a ogni pressione)
//   LU:1,TK:50,IR:0,AR:0              interruttore luce, manopola temperatura (0-100),
//                                     pulsante irrigazione, pulsante arieggiamento
// Verso l'Arduino:
//   E1 / E0  emergenza (LED rosso lampeggiante + buzzer)   G  lampeggio verde (task riuscita)
//   N        notifica (bip breve)                           O:0-100  livello di ossigeno (LED RGB)

const BAUD = 9600;
const WS_PORT = 81;
const HOST_KEY = "bionomad.pianta.host";
// server MQTT pubblico: deve essere lo stesso di SERVER_MQTT nello sketch (internet.h)
const MQTT_URL = "wss://broker.hivemq.com:8884/mqtt";
const MQTT_LIB = "https://cdn.jsdelivr.net/npm/mqtt@5.18.0/dist/mqtt.esm.js";
// codice della pianta della mostra, uguale a CODICE_PIANTA nello sketch (internet.h):
// aprendo il sito il gioco si collega da solo a questa pianta, senza scrivere niente
const PLANT_CODE = "730418";

export const VIAL_COLORS = {
  1: { name: "VERDE", color: 0x5c9a6b },
  2: { name: "BLU", color: 0x3b6fb0 },
  3: { name: "ROSSA", color: 0xb4553f }
};

const state = {
  connected: false,
  light: 0.6, // 0..1
  temperature: 22, // °C
  slots: [0, 0],
  irrigation: false,
  touchLeft: false,
  touchRight: false,
  serialDirection: 0,
  // nuovi controlli
  lightKnob: 0, // 0..1 manopola della luce
  knob: 0.5, // 0..1 manopola della temperatura
  irrigate: false,
  vent: false,
  // pressioni contate (anche se rapidissime, tra un fotogramma e l'altro)
  irrCount: 0,
  airCount: 0,
  startPresses: 0,
  pausePresses: 0
};

let port = null;
let writer = null;
// collegamento Wi-Fi
let socket = null;
// collegamento via internet (MQTT): { client, topic } quando la pianta risponde
let mqttLink = null;
let socketHost = null;
let socketRetry = null;
let lastFromArduino = 0;
let watchdog = null;
let lastArduinoCommand = null;
// respiro basso: il buzzer suona sotto questa percentuale
export const LOW_O2 = 30; // come la barra del RESPIRO, che diventa rossa sotto il 30%
let lowSent = null;
let heartbeat = null;
let opening = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(state.connected));
let lowAt = 0;
// sensori che l'Arduino ha davvero mandato almeno una volta (L, T, P, W, TOUCH):
// solo quelli comandano il gioco, tutti gli altri restano simulati da tastiera / pulsanti
const reported = new Set();
const reportedOnce = {};

function parseLine(line) {
  const command = line.trim().toUpperCase();
  if (command === "SINISTRA" || command === "DESTRA" || command === "STOP") {
    reported.add("TOUCH");
    if (command !== lastArduinoCommand) {
      console.log("Da Arduino:", command);
      lastArduinoCommand = command;
    }
    if (command === "STOP") {
      state.serialDirection = 0;
      state.touchLeft = false;
      state.touchRight = false;
    } else if (command === "SINISTRA") {
      state.serialDirection = -1;
      state.touchLeft = true;
      state.touchRight = false;
    } else if (command === "DESTRA") {
      state.serialDirection = 1;
      state.touchLeft = false;
      state.touchRight = true;
    }
    return;
  }

  if (command === "START") {
    reported.add("START");
    state.startPresses += 1;
    return;
  }
  // tasto START tenuto premuto: pausa
  if (command === "PAUSA") {
    reported.add("START");
    state.pausePresses += 1;
    return;
  }
  // le righe con '#' sono messaggi dell'arduino (es. UID di una fiala NFC non registrata)
  if (line.trim().startsWith("#")) {
    console.info("[pianta]", line.trim());
    return;
  }

  for (const part of line.trim().split(",")) {
    const [key, raw] = part.split(":");
    const value = Number(raw);
    if (Number.isNaN(value)) continue;
    if (key === "L") {
      reported.add("L");
      state.light = Math.max(0, Math.min(1, value / 1023));
    }
    if (key === "T") {
      reported.add("T");
      state.temperature = value;
    }
    if (key === "P1") {
      reported.add("P");
      state.slots[0] = value;
    }
    if (key === "P2") {
      reported.add("P");
      state.slots[1] = value;
    }
    if (key === "W") {
      reported.add("W");
      state.irrigation = value === 1;
    }
    // manopola della luce (potenziometro 0..100); "LU" 0/1 resta per il vecchio interruttore
    if (key === "LK") {
      reported.add("LK");
      // media mobile: il potenziometro trema un po', così il valore resta fermo
      const v = Math.max(0, Math.min(1, value / 100));
      state.lightKnob = reportedOnce.LK ? state.lightKnob + (v - state.lightKnob) * 0.5 : v;
      reportedOnce.LK = true;
    }
    if (key === "LU") {
      reported.add("LK");
      state.lightKnob = value === 1 ? 0.75 : 0;
    }
    if (key === "TK") {
      reported.add("TK");
      const v = Math.max(0, Math.min(1, value / 100));
      state.knob = reportedOnce.TK ? state.knob + (v - state.knob) * 0.5 : v;
      reportedOnce.TK = true;
    }
    if (key === "IR") {
      reported.add("IR");
      if (value === 1 && !state.irrigate) state.irrCount++;
      state.irrigate = value === 1;
    }
    if (key === "AR") {
      reported.add("AR");
      if (value === 1 && !state.vent) state.airCount++;
      state.vent = value === 1;
    }
    if (key === "TL") {
      reported.add("TOUCH");
      state.touchLeft = value === 1;
    }
    if (key === "TR") {
      reported.add("TOUCH");
      state.touchRight = value === 1;
    }
  }
}

// Arduino ricollegato al cavo mentre il gioco è aperto: si riconnette da solo
if (typeof navigator !== "undefined" && navigator.serial) {
  navigator.serial.addEventListener("connect", () => setTimeout(() => PlantSensors.autoConnect(), 600));
}

// uscendo dal gioco (pagina chiusa o ricaricata) il buzzer si spegne subito
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (writer) writer.write("X\n").catch(() => {});
    if (socket?.readyState === WebSocket.OPEN) socket.send("X\n");
    if (mqttLink) mqttLink.client.publish(mqttLink.topic, "X\n");
  });
}

async function readLoop() {
  const decoder = new TextDecoderStream();
  port.readable.pipeTo(decoder.writable).catch(() => {});
  const reader = decoder.readable.getReader();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      lines.forEach(parseLine);
    }
  } catch (error) {
    console.warn("Pianta scollegata", error);
  }
  try {
    await port?.close();
  } catch {
    // già chiusa
  }
  port = null;
  writer = null;
  dropped();
}

// pianta collegata (cavo o Wi-Fi): si riparte in silenzio, poi un "ci sono" ogni secondo.
// Se l'Arduino non lo riceve per 3 s (gioco chiuso, pagina ricaricata) spegne da solo il buzzer.
function connected() {
  state.connected = true;
  opening = false;
  notify();
  PlantSensors.send("X");
  clearInterval(heartbeat);
  heartbeat = setInterval(() => PlantSensors.send("K"), 1000);
}

// pianta scollegata: i controlli tornano simulati
function dropped() {
  const was = state.connected;
  state.connected = false;
  clearInterval(heartbeat);
  reported.clear();
  state.serialDirection = 0;
  state.touchLeft = false;
  state.touchRight = false;
  if (was) notify();
}

// "192.168.1.23", "192.168.1.23:81" o "ws://192.168.1.23:81" -> "ws://192.168.1.23:81"
function socketUrl(host) {
  let h = String(host).trim().replace(/^wss?:\/\//i, "").replace(/\/.*$/, "");
  if (!/:\d+$/.test(h)) h += `:${WS_PORT}`;
  return `ws://${h}`;
}

function savedHost() {
  try {
    // un vecchio indirizzo IP salvato non vale più: su iPad non funziona, si usa il codice
    const saved = localStorage.getItem(HOST_KEY);
    return saved && isCode(saved) ? saved : PLANT_CODE;
  } catch {
    return PLANT_CODE;
  }
}

function saveHost(host) {
  try {
    localStorage.setItem(HOST_KEY, host);
  } catch {
    // memoria del browser non disponibile: vale solo per questa visita
  }
}

// l'indirizzo può arrivare anche dalla pagina: .../?pianta=192.168.1.23
if (typeof location !== "undefined") {
  const fromUrl = new URLSearchParams(location.search).get("pianta");
  if (fromUrl) saveHost(fromUrl.trim());
}

// apre il WebSocket verso l'Arduino; si risolve quando è aperto, fallisce entro 5 s
function openSocket(host) {
  return new Promise((resolve, reject) => {
    let ws;
    try {
      ws = new WebSocket(socketUrl(host));
    } catch (error) {
      reject(new Error(`Indirizzo non valido: ${host}`));
      return;
    }
    let open = false;
    const timeout = setTimeout(() => ws.close(), 5000);
    let buffer = "";
    ws.onopen = () => {
      clearTimeout(timeout);
      open = true;
      socket?.close();
      socket = ws;
      socketHost = host;
      lastFromArduino = performance.now();
      connected();
      // l'Arduino manda lo stato ogni 250 ms: niente per 3 s = Arduino spento o Wi-Fi perso
      clearInterval(watchdog);
      watchdog = setInterval(() => {
        if (performance.now() - lastFromArduino > 3000) ws.close();
      }, 1000);
      resolve(true);
    };
    ws.onmessage = (event) => {
      lastFromArduino = performance.now();
      buffer += `${event.data}\n`;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      lines.forEach(parseLine);
    };
    ws.onclose = () => {
      clearTimeout(timeout);
      if (!open) {
        reject(new Error(`Pianta non trovata a ${host}: controlla che tablet e Arduino siano nella stessa rete Wi-Fi`));
        return;
      }
      if (socket !== ws) return;
      console.warn("Pianta scollegata (Wi-Fi)");
      socket = null;
      clearInterval(watchdog);
      dropped();
      retrySocket();
    };
  });
}

// 6 cifre = codice della pianta (via internet); altrimenti è l'indirizzo dell'Arduino (rete locale)
function isCode(host) {
  return /^\d{4,8}$/.test(String(host).trim());
}
const openRemote = (host) => (isCode(host) ? openMqtt(String(host).trim()) : openSocket(host));

// via internet: ci si collega al server MQTT, si saluta la pianta e si aspetta che risponda (entro 8 s)
async function openMqtt(code) {
  let mqtt;
  try {
    const mod = await import(/* @vite-ignore */ MQTT_LIB);
    mqtt = mod.default ?? mod;
  } catch {
    throw new Error("Senza internet non riesco a collegarmi alla pianta");
  }
  const fromPlant = `o2rigin/${code}/da-pianta`;
  const toPlant = `o2rigin/${code}/da-gioco`;
  return new Promise((resolve, reject) => {
    const client = mqtt.connect(MQTT_URL, {
      clientId: `o2rigin-gioco-${code}-${Math.random().toString(16).slice(2, 8)}`,
      clean: true,
      keepalive: 20,
      connectTimeout: 8000,
      reconnectPeriod: 0
    });
    let alive = false;
    let hello = null;
    let buffer = "";
    const giveUp = (message) => {
      clearInterval(hello);
      clearTimeout(timeout);
      client.end(true);
      reject(new Error(message));
    };
    const timeout = setTimeout(() => giveUp(`Pianta ${code} non trovata: controlla il codice e che l'Arduino sia acceso e su internet`), 10000);
    client.on("connect", () => {
      client.subscribe(fromPlant);
      // la pianta risponde solo a chi le scrive: "ci sono" ogni secondo finché non risponde
      client.publish(toPlant, "K\n");
      hello = setInterval(() => client.publish(toPlant, "K\n"), 1000);
    });
    client.on("message", (_topic, payload) => {
      lastFromArduino = performance.now();
      if (!alive) {
        alive = true;
        clearInterval(hello);
        clearTimeout(timeout);
        if (mqttLink) mqttLink.client.end(true);
        mqttLink = { client, topic: toPlant };
        socketHost = code;
        connected();
        // la pianta manda lo stato almeno una volta al secondo: niente per 4 s = scollegata
        clearInterval(watchdog);
        watchdog = setInterval(() => {
          if (performance.now() - lastFromArduino > 4000) client.end(true);
        }, 1000);
        resolve(true);
      }
      buffer += `${payload.toString()}\n`;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      lines.forEach(parseLine);
    });
    client.on("error", () => {
      if (!alive) giveUp("Server della pianta non raggiungibile: il tablet è collegato a internet?");
    });
    client.on("close", () => {
      if (!alive) return;
      alive = false;
      if (mqttLink?.client !== client) return;
      console.warn("Pianta scollegata (internet)");
      mqttLink = null;
      clearInterval(watchdog);
      dropped();
      retrySocket();
    });
  });
}

// Wi-Fi: finché la pianta non risponde si riprova ogni 3 s con l'ultimo indirizzo usato
function retrySocket() {
  clearTimeout(socketRetry);
  const host = savedHost();
  if (!host) return;
  socketRetry = setTimeout(async () => {
    if (state.connected || opening) return;
    try {
      await openRemote(host);
    } catch {
      retrySocket();
    }
  }, 3000);
}

// luci dei tasti già mandate (per non ripeterle a ogni fotogramma)
let lampsSent = null;
let lampsAt = 0;

export const PlantSensors = {
  state,

  // luci dei tasti arcade: "S" avvio, "I" irrigazione, "A" aria (es. "SI"); "" = tutte spente.
  // Da chiamare a ogni fotogramma: manda solo i cambi, e li ripete ogni secondo per sicurezza
  lamps(which) {
    if (!state.connected) {
      lampsSent = null;
      return;
    }
    const now = performance.now();
    if (which === lampsSent && now - lampsAt < 1000) return;
    this.send(`T:${which}`);
    lampsSent = which;
    lampsAt = now;
  },

  get supported() {
    return typeof navigator !== "undefined" && "serial" in navigator;
  },

  // va chiamato da un gesto dell'utente (tasto o click)
  // PC con Chrome/Edge: cavo USB. Tablet (niente Web Serial): Wi-Fi, chiede l'indirizzo dell'Arduino.
  async connect() {
    if (!this.supported) {
      const host = window.prompt("Codice della pianta (le 6 cifre che scorrono sulla matrice dell'Arduino all'avvio)", isCode(this.wifiHost ?? "") ? this.wifiHost : "");
      if (host === null) throw new Error("Collegamento annullato");
      return this.connectWifi(host);
    }
    return this.open(await navigator.serial.requestPort());
  },

  // ricollegamento automatico: le porte già autorizzate in passato si riaprono senza chiedere nulla
  // (pagina ricaricata, gioco riaperto, Arduino ricollegato al cavo)
  async autoConnect() {
    if (state.connected || opening) return false;
    if (!this.supported) return this.autoConnectWifi();
    const ports = await navigator.serial.getPorts().catch(() => []);
    for (const p of ports) {
      try {
        await this.open(p);
        return true;
      } catch {
        // porta occupata o non più presente: si prova la successiva
      }
    }
    // nessun cavo: si prova il Wi-Fi con l'ultimo indirizzo usato (e si continua a riprovare)
    return this.autoConnectWifi();
  },

  async autoConnectWifi() {
    const host = savedHost();
    if (!host || state.connected || opening) return false;
    try {
      await openRemote(host);
      return true;
    } catch {
      retrySocket();
      return false;
    }
  },

  // avvisa chi è interessato quando la pianta si collega o si scollega (es. la voce del menu)
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  async open(p) {
    opening = true;
    port = p;
    try {
      await port.open({ baudRate: BAUD });
    } catch (error) {
      port = null;
      opening = false;
      const detail = error?.message ? ` (${error.message})` : "";
      throw new Error(`Impossibile aprire la porta seriale. Chiudi il Monitor seriale o altri programmi che la stanno usando${detail}`);
    }
    const encoder = new TextEncoderStream();
    encoder.readable.pipeTo(port.writable).catch(() => {});
    writer = encoder.writable.getWriter();
    // se era collegata anche in Wi-Fi, vince il cavo
    if (socket) {
      const ws = socket;
      socket = null;
      clearInterval(watchdog);
      ws.close();
    }
    if (mqttLink) {
      const { client } = mqttLink;
      mqttLink = null;
      clearInterval(watchdog);
      client.end(true);
    }
    connected();
    readLoop();
  },

  // collegamento Wi-Fi: "192.168.1.23" (la porta 81 si aggiunge da sola). L'indirizzo resta salvato.
  async connectWifi(host) {
    const h = String(host ?? "").trim();
    if (!h) throw new Error("Scrivi il codice che scorre sulla matrice dell'Arduino");
    clearTimeout(socketRetry);
    opening = true;
    try {
      await openRemote(h);
      saveHost(h);
    } finally {
      opening = false;
    }
    return true;
  },

  // indirizzo Wi-Fi salvato (null se non è mai stato scritto)
  get wifiHost() {
    return socketHost ?? savedHost();
  },

  send(command) {
    if (writer) writer.write(`${command}\n`).catch(() => {});
    else if (socket?.readyState === WebSocket.OPEN) socket.send(`${command}\n`);
    else if (mqttLink) mqttLink.client.publish(mqttLink.topic, `${command}\n`);
  },

  // respiro (0..100) da chiamare a ogni fotogramma: manda B1 quando scende sotto LOW_O2,
  // B0 quando risale, e ripete B1 ogni 2 s finché resta basso (così non si perde mai)
  oxygen(o) {
    const low = o > 0 && o < LOW_O2;
    const now = performance.now();
    if (low !== lowSent || (low && now - lowAt > 2000)) {
      this.send(low ? "B1" : "B0");
      lowSent = low;
      lowAt = now;
    }
  },

  // fine scena: spegne il bip del respiro basso
  oxygenOff() {
    this.send("B0");
    lowSent = null;
  },

  // true se quel sensore va simulato (pianta scollegata o sensore che l'Arduino non manda)
  // chiavi: "TOUCH" foglie, "LU" interruttore luce, "TK" manopola, "IR" irrigazione, "AR" aria, "START"
  simulated(key) {
    return !(state.connected && reported.has(key));
  },

  // pressioni del pulsante di avvio arrivate dall'ultima lettura
  takeStart() {
    const n = state.startPresses;
    state.startPresses = 0;
    return n > 0;
  },

  // START tenuto premuto (pausa) arrivato dall'ultima lettura
  takePause() {
    const n = state.pausePresses;
    state.pausePresses = 0;
    return n > 0;
  },

  get direction() {
    return state.serialDirection;
  },

  // simulazione da tastiera: C copri, I torcia, H scalda, F raffredda
  simulate(keys, delta, baseTemperature = 22) {
    const seconds = delta / 1000;
    if (this.simulated("L")) {
      const targetLight = keys.C.isDown ? 0.04 : keys.I.isDown ? 0.95 : this.ambientLight;
      state.light += (targetLight - state.light) * Math.min(1, seconds * 8);
    }
    if (this.simulated("T")) {
      const targetTemp = keys.H.isDown ? baseTemperature + 12 : keys.F.isDown ? baseTemperature - 10 : baseTemperature;
      const rate = keys.H.isDown || keys.F.isDown ? 2.2 : 1.2;
      state.temperature += Math.sign(targetTemp - state.temperature) * Math.min(Math.abs(targetTemp - state.temperature), rate * seconds);
    }
    if (this.simulated("TOUCH")) {
      state.touchLeft = keys.Q.isDown;
      state.touchRight = keys.E.isDown;
    }
  },

  // fiale simulate: 1/2/3 inseriscono una fiala colorata, 0 toglie l'ultima
  insertVial(color, required = null) {
    if (!this.simulated("P")) return;
    let free = state.slots.indexOf(0);
    if (free === -1 && required) {
      const remaining = [...required];
      const keep = state.slots.map((value) => {
        const k = remaining.indexOf(value);
        if (k === -1) return false;
        remaining.splice(k, 1);
        return true;
      });
      free = keep.indexOf(false);
    }
    if (free !== -1) state.slots[free] = color;
  },

  removeVial() {
    if (!this.simulated("P")) return;
    const last = state.slots[1] ? 1 : state.slots[0] ? 0 : -1;
    if (last !== -1) state.slots[last] = 0;
  },

  ambientLight: 0.6,

  resetSimulation(baseTemperature = 22, { ambientLight = 0.6 } = {}) {
    this.ambientLight = ambientLight;
    if (this.simulated("L")) state.light = ambientLight;
    if (this.simulated("T")) state.temperature = baseTemperature;
    if (this.simulated("P")) state.slots = [0, 0];
  }
};