# Electrónica Sensorial para IoT (`sensoresiot`)

Aplicación web móvil independiente, modular y responsiva desarrollada con **HTML5, CSS3, Bootstrap 5 y JavaScript ES6+** que interpreta inclinaciones, rotaciones y sacudidas del teléfono inteligente (`DeviceOrientationEvent` y `DeviceMotionEvent`) para controlar virtualmente una excavadora IoT mediante **REST (HTTPS)** y **WebSockets (`WSS`)** sobre **AWS**.

> **Alcance y seguridad operativa:** Esta aplicación se valida sin conectar el vehículo físico y sin modificar las aplicaciones previas (`CONTROL` ni visión por computadora), el backend FastAPI ni la base de datos MySQL en RDS. La validación concluye en la recepción verificable de eventos en el cliente WSS.

---

## Arquitectura y Flujo de Datos

```text
Teléfono (Giroscopio + Acelerómetro en HTTPS)
   │
   ▼
sensor-manager.js (Permisos requestPermission, normalización de pantalla, tiempo monotónico, gravedad/eje vertical)
   │
   ├──► orientation-engine.js (Función pura: calibración neutral, Δα circular -180°..180°, Δβ, Δγ, zona muerta, histéresis)
   └──► shake-engine.js       (Función pura: sacudida vertical + frenado contrario 100–300 ms, bloqueo 800 ms, pulso 500 ms)
   │
   ▼
command-controller.js (Máquina de estados: DESARMADO, LOCAL, ARMADO, ENVIANDO, ERROR · habilitación mantenida · STOP prioritario)
   │
   ├──► api-client.js ──► REST HTTPS (GET /vehiculos/{id}/comandos · POST /vehiculos/{id}/mover) ──► AWS EC2 (FastAPI) ──► RDS MySQL
   ├──► ws-client.js  ──► WSS (wss://.../ws/vehiculos/{id}) ──► Navegador y cliente externo (Postman)
   └──► ui.js         ──► Interfaz visual (teléfono 3D, brújula relativa, plano neutral, telemetría y consola con hora)
```

---

## Estructura del Proyecto

```text
sensoresiot/
├── index.html
├── README.md
└── assets/
    ├── favicon.ico
    ├── css/
    │   └── styles.css
    └── js/
        ├── app.js
        ├── api-client.js
        ├── command-controller.js
        ├── config.js
        ├── orientation-engine.js
        ├── sensor-manager.js
        ├── shake-engine.js
        ├── ui.js
        └── ws-client.js
```

### Descripción de Módulos (`assets/js/`)
* **`config.js`**: Centraliza URLs base (`HTTPS` / `WSS`), vehículo por defecto (`1`), tiempos de espera, zonas muertas, umbrales de sacudida y códigos de respaldo.
* **`api-client.js`**: Cliente REST modular con `fetch` y `async/await`, `timeout` con `AbortController`, validación JSON/HTTP, consulta de catálogo (`GET /vehiculos/{id}/comandos`) y envío exclusivo por `POST /vehiculos/{id}/mover` (nunca por `GET`).
* **`ws-client.js`**: Cliente WebSocket seguro (`WSS`) con reconexión exponencial acotada y filtrado por `id_vehiculo`, diferenciando la recepción del evento remoto de la ejecución física.
* **`sensor-manager.js`**: Gestiona permisos explícitos (`DeviceOrientationEvent.requestPermission` y `DeviceMotionEvent.requestPermission`), detección de contexto seguro HTTPS, normalización de ángulo de pantalla, marcas de tiempo monotónicas (`performance.now()`), estimación de gravedad cuando `event.acceleration` es `null` y proyección al eje vertical del mundo.
* **`orientation-engine.js`**: Motor puro (sin DOM ni red) que calcula diferencias relativas respecto a la calibración neutral, normalización circular de `alpha` en `[-180°, 180°)` para evitar saltos en `359°/0°`, zona muerta e histéresis.
* **`shake-engine.js`**: Motor puro que detecta sacudidas verticales (`SHAKE_UP` / `SHAKE_DOWN`) validando la primera fase de impulso y absorbiendo el frenado contrario dentro de una ventana de `100–300 ms` para evitar disparos dobles.
* **`command-controller.js`**: Arbitraje determinista con estados `DESARMADO`, `LOCAL`, `ARMADO`, `ENVIANDO` y `ERROR`. Exige habilitación mantenida y posición neutral antes de armar, permite un único movimiento activo a la vez, prioriza `DETENER` e invalida respuestas tardías tras desarmar.
* **`ui.js`**: Actualiza el modelo visual del teléfono, brújula relativa, indicador neutral, lecturas en vivo y consola con hora empleando `textContent` para prevenir inyección de contenido remoto.
* **`app.js`**: Orquestador principal que enlaza la interfaz, el catálogo dinámico por vehículo, los controles táctiles, el simulador local de escritorio y los eventos de ciclo de vida (`visibilitychange`).

