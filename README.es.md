# T3 Code y Codex CLI en Windows 7

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

[Descargar v0.1.0-rc.7 para Windows 7 SP1 x64](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.7)

Este proyecto adapta **la aplicación de escritorio T3 Code 0.1.10 y el backend Codex CLI 0.171.0** a **Windows 7 SP1 x64**. Desde el panel de configuración de modelos de T3 puedes añadir tu propio proveedor, seleccionar un modelo y usar Codex para ejecutar comandos y modificar archivos del proyecto en el entorno aislado. El proxy local de la aplicación admite dos protocolos de streaming. Puede reenviar las solicitudes Responses directamente o convertirlas a Chat Completions y traducir las respuestas y llamadas a herramientas al formato de Codex.

**Hasta donde sabemos, esta es la primera adaptación documentada que ha superado pruebas de funcionamiento del entorno aislado de Codex con elevación tradicional (`elevated`) en Windows 7 SP1 x64.**

## Capturas en Windows 7

| Menú + desplegado | Pausar un objetivo activo de Codex |
| --- | --- |
| ![Cuadro de redacción de T3 Code con el menú + abierto](docs/screenshots/composer-plus-menu-win7.png) | ![Codex ejecuta un objetivo y muestra la opción de pausarlo](docs/screenshots/codex-goal-win7.png) |

| Aprobar un comando de PowerShell | Codex pulsa un botón en una página de prueba |
| --- | --- |
| ![Un comando de PowerShell pendiente de aprobación](docs/screenshots/powershell-approval-win7.png) | ![El navegador integrado muestra el botón pulsado y Codex confirma el clic](docs/screenshots/codex-browser-win7.png) |

## Funciones verificadas del entorno aislado

Las versiones candidatas históricas r04/r05 superaron ocho comprobaciones en Windows 7 SP1 x64.

1. Instalar e inicializar el entorno aislado con elevación tradicional.
2. Ejecutar comandos con una cuenta restringida dedicada y escribir en el espacio de trabajo.
3. Bloquear escrituras en un directorio de prueba fuera del espacio de trabajo.
4. Usar la terminal interactiva con entrada y salida en chino mediante WinPTY.
5. Aplicar las políticas de bloqueo de red, acceso solo mediante proxy y enlace local.
6. Limpiar los procesos secundarios al cancelar un comando.
7. Limpiar los procesos secundarios al agotarse el tiempo de un comando.
8. Desinstalar y reinstalar el entorno aislado.

r05 conservó los resultados de los archivos de ejecución idénticos byte por byte. Consulta la tabla de compatibilidad de Codex y T3 Code en [inglés](CAPABILITIES.md) o [chino simplificado](CAPABILITIES.zh-CN.md).

## Cambios principales

