"""Siembra un servidor Matrix LOCAL de prueba (Synapse con registro abierto): usuarios vicente/juanito/cami,
una sala que se hace pasar por puente de WhatsApp (m.bridge) y una sala Matrix pura (= red Aló!).
Uso: python3 test/sembrar_matrix.py   (ver LEEME.md ▸ Probar con un servidor Matrix de verdad)"""
import json, os, urllib.request
B=os.environ.get("MX","http://127.0.0.1:8008")+"/_matrix/client/v3"
AQUI=os.path.dirname(os.path.abspath(__file__))
def req(m, path, body=None, tok=None):
    r=urllib.request.Request(B+path, method=m, data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type":"application/json", **({"Authorization":"Bearer "+tok} if tok else {})})
    try:
        return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as e:
        return json.load(e)
def registrar(u, p):
    r=req("POST","/register",{"username":u,"password":p,"auth":{"type":"m.login.dummy"}})
    if "access_token" not in r:
        r=req("POST","/login",{"type":"m.login.password","identifier":{"type":"m.id.user","user":u},"password":p})
    return r["access_token"]
tv=registrar("vicente","clave-de-prueba-123")
tj=registrar("juanito","clave-de-prueba-456")
tc=registrar("cami","clave-de-prueba-789")
req("PUT","/profile/@juanito:localhost/displayname",{"displayname":"Juanito (WA)"},tj)
req("PUT","/profile/@cami:localhost/displayname",{"displayname":"Cami Rojas"},tc)
# Sala 1: Juanito "por WhatsApp" (puente simulado con m.bridge)
s1=req("POST","/createRoom",{"preset":"trusted_private_chat","is_direct":True,"invite":["@vicente:localhost"]},tj)["room_id"]
req("PUT",f"/rooms/{s1}/state/m.bridge/prueba",{"protocol":{"id":"whatsapp","displayname":"WhatsApp"},"bridgebot":"@juanito:localhost"},tj)
req("POST",f"/rooms/{s1}/join",{},tv)
req("PUT",f"/rooms/{s1}/send/m.room.message/t1",{"msgtype":"m.text","body":"Wena! ¿vai a la pichanga? ⚽🇨🇱"},tj)
# Sala 2: Cami, Matrix "puro" (= red Aló!)
s2=req("POST","/createRoom",{"preset":"trusted_private_chat","is_direct":True,"invite":["@vicente:localhost"]},tc)["room_id"]
req("POST",f"/rooms/{s2}/join",{},tv)
req("PUT",f"/rooms/{s2}/send/m.room.message/t2",{"msgtype":"m.text","body":"Hola desde Matrix puro 🫠 👨‍👩‍👧"},tc)
json.dump({"tv":tv,"tj":tj,"tc":tc,"s1":s1,"s2":s2},open(os.path.join(AQUI,"mx_estado.json"),"w"))
print("ok", s1, s2)