---

## Tabla de Gestos, Códigos y Umbrales Iniciales

Los identificadores numéricos se resuelven dinámicamente desde `GET /vehiculos/{id}/comandos` y cuentan con respaldo compatible con el catálogo del vehículo:

| Gesto / Acción | Eje / Sensor | Umbral / Ventana | Código de Catálogo | ID Respaldo | Acción en Excavadora |
| :--- | :--- | :--- | :--- | :---: | :--- |
| Inclinar hacia adelante | `Beta` relativo (`Δβ < 0`) | Zona muerta `10°` · Estabilidad `250 ms` | `ADELANTE` | `2` | Avanzar |
| Inclinar hacia atrás | `Beta` relativo (`Δβ > 0`) | Zona muerta `10°` · Estabilidad `250 ms` | `ATRAS` | `1` | Retroceder |
| Inclinar a la izquierda | `Gamma` relativo (`Δγ < 0`) | Zona muerta `10°` · Estabilidad `250 ms` | `GIRO_IZQUIERDA` | `3` | Girar orugas a la izquierda |
| Inclinar a la derecha | `Gamma` relativo (`Δγ > 0`) | Zona muerta `10°` · Estabilidad `250 ms` | `GIRO_DERECHA` | `4` | Girar orugas a la derecha |
| Rotar horizontal izq. | `Alpha` relativo (`Δα < 0`) | Zona muerta `15°` · Estabilidad `250 ms` | `IZQUIERDA` | `12` | Girar cabina a la izquierda |
| Rotar horizontal der. | `Alpha` relativo (`Δα > 0`) | Zona muerta `15°` · Estabilidad `250 ms` | `DERECHA` | `11` | Girar cabina a la derecha |
| Sacudir hacia arriba | Aceleración vertical (`+Z_w`) | `≥ 5.0 m/s²` · Ventana `100–300 ms` · Bloqueo `800 ms` · Pulso `500 ms` | `GARRA_ARRIBA` | `9` | Subir la pala |
| Sacudir hacia abajo | Aceleración vertical (`-Z_w`) | `≥ 5.0 m/s²` · Ventana `100–300 ms` · Bloqueo `800 ms` · Pulso `500 ms` | `GARRA_ABAJO` | `10` | Bajar la pala |
| Neutral / Conflicto / Soltar | Todos / Seguridad | Prioridad inmediata (`0 ms`) | `DETENER` | `13` | Detener movimiento |
| Botones táctiles | Interfaz móvil | Acción discreta en estado `ARMADO` | `LUZ` / `SONIDO` / Pala | `7`, `8`, `9`, `10` | Mecanismos auxiliares |

---

## Instalación, Uso y Publicación en GitHub Pages

1. **Pruebas locales de interfaz (escritorio):**
   * Abre la carpeta del proyecto en VS Code y ejecuta **Live Server** sobre `index.html`.
   * Utiliza el panel **Simulador Local (Solo Escritorio / Pruebas)** para validar cálculos de ángulos, cruces `359°/0°` y sacudidas sin salir del modo local.
2. **Despliegue HTTPS para sensores reales (GitHub Pages):**
   * Sube el repositorio a GitHub verificando que no existan tokens, contraseñas ni claves privadas.
   * En GitHub ve a **Settings → Pages**, selecciona **Deploy from a branch**, rama `main` y carpeta `/ (root)`, y guarda.
   * Abre la URL pública `https://<usuario>.github.io/<repositorio>/` desde el navegador del teléfono.
3. **Flujo operativo en teléfono:**
   * Pulsa **Activar sensores** y acepta los permisos del navegador.
   * Coloca el teléfono en una postura cómoda y pulsa **Calibrar**.
   * Verifica la respuesta en **Modo Local: ON**.
   * Para pruebas remotas, conecta un cliente WSS independiente (por ejemplo Postman) a `wss://ultra-silver-unblessed.ngrok-free.dev/ws/vehiculos/1`, desactiva **Modo Local**, mantén presionado **Mantener para mover (ARMAR)** desde posición neutral y ejecuta cada gesto verificando la aceptación HTTP y el evento recibido en WSS.

---

## Compatibilidad de Sensores (Android / iOS)

