# SaryKoz — инструкция для команды: устройство ↔ сайт ↔ база данных

Этот документ объясняет:

1. как устройство SaryKoz должно передавать результаты на сайт (Bluetooth / USB);
2. какой формат данных (JSON) оно должно отправлять;
3. как перейти с хранения в браузере (localStorage) на настоящую базу данных (Supabase или Firebase);
4. как устройство может отправлять данные напрямую в облако (через Wi‑Fi).

> Короткая версия: устройство отправляет **по одной JSON‑строке на сообщение**, строка заканчивается `\n`.
> Сайт проверяет сообщение (`js/scan-format.js`), сохраняет через `js/storage.js` — и результат сразу появляется в «Дневнике глаз».

---

## 0. Как устроен сайт (архитектура)

```
 ┌────────────┐  BLE / USB   ┌──────────────┐  normalizeScan()  ┌───────────────┐
 │ Устройство │ ───────────▶ │ js/device.js │ ────────────────▶ │ js/storage.js │
 │  SaryKoz   │  JSON-строки │ (транспорт)  │ js/scan-format.js │  (данные)     │
 └────────────┘              └──────────────┘                   └───────┬───────┘
                                                                        │ BACKEND в js/config.js
                                                   ┌────────────────────┼────────────────────┐
                                                   ▼                    ▼                    ▼
                                             localStorage          Supabase             Firebase
                                             (сейчас)         js/backends/supabase.js  js/backends/firebase.js
```

| Файл | За что отвечает |
|---|---|
| `js/config.js` | Выбор базы данных (`BACKEND`), ключи, UUID Bluetooth, скорость USB |
| `js/device.js` | Подключение по Web Bluetooth, Web Serial (USB) и демо‑режим, приём строк |
| `js/scan-format.js` | Формат протокола: проверка и нормализация JSON, пороги показателей, демо‑данные |
| `js/storage.js` | **Единственный** модуль, который читает и пишет данные пользователя |
| `js/backends/*.js` | Реализации того же API для Supabase и Firebase |

Все страницы общаются только со `storage` — поэтому смена базы данных не требует переписывать сайт.

---

## 1. Как устройство подключается к сайту

### Вариант A — Bluetooth Low Energy (рекомендуется)

Сайт использует **Web Bluetooth** (Chrome / Edge на Android, Windows, macOS, ChromeOS; на iPhone Web Bluetooth не поддерживается — там можно использовать приложение Bluefy).

Устройство должно:

- рекламироваться (advertise) с именем, начинающимся на **`SaryKoz`** (например `SaryKoz-0001`);
- предоставлять сервис в стиле **Nordic UART Service (NUS)**:

