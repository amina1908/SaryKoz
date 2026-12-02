# 👁️ SaryKoz — умная забота о глазах · Smart eye care

**Сайт / Website:** https://amina1908.github.io/SaryKoz/

> ⚕️ SaryKoz дәрігер кеңесін алмастырмайды · SaryKoz не заменяет консультацию врача · SaryKoz does not replace a consultation with a doctor.

[Русский](#-русский) · [English](#-english)

---

## 🇷🇺 Русский

### О проекте

**SaryKoz** («сары көз» по-казахски — «жёлтый глаз») — школьный проект: собственное аппаратное устройство, которое сканирует глаз и помогает заметить признаки проблем — повышенный билирубин (желтизна склеры), сухость, покраснение, признаки конъюнктивита, дёргание века и другие. Этот сайт — платформа для пользователей устройства.

Сайт работает на **трёх языках** (қазақша, русский, English), полностью адаптирован для телефона и не требует сервера — он размещён на GitHub Pages.

### Возможности

| Страница | Что умеет |
|---|---|
| **Главная** (`index.html`) | Что такое SaryKoz, проблема, решение, устройство, призыв зарегистрироваться |
| **Вход и регистрация** (`register.html`) | Имя, фамилия, телефон, почта, пароль; проверка полей; редактирование профиля |
| **Анкета симптомов** (`symptoms.html`) | 32 признака с галочками, мягкие рекомендации, «красные флаги», когда идти к врачу. Без диагнозов |
| **Дневник глаз** (`diary.html`) | История сканирований (дата, показатели, фото, заметки), график изменений, результаты анкет, экспорт JSON/CSV |
| **Гимнастика** (`exercises.html`) | 8 упражнений с анимированным SVG‑персонажем, таймер, старт/пауза, подписи и озвучка (Web Speech API) |
| **Задания** (`tasks.html`) | 10 ежедневных заданий, монетки, серия дней, бонус за все задания |
| **Питомец** (`pet.html`) | Көзік растёт от яйца до взрослого; магазин: цвета, фоны, шапки, очки, аксессуары |
| **Устройство** (`device.html`) | Подключение по Web Bluetooth и Web Serial (USB), демо‑режим, формат данных |
| **Команда** (`team.html`) | Заглушки для имён и фото, дорожная карта, контакты |

### Структура

```
index.html, register.html, symptoms.html, diary.html, exercises.html,
tasks.html, pet.html, device.html, team.html
css/style.css            — дизайн (фиолетовый + жёлтый), mobile-first
lang/kk.json, ru.json, en.json — ВСЕ тексты сайта
js/i18n.js               — переводы и переключатель языка
js/storage.js            — единственный модуль работы с данными (сейчас localStorage)
js/backends/             — шаблоны Supabase и Firebase
js/config.js             — выбор базы данных, настройки Bluetooth/USB
js/device.js             — Web Bluetooth, Web Serial, демо-режим
js/scan-format.js        — формат данных устройства (протокол v1)
js/game.js               — задания, монетки, питомец, магазин
js/data/                 — списки симптомов, упражнений, команды
DEVICE_API.md            — инструкция для команды: устройство ↔ сайт ↔ база данных
```

### Как редактировать

- **Тексты** — в `lang/kk.json`, `lang/ru.json`, `lang/en.json` (ключи одинаковые во всех трёх файлах).
- **Имена и фото команды** — в `js/data/team.js` (фото положите в `img/team/`).
- **Контакты** — там же, `CONTACTS`.
- **Симптомы и упражнения** — `js/data/symptoms.js`, `js/data/exercises.js` (+ тексты в `lang/*.json`).

### Запуск на компьютере

Сайт использует ES‑модули и загружает JSON, поэтому его нужно открыть через локальный сервер (а не двойным щелчком по файлу):

```bash
python3 -m http.server 8000
```

Затем откройте http://localhost:8000

### Подключение устройства и базы данных

Всё описано в **[DEVICE_API.md](DEVICE_API.md)**: формат JSON, Bluetooth UUID, настройки USB, пример прошивки, SQL для Supabase и правила для Firebase.

### Важно

- Данные в демо‑версии хранятся только в браузере пользователя.
- Анкета и показатели устройства **не ставят диагноз**. SaryKoz не заменяет консультацию врача.

---

## 🇬🇧 English

### About

**SaryKoz** (“sary köz” means “yellow eye” in Kazakh) is a school project: our own hardware device that scans the eye and helps notice signs of problems — high bilirubin (yellow sclera), dryness, redness, signs of conjunctivitis, eyelid twitching and more. This website is the platform for the device’s users.

The site is available in **three languages** (Kazakh, Russian, English), is fully mobile-friendly and needs no server — it is hosted on GitHub Pages.

### Features

| Page | What it does |
|---|---|
| **Home** (`index.html`) | What SaryKoz is, the problem, our solution, the device, call to sign up |
| **Sign in / sign up** (`register.html`) | First name, last name, phone, email, password; field validation; profile editing |
| **Symptom checklist** (`symptoms.html`) | 32 symptoms with checkboxes, gentle tips, “red flags” for when to see a doctor. No diagnoses |
| **Eye diary** (`diary.html`) | Scan history (date, values, photo, notes), trend chart, checklist results, JSON/CSV export |
| **Eye exercises** (`exercises.html`) | 8 exercises with an animated SVG character, timer, start/pause, captions and voice (Web Speech API) |
| **Daily tasks** (`tasks.html`) | 10 daily tasks, coins, day streak, bonus for completing all |
| **Pet** (`pet.html`) | Közik grows from an egg to a grown-up; shop with colours, backgrounds, hats, glasses, accessories |
| **Device** (`device.html`) | Web Bluetooth and Web Serial (USB) connection, demo mode, data format |
| **Team** (`team.html`) | Placeholders for names and photos, roadmap, contacts |

### Editing

- **Texts** — `lang/kk.json`, `lang/ru.json`, `lang/en.json` (same keys in all three).
- **Team names & photos** — `js/data/team.js` (put photos in `img/team/`).
- **Symptoms & exercises** — `js/data/symptoms.js`, `js/data/exercises.js` (+ texts in `lang/*.json`).

### Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 (a local server is required because the site uses ES modules and loads JSON files).

### Device & database

See **[DEVICE_API.md](DEVICE_API.md)** (in Russian): JSON format, Bluetooth UUIDs, USB settings, firmware example, Supabase SQL and Firebase rules. All data access goes through `js/storage.js`; switching from localStorage to Supabase or Firebase is a one-line change in `js/config.js`.

### Tech

Plain HTML, CSS and JavaScript (ES modules). No build step, no frameworks, no server. Web Bluetooth, Web Serial, Web Speech API, Canvas, SVG.

### Disclaimer

SaryKoz does not diagnose or treat any condition. It does not replace a consultation with a doctor.
