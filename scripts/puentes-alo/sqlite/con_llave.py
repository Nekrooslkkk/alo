#!/usr/bin/env python3
"""ALÓ! · scripts/puentes-alo/sqlite/con_llave.py — el SQLite de los puentes, con llave (0.9.14.1).
   Uso: con_llave.py <copia de github.com/mattn/go-sqlite3> <carpeta para lo bajado>

   mautrix guarda todo con mattn/go-sqlite3, que trae SQLite adentro (dominio público). Aquí se cambia ese SQLite por el mismo, con la extensión
   «SQLite3 Multiple Ciphers» de Ulrich Telle (MIT): cifra cada página del archivo con ChaCha20-Poly1305. Sin llave funciona igual que siempre.

   De dónde sale: del paquete apsw-sqlite3mc de PyPI, con su huella fijada. El 31 dic 2026 se comparó con el que trae better-sqlite3-multiple-ciphers
   en npm (otra persona, otro registro): el mismo código, salvo la opción del analizador que cada uno eligió."""
import hashlib, io, os, re, sys, tarfile, time, urllib.request

DE = "https://files.pythonhosted.org/packages/bd/a9/149cd27030d8348f7c7a4f166373c6b30c4e72784caab9c552860e3330ca/apsw_sqlite3mc-3.54.1.1.tar.gz"
SHA = "3e94f3796a6a2c0e38d83ead0ab10141a78b4b2ca56ab7207f39096b61b3be4c"
# solo se usa ChaCha20: menos código adentro, menos donde equivocarse (AES_256_CBC se queda porque sus vecinos traen definiciones que usan todos)
FUERA = ["AES_128_CBC", "SQLCIPHER", "RC4", "ASCON128", "AEGIS", "AES256GCM"]


def bajar(donde):
    a = os.path.join(donde, "sqlite3mc-" + SHA[:12] + ".tar.gz")
    if not os.path.exists(a) or hashlib.sha256(open(a, "rb").read()).hexdigest() != SHA:
        for vez in range(4):
            try:
                d = urllib.request.urlopen(DE, timeout=120).read()
                break
            except OSError:
                if vez == 3:
                    raise
                time.sleep(2 ** vez)
        if hashlib.sha256(d).hexdigest() != SHA:
            sys.exit("la huella de sqlite3mc no calza: no se arma nada")
        os.makedirs(donde, exist_ok=True)
        open(a, "wb").write(d)
    t = tarfile.open(a)
    m = [x for x in t.getmembers() if x.isfile() and x.name.endswith("/sqlite3/sqlite3.c")]
    assert len(m) == 1, "el paquete cambió por dentro"
    return t.extractfile(m[0]).read().decode("utf-8")


def main():
    d, c = sys.argv[1], bajar(sys.argv[2])
    antes = open(f"{d}/sqlite3-binding.c", encoding="utf-8", errors="replace").read()
    assert antes.startswith("#ifndef USE_LIBSQLITE3\n") and antes.rstrip().endswith("#endif"), "go-sqlite3 cambió por dentro"
    fin = antes[antes.rindex("#else // USE_LIBSQLITE3"):]
    h = re.search(r"/\*+ Begin file sqlite3\.h \*+/\n(.*?\n#endif /\* SQLITE3_H \*/\n)", c, re.S).group(1)
    assert "define SQLITE_VERSION " in h and "sqlite3mcPagerCodec" not in h, "sqlite3.h no se encontró entero adentro"
    # adentro del .c, estas tres se definen; en el .h solo se anuncian
    for de, por in (("SQLITE_API const char sqlite3_version[] = SQLITE_VERSION;", "SQLITE_API SQLITE_EXTERN const char sqlite3_version[];"),
                    ("SQLITE_API char *sqlite3_temp_directory;", "SQLITE_API SQLITE_EXTERN char *sqlite3_temp_directory;"),
                    ("SQLITE_API char *sqlite3_data_directory;", "SQLITE_API SQLITE_EXTERN char *sqlite3_data_directory;")):
        assert h.count(de) == 1, de
        h = h.replace(de, por)
    x = re.search(r"/\*+ Begin file sqlite3ext\.h \*+/\n(.*?)/\*+ End of sqlite3ext\.h \*+/", c, re.S).group(1)
    win = "#if defined(_WIN32) && (!defined(_WIN32_WINNT) || _WIN32_WINNT < 0x0600)\n#undef _WIN32_WINNT\n#define _WIN32_WINNT 0x0600\n#endif\n"
    # lo temporal (ordenar, agrupar) va en memoria: esos archivos no se cifran, así que mejor que no existan
    opciones = "".join(f"#define HAVE_CIPHER_{n} 0\n" for n in FUERA) + "#define SQLITE_TEMP_STORE 2\n"
    open(f"{d}/sqlite3-binding.c", "w", encoding="utf-8").write("#ifndef USE_LIBSQLITE3\n" + win + opciones + c + "\n" + fin)
    open(f"{d}/sqlite3-binding.h", "w", encoding="utf-8").write("#ifndef USE_LIBSQLITE3\n" + h + "\n" + fin)
    open(f"{d}/sqlite3ext.h", "w", encoding="utf-8").write(x)
    print("SQLite", re.search(r'#define SQLITE_VERSION\s+"([\d.]+)"', c).group(1), "con llave →", d)


main()
