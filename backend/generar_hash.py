"""Genera un hash para copiar manualmente en usuarios.contrasena."""

from getpass import getpass

from .security import generar_hash


def main() -> None:
    contrasena = getpass("Contraseña nueva: ")
    confirmacion = getpass("Confirma la contraseña: ")
    if contrasena != confirmacion:
        raise SystemExit("Las contraseñas no coinciden.")
    print(generar_hash(contrasena))


if __name__ == "__main__":
    main()
