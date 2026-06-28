# Guide de Débogage - Connexion MQTT HiveMQ → Dashboard

## 🎯 Objectif
Connecter automatiquement le ESP32 (qui envoie les données à HiveMQ) avec le tableau de bord React pour afficher les capteurs en temps réel.

---

## ✅ Ce qui a été fait

### 1. Configuration du `.env` (CORRIGÉ)
Les variables MQTT ont été ajoutées au fichier `.env`:
```env
VITE_MQTT_HOST="12b3302ebe6b4823b04040ebdf348e92.s1.eu.hivemq.cloud"
VITE_MQTT_PORT="8884"
VITE_MQTT_USER="Tony_Jali"
VITE_MQTT_PASSWORD="tony12345YY"
VITE_MQTT_CLIENT_ID="mpopo_pool_dashboard"
```

### 2. Configuration réseau
- **Port 8884** = WebSocket TLS (pour React dans le navigateur)
- **Port 8883** = MQTT/TLS (pour ESP32)
- Deux protocoles différents, même serveur HiveMQ

### 3. Topics MQTT abonnés
Le tableau de bord écoute ces topics:
- `esp32/sensors` ← **Topic principal (tous les paramètres)**
- `esp32/temperature` ← Température seule
- `esp32/ph` ← pH seul
- `esp32/turbidity` ← Turbidité seule

---

## 🔍 Comment vérifier que tout fonctionne

### Étape 1: Ouvrez le tableau de bord
1. Allez à **http://localhost:5174**
2. Attendez la page pour charger complètement

### Étape 2: Vérifiez l'état MQTT (dans la console JavaScript)
1. Ouvrez les **Outils Développeur** (F12 ou Ctrl+Shift+I)
2. Allez à l'onglet **Console**
3. Tapez cette commande:
```javascript
// Vérifiez si MQTT est configuré
console.log({
  mqttHost: import.meta.env.VITE_MQTT_HOST,
  mqttPort: import.meta.env.VITE_MQTT_PORT,
  mqttUser: import.meta.env.VITE_MQTT_USER,
  mqttConfigured: !!(import.meta.env.VITE_MQTT_HOST && import.meta.env.VITE_MQTT_PORT)
});
```

**Résultat attendu:**
```javascript
{
  mqttHost: "12b3302ebe6b4823b04040ebdf348e92.s1.eu.hivemq.cloud",
  mqttPort: "8884",
  mqttUser: "Tony_Jali",
  mqttConfigured: true
}
```

### Étape 3: Vérifiez l'état de connexion en temps réel
1. Regardez en **bas à gauche** de l'interface
2. Vous devriez voir un indicateur de status:
   - 🟢 **MQTT connecté** = La connexion WebSocket est établie
   - 🔴 **MQTT non connecté** = Erreur de connexion
   - ⚪ **MQTT non configuré** = Variables d'environnement manquantes

### Étape 4: Validation de la configuration du bassin
**IMPORTANT:** Avant d'afficher les données:
1. Le tableau de bord affichera: "*Capteurs — en attente de configuration*"
2. Cliquez sur le bouton **Validez les paramètres du bassin**
3. Entrez les dimensions de votre piscine (longueur, largeur, profondeur)
4. Cliquez sur **Valider**

Après validation, les données MQTT devraient s'afficher en temps réel.

---

## 📊 Où voir les données

### Dashboard Principal
- **4 cartes de télémétrie:**
  - Potentiel Hydrogène (pH)
  - Température de l'Eau (°C)
  - Turbidité (NTU)
  - Niveau d'Eau

### Graphiques (optionnel)
1. Cliquez sur le bouton **📈 Afficher les graphiques**
2. Vous verrez l'historique des mesures

### Logs système
- En bas de l'écran, un panneau affiche les événements:
  ```
  [INFO] Connexion MQTT établie
  [INFO] Abonnement topics MQTT OK
  [INFO] Configuration piscine validée
  ```

---

## 🐛 Dépannage

### Problème 1: "MQTT non configuré"
**Cause:** Les variables d'environnement ne sont pas chargées
```bash
# Solution:
# 1. Tuez le serveur (Ctrl+C)
# 2. Vérifiez le .env contient les variables VITE_MQTT_*
# 3. Redémarrez: npm run dev
```

### Problème 2: "MQTT non connecté" (connexion échoue)
**Cause possible 1:** Mauvais port ou host
```javascript
// Debug dans la console:
console.log(import.meta.env.VITE_MQTT_HOST); // Vérifiez l'URL
console.log(import.meta.env.VITE_MQTT_PORT); // Doit être "8884" pour WebSocket
```

**Cause possible 2:** Credentials invalides
- Vérifiez que les identifiants HiveMQ sont corrects
- Vérifiez que l'utilisateur "Tony_Jali" a les permissions

**Cause possible 3:** Pare-feu ou réseau
- Le port 8884 (WebSocket TLS) doit être accessible
- Testez la connexion avec cURL:
```bash
# Depuis le terminal, testez:
# Vous pouvez utiliser le test HiveMQ en ligne:
# https://www.hivemq.com/demos/websocket-client/
```

### Problème 3: Données n'arrivent pas du ESP32
**À vérifier sur l'ESP32:**
1. Le code ESP32 envoie bien sur le topic "esp32/sensors"
2. L'ESP32 est connecté à Wi-Fi (regardez les logs)
3. L'ESP32 est connecté à HiveMQ (regardez les logs)

**Pour tester:**
- Utilisez le client HiveMQ Web:
  - Allez à: https://www.hivemq.com/demos/websocket-client/
  - Connectez-vous avec les mêmes credentials
  - Abonnez-vous au topic `esp32/+` pour voir tous les messages

### Problème 4: Les données ne s'affichent pas sur le dashboard
**À vérifier:**
1. ✅ Avez-vous validé la configuration du bassin?
2. ✅ MQTT est-il connecté? (regardez l'indicateur)
3. ✅ Le ESP32 envoie-t-il des données? (vérifiez avec HiveMQ Web Client)
4. ✅ Le navigateur a-t-il rechargé après le `npm run dev`?

---

## 📡 Structure des données

### Format ESP32 → HiveMQ
```json
{
  "temperature": 24.5,
  "ph": 7.4,
  "turbidity": 0.3,
  "ph_voltage": 1.65,
  "ntu_voltage": 2.8,
  "timestamp": 1640000000,
  "source": "esp32"
}
```

### Mapping dans React
- `temperature` → Affiché en °C
- `ph` → Affiché en pH (0-14)
- `turbidity` → Affiché en NTU
- `timestamp` → Stocké pour l'historique

---

## 🚀 Commandes utiles

```bash
# Redémarrer le serveur
npm run dev

# Vérifier les dépendances MQTT
npm list mqtt

# Voir les logs (si vous avez un terminal avec Node)
node -e "console.log(process.env)"
```

---

## 📝 Checklist avant de conclure

- [ ] Variables `VITE_MQTT_*` dans `.env`
- [ ] Serveur Vite redémarré (`npm run dev`)
- [ ] Tableau de bord accessible sur http://localhost:5174
- [ ] Configuration du bassin validée
- [ ] Indicateur "MQTT connecté" visible
- [ ] ESP32 envoie des données à HiveMQ
- [ ] Données s'affichent sur les 4 cartes

---

**Besoin d'aide?** Fournissez une capture d'écran ou les logs de la console (F12).
