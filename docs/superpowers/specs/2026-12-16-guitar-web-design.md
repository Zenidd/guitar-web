# guitar-web — diseño

Fecha: 2026-12-16 · Repo: `Zenidd/guitar-web` (público en GitHub, cuenta `Zenidd`; decisión del constructor) · Dominio: `guitar.jpypc.com`

## Intención

Un mástil de guitarra para tocar con los dedos en el iPhone, con la sensación del modo notas de la
guitarra de GarageBand: misma composición, proporciones y materiales, y respuesta igual de inmediata.
Uso principal: **tocar** en directo. Uso secundario: **aprender**, en un modo que se activa aparte.

El éxito es que, en un iPhone en horizontal, tocar aquí se sienta como en GarageBand: el sonido sale
al tocar, sin retardo perceptible, suena a guitarra de verdad y todos los gestos responden.

## Objetivos

- Mástil de 6 cuerdas (4 en el bajo), con 15 trastes visibles en iPhone horizontal y desplazable
  hasta el 22.
- Gestos: pulsar notas (con varios dedos a la vez), bending, vibrato, slide y rasgueo.
- Tipos de guitarra: acústica de acero, clásica de nylon, eléctrica limpia, eléctrica distorsionada
  y bajo de 4 cuerdas.
- Afinaciones: presets y edición cuerda a cuerda.
- Modo aprendizaje: nombres de notas, escala marcada sobre el mástil y tónica resaltada.
- Pantalla completa e inmersiva. Instalable como app (PWA).
- Que recuerde los últimos ajustes en el dispositivo.

## No objetivos

- Grabar, reproducir, metrónomo, línea de tiempo (la barra de transporte de GarageBand queda fuera).
- Modo acordes (franjas de acordes de GarageBand).
- Cuentas, servidor, sincronización entre dispositivos.
- Diseño optimizado para iPad/Mac: funcionan, pero no son el objetivo.

## Anti-objetivos (fracaso aunque funcione)

- Retardo perceptible entre el toque y el sonido, o notas que se pierden con varios dedos.
- Sonido «de ordenador».
- Que un dedo que toca mueva el mástil, haga zoom o seleccione texto.
- Copiar imágenes, iconos o recursos de GarageBand/Apple: todo se dibuja desde cero.

## Restricciones

- **Pantalla completa en iPhone:** Safari no permite la Fullscreen API en iPhone. La única vía es
  instalar la web («Añadir a pantalla de inicio») con `display: fullscreen/standalone` y orientación
  horizontal. Primera visita desde iPhone sin instalar: aviso con instrucciones. En iPad/Android/escritorio:
  `requestFullscreen()` al primer toque. Si el móvil está en vertical: pantalla que pide girarlo.
- **Audio en iOS:** el contexto de audio se desbloquea en el primer toque. Con el interruptor de
  silencio activado, Web Audio sale mudo salvo que se use `navigator.audioSession.type = 'playback'`
  (iOS 17+); en versiones anteriores, el truco del `<audio>` silencioso en bucle. *(Decisión del constructor)*: se
  implementan las dos vías; objetivo iOS 16.4+ y Safari reciente.
- **Despliegue:** web estática en `jpypc-infra` (sin contenedor). nginx pone cabeceras de seguridad con
  una CSP que no bloquea scripts propios, workers ni audio.
- **Licencias de sonidos:** solo grabaciones con licencia libre compatible; créditos en la app.

## Enfoques considerados

| | Enfoque | Por qué sí / no |
|---|---|---|
| **A (elegido)** | TypeScript sin framework + Vite; mástil en `<canvas>`; Web Audio con grabaciones reales | El camino más corto entre el dedo y el sonido; el bending se hace con `playbackRate` por voz; sonido realista |
| B | React + DOM/SVG | Más cómodo, pero añade latencia y trabajo de reconciliación con muchos dedos a la vez |
| C | Síntesis por modelado físico (Karplus-Strong en AudioWorklet) | Bending perfecto y ligero, pero suena menos real |