* **Contexto seguro obligatorio:** `DeviceOrientationEvent` y `DeviceMotionEvent` requieren **HTTPS** (como GitHub Pages) o `localhost`.
* **iOS (Safari / WebKit):** Requiere invocar `DeviceOrientationEvent.requestPermission()` y `DeviceMotionEvent.requestPermission()` directamente desde un evento de usuario (`click` en el botón **Activar sensores**).
* **Android (Chrome / Edge):** Expone los eventos directamente bajo HTTPS; si `event.acceleration` devuelve `null` en dispositivos sin giroscopio calibrado por hardware, `SensorManager` emplea el estimador de gravedad validado sobre `accelerationIncludingGravity`.
* **Escritorio:** Al no contar con IMU física, la aplicación permanece segura en `DESARMADO` / `LOCAL` y ofrece controles de simulación exclusivamente locales.

---

## Plan de Verificación (Pruebas Unitarias y Funcionales)

* **Muestras sintéticas (motores puros):**
  * Posición neutral y ruido menor a la zona muerta (`< 10°` orugas, `< 15°` cabina) → resultado `NEUTRAL` / `DETENER`.
  * Cruce circular de `alpha` (`359° → 2°` y `2° → 358°`) → diferencia continua (`+3°` y `-4°`) sin saltos de `360°`.
  * Sacudida vertical seguida de frenado opuesto en `160 ms` → un único pulso (`GARRA_ARRIBA` o `GARRA_ABAJO`) con bloqueo de `800 ms`.
  * Valores `null`, `NaN` o muestras caducadas (`> 1200 ms`) → transición inmediata a `DETENER` y desarme.
* **Pruebas funcionales y de fallos:**
  * **Prueba A (Local):** Verificación de las 6 lecturas (`α, β, γ, ax, ay, az`), proyección vertical y calibración neutral en teléfono físico.
  * **Prueba B (REST + WSS externo):** Ejecución de avance, retroceso, giros de orugas, giros de cabina, subir/bajar pala y botones táctiles verificando código, vehículo y hora en Postman WSS.
  * **Prueba C (Seguridad de movimiento):** Cruce `359°/0°`, cambio de dirección con parada intermedia, liberación del botón de habilitación y regreso a neutral verificando `DETENER` sin ráfagas HTTP.
  * **Prueba D (Fallos de red/WSS):** Desconexión de WSS o error HTTP → desarme automático, bloqueo de reenvíos y exigencia de rearme manual en neutral.
  * **Prueba E (Permisos y móvil):** Denegación de permisos o apertura sin sensores → mensajes claros sin bloqueo ni simulación de éxito.

---

## Checklist de Seguridad

- [x] Comunicación cifrada mediante **HTTPS** (GitHub Pages y API REST) y **WSS** (eventos en tiempo real).
- [x] Origen de GitHub Pages contemplado en la política CORS del backend sin usar CORS como mecanismo de autenticación.
- [x] Cero credenciales, claves de AWS, contraseñas de RDS ni tokens privilegiados en el código fuente.
- [x] Sin acceso directo a MySQL desde el navegador y sin transmisión de lecturas crudas de sensores por red (únicamente comandos discretos).
- [x] Renderizado seguro de mensajes remotos mediante `textContent` (sin `innerHTML` con datos externos).
- [x] Estado de RDS reportado explícitamente como `Sin verificar` al no existir un endpoint de diagnóstico dedicado.
- [x] Inicio seguro en `DESARMADO` y `Modo Local`, con detención automática ante pérdida de foco, sensores o red.

---

## Guía de Integración Futura con `CONTROL`

Para integrar este módulo sensorial dentro de la aplicación principal `CONTROL` sin duplicar contratos ni lógica:

1. **Reutilización de motores puros:** Importar `sensor-manager.js`, `orientation-engine.js`, `shake-engine.js` y `command-controller.js` directamente, ya que no dependen del DOM ni de rutas específicas.
2. **Adaptador de transporte (`onSendCommand`):** Inyectar en `CommandController` el cliente REST ya existente en `CONTROL` como callback `onSendCommand(commandKey, meta)`, reutilizando su sesión, vehículo activo y manejo de catálogo.
3. **Selector exclusivo de fuente de control:** Incorporar un selector explícito (`Botones / Joystick`, `Visión por Computadora`, `Sensores Móviles`) que ejecute `DETENER` y desarme la fuente anterior cada vez que se cambie el modo activo.
4. **Temporización en hardware:** Mantener el *watchdog* de seguridad y la duración exacta de pulsos de actuadores en el firmware del microcontrolador cuando se habilite el vehículo físico.

---

## Créditos

Desarrollado por **Damaris Domínguez Zapata** · Ingeniería en Sistemas Computacionales · TecNM Campus Pachuca · 2026.