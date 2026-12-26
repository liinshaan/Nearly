# Nearly

Un planificador anual que convierte tu progreso real en una escena viva. Te pones una meta con un número, registras lo que haces de verdad y un cohete, un faro, un bonsái, un escalador, un arrecife o una grulla de origami avanza contigo.

[Read in English](README.md)

![Vista del año: un faro sobre una cuadrícula con todos los días](docs/year.png)

## Qué hace

- **Año**: todos los días en una pantalla. Arrastra para crear un plan, moverlo o alargarlo. Los planes se pueden repetir los días de la semana que elijas.
- **Mes**: un calendario con el objetivo de ese mes.
- **Objetivo**: todos los propósitos que quieras, cada uno con su número, su gráfica y su escena. La diferencia se reparte a partes iguales entre los meses.
- **Hábitos**: toca un cuadro cuando lo hayas hecho y mira el mes de un vistazo. Conecta un hábito con un propósito y cada vez que lo marques sumará: una hora de estudio, o un libro cada 20 veces.
- **Tablero**: notas e imágenes que puedes mover.
- **Amigos**: mira cómo van tus amigos, anímales y comparte fotos. Solo os veis después de aceptar una solicitud.
- **Sincronización**: el mismo planificador en el móvil y en el ordenador al entrar en tu cuenta. También funciona sin conexión.
- **Widget**: una ventana flotante para el ordenador, con tu escena y un cuadrado por hábito. En Chrome y Edge se queda encima de las demás.
- Español e inglés, modo claro y oscuro, y cinco colores.

La escena solo avanza con resultados: los que registras y los que suman tus hábitos conectados. Los planes y los hábitos sin conectar no la mueven.

## Instálala en el móvil

Nearly es una app web, así que no está en la App Store ni en Google Play. Abre **https://liinshaan.github.io/Nearly/** en el móvil y añádela a la pantalla de inicio.

**iPhone o iPad**

1. Abre la dirección en Safari.
2. Pulsa **Compartir** y luego **Añadir a pantalla de inicio**.
3. Abre Nearly desde el icono nuevo.

**Android**

1. Abre la dirección en Chrome.
2. Abre el menú **⋮** y pulsa **Añadir a pantalla de inicio** o **Instalar aplicación**.
3. Abre Nearly desde el icono nuevo.

Para tener el mismo planificador en el móvil y en el ordenador, crea una cuenta en **Amigos** y entra con ella en los dos. En el iPhone, entra desde el icono, porque la app instalada puede no compartir los datos con Safari.

## Cómo abrirlo

No hay que compilar nada. Abre `index.html` en el navegador o sirve la carpeta con `npm start`. Para instalarlo como app hace falta HTTPS.

## Tu propio servidor

Todo funciona sin servidor, menos Amigos y la sincronización. Para eso, crea un proyecto gratuito en [Supabase](https://supabase.com):

1. Ejecuta `supabase/schema.sql` en el SQL Editor.
2. Pon la URL del proyecto y la clave **publishable** en `js/config.js`. Nunca uses la clave secreta.
3. Antes de abrir el registro a todo el mundo, activa la confirmación por correo y configura un servicio de envío.

La estructura del código y las decisiones técnicas están en el [README en inglés](README.md#how-it-is-built).

## Límites conocidos

- Todavía no se puede recuperar la contraseña, porque hace falta un servicio de correo.
- Las imágenes del tablero se quedan en el dispositivo donde se añadieron.
- Una web no puede crear widgets de pantalla de inicio, así que en el móvil hay un icono.

## Autora

Linshan Yang Liu · linshanyang8@gmail.com
