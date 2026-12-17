# Markcrow

Visor y editor de Markdown que se abre en una ventana propia. No depende de extensiones del navegador ni de estar instalado ningún navegador concreto: arranca un servidor local mínimo, renderiza el documento y te deja editarlo con barra de herramientas, búsqueda con reemplazo, pestañas y tema claro u oscuro.

![Markcrow mostrando un documento Markdown](docs/screenshot.png)

## Características

### Interfaz

- Pestañas múltiples con restauración de sesión al reabrir la aplicación.
- Tres modos de visualización: vista formateada, vista dividida (editor y vista previa) y solo editor.
- Barra de herramientas Markdown: negrita, cursiva, tachado, títulos, listas (incluidas las de tareas), citas, código en línea y en bloque, enlaces, imágenes, tablas y líneas horizontales.
- Búsqueda con resaltado, navegación entre coincidencias y reemplazo individual o global.
- Tema claro y oscuro, zoom configurable con rueda del ratón y `Ctrl+`/`Ctrl-`.
- Contador de palabras y caracteres, y posición del cursor en tiempo real.
- Lista de archivos recientes y bienvenida con accesos rápidos.
- Confirmación antes de cerrar pestañas o la ventana si hay cambios sin guardar.

### Aplicación de escritorio

- Ventana nativa con diálogos del sistema cuando pywebview está instalado; si no, Chrome, Edge, Brave o Chromium en modo aplicación; como último recurso, una pestaña del navegador.
- Instancia única: si Markcrow ya está abierto, los archivos que abras se añaden como pestañas nuevas a esa ventana, sin abrir otro proceso ni otra ventana.
- Registro como aplicación para archivos `.md` en Windows, sin permisos de administrador, con icono propio para los documentos.
- Abre enlaces `http(s)` en el navegador del sistema, no dentro de la ventana.
- Empaquetable como un único ejecutable con PyInstaller.

### Seguridad y privacidad

- El servidor solo escucha en `127.0.0.1` y rechaza cualquier petición cuyo origen no sea la propia aplicación (protección frente a CSRF y DNS rebinding).
- El HTML generado se sanitiza antes de renderizarse: se eliminan scripts, estilos embebidos, iframes y atributos peligrosos.
- Todo el contenido se procesa en tu máquina. No hay telemetría, conexión externa ni cuentas.

## Requisitos

- Python 3.10 o superior para ejecutarla desde el código fuente.
- pywebview (opcional) para la ventana nativa: `pip install pywebview`.
  - En Linux también se necesita un backend: GTK (`python3-gi` + `gir1.2-webkit2-4.1`) o Qt (`PyQt6` + `PyQt6-WebEngine`).
- Sin pywebview la aplicación funciona igual: usa el navegador instalado en modo aplicación.

## Uso

```bash
python app.py                 # abre la aplicación vacía
python app.py notas.md        # abre uno o varios archivos .md
```

Si ya hay una instancia abierta, los archivos se añaden como pestañas a esa ventana.

Formatos admitidos al abrir y guardar: `.md`, `.markdown`, `.mdown` y `.txt`.

### Hacer de Markcrow la aplicación predeterminada para `.md` (Windows)

Solo con el ejecutable compilado:

```bat
rem La añade a la lista «Abrir con» de Windows:
Markcrow.exe --register
rem Deshace el registro:
Markcrow.exe --unregister
```

Windows exige que el usuario elija la aplicación predeterminada: clic derecho en un archivo `.md` → *Abrir con* → *Elegir otra aplicación* → Markcrow → *Establecer como predeterminada*.

## Atajos de teclado

| Acción | Atajo |
| --- | --- |
| Nuevo | `Alt+N` |
| Abrir | `Ctrl+O` |
| Guardar | `Ctrl+S` |
| Guardar como | `Ctrl+Shift+S` |
| Buscar | `Ctrl+F` |
| Reemplazar | `Ctrl+H` |
| Siguiente / anterior coincidencia | `F3` / `Shift+F3` |
| Imprimir | `Ctrl+P` |
| Cerrar pestaña | `Alt+W` |
| Negrita / Cursiva / Enlace | `Ctrl+B` / `Ctrl+I` / `Ctrl+K` |
| Zoom | `Ctrl+0`, `Ctrl++`, `Ctrl+-` o `Ctrl+rueda` |

