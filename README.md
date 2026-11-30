# VAim

Entrenador de puntería 3D para VALORANT que corre en el navegador. Estilo Aim Lab, con la sensibilidad, el FOV y el movimiento de cámara de VALORANT.

No necesita instalación, cuenta ni conexión a internet. Todas las dependencias (Three.js, Font Awesome, fuentes) están incluidas en el repositorio.

## Jugar online

No hace falta descargar nada: puedes jugar directamente desde el navegador en https://matiasluce.github.io/VAim/

## Cómo usarlo en local

1. Descarga o clona el repositorio.
2. Abre `index.html` con Chrome, Edge o Firefox (doble clic).
3. Configura tu sensibilidad y DPI, elige un escenario y juega.

Si prefieres un servidor local: `npx serve .` o `python -m http.server`.

Requisitos: un navegador actual con WebGL y soporte de Pointer Lock.

## Escenarios

| Escenario | Qué entrena |
|---|---|
| Gridshot | Flicks rápidos entre 3 objetivos grandes |
| Microflex | Precisión con un objetivo pequeño |
| Smooth Tracking | Seguimiento continuo de un objetivo en movimiento |
| Counter-Strafe Bot | Disparar contra un bot que cambia de dirección |
| Headshot Line | Mantener la mira a la altura de la cabeza. Cabeza 150 pts, cuerpo 50 pts |
| Strafe-Peek | Reaccionar a un enemigo que aparece, se mueve unos 1 s y se esconde |
| Flick & Return | Flick a un objetivo lejano y regreso al blanco central (dirección inicial de la vista) |

### Dificultad

Fácil, Normal y Difícil escalan el tamaño y la velocidad de los objetivos. El puntaje se multiplica (×0.8, ×1 y ×1.25) para que los récords sigan siendo comparables. La dificultad se guarda y aparece en el historial.

### Rutinas

El escenario "Rutina" encadena varios ejercicios seguidos, cada uno con la duración elegida, y al final muestra el puntaje de cada paso y el total.

| Rutina | Ejercicios |
|---|---|
| Calentamiento | Gridshot, Microflex, Smooth Tracking, Headshot Line, Strafe-Peek |
| Flicks y reacción | Gridshot, Flick & Return, Strafe-Peek |
| Duelos | Counter-Strafe Bot, Headshot Line, Strafe-Peek, Microflex |

Duraciones: 15 s, 30 s, 60 s, 120 s o práctica infinita (se termina desde la pausa o con la tecla `F`).

## Fidelidad a VALORANT

- Yaw de 0.07° por count a sensibilidad 1.0, con tu sensibilidad de VALORANT y tu DPI.
- FOV horizontal fijo de 103°. El FOV vertical se calcula según la relación de aspecto.
- Historial de sesiones por escenario, con gráfico de progreso, media móvil y tendencia. Se puede exportar e importar en JSON.
- Conversor de sensibilidad desde CS2, Apex y Overwatch 2, con cm/360° y eDPI.
- Mira personalizable (color, largo, grosor, separación, punto central, contorno).
- Tu sensibilidad, la mira, los récords y el historial se guardan en `localStorage` del navegador.

## Estructura

```
index.html            Interfaz (menús, HUD, pausa, resultados)
css/
  styles.css          Estilos propios y animaciones
  tailwind.css        Utilidades de Tailwind (generado, no editar)
  tailwind.src.css    Entrada para generar tailwind.css
  fonts.css           Fuentes locales (Rajdhani, Teko)
js/
  config.js           Constantes y definición de escenarios
  state.js            Estado compartido
  storage.js          Ajustes, récords e historial (localStorage)
  audio.js            Sonidos
  scene.js            Escena, cámara y renderer de Three.js
  targets.js          Objetivos y su comportamiento
  input.js            Mouse, teclado y Pointer Lock
  game.js             Ciclo de sesión y bucle principal
  history.js          Pestaña de historial: gráfico, tabla, exportar/importar
  ui.js               Menús, HUD y resultados
  main.js             Arranque
assets/               Fuentes e iconos
vendor/               Three.js r128 y Font Awesome (copias locales)
tailwind.config.js    Colores y fuentes del tema
```

## Desarrollo

Solo hace falta Node si modificas clases de Tailwind en `index.html` o `js/`:

```
npm install
npm run build:css
```

Después de cambiar las clases, vuelve a generar y sube `css/tailwind.css`.

## Rendimiento

- Sin dependencias remotas ni compilación en el navegador (antes se cargaba Tailwind desde CDN).
- Pixel ratio adaptativo según el dispositivo.
- Antialiasing solo en pantallas de baja densidad.
- Se solicita la GPU dedicada en portátiles con doble GPU.

## Licencia

Proyecto no oficial. VALORANT es marca de Riot Games.
