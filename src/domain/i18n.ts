export type Locale = "en" | "es";

export const I18N = {
  en: {
    wordmark: "Focus Lofi Room",
    crt: "CRT",
    scanlines: "Scanlines",
    support: "Support",
    focus: "FOCUS",
    modeFocus: "Focus",
    modeShort: "Short",
    modeLong: "Long",
    break: "BREAK",
    done: "DONE",
    custom: "Custom",
    start: "Start",
    pause: "Pause",
    resume: "Resume",
    reset: "Reset",
    skip: "Skip",
    apply: "Apply",
    collapseTimer: "Collapse timer",
    expandTimer: "Expand timer",
    scenes: "Scenes",
    mixer: "Mixer",
    dockMixer: "Mixer",
    dockMute: "Mute",
    tasks: "Tasks",
    focusTasks: "Focus Tasks",
    ambientChannels: "AMBIENT CHANNELS",
    muteAll: "Mute All",
    loopBadge: "LOOP",
    stillBadge: "STILL",
    doneCount: "done",
    soundMixer: "Sound Mixer",
    masterMute: "Master mute",
    unmute: "Unmute",
    close: "Close",
    nowFocusing: "NOW FOCUSING",
    addTaskPlaceholder: "Add a focus task...",
    noTasks: "No tasks yet",
    add: "Add",
    edit: "Edit",
    delete: "Delete",
    clearCompleted: "Clear completed",
    supportTitle: "Support Focus Lofi",
    supportBody: "Optional tips keep the room free and offline-friendly.",
    kofi: "Ko-fi",
    bmc: "Buy Me a Coffee",
    copySol: "Copy USDT-SOL address",
    copiedSol: "Copied USDT-SOL address",
    pro: "Pro",
    lockedScene: "is a Pro scene.",
    sceneRainy: "Rainy Night Desk",
    sceneFireplace: "Cozy Fireplace Study",
    sceneCity: "Late-Night City Window",
    sceneRainLoop: "Rainy Window Loop",
    sceneRooftop: "Starlit Rooftop",
    trackLofi: "Music",
    trackRain: "Rain",
    trackFireplace: "Fireplace",
    trackVinyl: "Vinyl Crackle",
    trackCafe: "Café",
    nowPlaying: "Now playing",
    previousTrack: "Previous track",
    nextTrack: "Next track",
    shuffle: "Shuffle",
    builtInSynth: "Built-in synth",
    loadingTrack: "Loading track…",
  },
  es: {
    wordmark: "Focus Lofi Room",
    crt: "CRT",
    scanlines: "Líneas",
    support: "Apoyar",
    focus: "ENFOQUE",
    modeFocus: "Enfoque",
    modeShort: "Corto",
    modeLong: "Largo",
    break: "DESCANSO",
    done: "HECHAS",
    custom: "Personalizado",
    start: "Iniciar",
    pause: "Pausar",
    resume: "Reanudar",
    reset: "Reiniciar",
    skip: "Saltar",
    apply: "Aplicar",
    collapseTimer: "Minimizar temporizador",
    expandTimer: "Expandir temporizador",
    scenes: "Escenas",
    mixer: "Mezclador",
    dockMixer: "Mezcla",
    dockMute: "Silencio",
    tasks: "Tareas",
    focusTasks: "Tareas de enfoque",
    ambientChannels: "CANALES AMBIENTALES",
    muteAll: "Silenciar todo",
    loopBadge: "BUCLE",
    stillBadge: "FIJA",
    doneCount: "hechas",
    soundMixer: "Mezclador de sonido",
    masterMute: "Silenciar todo",
    unmute: "Activar sonido",
    close: "Cerrar",
    nowFocusing: "ENFOCADO EN",
    addTaskPlaceholder: "Añadir una tarea...",
    noTasks: "Sin tareas aún",
    add: "Añadir",
    edit: "Editar",
    delete: "Borrar",
    clearCompleted: "Borrar hechas",
    supportTitle: "Apoya a Focus Lofi",
    supportBody: "Las propinas opcionales mantienen la sala gratis y sin conexión.",
    kofi: "Ko-fi",
    bmc: "Invítame un café",
    copySol: "Copiar dirección USDT-SOL",
    copiedSol: "Dirección USDT-SOL copiada",
    pro: "Pro",
    lockedScene: "es una escena Pro.",
    sceneRainy: "Escritorio bajo la lluvia",
    sceneFireplace: "Estudio con chimenea",
    sceneCity: "Ventana nocturna a la ciudad",
    sceneRainLoop: "Ventana de lluvia en bucle",
    sceneRooftop: "Azotea estrellada",
    trackLofi: "Música",
    trackRain: "Lluvia",
    trackFireplace: "Chimenea",
    trackVinyl: "Vinilo",
    trackCafe: "Café",
    nowPlaying: "Reproduciendo",
    previousTrack: "Pista anterior",
    nextTrack: "Siguiente pista",
    shuffle: "Aleatorio",
    builtInSynth: "Sintetizador integrado",
    loadingTrack: "Cargando pista…",
  },
} as const;

export type I18nKey = keyof typeof I18N.en;

export function detectDefaultLocale(language?: string | null): Locale {
  return language?.toLowerCase().startsWith("es") ? "es" : "en";
}

export function normalizeLocale(raw: unknown, fallback: Locale = "en"): Locale {
  return raw === "es" || raw === "en" ? raw : fallback;
}

export function translate(locale: Locale, key: I18nKey): string {  return I18N[locale][key] ?? I18N.en[key];
}

export function sceneLabel(locale: Locale, sceneId: string): string {
  const map: Record<string, I18nKey> = {
    "rainy-night-desk": "sceneRainy",
    "cozy-fireplace-study": "sceneFireplace",
    "late-night-city-window": "sceneCity",
    "rainy-window-loop": "sceneRainLoop",
    "starlit-rooftop": "sceneRooftop",
  };
  const key = map[sceneId];
  return key ? translate(locale, key) : sceneId;
}

export function trackLabel(locale: Locale, trackId: string): string {
  const map: Record<string, I18nKey> = {
    lofi: "trackLofi",
    rain: "trackRain",
    fireplace: "trackFireplace",
    vinyl: "trackVinyl",
    cafe: "trackCafe",
  };
  const key = map[trackId];
  return key ? translate(locale, key) : trackId;
}

export function dictionaryKeys(): I18nKey[] {
  return Object.keys(I18N.en) as I18nKey[];
}