## Opciones de línea de comandos

```text
python app.py [archivos...] [opciones]

  --port N                        puerto del servidor local (por defecto 10501)
  --host HOST                     interfaz donde escuchar (por defecto 127.0.0.1)
  --mode {auto,webview,app,browser}
                                  tipo de ventana (por defecto: auto)
  --browser-path RUTA             ruta de Chrome, Edge o Brave para el modo app
  --no-window                     arranca solo el servidor, sin ventana
  --register / --unregister       registro de la asociación con .md
                                  (solo Windows, solo en el ejecutable)
```

Si el puerto 10501 está ocupado, se prueba automáticamente con los siguientes.

## Compilar el ejecutable

En Windows, con Python en el PATH:

```bat
build.bat
```

El script instala PyInstaller si falta, compila un único ejecutable sin ventana de consola y con icono propio, y lo deja en `dist\Markcrow.exe`. Para obtener también una consola de depuración, pon `SHOW_CONSOLE=1` en la cabecera de `build.bat`.

## Arquitectura

Markcrow arranca un servidor HTTP local (`http.server` de Python, sin dependencias) que sirve la interfaz y expone una API mínima:

| Ruta | Método | Función |
| --- | --- | --- |
| `/` | GET | Interfaz (HTML/CSS/JS servidos desde `static/`) |
| `/api/initial` | GET | Archivos abiertos al arrancar y capacidades del entorno |
| `/api/open` | POST | Lee un archivo del disco |
| `/api/save` | POST | Guarda el contenido de un archivo |
| `/api/external` | POST | Abre una URL `http(s)` en el navegador del sistema |
| `/api/files` | POST | Recibe rutas desde otra instancia (instancia única) |
| `/api/pending` | GET | Lista de rutas enviadas por otra instancia |
| `/api/associate` | POST | Registro de la asociación con `.md` |

Todas las rutas de la API verifican la cabecera `Origin` de las peticiones y solo aceptan `http` y `https` como destinos externos. La interfaz se sirve con `marked` para el renderizado y se sanitiza en el cliente antes de insertarse en el DOM.

La elección de ventana, en orden de preferencia:

1. **pywebview** — ventana nativa con diálogos del sistema (`Abrir`, `Guardar como`, confirmación al cerrar).
2. **Modo aplicación** — Chrome, Edge, Brave o Chromium con un perfil propio.
3. **Navegador** — una pestaña normal, como último recurso.

El perfil persistente (tema, recientes, sesión de pestañas, datos del WebView) vive en `~/.markcrow`.

## Estructura del repositorio

```text
app.py             servidor local, gestión de ventanas y registro de asociaciones
static/            interfaz de usuario (HTML, CSS, JavaScript y marked.js)
imgs/              iconos de la aplicación y de los documentos
docs/              capturas de pantalla
build.bat          script de compilación del ejecutable (Windows)
ejemplo.md         documento de prueba con los elementos de Markdown
```

## Solución de problemas

**No se abre ninguna ventana.** Fuerza el navegador con `python app.py --mode browser`, o comprueba que tienes Chrome, Edge o Brave instalados.

**El icono de los `.md` no cambia tras registrar.** Markcrow avisa al Explorador para que relean los iconos; si no ves el cambio, espera unos segundos o reinicia el Explorador de Windows.

**La ventana se abre como pestaña y no como aplicación.** Ocurre si no hay pywebview ni ningún navegador compatible; instala pywebview para tener la ventana nativa.

**El puerto por defecto está ocupado por otra cosa.** No es un problema: Markcrow prueba automáticamente los veinte puertos siguientes.

## Licencia

© Nestor. Distribuido bajo la [licencia MIT](LICENSE).