#!/usr/bin/env python3
"""Markcrow — visor/editor Markdown en ventana propia.

Uso:
    python app.py                 # abre la app vacía
    python app.py notas.md ...    # abre uno o varios archivos .md
                                  # (si ya hay una instancia abierta, se añaden
                                  #  como pestañas a esa ventana)
    python app.py --register      # ofrece Markcrow como app para .md (Windows)
    python app.py --unregister    # deshace ese registro

Ventana (se elige la primera disponible, o fuerza una con --mode):
    1. webview  -> ventana nativa con pywebview (pip install pywebview)
    2. app      -> Chrome / Edge / Brave / Chromium en modo aplicación
    3. browser  -> pestaña del navegador (último recurso)
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

# sys._MEIPASS existe cuando el script corre empaquetado (PyInstaller --onefile),
# donde los datos se extraen a una carpeta temporal en lugar de estar al lado del .py.
FROZEN = hasattr(sys, "_MEIPASS")
BASE = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
STATIC = BASE / "static"
IMGS = BASE / "imgs"
APP_NAME = "Markcrow"
PROG_ID = "Markcrow.md"          # ProgID propio para .md (de él pende el icono de documento)
DOC_ICON = "markdown_document.ico"
DATA_DIR = Path.home() / ".markcrow"      # perfil persistente (tema, recientes...)
DEFAULT_PORT = 10501
WIN_SIZE = (1100, 780)
MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json",
    ".ico": "image/x-icon",
    ".png": "image/png",
}
INITIAL_FILES: list[str] = []
WINDOWED = False   # True cuando la app vive en su propia ventana
EXPECTED_NETLOC = ""  # "host:puerto" legítimo; se fija al arrancar el servidor
PENDING_FILES: list[str] = []   # rutas que otra instancia quiere abrir en esta
PENDING_LOCK = threading.Lock()
MD_EXT = (".md", ".markdown", ".mdown", ".txt")
DOC_IMG_EXT = (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".bmp", ".ico", ".avif")


def report(text: str, error: bool = False):
    """Avisa al usuario de algo sin depender de la consola.

    El exe se compila sin ventana de terminal (--noconsole), así que en ese
    caso sys.stdout y sys.stderr son None: imprimir no da error pero tampoco
    se ve nada. Ahí caemos en un cuadro de mensajes de Windows.
    """
    stream = sys.stderr if error else sys.stdout
    if stream is not None:
        print(text, file=stream)
        return
    try:
        import ctypes
        MB_OK, MB_ICONINFORMATION, MB_ICONERROR = 0x0, 0x40, 0x10
        icon = MB_ICONERROR if error else MB_ICONINFORMATION
        title = f"{APP_NAME} — error" if error else f"{APP_NAME} — aviso"
        ctypes.windll.user32.MessageBoxW(0, text, title, MB_OK | icon)
    except Exception:  # noqa: BLE001
        pass


def read_text(path: Path) -> str:
    data = path.read_bytes()
    for enc in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")


def normalize_save_path(raw: str) -> Path:
    p = Path(raw).expanduser()
    if not p.is_absolute():
        p = Path.cwd() / p
    p = p.resolve()
    if p.suffix.lower() not in MD_EXT:
        p = p.with_suffix(p.suffix + ".md") if p.suffix else p.with_suffix(".md")
    return p


# ======================================================================
#  Asociación de archivos (Windows)
# ======================================================================
# OJO con el icono: el Explorador no le pregunta el icono a la app, lo lee de
# ProgID\DefaultIcon de la extensión. Y como en un --onefile los recursos se
# extraen a una carpeta temporal que se borra al cerrar, hay que copiar el .ico
# a una ruta estable (%USERPROFILE%\.markcrow\icons) antes de registrarlo.
def migrate_data_dir():
    """Pasa de ~/.md_viewer (nombre antiguo) al directorio actual, si existe."""
    old = Path.home() / ".md_viewer"
    if old.is_dir() and not DATA_DIR.exists():
        try:
            old.rename(DATA_DIR)
        except OSError:
            pass


def _app_key(exe: Path) -> str:
    """Clave del registro donde Windows guarda «esta app sabe abrir archivos»."""
    return "Software\\Classes\\Applications\\%s" % exe.name


def _exe_path() -> Path | None:
    """Ruta del ejecutable. Solo tiene sentido empaquetado; con `python app.py`
    registrar python.exe para los .md sería un error."""
    return Path(sys.executable) if FROZEN else None


def ensure_doc_icon() -> Path | None:
    src = IMGS / DOC_ICON
    if not src.is_file():
        return None
    dst = DATA_DIR / "icons" / DOC_ICON
    try:
        dst.parent.mkdir(parents=True, exist_ok=True)
        if not dst.is_file() or dst.stat().st_mtime < src.stat().st_mtime:
            shutil.copyfile(src, dst)
    except OSError:
        return None
    return dst


def _is_registered() -> bool:
    if sys.platform != "win32":
        return False
    import winreg
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, f"Software\\Classes\\{PROG_ID}\\shell\\open\\command") as k:
            return bool(winreg.QueryValueEx(k, "")[0])
    except OSError:
        return False


def _refresh_icons():
    """Fuerza al Explorador a releer los iconos; sin esto el cambio no se ve
    hasta reiniciar explorer.exe."""
    try:
        import ctypes
        ctypes.windll.shell32.SHChangeNotify(0x0800_0000, 0x0000, None, None)
    except Exception:  # noqa: BLE001
        pass


def register_association() -> dict:
    """Registra Markcrow como candidato a abrir .md (HKCU, sin permisos de admin).

    Deja la app disponible en «Abrir con», pero NO la marca como predeterminada:
    esa elección la guarda Windows en FileExts\\.md\\UserChoice con un hash que
    solo el usuario puede firmar. Por eso el último paso lo da el usuario:
    clic derecho en un .md → Abrir con → Elegir otra aplicación → Markcrow →
    «Establecer como predeterminada».
    """
    if sys.platform != "win32":
        return {"ok": False, "error": "El registro de asociaciones solo aplica en Windows."}
    exe = _exe_path()
    if not exe:
        return {"ok": False, "error": "Solo puede registrarse desde el ejecutable: compílalo con build.bat."}

    import winreg
    root = winreg.HKEY_CURRENT_USER

    def set_str(sub: str, name: str, value: str):
        with winreg.CreateKeyEx(root, sub, 0, winreg.KEY_SET_VALUE) as k:
            winreg.SetValueEx(k, name, 0, winreg.REG_SZ, value)

    cmd = f'"{exe}" "%1"'
    icon = ensure_doc_icon()
    # ProgID: su DefaultIcon es lo que pinta el .md en el Explorador.
    set_str(f"Software\\Classes\\{PROG_ID}", "", "Documento Markdown")
    set_str(f"Software\\Classes\\{PROG_ID}", "FriendlyTypeName", f"Markdown ({APP_NAME})")
    set_str(f"Software\\Classes\\{PROG_ID}\\DefaultIcon", "", f"{icon or exe},0")
    set_str(f"Software\\Classes\\{PROG_ID}\\shell\\open\\command", "", cmd)
    set_str(f"Software\\Classes\\{PROG_ID}\\shell\\open", "MUIVerb", f"Abrir con {APP_NAME}")
    # La app también aparece en «Abrir con» por sí misma, sin depender del ProgID.
    app_key = _app_key(exe)
    set_str(app_key + "\\shell\\open\\command", "", cmd)
    set_str(app_key, "FriendlyAppName", APP_NAME)
    set_str(app_key + "\\SupportedTypes", "", ".md")
    # Avisa a Windows de que esta app sabe abrir .md.
    with winreg.CreateKeyEx(root, "Software\\Classes\\.md\\OpenWithProgids", 0, winreg.KEY_SET_VALUE) as k:
        winreg.SetValueEx(k, PROG_ID, 0, winreg.REG_NONE, b"")

    _refresh_icons()
    return {"ok": True, "icon": str(icon) if icon else None,
            "message": "Markcrow ya está disponible. Elige un .md → Abrir con → "
                       "Elegir otra aplicación → Markcrow → «Establecer como predeterminada»."}


def unregister_association() -> dict:
    if sys.platform != "win32":
        return {"ok": False, "error": "El registro de asociaciones solo aplica en Windows."}
    import winreg
    root = winreg.HKEY_CURRENT_USER

    def delete_tree(sub: str):
        """RegDeleteKey no borra claves que tengan subclaves: hay que bajar primero."""
        try:
            with winreg.OpenKey(root, sub, 0, winreg.KEY_READ) as k:
                kids = [winreg.EnumKey(k, i) for i in range(winreg.QueryInfoKey(k)[0])]
        except OSError:
            return
        for kid in kids:
            delete_tree(sub + "\\" + kid)
        try:
            winreg.DeleteKey(root, sub)
        except OSError:
            pass

    exe = _exe_path()
    for sub in [f"Software\\Classes\\{PROG_ID}"] + ([_app_key(exe)] if exe else []):
        delete_tree(sub)
    try:
        with winreg.OpenKey(root, "Software\\Classes\\.md\\OpenWithProgids", 0, winreg.KEY_SET_VALUE) as k:
            winreg.DeleteValue(k, PROG_ID)
    except OSError:
        pass
    _refresh_icons()
    return {"ok": True, "message": "Se deshizo el registro de Markcrow para .md."}


# ======================================================================
#  Servidor HTTP local
# ======================================================================
class Handler(BaseHTTPRequestHandler):
    server_version = "Markcrow/1.2"

    def log_message(self, *args):
        pass

    def _json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/initial":
            files = []
            for f in INITIAL_FILES:
                p = Path(f).expanduser().resolve()
                if p.is_file():
                    files.append({"path": str(p), "name": p.name, "content": read_text(p)})
            return self._json({"files": files, "window": WINDOWED,
                               "windows": sys.platform == "win32", "frozen": FROZEN})
        if path == "/api/pending":
            # Rutas que otra instancia de Markcrow quiere abrir aquí. Solo se
            # exponen las RUTAS (no el contenido): la interfaz pide el texto
            # después por /api/open, que es POST y las páginas ajenas no pueden
            # leer su respuesta. Y esta cabecera GET también pasa el filtro de
            # Origin, para que una web maliciosa no pueda leer ni los nombres.
            if not self._origin_ok():
                return self._json({"error": "Origen no permitido"}, 403)
            with PENDING_LOCK:
                paths, PENDING_FILES[:] = list(PENDING_FILES), []
            return self._json({"files": paths})
        if path == "/doc":
            # Imágenes referenciadas con rutas relativas dentro del documento
            # abierto (p. ej. ![](docs/captura.png)): se resuelven contra la
            # carpeta del propio archivo, con dos candados: solo extensiones de
            # imagen y solo rutas que sigan dentro de esa carpeta (nada de
            # ..\ para salirse).
            qs = parse_qs(urlparse(self.path).query)
            p = (qs.get("p") or [""])[0]
            rel = (qs.get("f") or [""])[0]
            if not p or not rel:
                return self.send_error(404)
            base = Path(p).resolve().parent
            target = (base / rel).resolve()
            if (target.suffix.lower() not in DOC_IMG_EXT or base not in target.parents
                    or not target.is_file()):
                return self.send_error(404)
            body = target.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", MIME.get(target.suffix, "application/octet-stream"))
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        if path == "/":
            path = "/index.html"
        # Los iconos viven en imgs/, servidos bajo /imgs/ (empaquetados junto a static/)
        if path.startswith("/imgs/"):
            root, rel = IMGS, path[len("/imgs/"):]
        else:
            root, rel = STATIC, path.lstrip("/")
        target = (root / rel).resolve()
        if root not in target.parents or not target.is_file():
            self.send_error(404)
            return
        body = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", MIME.get(target.suffix, "application/octet-stream"))
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _origin_ok(self) -> bool:
        """Rechaza peticiones POST forjadas por otras páginas web (CSRF).

        Una página maliciosa abierta en el navegador de la víctima puede
        mandar peticiones a este servidor local (que puede leer/escribir
        ficheros). Los navegadores incluyen la cabecera Origin en esas
        peticiones; si no es la nuestra, se descarta. Esto bloquea también el
        DNS rebinding (páginas cuyo dominio apunta a 127.0.0.1), porque
        comparamos contra la dirección REAL del servidor, no contra el Host
        que invente quien pide. Los clientes sin cabecera Origin (CLI,
        pywebview nativo, curl) pasan: el CSRF lo hacen los navegadores.
        """
        origin = self.headers.get("Origin")
        if origin is None:
            return True
        if EXPECTED_NETLOC.startswith(("0.0.0.0:", "[::]:", ":")):
            # Servido en todas las interfaces sin dirección fija conocida:
            # aceptamos la que anuncia la propia petición (cobertura normal en LAN).
            return urlparse(origin).netloc == self.headers.get("Host", "")
        return urlparse(origin).netloc == EXPECTED_NETLOC

    def do_POST(self):
        path = urlparse(self.path).path
        if not self._origin_ok():
            return self._json({"error": "Origen no permitido"}, 403)
        try:
            data = self._body()
            if path == "/api/open":
                p = Path(data.get("path", "")).expanduser()
                if not p.is_absolute():
                    p = Path.cwd() / p
                p = p.resolve()
                if not p.is_file():
                    return self._json({"error": f"No existe el archivo: {p}"}, 404)
                return self._json({"path": str(p), "name": p.name, "content": read_text(p)})
            if path == "/api/save":
                p = normalize_save_path(data["path"])
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(data.get("content", ""), encoding="utf-8", newline="")
                return self._json({"path": str(p), "name": p.name})
            if path == "/api/external":      # enlaces http(s) -> navegador del sistema
                url = str(data.get("url", ""))
                if url.lower().startswith(("http://", "https://")):
                    webbrowser.open(url)
                    return self._json({"ok": True})
                return self._json({"error": "URL no permitida"}, 400)
            if path == "/api/files":
                # Otra instancia de Markcrow manda rutas para abrir aquí.
                paths = [str(p) for p in (data.get("paths") or [])]
                with PENDING_LOCK:
                    PENDING_FILES.extend(paths)
                return self._json({"ok": True})
            if path == "/api/associate":
                r = unregister_association() if data.get("undo") else register_association()
                return self._json(r, 200 if r.get("ok") else 400)
        except Exception as e:  # noqa: BLE001
            return self._json({"error": str(e)}, 500)
        self.send_error(404)


def _client_host(host: str) -> str:
    """Dirección para conectarnos NOSOTROS al servidor (0.0.0.0 no es destino)."""
    return "127.0.0.1" if host in ("", "0.0.0.0", "::") else host


def find_running(host: str, port: int) -> int | None:
    """Busca una instancia de Markcrow ya abierta y devuelve su puerto, o None.

    Se reconoce por la cabecera Server, para no confundirla con cualquier otro
    servicio que estuviera ocupando el puerto. Las conexiones rechazadas son
    instantáneas, así que barrer los puertos casi no cuesta cuando no hay nada.
    """
    import http.client
    probe = _client_host(host)
    for p in range(port, port + 20):
        try:
            c = http.client.HTTPConnection(probe, p, timeout=0.3)
            c.request("GET", "/api/initial")
            r = c.getresponse()
            server = r.getheader("Server") or ""
            r.read()
            c.close()
            if server.startswith(APP_NAME + "/"):
                return p
        except OSError:
            continue
    return None


def send_files(host: str, port: int, files: list[str]) -> bool:
    """Pide a la instancia viva (puerto `port`) que abra estos archivos."""
    import http.client
    try:
        c = http.client.HTTPConnection(_client_host(host), port, timeout=3)
        c.request("POST", "/api/files", json.dumps({"paths": files}),
                  {"Content-Type": "application/json"})
        r = c.getresponse()
        ok = r.status == 200
        r.read()
        c.close()
        return ok
    except OSError:
        return False


def start_server(host: str, port: int):
    global EXPECTED_NETLOC
    for _ in range(20):
        try:
            srv = ThreadingHTTPServer((host, port), Handler)
            EXPECTED_NETLOC = f"{host}:{srv.server_address[1]}"
            threading.Thread(target=srv.serve_forever, daemon=True).start()
            return srv, port
        except OSError:
            port += 1
    raise SystemExit("No se pudo abrir ningún puerto libre.")


# ======================================================================
#  Ventana 1: pywebview (nativa)
# ======================================================================
_WINDOW = None
_DIRTY = False   # ¿hay pestañas con cambios sin guardar? Lo informa la página


def _dialog_const(kind: str):
    import webview
    fd = getattr(webview, "FileDialog", None)
    return getattr(fd, kind) if fd else getattr(webview, kind + "_DIALOG")


class Api:
    """Métodos expuestos a JS como window.pywebview.api.*"""

    def set_dirty(self, value):
        """La página avisa de si hay cambios sin guardar.

        Se hace así, por push desde JS, en vez de preguntar con evaluate_js
        dentro del evento closing: ese evento corre en el hilo de la interfaz,
        y evaluate_js encola su resultado en ese mismo hilo y se queda esperando,
        así que la app se congela al cerrar la ventana.
        """
        global _DIRTY
        _DIRTY = bool(value)
        return True

    def associate(self, undo=False):
        """Ofrecer Markcrow como app para .md (solo Windows, solo empaquetado)."""
        return unregister_association() if undo else register_association()

    def open_dialog(self):
        paths = _WINDOW.create_file_dialog(
            _dialog_const("OPEN"), allow_multiple=True,
            file_types=("Markdown (*.md;*.markdown;*.mdown;*.txt)", "Todos los archivos (*.*)"),
        )
        out = []
        for s in paths or []:
            p = Path(s)
            out.append({"path": str(p), "name": p.name, "content": read_text(p)})
        return out

    def save_as(self, name, content):
        r = _WINDOW.create_file_dialog(
            _dialog_const("SAVE"), save_filename=name,
            file_types=("Markdown (*.md)", "Texto (*.txt)", "Todos los archivos (*.*)"),
        )
        if isinstance(r, (list, tuple)):
            r = r[0] if r else None
        if not r:
            return None
        try:
            p = normalize_save_path(str(r))
            p.write_text(content, encoding="utf-8", newline="")
            return {"path": str(p), "name": p.name}
        except Exception as e:  # noqa: BLE001
            return {"error": str(e)}


def on_closing() -> bool:
    """Se llama al cerrar la ventana. Devuelve True para dejarla cerrarse.

    OJO: aquí NO se puede llamar a evaluate_js (ver Api.set_dirty): este
    evento corre en el hilo de la interfaz y la llamada se esperaría a sí
    misma, con lo que la ventana se congela.
    """
    if not _DIRTY:
        return True
    try:
        return bool(_WINDOW.create_confirmation_dialog(
            "Cambios sin guardar", "Hay pestañas con cambios sin guardar. ¿Cerrar de todos modos?"))
    except Exception:  # noqa: BLE001
        return True   # mejor cerrar que dejar la ventana colgada


def run_webview(url: str) -> bool:
    global _WINDOW
    try:
        import webview
    except ImportError:
        return False
    try:
        # WebView2 solo acepta banderas por esta variable de entorno, y debe
        # fijarse antes de arrancar. Se suma a lo que el usuario tenga ya.
        prev = os.environ.get("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "")
        os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = (prev + " " + " ".join(MEM_FLAGS)).strip()
    except OSError:
        pass
    try:
        _WINDOW = webview.create_window(
            APP_NAME, url, js_api=Api(),
            width=WIN_SIZE[0], height=WIN_SIZE[1], min_size=(640, 420),
        )
        _WINDOW.events.closing += on_closing
        (DATA_DIR / "webview").mkdir(parents=True, exist_ok=True)
        webview.start(private_mode=False, storage_path=str(DATA_DIR / "webview"))
        return True
    except Exception as e:  # noqa: BLE001
        report(f"[aviso] pywebview no pudo iniciar ({e}); probando otra ventana…", error=True)
        return False


# ======================================================================
#  Ventana 2: Chrome / Edge / Brave / Chromium en modo aplicación
# ======================================================================
def find_chromium(custom: str | None = None) -> str | None:
    if custom:
        return custom if Path(custom).exists() or shutil.which(custom) else None
    names = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser",
             "microsoft-edge", "microsoft-edge-stable", "brave-browser", "brave", "chrome", "msedge"]
    for n in names:
        w = shutil.which(n)
        if w:
            return w
    env = [os.environ.get(k, "") for k in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")]
    cands = []
    for root in filter(None, env):
        cands += [
            Path(root) / "Microsoft/Edge/Application/msedge.exe",
            Path(root) / "Google/Chrome/Application/chrome.exe",
            Path(root) / "BraveSoftware/Brave-Browser/Application/brave.exe",
        ]
    cands += [
        Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
        Path("/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"),
        Path("/Applications/Chromium.app/Contents/MacOS/Chromium"),
    ]
    for c in cands:
        if c.exists():
            return str(c)
    return None


# Banderas para bajar la memoria de Chromium/WebView2: techo al heap de JS,
# ningún renderer extra y sin las funciones de fondo que retienen memoria
# (back-forward cache, red de fondo, actualizaciones de componentes...).
MEM_FLAGS = [
    "--js-flags=--max-old-space-size=128",
    "--renderer-process-limit=1",
    "--disable-features=Translate,MediaRouter,OptimizationHints,BackForwardCache,CalculateNativeWinOcclusion",
    "--disable-background-networking",
    "--disable-sync",
    "--disable-component-update",
]


def run_app_window(url: str, exe: str, extra: list[str]) -> bool:
    profile = DATA_DIR / "profile"
    profile.mkdir(parents=True, exist_ok=True)
    cmd = [exe, f"--app={url}", f"--user-data-dir={profile}",
           f"--window-size={WIN_SIZE[0]},{WIN_SIZE[1]}",
           "--no-first-run", "--no-default-browser-check", *MEM_FLAGS, *extra]
    t0 = time.time()
    try:
        proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        proc.wait()      # bloquea hasta que se cierra la ventana
    except OSError as e:
        report(f"[aviso] no se pudo lanzar {exe}: {e}", error=True)
        return False
    return time.time() - t0 > 1.5   # si terminó al instante, no hubo ventana propia


# ======================================================================
def main():
    global WINDOWED
    # La consola de Windows suele estar en cp850/cp1252 y los mensajes llevan tildes
    # y símbolos; sin esto, imprimirlos revienta con UnicodeEncodeError.
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, OSError):
            pass
    ap = argparse.ArgumentParser(description=f"{APP_NAME} — visor Markdown en ventana propia")
    ap.add_argument("files", nargs="*", help="Archivos .md a abrir")
    ap.add_argument("--register", action="store_true",
                    help="Ofrece Markcrow como app para .md (Windows)")
    ap.add_argument("--unregister", action="store_true", help="Deshace --register")
    ap.add_argument("--port", type=int, default=DEFAULT_PORT, help=f"Puerto (por defecto {DEFAULT_PORT})")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--mode", choices=["auto", "webview", "app", "browser"], default="auto",
                    help="Tipo de ventana (por defecto: auto)")
    ap.add_argument("--browser-path", help="Ruta de Chrome/Edge/Brave para el modo app")
    ap.add_argument("--no-window", "--no-browser", dest="no_window", action="store_true",
                    help="Solo arrancar el servidor, sin abrir ventana")
    a = ap.parse_args()
    migrate_data_dir()

    if a.register or a.unregister:
        r = unregister_association() if a.unregister else register_association()
        text = r.get("message") or r.get("error") or "Sin resultado."
        report(text, error=not r.get("ok"))
        if not r.get("ok"):
            raise SystemExit(1)
        return

    # Instancia única: si Markcrow ya está abierto, los archivos se añaden como
    # pestañas a esa ventana y este proceso termina sin levantar otro servidor.
    if a.files:
        found = find_running(a.host, a.port)
        if found:
            # Rutas absolutas: la otra instancia puede estar en otro directorio
            # de trabajo y no resolvería bien las relativas.
            paths = [str(Path(f).expanduser().resolve()) for f in a.files]
            if send_files(a.host, found, paths):
                return
            report("[aviso] la instancia abierta no aceptó los archivos; "
                   "abriendo una ventana nueva una ventana nueva.", error=True)

    INITIAL_FILES.extend(a.files)

    _, port = start_server(a.host, a.port)
    url = f"http://{a.host}:{port}/"
    print(f"{APP_NAME} en {url}  (Ctrl+C para salir)")

    try:
        if a.no_window:
            while True:
                time.sleep(3600)

        if a.mode != "browser":
            WINDOWED = True
        shown = False
        if a.mode in ("auto", "webview"):
            shown = run_webview(url)
        if not shown and a.mode in ("auto", "app"):
            exe = find_chromium(a.browser_path)
            if exe:
                shown = run_app_window(url, exe, [])
        if not shown:
            if a.mode in ("webview", "app"):
                report("[aviso] no se pudo abrir la ventana solicitada; usando el navegador.", error=True)
            WINDOWED = False
            webbrowser.open(url)
            while True:
                time.sleep(3600)
    except KeyboardInterrupt:
        print("\nHasta luego.")


if __name__ == "__main__":
    import multiprocessing
    multiprocessing.freeze_support()   # necesario con ejecutables empaquetados
    main()