- **Mejor compatibilidad con el chino simplificado.** Se tradujeron más pantallas, ajustes y acciones de sesión. Los ajustes y atajos se pueden buscar en chino o inglés. La paleta espera a que el método de entrada confirme el texto antes de ejecutar el comando.
- **Mejor integración de T3 Code con Codex.** T3 puede continuar el mismo hilo iniciado en Codex CLI y recuperar las solicitudes de aprobación al reconectarse. El panel de cambios permite ejecutar una revisión de Codex en el árbol de trabajo de Git seleccionado, abrir la línea indicada y preparar un borrador de corrección para confirmar.
- **Direcciones de proveedores externos en rc.5.** HTTP y HTTPS admiten direcciones IPv4 locales y públicas, IPv6 y nombres de dominio. La interfaz y el entorno de ejecución aplican la misma validación.
- **Configuración del modelo según el entorno de ejecución.** En **Configuración → Proveedores → Configuración de modelos** de T3, introduce la URL del servicio, el ID del modelo y una clave de API opcional. El Codex incluido y una instalación independiente de DeepSeek Harness pueden usar el proxy local con reenvío directo de Responses o conversión a Chat Completions. Desde el mismo panel se puede configurar un servicio compatible con Anthropic Messages para Claude Code en un entorno remoto de T3 conectado. [Configuración de modelos](source-overlay/apps/t3-code-win7/README.md#模型供应商)
- **Transferencia de sesiones de texto.** Usa `T3.cmd thread export` para exportar una sesión de texto finalizada a JSON y `T3.cmd thread import` para importarla y reanudarla en otro equipo o proyecto. Se conservan el título, los mensajes y su orden.
- **Compatibilidad del escritorio, el servicio y las herramientas con Windows 7.** Se adaptaron la carga de recursos de Electron, WinPTY y la ruta de PowerShell de la terminal integrada, el cambio entre árboles de trabajo de Git, la búsqueda de archivos del espacio de trabajo y los componentes necesarios para el navegador y la vista previa de HTML. También se corrigió la medición del uso de recursos en la página de diagnóstico.
- **Backend e instalación de Codex.** Se adaptaron la CLI independiente, la interfaz de texto de la consola clásica y el canal de control en segundo plano. El proyecto integra el servicio de aislamiento de Codex en Windows 7 e incluye scripts para crear el instalador NSIS y el paquete portátil.

## Instalación y primer uso

**T3 Code y Codex CLI se instalan juntos.** El instalador (EXE) para Windows 7 SP1 x64 incluye el escritorio y el servidor T3 adaptados, Codex CLI, el servicio de aislamiento y versiones compatibles de Electron, PowerShell y las herramientas de búsqueda. Consulta [Estado de los paquetes](#estado-de-los-paquetes) para conocer su disponibilidad.

1. **Instalación.** Ejecuta el EXE del proyecto y concede permisos de administrador cuando Windows lo solicite. El instalador despliega los componentes incluidos, registra el servicio de aislamiento de Codex y crea un acceso directo en el menú Inicio.
2. **Inicio.** Abre **T3 Code Win7** desde el menú Inicio. En Windows 7 SP1 x64 se verificó con r05 que un usuario estándar podía iniciar la instalación y, tras la autorización de un administrador, abrir la pantalla de bienvenida desde el acceso directo.
3. **Conexión del modelo.** Para usar un modelo personalizado, abre **Configuración → Proveedores → Configuración de modelos** e introduce una URL accesible, el ID del modelo y la clave de API si el proveedor la requiere. Guarda y selecciona el modelo para iniciar una conversación. Para el uso habitual puedes usar el Codex incluido. Si eliges DeepSeek Harness local o Claude Code remoto, instala esa herramienta en el entorno correspondiente.

## Código fuente

Para compilar el proyecto, recupera las revisiones fijadas de los repositorios originales en una versión moderna de Windows y aplica los cambios de Windows 7. El instalador original de T3 que figura en la guía se usa en el equipo de compilación para extraer los archivos del escritorio y del servidor, que quedan incluidos en el paquete resultante. Consulta la [guía de compilación](BUILD.md) para ver las herramientas, los componentes de ejecución y las versiones de los archivos de entrada.

## Alcance de la verificación histórica de r05

El 26 de noviembre de 2026, la versión candidata W7-A07 r05 superó las siguientes comprobaciones dentro del alcance definido. Los resultados de los paquetes que se vuelvan a compilar a partir del código actual se publicarán por separado.

| Producto | Verificadas directamente con r05 | Resultados anteriores aplicables a los mismos flujos de ejecución | Total |
| --- | ---: | ---: | ---: |
| Codex CLI | 1 | 88 | 89/89 |
| T3 Code | 2 | 122 | 124/124 |

Las tres comprobaciones directas fueron el arranque y la detención del backend de Codex desde una cuenta estándar, la verificación de los 1412 archivos del ZIP portátil y la instalación por interfaz gráfica desde una cuenta estándar, con el primer inicio desde el menú Inicio y la posterior desinstalación. El alcance original dejó fuera 4 comprobaciones de Codex y 30 de T3 Code. La página de diagnóstico tiene un problema de visualización conocido. Si la ruta del proceso contiene espacios, el nombre puede aparecer como `Program`.

## Estado de los paquetes

La versión preliminar rc.7 incluye un instalador y un ZIP portátil para Windows 7 SP1 x64. El mismo EXE superó la instalación limpia y la actualización. El menú **+** reúne proyectos, modo de planificación, objetivos de Codex, herramientas de oficina, navegador, bocetos, citas y revisión de Git.

Esta versión preliminar incluye un instalador para Windows 7 SP1 x64, un ZIP portátil y sumas SHA-256. Pasaron 25 pruebas automatizadas y cuatro comprobaciones de parches. La instalación y la interfaz de esta compilación aún se deben volver a probar en Windows 7.

El instalador candidato `v0.1.0-rc.1` superó pruebas específicas en dos máquinas virtuales con Windows 7 SP1 x64. Las pruebas cubrieron la selección del directorio, los accesos directos para el usuario actual y para todos los usuarios, el primer inicio, la desinstalación, la visibilidad de las claves API y el reenvío de Responses ante errores controlados del proveedor. El instalador está disponible en la [versión preliminar `v0.1.0-rc.1`](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.1). La página incluye las sumas de verificación, los créditos de Chromium independiente y el estado de los avisos de Electron y del código fuente usado en la compilación. DeepSeek Harness se instala por separado y su reenvío mediante ACP en Windows 7 aún requiere una validación específica.
