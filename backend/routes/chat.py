"""Chat interno entre usuarios."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import obtener_sesion
from ..models import MensajeChat, Rol, Usuario
from ..schemas import MensajeChatCrear, MensajeChatRespuesta
from ..security import exigir_roles

router = APIRouter(prefix="/api/chat", tags=["Chat"])


def _respuesta(mensaje: MensajeChat, sesion: Session) -> dict[str, object]:
    emisor = sesion.get(Usuario, mensaje.id_emisor)
    receptor = sesion.get(Usuario, mensaje.id_receptor)
    return {
        "id_mensaje": mensaje.id_mensaje,
        "id_emisor": mensaje.id_emisor,
        "nombre_emisor": f"{emisor.nombre} {emisor.apellido or ''}".strip() if emisor else "",
        "id_receptor": mensaje.id_receptor,
        "nombre_receptor": f"{receptor.nombre} {receptor.apellido or ''}".strip() if receptor else "",
        "mensaje": mensaje.mensaje,
        "fecha_envio": mensaje.fecha_envio,
        "leido": mensaje.leido,
    }


@router.get("/usuarios", response_model=list[dict])
def listar_usuarios_chat(
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> list[dict[str, object]]:
    usuarios = sesion.scalars(select(Usuario).where(Usuario.activo.is_(True), Usuario.id_usuario != usuario.id_usuario).order_by(Usuario.nombre)).all()
    no_leidos = dict(
        sesion.execute(
            select(MensajeChat.id_emisor, func.count())
            .where(MensajeChat.id_receptor == usuario.id_usuario, MensajeChat.leido.is_(False))
            .group_by(MensajeChat.id_emisor)
        ).all()
    )
    return [
        {
            "id_usuario": u.id_usuario,
            "nombre": f"{u.nombre} {u.apellido or ''}".strip(),
            "rol": sesion.scalar(select(Rol.nombre).where(Rol.id_rol == u.id_rol)),
            "no_leidos": no_leidos.get(u.id_usuario, 0),
        }
        for u in usuarios
    ]


@router.get("/mensajes", response_model=list[MensajeChatRespuesta])
def listar_mensajes(
    con_usuario: int | None = None,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> list[dict[str, object]]:
    consulta = select(MensajeChat).order_by(MensajeChat.fecha_envio.desc())
    if con_usuario is not None:
        consulta = consulta.where(
            or_(
                (MensajeChat.id_emisor == usuario.id_usuario) & (MensajeChat.id_receptor == con_usuario),
                (MensajeChat.id_emisor == con_usuario) & (MensajeChat.id_receptor == usuario.id_usuario),
            )
        )
    else:
        consulta = consulta.where(
            or_(MensajeChat.id_emisor == usuario.id_usuario, MensajeChat.id_receptor == usuario.id_usuario)
        )
    mensajes = sesion.scalars(consulta).all()
    return [_respuesta(mensaje, sesion) for mensaje in mensajes]


@router.post("/mensajes", response_model=MensajeChatRespuesta, status_code=status.HTTP_201_CREATED)
def enviar_mensaje(
    datos: MensajeChatCrear,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, object]:
    receptor = sesion.get(Usuario, datos.id_receptor)
    if receptor is None or not receptor.activo:
        raise HTTPException(status_code=404, detail="El usuario receptor no existe o está inactivo.")
    mensaje = MensajeChat(id_emisor=usuario.id_usuario, id_receptor=datos.id_receptor, mensaje=datos.mensaje)
    sesion.add(mensaje)
    sesion.commit()
    sesion.refresh(mensaje)
    return _respuesta(mensaje, sesion)


@router.patch("/mensajes/leidos")
def marcar_conversacion_leida(
    con_usuario: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, int]:
    """Marca como leídos todos los mensajes recibidos de un usuario."""

    actualizados = (
        sesion.query(MensajeChat)
        .filter(
            MensajeChat.id_emisor == con_usuario,
            MensajeChat.id_receptor == usuario.id_usuario,
            MensajeChat.leido.is_(False),
        )
        .update({MensajeChat.leido: True}, synchronize_session=False)
    )
    sesion.commit()
    return {"actualizados": actualizados}


@router.patch("/mensajes/{id_mensaje}/leido", response_model=MensajeChatRespuesta)
def marcar_leido(
    id_mensaje: int,
    sesion: Session = Depends(obtener_sesion),
    usuario: Usuario = Depends(exigir_roles("administrador", "cajero")),
) -> dict[str, object]:
    mensaje = sesion.get(MensajeChat, id_mensaje)
    if mensaje is None:
        raise HTTPException(status_code=404, detail="Mensaje no encontrado.")
    if mensaje.id_receptor != usuario.id_usuario:
        raise HTTPException(status_code=403, detail="No puede marcar este mensaje.")
    mensaje.leido = True
    sesion.commit()
    sesion.refresh(mensaje)
    return _respuesta(mensaje, sesion)