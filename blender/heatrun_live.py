# Heat Run Live — permet à Claude de piloter ce Blender en direct, depuis ce PC uniquement.
# Écoute seulement sur 127.0.0.1 (jamais sur le réseau). Arrêt : bouton « Arrêter » ou fermer Blender.
bl_info = {
    "name": "Heat Run Live",
    "author": "Heat Run",
    "version": (1, 0, 0),
    "blender": (4, 2, 0),
    "location": "Vue 3D > barre latérale (N) > Heat Run",
    "description": "Reçoit du code Python local et l'exécute dans la scène, en direct",
    "category": "Development",
}

import bpy, socket, threading, queue, json, io, traceback, contextlib

PORT = 9876
_srv = None
_jobs = queue.Queue()
_state = {"running": False, "last": ""}


def _run(code):
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(code, "<claude>", "exec"), {"bpy": bpy, "__name__": "__claude__"})
        return {"ok": True, "out": out.getvalue()}
    except Exception:
        return {"ok": False, "out": out.getvalue(), "err": traceback.format_exc()}


def _process():
    """Exécute dans le fil principal de Blender les commandes reçues."""
    while not _jobs.empty():
        code, box, ev = _jobs.get()
        box["r"] = _run(code)
        _state["last"] = "OK" if box["r"]["ok"] else "Erreur"
        for w in bpy.context.window_manager.windows:
            for a in w.screen.areas:
                a.tag_redraw()
        ev.set()
    return 0.1 if _state["running"] else None


def _client(conn):
    with conn:
        data = b""
        while not data.endswith(b"\n\x04\n"):
            chunk = conn.recv(65536)
            if not chunk:
                break
            data += chunk
        code = data.decode("utf-8").removesuffix("\n\x04\n")
        box, ev = {}, threading.Event()
        _jobs.put((code, box, ev))
        ev.wait(600)
        conn.sendall(json.dumps(box.get("r", {"ok": False, "err": "délai dépassé"})).encode("utf-8"))


def _serve():
    global _srv
    _srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    _srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    _srv.bind(("127.0.0.1", PORT))
    _srv.listen(4)
    _srv.settimeout(0.5)
    while _state["running"]:
        try:
            c, _ = _srv.accept()
        except socket.timeout:
            continue
        except OSError:
            break
        threading.Thread(target=_client, args=(c,), daemon=True).start()
    _srv.close()


class HRL_OT_start(bpy.types.Operator):
    bl_idname = "heatrun.live_start"
    bl_label = "Démarrer"

    def execute(self, ctx):
        if not _state["running"]:
            _state["running"] = True
            threading.Thread(target=_serve, daemon=True).start()
            bpy.app.timers.register(_process, persistent=True)
        return {"FINISHED"}


class HRL_OT_stop(bpy.types.Operator):
    bl_idname = "heatrun.live_stop"
    bl_label = "Arrêter"

    def execute(self, ctx):
        _state["running"] = False
        return {"FINISHED"}


class HRL_PT_panel(bpy.types.Panel):
    bl_label = "Heat Run Live"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Heat Run"

    def draw(self, ctx):
        col = self.layout.column()
        if _state["running"]:
            col.label(text=f"En écoute (port {PORT})", icon="CHECKMARK")
            if _state["last"]:
                col.label(text="Dernière commande : " + _state["last"])
            col.operator("heatrun.live_stop", icon="PAUSE")
        else:
            col.label(text="Arrêté", icon="X")
            col.operator("heatrun.live_start", icon="PLAY")


_classes = (HRL_OT_start, HRL_OT_stop, HRL_PT_panel)


def register():
    for c in _classes:
        bpy.utils.register_class(c)


def unregister():
    _state["running"] = False
    for c in reversed(_classes):
        bpy.utils.unregister_class(c)
