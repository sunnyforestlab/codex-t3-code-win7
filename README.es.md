# Codex T3 Desktop

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

[Descargar v0.1.0-rc.8 · Instalador EXE y ZIP portátil](https://github.com/sunnyforestlab/codex-t3-desktop/releases/tag/v0.1.0-rc.8)

**Entorno de programación con IA para Windows x64, desde Windows 7 SP1 hasta Windows 11.** El proyecto comunitario `codex-t3-desktop` reúne el escritorio y el servidor de **T3 Code 0.1.10**, **Codex CLI 0.171.0**, un proxy local multiprotocolo y el entorno aislado de Codex con elevación. Puedes conectar proveedores desde los ajustes de T3 sin instalar un intermediario adicional.

La instalación limpia y la actualización con el EXE de **v0.1.0-rc.8** se verificaron en **Windows 7 SP1 x64**. [Alcance de las pruebas](CAPABILITIES.md)

## Capturas en Windows 7

| Menú + desplegado | Pausar un objetivo activo de Codex |
| --- | --- |
| ![Cuadro de redacción de T3 Code con el menú + abierto](docs/screenshots/composer-plus-menu-win7.png) | ![Codex ejecuta un objetivo y muestra la opción de pausarlo](docs/screenshots/codex-goal-win7.png) |

| Aprobar un comando de PowerShell | Codex pulsa un botón en una página de prueba |
| --- | --- |
| ![Un comando de PowerShell pendiente de aprobación](docs/screenshots/powershell-approval-win7.png) | ![El navegador integrado muestra el botón pulsado y Codex confirma el clic](docs/screenshots/codex-browser-win7.png) |

## Proveedores de modelos y proxy local

- **Configuración gráfica.** Abre **Configuración → Proveedores de modelos (Model providers)** para iniciar sesión con una cuenta oficial, usar una clave de API de OpenAI o añadir un proveedor externo. El selector de modelos los agrupa por origen y el proxy puede enviar dos modelos con el mismo nombre a servicios distintos.
- **Direcciones HTTP y HTTPS.** La interfaz y el entorno de ejecución aceptan las mismas direcciones IPv4 locales y públicas, IPv6 y nombres de dominio.
- **Dos protocolos de streaming.** El proxy reenvía las solicitudes `Responses` directamente o las convierte a `Chat Completions`. En el segundo caso, adapta las respuestas y las llamadas a herramientas al formato que espera Codex.
- **Integración con otros entornos.** El Codex incluido y una instalación independiente de DeepSeek Harness pueden usar el proxy local. Para Claude Code en un entorno remoto de T3 ya conectado, el mismo panel permite configurar un servicio compatible con Anthropic Messages. [Configuración de modelos](source-overlay/apps/t3-code-win7/README.md#模型供应商)

## Escritorio y flujos de trabajo

- **Menú +.** Junto al botón de adjuntar, permite cambiar de proyecto, activar el modo de planificación, gestionar objetivos de Codex y abrir el navegador integrado, el editor de bocetos o la revisión de Git. Puedes previsualizar y citar mensajes anteriores y añadir código o salida de terminal al borrador mediante una selección.
- **Herramientas de oficina.** Lee archivos DOCX, XLSX y PPTX y guarda cambios en copias. También puedes exportar HTML local a PDF y generar copias a partir de plantillas de Office.
- **Chino simplificado.** Se tradujeron pantallas de uso frecuente, ajustes y acciones de sesión. Los ajustes y atajos se pueden buscar en chino o inglés. La paleta de comandos espera a que el método de entrada confirme el texto.
- **Sesiones y revisión de código.** T3 puede continuar el mismo hilo de Codex CLI y recuperar solicitudes de aprobación tras una reconexión. La revisión de Codex en el panel de cambios usa el árbol de trabajo de Git seleccionado. Cada hallazgo puede abrir su archivo y línea o generar un borrador de corrección para confirmar.
- **Transferencia de sesiones de texto.** Usa `T3.cmd thread export` para exportar a JSON una sesión finalizada y `T3.cmd thread import` para continuar en otro equipo o proyecto. Se conservan el título, los mensajes y su orden.

## Entorno aislado de Codex y compatibilidad

**Hasta donde sabemos, esta es la primera adaptación documentada que ha superado pruebas de funcionamiento del entorno aislado de Codex con elevación tradicional (`elevated`) en Windows 7 SP1 x64.** Los candidatos históricos r04/r05 superaron estas ocho comprobaciones en Windows 7 SP1 x64.

1. Instalar e inicializar el entorno aislado.
2. Ejecutar comandos con una cuenta restringida dedicada y escribir en el espacio de trabajo.
3. Bloquear escrituras en el directorio de prueba situado fuera del espacio de trabajo.
4. Usar la terminal interactiva con entrada y salida en chino mediante WinPTY.
5. Aplicar las políticas de bloqueo de red, acceso solo mediante proxy y enlace local.
6. Cerrar los procesos secundarios al cancelar un comando.
7. Cerrar los procesos secundarios al agotarse el tiempo de un comando.
8. Desinstalar y reinstalar el entorno aislado.

r05 conservó los resultados de los componentes idénticos byte por byte. El proyecto también adapta la carga de recursos de Electron, la terminal integrada con PowerShell, los árboles de trabajo de Git, la búsqueda de archivos, el navegador y la vista previa de HTML, y la medición de recursos. [Tabla de compatibilidad en inglés](CAPABILITIES.md) · [Tabla en chino simplificado](CAPABILITIES.zh-CN.md)

## Privacidad local

Se eliminó la telemetría de uso integrada y se desactivó el exportador de trazas integrado de T3 Connect. Al eliminar una conversación, T3 limpia su contenido, el índice de búsqueda y los registros asociados de su base de datos. En rc.6 se verificó la limpieza de mensajes eliminados nuevos y antiguos en la base activa de SQLite y sus archivos de registro. Codex CLI gestiona su propio historial. [Alcance de las pruebas de privacidad](CAPABILITIES.md)

## Instalación y primer uso

1. **Instala o extrae.** Ejecuta el EXE y concede los permisos de administrador que solicita Windows. El instalador despliega los componentes, registra el servicio de aislamiento y crea el acceso directo en Inicio. También puedes extraer el ZIP en una carpeta y abrir el lanzador incluido.
2. **Inicia T3.** En el menú Inicio de la versión instalada, busca **Codex T3 Desktop**. Puedes restaurar la ventana desde la bandeja del sistema después de cerrarla.
3. **Conecta un modelo.** En **Configuración → Proveedores de modelos**, usa **Official** para una cuenta de ChatGPT o una clave de API de OpenAI. En **Third-party providers**, introduce la URL, el modelo y la clave que pida el proveedor. Guarda los ajustes y selecciona el modelo en el chat.

## Código fuente y licencia

La guía describe cómo usar las revisiones fijadas de los proyectos originales, `patches` y `source-overlay` en un equipo de compilación con Windows moderno. El archivo de código fuente de GitHub aún requiere entradas adicionales para reproducir el paquete actual. [Guía de compilación](BUILD.md)

El proyecto se publica bajo Apache-2.0. Consulta los avisos de los proyectos originales y los componentes incluidos. [Licencia](LICENSE) · [Avisos](NOTICE) · [Componentes de terceros](THIRD_PARTY.md)
