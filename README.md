# Inventia Stock: Manual de usuario

Inventia Stock es una aplicación móvil para controlar el inventario de **Inventia Logística S.A.C.** Permite registrar productos, llevar el control de entradas, salidas y ajustes de stock (kardex), revisar alertas de reposición y administrar los usuarios que tienen acceso al sistema.

Los datos se guardan en el propio teléfono, en una base de datos cifrada. No se necesita conexión a internet para usar la app.

---

## Contenido

1. [Instalación y ejecución](#1-instalación-y-ejecución)
2. [Usuarios de prueba](#2-usuarios-de-prueba)
3. [Roles y lo que puede hacer cada uno](#3-roles-y-lo-que-puede-hacer-cada-uno)
4. [Iniciar sesión](#4-iniciar-sesión)
5. [Solicitar acceso (registro)](#5-solicitar-acceso-registro)
6. [Recuperar la contraseña](#6-recuperar-la-contraseña)
7. [Inicio](#7-inicio)
8. [Productos](#8-productos)
9. [Movimientos](#9-movimientos)
10. [Administración](#10-administración)
11. [Perfil](#11-perfil)
12. [Preguntas frecuentes](#12-preguntas-frecuentes)

---

## 1. Instalación y ejecución

**Requisitos:** Node.js, Android Studio con un emulador de Android (o un celular Android conectado por USB) y JDK 17.

1. Instalar las dependencias (solo la primera vez):
   ```bash
   npm install
   ```
2. Compilar e instalar la app en el emulador:
   ```bash
   npm run android
   ```
3. Si la app ya está instalada, basta con iniciar el servidor de desarrollo y abrir la app en el emulador:
   ```bash
   npm start
   ```

> El servidor (Metro) debe quedar abierto mientras se usa la app. Si aparece el mensaje *"Unable to load script"*, significa que no está corriendo.

---

## 2. Usuarios de prueba

La app viene con estas cuentas cargadas:

| Usuario | Contraseña | Rol | Estado |
|---|---|---|---|
| `admin` | `Admin123*` | Administrador | Activo |
| `supervisor` | `Super123*` | Supervisor | Activo |
| `operador` | `Opera123*` | Operador de almacén | Activo |
| `auditor` | `Audit123*` | Auditor | Activo |
| `andrea.quispe` | `Nuevo123*` | Operador | Pendiente de aprobación |
| `rodrigo.salas` | `Inact123*` | Operador | Desactivado |

La respuesta a la pregunta de seguridad de todas estas cuentas es **inventia**.

---

## 3. Roles y lo que puede hacer cada uno

- **Administrador:** tiene acceso a todo. Gestiona usuarios, roles y privilegios, revisa la bitácora y puede crear, editar y dar de baja productos.
- **Supervisor:** crea y edita productos, registra entradas, salidas y ajustes, ve los reportes y consulta los usuarios y roles.
- **Auditor:** solo lectura. Consulta el inventario, los movimientos, los reportes, los usuarios y la bitácora, pero no puede modificar nada.
- **Operador de almacén:** consulta los productos y registra entradas y salidas.

La app solo muestra las pantallas y botones que el rol del usuario puede usar. Por ejemplo, el operador no ve la pestaña **Admin**.

---

## 4. Iniciar sesión

1. Escribe tu **usuario o correo** y tu **contraseña**.
2. Pulsa **Ingresar**.

Opciones de la pantalla:

- **Recordar usuario:** al volver a abrir la app, tu usuario ya aparece escrito.
- **Cuentas de demostración:** despliega la lista de usuarios de prueba; al tocar uno se llenan el usuario y la contraseña.
- **Ingreso con huella o rostro:** aparece si lo activaste antes en *Perfil → Preferencias*.

Ten en cuenta lo siguiente:

- Después de **5 intentos fallidos**, la cuenta se bloquea **15 minutos**.
- La sesión dura **8 horas**.
- La sesión también se cierra sola si no usas la app durante el tiempo que elegiste en *Preferencias* (15 minutos por defecto).
- Si un administrador te restableció la contraseña, al entrar la app te pedirá crear una nueva antes de continuar.

---

## 5. Solicitar acceso (registro)

Desde el login, pulsa **Solicitar acceso** y completa los tres pasos:

1. **Datos:** nombre completo, correo, teléfono, cargo y área.
2. **Credenciales:** nombre de usuario y contraseña. La contraseña debe tener mayúsculas, minúsculas, números y un símbolo; un indicador muestra qué tan segura es.
3. **Rol y seguridad:** el rol que solicitas (Operador, Supervisor o Auditor) y una pregunta de seguridad con su respuesta.

Al pulsar **Enviar solicitud**, la cuenta queda **pendiente**. Podrás ingresar cuando un administrador la apruebe.

---

## 6. Recuperar la contraseña

1. En el login, pulsa **¿Olvidaste tu contraseña?**
2. Escribe tu usuario o correo y pulsa **Buscar cuenta**.
3. Elige cómo verificar tu identidad:
   - **Código por correo:** se genera un código de 6 dígitos que vence en 10 minutos y admite 3 intentos. Como la app funciona sin servidor de correo, el código se muestra en la misma pantalla.
   - **Pregunta de seguridad:** responde la pregunta que registraste.
4. Escribe la nueva contraseña y pulsa **Guardar y restaurar acceso**.

No se puede volver a usar ninguna de las últimas 3 contraseñas.

---

## 7. Inicio

Es la primera pantalla después de iniciar sesión. Muestra un resumen del inventario:

- Productos activos, unidades en stock, valor del inventario (a costo de compra) y movimientos del día.
- **Alertas de stock:** productos por debajo de su stock mínimo o agotados.
- **Acciones rápidas** para registrar una entrada, una salida, un ajuste o un producto nuevo.
- **Requieren reposición:** los productos con menos stock.
- **Últimos movimientos** y **valorización por categoría**.
- Si hay solicitudes de acceso pendientes, el administrador ve un aviso para revisarlas.

---

## 8. Productos

En la pestaña **Productos** aparece la lista completa del inventario.

**Buscar y filtrar**
- Busca por nombre, SKU o ubicación.
- Filtra por **categoría** y por nivel de stock: *Disponible*, *Stock bajo* o *Agotado*.

**Ver un producto**
Al tocar un producto se abre su detalle: datos generales, stock actual y su **kardex** (los últimos movimientos). Desde ahí también puedes registrar una **Entrada**, **Salida** o **Ajuste**.

**Crear un producto** (Administrador y Supervisor)
1. Pulsa **Nuevo producto**.
2. Completa SKU, nombre, descripción, categoría, unidad, almacén, ubicación, costo, precio, stock mínimo y stock inicial.
3. Guarda. El SKU no puede repetirse.

**Editar un producto:** en el detalle, pulsa **Editar producto**. El stock no se edita directamente; cambia solo con movimientos.

**Dar de baja un producto** (solo Administrador): en el detalle, pulsa **Dar de baja** y confirma. El producto deja de aparecer en las listas, pero su historial se conserva.

---

## 9. Movimientos

La pestaña **Movimientos** muestra el kardex de todo el inventario, del más reciente al más antiguo.

**Registrar un movimiento**
1. Pulsa **Entrada**, **Salida** o **Ajuste**.
2. Elige el producto. Puedes buscarlo por nombre o SKU.
3. Indica la cantidad. En un **ajuste**, escribe el stock que contaste físicamente.
4. Elige el motivo (por ejemplo, *Compra a proveedor*, *Despacho a cliente* o *Conteo físico*).
5. De forma opcional, agrega un documento de referencia y una observación.
6. Confirma el registro.

La app no permite registrar una salida mayor que el stock disponible.

**Buscar y filtrar**
- Busca por producto, SKU o número de documento.
- Filtra por **Todos**, **Entradas**, **Salidas**, **Ajustes** o **Mis registros** (solo los que registraste tú).

**Exportar a PDF**
1. Aplica el filtro que quieras (y, si quieres, una búsqueda).
2. Pulsa **Exportar PDF**, a la derecha del contador de movimientos.
3. Elige dónde guardar o compartir el archivo: Drive, imprimir, mensajes, etc.

El PDF contiene **solo los movimientos que se ven en pantalla**: si el filtro es *Salidas*, exporta solo las salidas, y si es *Todos*, exporta todo. Incluye el filtro aplicado, quién lo generó, la fecha, los totales (unidades ingresadas, unidades retiradas y ajustes) y el detalle de cada movimiento. Si el filtro no tiene movimientos, el botón aparece desactivado.

---

## 10. Administración

La pestaña **Admin** solo aparece para los roles que pueden ver usuarios (Administrador, Supervisor y Auditor). Muestra la distribución de usuarios por rol, la actividad reciente y estas opciones:

### Usuarios
- Busca por nombre, usuario o correo.
- Filtra por estado (*Activos*, *Pendientes*, *Bloqueados*, *Inactivos*) o por rol.

Al tocar un usuario se ven sus datos, su seguridad y su actividad reciente. Las acciones disponibles (solo Administrador) son:

- **Aprobar** o **rechazar** una solicitud pendiente.
- **Editar datos:** nombre, correo, cargo, área y almacén.
- **Cambiar rol.**
- **Activar** o **desactivar** la cuenta.
- **Desbloquear** una cuenta bloqueada por intentos fallidos.
- **Restablecer contraseña:** genera una contraseña temporal que el usuario debe cambiar al ingresar.
- **Cerrar sesiones activas** del usuario.

Por seguridad, nadie puede desactivarse ni cambiarse el rol a sí mismo, y siempre debe quedar al menos un administrador activo.

### Registrar usuario
Permite al administrador crear una cuenta ya activa, de cualquier rol.

### Roles y privilegios
Muestra una matriz con los privilegios de cada rol. El administrador puede abrir un rol para activar o desactivar sus privilegios, o para restaurar los valores originales. El rol Administrador siempre conserva todos los privilegios.

### Bitácora de auditoría
Es el registro de las acciones importantes: inicios de sesión, cambios en usuarios, roles e inventario. Se puede buscar y filtrar por categoría o por alertas de seguridad.

---

## 11. Perfil

En la pestaña **Perfil** se encuentran:

- **Foto de perfil:** toca la foto para tomar una con la cámara, elegirla de la galería o eliminarla.
- **Editar perfil:** nombre, correo, teléfono y cargo.
- **Cambiar contraseña:** pide la contraseña actual y la nueva.
- **Pregunta de seguridad:** para recuperar el acceso si olvidas la contraseña.
- **Mis privilegios:** la lista de lo que tu rol te permite hacer.
- **Sesión activa:**
  - datos de la sesión actual: dispositivo, método de ingreso, hora de inicio, última actividad y vencimiento;
  - historial de sesiones;
  - opción para cerrar las demás sesiones.
- **Preferencias:**
  - tema (sistema, claro u oscuro);
  - ingreso biométrico y recordar usuario;
  - tiempo de cierre por inactividad (5, 15, 30 o 60 min);
  - alertas de stock bajo y confirmación antes de registrar movimientos.
- **Acerca de:**
  - versión de la app, motor de base de datos y ubicación del archivo;
  - cantidad de registros y medidas de seguridad;
  - para el administrador, el botón **Restablecer datos de demostración**, que borra todos los cambios y deja la app como recién instalada.
- **Cerrar sesión:** pide confirmación y regresa al login.

---

## 12. Preguntas frecuentes

**No puedo entrar y dice que mi cuenta está bloqueada.**
Espera 15 minutos o pide a un administrador que la desbloquee desde *Admin → Usuarios*.

**Dice que mi cuenta está pendiente de aprobación.**
Un administrador debe aprobar tu solicitud en *Admin → Usuarios → Pendientes*.

**No veo la pestaña Admin o algún botón.**
Tu rol no tiene ese privilegio. Puedes revisar los tuyos en *Perfil → Mis privilegios*.

**El botón Exportar PDF está gris.**
El filtro o la búsqueda actual no tiene movimientos. Cambia el filtro.

**Me sacó de la sesión sin cerrarla yo.**
Pasó el tiempo de inactividad configurado, la sesión cumplió 8 horas o un administrador desactivó tu cuenta.

**Quiero volver a los datos iniciales.**
Ingresa como administrador y ve a *Perfil → Acerca de → Restablecer datos de demostración*.
