# Letras Spotify (app de escritorio)

## Archivos (van todos juntos en la misma carpeta)
`main.js`, `preload.js`, `index.html`, `package.json`, `icon.png`, `LEEME.md`

## Primera vez
1. Instala Node.js (LTS) desde nodejs.org.
2. Abre una terminal (cmd) en la carpeta y escribe `npm install`.
3. Si Electron no se descarga solo: `npm install-scripts approve electron` y luego `npm rebuild electron`.
4. En el panel de Spotify, tu app debe tener el Redirect URI `http://127.0.0.1:8888/` (con la barra final).
5. `npm start` abre la app.

## Teclas y bandeja
- Ctrl+Alt+L: cambia entre modo ventana y modo flotante.
- Ctrl+Alt+S: abre y cierra los ajustes.
- F11: pantalla completa (Esc para salir).
- Cerrar la ventana la guarda en la bandeja (junto al reloj). Clic en el icono: la muestra. Clic derecho: menú.

## Controles de reproducción
- Aparecen al mover el mouse (se pueden desactivar en Ajustes > Reproducción).
- La primera vez piden reconectar con Spotify para dar el permiso. Solo funcionan con cuentas Premium.

## Crear el instalador
- `npm run build` genera un instalador en la carpeta `dist`. Con la app instalada ya se puede activar "Iniciar con Windows".
- Si falla por permisos de enlaces simbólicos, activa el Modo de desarrollador de Windows y repite.

## Actualizar
- Reemplaza los archivos nuevos, cierra la app desde la bandeja (clic derecho > Salir) y ábrela con `npm start`.
