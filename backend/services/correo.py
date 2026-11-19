"""Envío de comprobantes por correo electrónico desde el backend."""

from email.message import EmailMessage
import smtplib

from ..config import obtener_configuracion


def correo_configurado() -> bool:
    configuracion = obtener_configuracion()
    return bool(configuracion.correo_remitente and configuracion.smtp_host)


def enviar_correo(destinatario: str, asunto: str, html: str, texto: str) -> None:
    """Envía un correo usando SMTP. Lanza RuntimeError si no está configurado."""

    configuracion = obtener_configuracion()
    if not configuracion.correo_remitente or not configuracion.smtp_host:
        raise RuntimeError(
            "El correo no está configurado. Define CORREO_REMITENTE, SMTP_HOST, "
            "SMTP_USUARIO y SMTP_CONTRASENA en backend/.env."
        )

    mensaje = EmailMessage()
    mensaje["From"] = configuracion.correo_remitente
    mensaje["To"] = destinatario
    mensaje["Subject"] = asunto
    mensaje.set_content(texto)
    mensaje.add_alternative(html, subtype="html")

    contrasena = configuracion.smtp_contrasena.get_secret_value() if configuracion.smtp_contrasena else None
    with smtplib.SMTP(configuracion.smtp_host, configuracion.smtp_puerto, timeout=20) as servidor:
        if configuracion.smtp_usar_tls:
            servidor.starttls()
        if configuracion.smtp_usuario and contrasena:
            servidor.login(configuracion.smtp_usuario, contrasena)
        servidor.send_message(mensaje)
