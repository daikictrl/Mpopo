# Vérification du Code ESP32 - Points Critiques

## 🔍 Ce que l'ESP32 DOIT faire

### 1. Se connecter à Wi-Fi ✅
```python
# Votre code a ça:
wlan.connect(WIFI_SSID, WIFI_PASSWORD)  # Correct!
```
**Résultat attendu:** Logs affichent `Wi-Fi OK: 192.168.x.x`

### 2. Se connecter à HiveMQ (MQTT/TLS) ✅
```python
# Port 8883 = MQTT/TLS (correct pour l'ESP32)
MQTT_PORT = 8883  # ✅ Bon port pour ESP32
```

**Résultat attendu:** Logs affichent `MQTT connecte!`

### 3. Publier les données sur le bon topic ⚠️

Vérifiez que vous publiez sur `esp32/sensors` (le topic que le dashboard écoute):

```python
def publish_readings(client, temp, ph, ph_v, ntu, ntu_v, timestamp):
    # ✅ TOPIC PRINCIPAL - C'est celui que le dashboard utilise!
    full_payload = {
        "temperature": temp,      # ← React cherche "temperature"
        "ph": ph,                 # ← React cherche "ph"
        "turbidity": ntu,         # ← React cherche "turbidity"
        "ph_voltage": ph_v,
        "ntu_voltage": ntu_v,
        "timestamp": timestamp,
        "source": "esp32"
    }
    client.publish(TOPIC_ALL, ujson.dumps(full_payload).encode(), retain=True)
    # TOPIC_ALL = "esp32/sensors" ✅
```

**Vérifiez dans votre code:**
```python
TOPIC_ALL = "esp32/sensors"  # ✅ C'est bon!
```

---

## ⚡ Différences d'envoi (ESP32 vs Dashboard)

| Composant | Port | Protocole | Topic |
|-----------|------|-----------|-------|
| **ESP32 (code fourni)** | 8883 | MQTT/TLS | esp32/sensors |
| **Dashboard React** | 8884 | WebSocket/TLS | esp32/sensors |
| **HiveMQ Server** | - | Multi-protocoles | - |

✅ **Ils utilisent les MÊMES topics**, donc les données doivent se synchroniser automatiquement!

---

## 🐛 Problèmes potentiels dans l'ESP32

### Problème 1: Capteurs ne renvoient pas de données
**Dans le code, vérifiez:**
```python
# Lecture température
temp = read_temperature(ds_sensor, ds_roms)
print(f"Temp:{temp}C")  # Si affiche "None", le capteur est déconnecté

# Lecture pH
ph, ph_v = read_ph(ph_adc)
print(f"pH:{ph}")  # Si affiche "None", ADC problème

# Lecture turbidité
ntu, ntu_v = read_turbidity(ntu_adc)
print(f"NTU:{ntu}")  # Si affiche "None", ADC problème
```

**Solution:** Calibrez les broches ADC:
```python
PIN_DS18B20 = 4      # GPIO 4 - Température (OneWire)
PIN_PH_ADC = 34      # GPIO 34 - pH (analogique)
PIN_TURBIDITY = 32   # GPIO 32 - Turbidité (analogique)
```

### Problème 2: Données en format incorrect
**Format CORRECT (ce que React attend):**
```json
{
  "temperature": 24.5,
  "ph": 7.4,
  "turbidity": 0.3
}
```

**Format INCORRECT (ne s'affichera pas):**
```json
{
  "temp": 24.5,      // ❌ React cherche "temperature"
  "water_ph": 7.4,   // ❌ React cherche "ph"
}
```

✅ **Votre code utilise le bon format!**

### Problème 3: Données = None (capteurs déconnectés)
```python
# Votre code gère ça:
if temp is None:
    client.publish(...)  # Publie None
    
# ⚠️ React affiche "--" pour None, c'est normal
# Mais cela signifie que le capteur est déconnecté!
```

---

## 📋 Checklist ESP32

- [ ] Wi-Fi connecté (logs affichent IP)
- [ ] MQTT connecté (logs affichent "MQTT connecte!")
- [ ] Abonnements ok (logs affichent les topics)
- [ ] Capteurs lisent des données (logs n'affichent pas "None")
- [ ] Format JSON correct (avec "temperature", "ph", "turbidity")
- [ ] Publie sur `esp32/sensors` (topic principal)
- [ ] Reconnexion MQTT en cas d'erreur (boucle while True)

---

## 🔧 Test rapide de l'ESP32

Pour vérifier rapidement que l'ESP32 envoie bien les données:

### Option 1: Via HiveMQ Web Client
1. Allez à: https://www.hivemq.com/demos/websocket-client/
2. Cliquez "Connect"
3. Entrez:
   - **Broker Host:** `12b3302ebe6b4823b04040ebdf348e92.s1.eu.hivemq.cloud`
   - **Broker Port:** `8884` (WebSocket)
   - **Username:** `Tony_Jali`
   - **Password:** `tony12345YY`
4. Cliquez "Connect"
5. Allez à "Subscribe"
6. Entrez le topic: `esp32/sensors`
7. Cliquez "Subscribe"
8. Les messages du ESP32 devraient apparaître!

### Option 2: Via MQTT Explorer (application desktop)
1. Téléchargez: http://mqtt-explorer.com/
2. Configurez la connexion:
   - **Protocol:** mqtt
   - **Host:** 12b3302ebe6b4823b04040ebdf348e92.s1.eu.hivemq.cloud
   - **Port:** 8883
   - **Username:** Tony_Jali
   - **Password:** tony12345YY
3. Connectez et naviguez vers `esp32 > sensors`
4. Vous devriez voir les messages JSON

---

## 📊 Flux de données complet

```
ESP32 (capteurs)
    ↓
Lit données (temp, pH, turbidité)
    ↓
Crée JSON: {"temperature": 24.5, "ph": 7.4, ...}
    ↓
Publie sur HiveMQ topic: esp32/sensors
    ↓
HiveMQ reçoit et stocke le message
    ↓
Dashboard React s'abonne à esp32/sensors (via WebSocket)
    ↓
React reçoit le JSON
    ↓
React met à jour l'état telemetry
    ↓
Composants TelemetryGauge re-rendus
    ↓
Affiche pH: 7.4, Temp: 24.5°C, NTU: 0.3
```

---

## ⚠️ Si ça ne fonctionne TOUJOURS pas

Fournissez les logs ESP32. Vous devriez voir quelque chose comme:

```
════════════════════════════════════════════════
  AQUA MONITOR — Firmware ESP32 (MicroPython)
════════════════════════════════════════════════
Recherche du SSID configure: 'Galaxy S20 FE 5GCDED'...
  -> SSID trouve: 'Galaxy S20 FE 5GCDED'  (RSSI: -45)
Wi-Fi OK: 192.168.43.xxx
Boucle principale...
IP HiveMQ: 12.34.56.78
MQTT connecte!
Temp:24.5C | pH:7.4 | NTU:0.3
HiveMQ OK
n8n: 200
```

Si vous voyez d'autres messages d'erreur, partagez-les!