Lo eligió el usuario: A.

## Lo decidido

### Pantalla (iPhone horizontal)

Inspirada en la captura de GarageBand que aportó el usuario ([referencia-garageband.png](referencia-garageband.png)),
sin la barra de transporte. **La captura manda** en proporciones (altura de las franjas, ancho de la zona
de la pastilla y de la cejuela, grosor de las cuerdas, número de trastes); el esquema es orientativo:

```
┌──────────────────────────────────────────────────────────┐
│ arce flameado naranja              [Guitarra][Afin.][Escala][Aprender] │
├────────┬─┬──────────────────────────────────────────────┤
│ pasti- │c│ e ═╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪ │
│ lla    │e│ B ═╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪ │
│ con    │j│ G ═╪══╪══◆══╪══◆══╪══◆══╪══◆══╪══╪══◆══╪══╪══◆ │
│ torni- │u│ D ═╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪ │
│ llos   │e│ A ═╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪ │
│(rasgueo)│l│ E ═╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪══╪ │
├────────┴─┴──────────────────────────────────────────────┤
│ arce flameado naranja                                    │
└──────────────────────────────────────────────────────────┘
```

- Cejuela color hueso a la izquierda; 15 trastes visibles con espaciado real (regla del 17,817),
  más juntos hacia los agudos; trastes metálicos con brillo.
- Diapasón de ébano oscuro con veta. Marcadores trapezoidales nacarados en 3, 5, 7, 9, 12 y 15
  (y 17, 19, 21 al desplazar).
- 6 cuerdas a lo ancho de toda la altura del diapasón; graves abajo y más gruesas; las entorchadas
  con textura.
- Franja de arce flameado naranja arriba y abajo. En la de arriba, a la derecha, los botones (estilo
  pestaña como «Escala» en la captura): guitarra, afinación, escala, modo aprendizaje.
- Zona izquierda: pastilla con tornillos; es la zona de rasgueo.
- El mástil cambia de aspecto según la guitarra (p. ej. diapasón y cejuela distintos en la clásica),
  pero la disposición es la misma.
- Todo dibujado por código o con texturas propias; nada extraído de GarageBand.

### Gestos

- **Pulsar:** suena la nota de esa cuerda y traste; se sostiene mientras el dedo siga; al levantarlo
  se apaga con un release corto y natural.
- **Varios dedos:** independientes, sin límite práctico (hasta lo que dé la pantalla, ~10).
- **Bending:** desplazamiento vertical del dedo sobre su cuerda; sube el tono de forma continua hasta
  1 tono entero (2 semitonos) con el recorrido de ~1,5 separaciones de cuerda. Hacia arriba o hacia
  abajo, ambos suben (como al empujar o tirar de la cuerda).
- **Vibrato:** es el mismo mecanismo de bending; los vaivenes pequeños del dedo se oyen tal cual.
- **Slide:** al moverse el dedo en horizontal a otro traste de la misma cuerda, la nota cambia traste
  a traste (sin volver a atacar, con un legato audible), como un slide real.
- **Rasgueo:** al pasar un dedo por la zona de la pastilla cruzando cuerdas, cada cuerda cruzada suena
  con la nota que esté pisada en ella (el traste más agudo pisado) o al aire si no hay ninguna. La
  velocidad del barrido afecta a la intensidad. *(Decisión del constructor)*: si la cuerda cruzada ya
  está sonando por un dedo que la pisa, el rasgueo la vuelve a atacar con esa misma nota (y ese dedo
  sigue controlando bending y slide), como en una guitarra real; las cuerdas no cruzadas siguen sonando.
- **Desplazar el mástil** *(decisión del constructor)*: arrastrando en horizontal sobre la franja de arce
  inferior (fuera de las cuerdas), o con los botones ◀ ▶. Cualquier dedo que toque las cuerdas siempre
  suena, nunca desplaza: así un acorde con dos dedos no se confunde con un gesto de desplazamiento.
