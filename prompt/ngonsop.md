# Aqua Monitor — Système Intelligent d'Analyse et de Traitement de l'Eau de Piscine

**SPARTE ROBOTICS** · Stage de fin d'études · Version 1.0 · Mai 2025

---

## Table des matières

1. [Présentation du projet](#1-présentation-du-projet)
2. [Contexte et problématique](#2-contexte-et-problématique)
3. [Objectifs](#3-objectifs)
4. [Architecture du système](#4-architecture-du-système)
5. [Composants matériels](#5-composants-matériels)
6. [Installation et configuration](#6-installation-et-configuration)
7. [Exigences fonctionnelles](#7-exigences-fonctionnelles)
8. [Exigences techniques](#8-exigences-techniques)
9. [Sécurité](#9-sécurité)
10. [Budget prévisionnel](#10-budget-prévisionnel)
11. [Planning de réalisation](#11-planning-de-réalisation)
12. [Livrables](#12-livrables)
13. [Critères d'acceptation](#13-critères-dacceptation)
14. [Glossaire](#14-glossaire)

---

## 1. Présentation du projet

| Champ | Valeur |
|---|---|
| Intitulé | Système Intelligent d'Analyse et de Traitement de l'Eau de Piscine |
| Entreprise | SPARTE ROBOTICS |
| Cadre | Stage de fin d'études |
| Durée estimée | 6 à 8 semaines |
| Type | Système embarqué IoT — Électronique et Programmation |
| Version | 1.0 |

Ce projet vise à automatiser la surveillance des paramètres physico-chimiques de l'eau de piscine et à déclencher les actions correctives appropriées, réduisant l'intervention humaine et garantissant une eau de qualité optimale en permanence.

---

## 2. Contexte et problématique

### 2.1 Contexte

L'entretien d'une piscine est une tâche technique et récurrente impliquant la surveillance régulière de plusieurs paramètres physico-chimiques. Actuellement, cette surveillance est réalisée manuellement, exposant le processus à des risques d'erreurs humaines, de retards et d'inefficacité dans l'utilisation des produits chimiques.

### 2.2 Problématique

> Comment concevoir un système embarqué capable de mesurer automatiquement les paramètres physico-chimiques de l'eau d'une piscine, d'analyser ces données en temps réel et de déclencher les traitements chimiques adaptés, tout en garantissant la sécurité des usagers et des équipements ?

### 2.3 Enjeux

| Enjeu | Description |
|---|---|
| Sanitaire | Garantir une eau saine conformément aux normes OMS |
| Économique | Réduire le gaspillage de produits chimiques par un dosage précis |
| Technologique | Intégrer l'IoT et l'automatisation dans la gestion de piscine |
| Environnemental | Limiter la pollution chimique grâce à un dosage maîtrisé |

---

## 3. Objectifs

### 3.1 Objectif général

Concevoir et réaliser un prototype fonctionnel d'un système embarqué intelligent permettant :
- L'analyse automatique et continue des paramètres de l'eau
- Le déclenchement automatique des traitements chimiques appropriés
- La transmission des données vers une interface utilisateur web

### 3.2 Objectifs spécifiques

- Mesurer en temps réel le pH, la turbidité, la température, la conductivité/TDS et le niveau d'eau
- Comparer les valeurs mesurées aux seuils normatifs OMS
- Déclencher automatiquement les pompes doseuses selon les résultats d'analyse
- Afficher les données en temps réel sur un écran LCD embarqué
- Transmettre les données via Wi-Fi avec le protocole MQTT
- Enregistrer l'historique des mesures pour un suivi longitudinal
- Émettre des alertes en cas d'anomalie ou de dépassement de seuil critique

---

## 4. Architecture du système

```
Capteurs ESP32
  │
  ├── DS18B20 (GPIO4)     → Température
  ├── pH analogique (GPIO34) → pH
  ├── Turbidité (GPIO32)  → NTU
  └── TDS / Conductivité  → ppm
          │
          ▼
      ESP32 DevKit V1
          │
          ├── LCD 20x4 I2C ─────────── Affichage local
          ├── Buzzer + LED ─────────── Alertes locales
          ├── Relais 4 canaux ──────── Commande pompes doseuses
          │
          └── Wi-Fi MQTT
                │
                ├── HiveMQ Cloud ──── Broker MQTT
                │       │
                │       ├── React Dashboard ── Interface web temps réel
                │       └── n8n Workflow ───── Agent IA + Alertes + Historique
                │
                └── n8n Webhook ───── Traitement IA (AquaBot)
```

### 4.1 Machine à états du firmware

| État | Description |
|---|---|
| `INIT` | Initialisation des périphériques et connexion Wi-Fi |
| `MESURE` | Acquisition des données capteurs toutes les 30 secondes |
| `ANALYSE` | Comparaison des valeurs aux seuils de référence |
| `TRAITEMENT` | Activation des pompes doseuses ou de la filtration |
| `ALERTE` | Gestion des anomalies critiques (buzzer, LED, MQTT) |
| `COMMUNICATION` | Publication des données JSON sur le broker MQTT |
| `VEILLE` | Mise en veille légère entre cycles de mesure |

### 4.2 Format des données MQTT

```json
{
  "temperature": 27.5,
  "ph": 7.4,
  "turbidity": 0.3,
  "tds": 850,
  "niveau_eau": "OK",
  "timestamp": 1716000000,
  "source": "esp32"
}
```

---

## 5. Composants matériels

| N° | Composant | Référence | Rôle | Qté |
|---|---|---|---|---|
| 1 | Microcontrôleur | ESP32 DevKit V1 | Cerveau du système | 1 |
| 2 | Capteur pH | Gravity Analog pH V2 | Mesure pH | 1 |
| 3 | Capteur température | DS18B20 Waterproof | Mesure température | 1 |
| 4 | Capteur turbidité | SEN0189 DFRobot | Clarté de l'eau | 1 |
| 5 | Alimentation | Adaptateur 5V / 3A | Alimentation système | 1 |

### Brochage ESP32

| Capteur | GPIO |
|---|---|
| DS18B20 (température) | GPIO 4 |
| pH analogique | GPIO 34 |
| Turbidité | GPIO 32 |
| Buzzer | GPIO 25 |
| LED alerte | GPIO 33 |

---

## 6. Installation et configuration

### 6.2 Configuration HiveMQ

```
Host     : 12b3302ebe6b4823b04040ebdf348e92.s1.eu.hivemq.cloud
Port     : 8883 (TLS)
WS Port  : 8884 (WebSocket TLS)
Username : Tony_Jali
```

Topics MQTT :

```
esp32/temperature   → {"temperature": 27.31, "unit": "C"}
esp32/ph            → {"ph": 7.45, "voltage": 1.65}
esp32/turbidity     → {"turbidity": 0.45, "voltage": 2.8}
esp32/sensors       → payload complet
```

### 6.3 ESP32 — MicroPython

```bash
# Flasher MicroPython sur l'ESP32
esptool.py --port COM3 erase_flash
esptool.py --port COM3 write_flash -z 0x1000 micropython.bin

# Uploader le code avec Thonny ou ampy
ampy --port COM3 put main.py
```

Modifier dans `main.py` :
```python
SSID     = "VotreSSID"
PASSWORD = "VotreMotDePasse"
```

### 6.4 Application React

```bash
# Installer les dépendances
npm install

# Lancer en développement
npm run dev

# Build de production
npm run build
```

Ouvrir dans le navigateur : `http://localhost:5173`

## 7. Exigences fonctionnelles

### 7.1 Paramètres surveillés

| ID | Paramètre | Zone idéale | Capteur |
|---|---|---|---|
| F01 | pH | 7.2 – 7.6 | Gravity Analog pH Sensor V2 |
| F02 | Température | 24°C – 28°C | DS18B20 Waterproof |
| F03 | Turbidité | < 0.5 NTU | SEN0189 DFRobot |
| F04 | TDS / Conductivité | < 1500 ppm | Gravity Analog TDS Sensor |
| F05 | Niveau d'eau | Seuil min/max | Capteur à flotteur |

### 7.2 Logique de décision automatique

| Condition | Action |
|---|---|
| pH < 7.2 | Activer pompe pH+ |
| pH > 7.6 | Activer pompe pH- |
| Turbidité > 0.5 NTU | Activer filtration + floculant |
| TDS > 1500 ppm | Alerte renouvellement d'eau |
| Niveau eau < seuil min | Couper toutes les pompes + alerte immédiate |

### 7.3 Dosages produits (par m³)

| Produit | Dose standard | Condition |
|---|---|---|
| Chlore granulé | 10 g/m³/semaine | Systématique |
| pH+ (carbonate Na) | 15 g/m³ pour +0.1 pH | Si pH < 7.2 |
| pH- (bisulfate Na) | 15 g/m³ pour -0.1 pH | Si pH > 7.6 |
| Floculant | 0.5 L/100m³ | Si turbidité > 0.5 NTU |
| Algicide | 0.5 L/100m³/semaine | Préventif |

---

## 8. Exigences techniques

### 8.1 Performance

| Paramètre | Valeur cible |
|---|---|
| Fréquence lecture capteurs | Toutes les 5 secondes |
| Temps de réponse anomalie → actionneur | < 5 secondes |
| Précision pH | ± 0.1 unité |
| Précision température | ± 0.5°C |
| Précision turbidité | ± 0.3 NTU |
| Publication MQTT | Toutes les 5 secondes |

### 8.2 Fiabilité

- Fonctionnement continu 24h/24, 7j/7
- Watchdog Timer : redémarrage automatique si blocage > 8 secondes
- Moyenne glissante sur 10 lectures pour filtrer le bruit électronique
- Reconnexion automatique MQTT en cas de perte de connexion

### 8.3 Calibration capteurs

```python
# pH — à ajuster avec solution tampon pH 7
PH_VOLT_AT_7 = 1.65   # V quand pH = 7
PH_SLOPE     = -0.18  # V par unité de pH

# Turbidité
NTU_VOLT_CLEAR  = 3.0  # V eau très claire (0 NTU)
NTU_VOLT_TURBID = 0.5  # V eau très trouble (100 NTU)
```

### 8.4 Stack technologique

| Couche | Technologie |
|---|---|
| Firmware | MicroPython (ESP32) |
| Protocole IoT | MQTT over TLS (port 8883) |
| Broker | HiveMQ Cloud |
| Frontend | React + Vite |
| Bibliothèque MQTT web | mqtt.js |
| Workflow IA | n8n Cloud |
| Agent IA | Google Gemini 2.0 Flash |
| Stockage | Baserow |

---

## 9. Sécurité

### 9.1 Sécurité électrique

- Isolation galvanique entre partie commande (3.3V/5V) et partie puissance par optocoupleurs
- Résistances de protection 10 kΩ sur chaque entrée ADC
- Condensateurs de découplage 100 nF sur les lignes d'alimentation
- Disjoncteur différentiel 30 mA obligatoire sur l'alimentation secteur

### 9.2 Sécurité fonctionnelle

- Durée maximale de fonctionnement des pompes : 60 secondes par cycle
- Arrêt automatique de toutes les pompes si niveau d'eau insuffisant
- Vérification de plage pour chaque mesure avant toute action corrective
- Communication MQTT chiffrée TLS

### 9.3 Normes de référence

- NF EN 60529 — Degrés de protection des enveloppes (indice IP)
- Normes OMS eau de baignade : pH 7.2–7.6, chlore 0.5–3 mg/L, turbidité < 0.5 NTU
- Directive Basse Tension 2014/35/UE

---

## 10. Budget prévisionnel

| Composant | Prix min (FCFA) | Prix max (FCFA) |
|---|---|---|
| ESP32 DevKit V1 | 3 000 | 5 000 |
| Capteur pH analogique | 8 000 | 15 000 |
| Capteur TDS / Conductivité | 5 000 | 10 000 |
| Capteur de turbidité | 4 000 | 8 000 |
| DS18B20 (température) | 1 500 | 3 000 |
| ADS1115 (ADC externe) | 2 000 | 4 000 |
| Module relais 4 canaux | 2 000 | 4 000 |
| Pompes péristaltiques (x3) | 12 000 | 20 000 |
| Écran LCD 20x4 I2C | 2 500 | 5 000 |
| Boîtier étanche IP67 | 5 000 | 10 000 |
| Composants passifs et câblage | 2 000 | 5 000 |
| **TOTAL ESTIMÉ** | **47 000** | **89 000** |

---

## 11. Planning de réalisation

| Phase | Activité | Contenu | Durée |
|---|---|---|---|
| 1 | Étude et conception | Schémas électroniques, choix composants | 1–2 semaines |
| 2 | Montage et câblage | Assemblage breadboard puis carte définitive | 1 semaine |
| 3 | Développement logiciel | Firmware ESP32, machine à états, logique décision | 2 semaines |
| 4 | Tests et calibration | Calibration capteurs, tests unitaires | 1 semaine |
| 5 | Interface et IoT | Dashboard React, MQTT, n8n, alertes | 1 semaine |
| 6 | Documentation | Rapport de stage, documentation technique | 1 semaine |

---

## 12. Livrables

- Prototype fonctionnel du système embarqué (câblé et programmé)
- Code source complet et commenté (`main.py` MicroPython + Application React)
- Schéma électronique (Fritzing ou KiCad)
- Documentation technique complète (ce README)
- Rapport de stage avec analyse des résultats
- Présentation orale avec démonstration du prototype

---

## 13. Critères d'acceptation

### 13.1 Fonctionnels

- Le système mesure le pH avec une précision de ± 0.1 unité
- La décision d'activation de pompe se déclenche en moins de 5 secondes après détection
- L'affichage se met à jour sans interruption pendant 2 heures de test
- La connexion Wi-Fi s'établit automatiquement au démarrage
- Les données sont publiées sur MQTT sans perte pendant 1 heure de test continu

### 13.2 Sécurité

- Aucune pompe ne fonctionne lorsque le niveau d'eau est insuffisant
- Le Watchdog provoque un redémarrage automatique en cas de blocage logiciel
- Le boîtier résiste à une projection d'eau directe (IP65 minimum)

---

## 14. Glossaire

| Terme | Définition |
|---|---|
| ADC | Analog to Digital Converter — Convertisseur analogique-numérique |
| ESP32 | Microcontrôleur 32 bits dual-core avec Wi-Fi et Bluetooth intégrés |
| FSM | Finite State Machine — Machine à états finis |
| IoT | Internet of Things — Internet des Objets |
| IP65/IP67 | Indice de Protection contre la poussière et l'eau (norme EN 60529) |
| MQTT | Message Queuing Telemetry Transport — Protocole de communication IoT léger |
| NTU | Nephelometric Turbidity Unit — Unité de mesure de la turbidité |
| pH | Potentiel Hydrogène — Mesure de l'acidité ou l'alcalinité d'une solution |
| TDS | Total Dissolved Solids — Total des solides dissous (ppm) |
| Watchdog | Mécanisme de sécurité provoquant un redémarrage automatique si blocage |
| HiveMQ | Broker MQTT cloud utilisé pour la communication entre ESP32 et React |
| n8n | Plateforme d'automatisation de workflow (agent IA AquaBot) |
| AquaBot | Agent IA expert en traitement de l'eau de piscine (Gemini 2.0 Flash) |

---

*SPARTE ROBOTICS — Version 1.0 — Mai 2025*
