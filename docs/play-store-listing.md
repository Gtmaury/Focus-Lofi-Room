# Google Play store listing

Limits: app name 30, short description 80, full description 4000 characters. Describes the app as of commit `c8b2f80`.

## English (en-US)

### App name

```text
Focus Lofi Room: Pomodoro
```

### Short description

```text
Pomodoro timer, lo-fi beats and cozy 16-bit rooms to help you focus.
```

### Full description

```text
Focus Lofi Room is a calm place to study or work: a Pomodoro timer, lo-fi music, ambient sound and a to-do list inside animated 16-bit pixel-art rooms. No account needed.

POMODORO TIMER
• Presets for 25/5, 15/3 and 50/10 minutes
• Custom focus and break lengths from 1 to 180 minutes
• A chime and a notification when a session ends

LO-FI MUSIC
• 9 lo-fi tracks (CC0) built into the app
• Plays the next track automatically, with shuffle
• Keeps playing in the background, with controls in the notification and on the lock screen

AMBIENT MIXER
• Rain, fireplace, vinyl crackle and café loops (CC0)
• Set each volume, or mute everything with one tap

SIX ANIMATED ROOMS
• Atlantean Archive
• Rainy Kyoto Alley
• Midnight Night Train
• Greenhouse Observatory
• Sunset Rooftop Café
• Snowy Alpine Hearth
Each one has its own colors and subtle motion, framed by a retro CRT look with a power-on intro.

DAILY TASKS
• Write down what you want to finish
• Check tasks off and keep the next one in view while you focus

PRIVATE AND SIMPLE
• No sign-up
• No ads and no analytics
• Your tasks and settings stay on your device
• Available in English and Spanish
```

## Español (es-ES / es-419)

### Nombre de la app

```text
Focus Lofi Room: Pomodoro
```

### Descripción breve

```text
Pomodoro, música lo-fi y salas pixel art de 16 bits para concentrarte.
```

### Descripción completa

```text
Focus Lofi Room es un rincón tranquilo para estudiar o trabajar: temporizador Pomodoro, música lo-fi, sonidos ambientales y lista de tareas dentro de salas animadas en pixel art de 16 bits. No necesitas cuenta.

TEMPORIZADOR POMODORO
• Modos de 25/5, 15/3 y 50/10 minutos
• Enfoque y descanso personalizados de 1 a 180 minutos
• Un aviso sonoro y una notificación al terminar cada sesión

MÚSICA LO-FI
• 9 pistas lo-fi (CC0) incluidas en la app
• Pasa sola a la siguiente pista y permite reproducción aleatoria
• Sigue sonando en segundo plano, con controles en la notificación y en la pantalla de bloqueo

MEZCLADOR AMBIENTAL
• Lluvia, chimenea, crujido de vinilo y café (CC0)
• Ajusta cada volumen o silencia todo con un toque

SEIS SALAS ANIMADAS
• Archivo Atlante
• Callejón de Kioto
• Tren Nocturno
• Invernadero Estelar
• Azotea al Atardecer
• Cabaña Alpina
Cada una tiene sus propios colores y un movimiento sutil, con estética retro CRT y un encendido de pantalla al abrir.

TAREAS DEL DÍA
• Anota lo que quieres terminar
• Márcalas como hechas y ten a la vista la siguiente mientras te concentras

PRIVADA Y SENCILLA
• Sin registro
• Sin anuncios ni analíticas
• Tus tareas y ajustes se quedan en tu dispositivo
• Disponible en inglés y español
```

## Store settings

| Field | Value |
| --- | --- |
| Category | Productivity |
| Tags (pick the closest offered) | Productivity, Timer, Focus, Study, Music |
| Contact email | gtmauan@gmail.com |
| Privacy policy | https://porfolio-lime-ten.vercel.app/focus-lofi-room/privacy |

## Foreground service declaration

Type: **Media playback** (`FOREGROUND_SERVICE_MEDIA_PLAYBACK`).

Description:

```text
Focus Lofi Room plays lo-fi music while the user studies or works. When the user taps Play, the app starts a media playback foreground service so the music continues with the screen off or while other apps are open, and shows a media notification with play/pause, next and previous controls. Playback only starts from a user action, and the notification is removed when the user turns the music off.
```

Impact if the task is deferred:

```text
The music would not start when the user taps Play, so the app would appear broken.
```

Impact if the task is interrupted:

```text
The music would stop in the middle of a focus session while the screen is off, interrupting the user's concentration.
```

## Data safety

| Question | Answer |
| --- | --- |
| Does the app collect or share any required user data types? | No |
| Data collected by the developer | None |
| Data shared with third parties | None |
| Account creation | None |
| Ads | None |
| Analytics or crash reporting | None |
| What the app stores | Tasks, timer, mixer, scene, language and music preferences, in local app storage on the device |
| How a user deletes it | Clear the app's storage or uninstall the app |

Android's own device backup may copy app storage to the user's Google account. The developer has no access to it, and Google does not count it as collection by the app.