- La página no hace zoom, ni scroll, ni selección, ni menú contextual (`touch-action: none`,
  `user-select: none`, eventos de puntero).

### Sonido

- Web Audio API. Una voz por dedo/cuerda: `AudioBufferSourceNode` → ganancia (envolvente) → cadena de
  la guitarra → salida.
- Grabaciones reales, muestreadas cada pocos semitonos; cada nota usa la muestra más cercana con
  `playbackRate` (ese mismo parámetro hace bending, vibrato y slide).
- Fuente propuesta: colección «tonejs-instruments» (nbrosowsky, CC-BY 3.0): `guitar-acoustic`,
  `guitar-nylon`, `guitar-electric`, `bass-electric`. Créditos en la app.
- Eléctrica distorsionada: la eléctrica limpia pasada por saturación (`WaveShaperNode`), EQ y una
  simulación de altavoz (filtros o una respuesta al impulso propia).
- Una cuerda solo suena una vez a la vez (tocar de nuevo la misma cuerda corta la nota anterior),
  como en una guitarra.
- Las muestras de la guitarra elegida se cargan al cambiarla y se guardan para uso sin conexión.
- *(Decisión del constructor)* Presupuesto: ≤ 5 MB por guitarra (comprimidas; formato según soporte en
  Safari). Muestras cada 2–3 semitonos como máximo, para que el cambio de tono por nota sea pequeño.
  Si alguna guitarra de la colección no suena bien al probarla en el iPhone, se sustituye por otra
  colección libre (CC0/CC-BY) y se apunta en los créditos.
- *(Decisión del constructor)* La distorsionada usa las mismas muestras de la eléctrica limpia; sin
  palm mute ni técnicas extra.

### Afinaciones

- Presets de guitarra: Estándar (EADGBE), Drop D, DADGAD, Open G, Open D, Open E, medio tono abajo,
  un tono abajo, Drop C. Bajo: Estándar (EADG), Drop D, medio tono abajo.
- Editor cuerda a cuerda: subir o bajar cada cuerda por semitonos.

### Modo aprendizaje

- Interruptor en la franja de arriba.
- Activado: nombre de la nota sobre cada posición (notación española Do, Re, Mi… o inglesa C, D, E…,
  a elegir), la escala elegida marcada en el mástil y la tónica resaltada en otro color.
- Selector de tónica y escala: mayor, menor natural, pentatónica mayor, pentatónica menor, blues,
  menor armónica, menor melódica, dórico, frigio, lidio, mixolidio, locrio.
- La escala también se puede mostrar sin el modo aprendizaje (marcas discretas), como el botón
  «Escala» de GarageBand.

### Persistencia, instalación y despliegue

- Ajustes (guitarra, afinación, escala, modo, notación) en `localStorage`.
- PWA: manifest (horizontal, pantalla completa, icono propio) y service worker que guarda la app y
  las muestras para uso sin conexión.
- Repo `Zenidd/guitar-web`: Vite compila a `dist/`.
- `jpypc-infra`: entrada `guitar` en `ansible/host_vars/jpyp-node.yml` (`static: true`,
  `domains: [guitar.jpypc.com]`) y un objetivo `make guitar` que copia el `dist/` de `../guitar-web` a
  `static/guitar/` (como `make patron`); después, `make deploy SITE=guitar`.
- Pública y sin contraseña.

## Lo que queda al criterio del constructor

- Texturas: procedurales en canvas o imágenes propias generadas y comprimidas.
- Detalles finos del envolvente, el legato del slide y la curva de bending, ajustados probando en el iPhone.
- Estructura interna del código y pruebas (la lógica de notas, escalas y afinaciones, con pruebas
  unitarias).
- Si `noindex` en nginx o no (por defecto, como las demás webs estáticas: `noindex: true`).
