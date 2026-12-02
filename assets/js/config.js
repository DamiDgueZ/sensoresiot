export const CONFIG = Object.freeze({
    API_BASE_URL: 'https://ultra-silver-unblessed.ngrok-free.dev',
    WS_BASE_URL: 'wss://ultra-silver-unblessed.ngrok-free.dev',
    DEFAULT_VEHICLE_ID: 1,
    REQUEST_TIMEOUT_MS: 7000,

    // Reconexión WSS con espera exponencial acotada
    WS_RECONNECT_BASE_MS: 2000,
    WS_RECONNECT_MAX_MS: 15000,
    WS_MAX_RECONNECT_ATTEMPTS: 8,

    // Sensores y temporizaciones iniciales ajustables
    STALE_SENSOR_MS: 1200,
    GESTURE_HOLD_MS: 250,
    DEADZONE_TRACKS_DEG: 10,
    DEADZONE_CABIN_DEG: 15,
    HYSTERESIS_DEG: 3,

    // Sacudida vertical (subir / bajar pala)
    SHAKE_THRESHOLD_MPS2: 5.0,
    SHAKE_MIN_WINDOW_MS: 100,
    SHAKE_MAX_WINDOW_MS: 300,
    SHAKE_LOCKOUT_MS: 800,
    SHAKE_PULSE_MS: 500,
    GRAVITY_MPS2: 9.80665,

    // Respaldo del catálogo (se reemplaza dinámicamente con GET /vehiculos/{id}/comandos)
    FALLBACK_COMMANDS: Object.freeze({
        ATRAS: 1,
        ADELANTE: 2,
        GIRO_IZQUIERDA: 3,
        GIRO_DERECHA: 4,
        ENCENDIDO: 5,
        LUZ: 7,
        SONIDO: 8,
        GARRA_ARRIBA: 9,
        GARRA_ABAJO: 10,
        DERECHA: 11,
        IZQUIERDA: 12,
        DETENER: 13
    })
});