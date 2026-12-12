# Envoie un script Python au Blender ouvert (module Heat Run Live démarré).
# Usage : python envoyer.py mon_script.py      ou      python envoyer.py -c "print(bpy.app.version_string)"
import socket, sys, json
code = sys.argv[2] if sys.argv[1] == "-c" else open(sys.argv[1], encoding="utf-8").read()
s = socket.create_connection(("127.0.0.1", 9876), timeout=620)
s.sendall(code.encode("utf-8") + b"\n\x04\n")
s.shutdown(socket.SHUT_WR)
data = b""
while True:
    c = s.recv(65536)
    if not c:
        break
    data += c
r = json.loads(data.decode("utf-8"))
print(r.get("out", ""), end="")
if not r.get("ok"):
    print(r.get("err", ""), file=sys.stderr)
    sys.exit(1)