| Что | UUID | Направление |
|---|---|---|
| Service | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` | — |
| TX characteristic (notify) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` | устройство → сайт |
| RX characteristic (write) | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` | сайт → устройство |

UUID можно поменять в `js/config.js` → `ble`.

Длинные сообщения (например, с фото) устройство отправляет **частями** через notify — сайт склеивает поток и разбирает его по символу `\n`. Поэтому каждое сообщение обязательно заканчивается `\n`.

> Для ESP32 удобно взять пример «BLE UART» из Arduino IDE (библиотека `BLEDevice`) — он уже использует эти UUID.

### Вариант B — USB (Web Serial)

Сайт использует **Web Serial** (Chrome / Edge на компьютере).

- Скорость: **115200 бод**, 8N1 (меняется в `js/config.js` → `serial.baudRate`).
- Устройство пишет JSON‑строки в Serial: `Serial.println(json)`.
- Отладочные сообщения, которые не являются JSON, сайт просто покажет в журнале и проигнорирует.

### Вариант C — Демо‑режим

Кнопка «Запустить демо» создаёт виртуальное устройство `SK-DEMO-001`, которое генерирует правдоподобные результаты. Используйте его для презентаций и тестирования сайта.

Также на странице «Подключить устройство» в разделе «Журнал обмена данными» можно вставить JSON вручную — это удобно, чтобы проверить формат, который выдаёт ваша прошивка.

---

## 2. Формат данных (протокол v1)

Все сообщения — объекты JSON в кодировке UTF‑8, **одно сообщение = одна строка**, в конце `\n`.

### 2.1. Сообщения от устройства к сайту

#### `hello` — устройство представляется (сразу после подключения)

```json
{"type":"hello","protocol":1,"deviceId":"SK-0001","firmware":"0.3.1","battery":87}
```

#### `scan` — результат сканирования (главное сообщение)

```json
{
  "type": "scan",
  "protocol": 1,
  "id": "scan-000123",
  "deviceId": "SK-0001",
  "firmware": "0.3.1",
  "timestamp": "2026-12-02T10:15:00Z",
  "eye": "left",
  "metrics": {
    "scleraYellowness": 18,
    "redness": 22,
    "moisture": 64,
    "blinkRate": 15,
    "lidTwitch": 3
  },
  "image": "data:image/jpeg;base64,/9j/4AAQSk..."
}
```

| Поле | Обязательно | Тип / диапазон | Описание |
|---|---|---|---|
| `type` | да | `"scan"` | Тип сообщения |
| `protocol` | желательно | `1` | Версия протокола |
| `id` | нет | строка | ID измерения на устройстве — сайт вернёт его в `ack` |
| `deviceId` | **да** | строка ≤ 64 | Уникальный ID устройства, например `SK-0001` |
| `firmware` | нет | строка | Версия прошивки |
| `timestamp` | нет | ISO 8601 (UTC) | Время сканирования. Если на устройстве нет часов — не отправляйте, сайт поставит текущее время |
| `eye` | нет | `left` \| `right` \| `both` | Какой глаз (по умолчанию `both`) |
| `metrics` | **да** | объект | Минимум один показатель из списка ниже |
| `metrics.scleraYellowness` | нет | 0–100 | Желтизна склеры (чем выше — тем желтее) |
| `metrics.redness` | нет | 0–100 | Покраснение / выраженность сосудов |
| `metrics.moisture` | нет | 0–100 | Влажность поверхности глаза (чем выше — тем лучше) |
| `metrics.blinkRate` | нет | 0–60 | Морганий в минуту |
| `metrics.lidTwitch` | нет | 0–100 | Интенсивность дёргания века |
| `image` | нет | data URL (JPEG/PNG/WebP), до ~300 КБ | Фото глаза |

Значения вне диапазона сайт обрезает до границ. Неизвестные поля игнорируются — так можно добавлять новые показатели, не ломая сайт (не забудьте добавить их в `METRICS` в `js/scan-format.js` и перевод в `lang/*.json` → `metrics`).

Пороговые значения «в норме / наблюдать / обратить внимание» находятся в `js/scan-format.js` → `METRICS[...].ranges`. **Сейчас это заглушки** — их нужно откалибровать по результатам испытаний прототипа.

#### `status` — состояние (по желанию, например раз в минуту)

```json
{"type":"status","deviceId":"SK-0001","battery":64}
```

#### `error` — ошибка на устройстве

```json
{"type":"error","deviceId":"SK-0001","message":"camera_not_ready"}
```

### 2.2. Сообщения от сайта к устройству

| Сообщение | Когда |
|---|---|
| `{"type":"hello","site":"sarykoz-web","protocol":1}` | Сразу после подключения |
| `{"type":"scan_request","eye":"left"}` | Пользователь нажал «Сканировать» |
| `{"type":"ack","id":"scan-000123"}` | Результат сохранён — устройство может удалить его из памяти |

Устройство может и само начинать сканирование (по кнопке на корпусе) — сайт примет любое сообщение `scan` в любой момент.

### 2.3. Пример прошивки (Arduino / ESP32, USB)

```cpp
#include <ArduinoJson.h>

void sendScan(int yellow, int red, int moisture, int blinks) {
  StaticJsonDocument<256> doc;
  doc["type"] = "scan";
  doc["protocol"] = 1;
  doc["deviceId"] = "SK-0001";
  doc["firmware"] = "0.3.1";
  doc["eye"] = "left";
  JsonObject m = doc.createNestedObject("metrics");
  m["scleraYellowness"] = yellow;
  m["redness"] = red;
  m["moisture"] = moisture;
  m["blinkRate"] = blinks;
  serializeJson(doc, Serial);
  Serial.print('\n');            // конец сообщения
}

void loop() {
  if (Serial.available()) {
    String line = Serial.readStringUntil('\n');
    if (line.indexOf("scan_request") >= 0) {
      // ... сделать снимок, посчитать показатели ...
      sendScan(18, 22, 64, 15);
    }
  }
}
```

Для BLE отправляйте ту же строку в TX‑характеристику (notify) кусками по 20–180 байт (в зависимости от MTU).

---

## 3. Подключение настоящей базы данных

Сейчас данные хранятся **только в браузере пользователя** (`localStorage`). Это удобно для демо и GitHub Pages, но данные не видны с другого телефона. Чтобы перейти на облако, нужно:

1. Создать проект в Supabase **или** Firebase (оба бесплатны для небольших проектов).
2. Заполнить ключи в `js/config.js` и поменять `BACKEND`.
3. Всё. Остальной сайт менять не нужно.

> Публичные ключи (`anonKey` Supabase, `apiKey` Firebase) можно хранить в коде сайта — безопасность обеспечивают правила доступа (RLS / Security Rules) ниже. **Никогда** не кладите в сайт `service_role`‑ключ Supabase или серверные ключи.

### 3.1. Supabase

1. Зарегистрируйтесь на <https://supabase.com>, создайте проект.
2. Откройте **SQL Editor** и выполните:

```sql
-- профили
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  first_name text, last_name text, phone text,
  created_at timestamptz default now()
);

-- результаты сканирования
create table public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  device_id text not null, firmware text, source text default 'device',
  taken_at timestamptz not null default now(),
  eye text default 'both',
  metrics jsonb not null,
  image text, note text default '',
  created_at timestamptz default now()
);

-- анкеты
create table public.surveys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  symptoms text[] not null default '{}', level text, reasons text[], duration text, eyes text, note text,
  created_at timestamptz default now()
);

-- монетки, задания, питомец
create table public.game_state (
  user_id uuid primary key references auth.users on delete cascade,
  state jsonb not null, updated_at timestamptz default now()
);

-- устройства пользователя
create table public.devices (
  user_id uuid not null references auth.users on delete cascade,
  device_id text not null, firmware text, kind text, last_seen_at timestamptz,
  primary key (user_id, device_id)
);

-- Row Level Security: каждый видит только свои данные
alter table public.profiles   enable row level security;
alter table public.scans      enable row level security;
alter table public.surveys    enable row level security;
alter table public.game_state enable row level security;
alter table public.devices    enable row level security;

create policy "own profile" on public.profiles   for all using (auth.uid() = id)      with check (auth.uid() = id);
create policy "own scans"   on public.scans      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own surveys" on public.surveys    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own game"    on public.game_state for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own devices" on public.devices    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- автоматически создаём профиль при регистрации
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, first_name, last_name, phone)
  values (new.id, new.raw_user_meta_data->>'firstName', new.raw_user_meta_data->>'lastName', new.raw_user_meta_data->>'phone');
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

3. **Authentication → URL Configuration**: добавьте адрес сайта на GitHub Pages в *Site URL* и *Redirect URLs*.
4. (Для теста) **Authentication → Providers → Email**: можно временно отключить «Confirm email», чтобы вход работал сразу после регистрации.
5. **Project Settings → API**: скопируйте *Project URL* и *anon public key* в `js/config.js`:

```js
export const config = {
  BACKEND: 'supabase',
  supabase: { url: 'https://xxxx.supabase.co', anonKey: 'eyJhbGciOi...' },
  // ...
};
```

### 3.2. Firebase

1. Создайте проект на <https://console.firebase.google.com>, добавьте **Web‑приложение**.
2. **Authentication → Sign‑in method**: включите *Email/Password*. В *Settings → Authorized domains* добавьте домен GitHub Pages (`<username>.github.io`).
3. **Firestore Database**: создайте базу и вставьте правила:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
      match /{sub=**} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
}
```

4. Скопируйте конфиг Web‑приложения в `js/config.js` и поставьте `BACKEND: 'firebase'`.

### 3.3. Перенос старых данных

На странице «Дневник глаз» есть кнопка «Скачать JSON». Пользователь может сохранить свои локальные данные до переключения; при необходимости их можно загрузить в новую базу скриптом (через `storage.addScan` для каждой записи).

### 3.4. Добавить свой backend

Можно подключить любую другую базу: создайте файл `js/backends/mydb.js` с классом, реализующим те же методы, что `LocalBackend` в `js/storage.js` (`init, currentUser, register, login, logout, updateProfile, addScan, listScans, updateScan, deleteScan, addSurvey, listSurveys, getGame, saveGame, listDevices, saveDevice`), и добавьте его в `createBackend()`.

---

## 4. Прямая отправка в облако (устройство с Wi‑Fi)

Если у устройства есть Wi‑Fi (например, ESP32), после перехода на Supabase оно может отправлять результаты **без сайта**:

1. Пользователь один раз «привязывает» устройство: на странице «Подключить устройство» сайт получает `deviceId` (сообщение `hello`) и сохраняет его в таблицу `devices`.
2. Создайте в Supabase **Edge Function** `ingest-scan`, которая принимает JSON из раздела 2.1, проверяет секретный ключ устройства (хранится в таблице устройств), находит владельца по `deviceId` и записывает строку в `scans` (с `service_role`‑ключом, который хранится **только** на сервере Supabase).
3. Устройство делает `POST https://<project>.supabase.co/functions/v1/ingest-scan` с заголовком `x-device-key: <секрет устройства>` и телом — тем же JSON `scan`.

Так результаты будут попадать в личный кабинет автоматически, даже если сайт закрыт.

---

## 5. Чек‑лист перед конкурсом

- [ ] Прошивка отправляет `hello` и `scan` в формате из раздела 2, каждая строка заканчивается `\n`.
- [ ] Проверено через «Журнал обмена данными» → «Обработать JSON».
- [ ] Пороги в `js/scan-format.js` откалиброваны по тестам.
- [ ] Сайт открыт по HTTPS (GitHub Pages) — Web Bluetooth и Web Serial работают только по HTTPS.
- [ ] Демо‑режим работает на телефоне жюри (на случай, если устройство не подключится).
- [ ] На всех страницах с советами виден дисклеймер «SaryKoz не заменяет консультацию врача».
