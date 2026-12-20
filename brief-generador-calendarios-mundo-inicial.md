# BRIEF TÉCNICO Y FUNCIONAL

## Generador de Calendarios Personalizados --- Mundo Inicial

**Versión:** 1.0\
**Tipo de proyecto:** Aplicación web para diseño y generación de
calendarios imprimibles.\
**Referencia técnica:**
https://github.com/jcwpplugins/generador-tarjetas\
**Referencia visual:** Imagen adjunta `Enero.webp`.

------------------------------------------------------------------------

## 1. Objetivo del proyecto

Desarrollar una aplicación web que permita diseñar, personalizar y
generar calendarios anuales completos en PDF, con una interfaz y un
sistema de edición visual equivalentes a los del Generador de Tarjetas
de referencia.

El usuario debe poder seleccionar un año, configurar el tamaño físico de
los calendarios, editar individualmente los 12 meses, personalizar sus
fondos y elementos visuales, revisar la distribución en hojas A4 y
exportar el resultado a PDF listo para imprimir.

La aplicación debe funcionar en el navegador, sin requerir un backend,
base de datos remota, cuentas de usuario ni servicios externos para las
operaciones principales.

## 2. Repositorio de referencia y estrategia de desarrollo

Repositorio de referencia:

https://github.com/jcwpplugins/generador-tarjetas

Antes de implementar, el agente debe analizar el código fuente y la
arquitectura existente, especialmente:

-   El editor visual de elementos.
-   El sistema de selección, arrastre, redimensionamiento y rotación.
-   La gestión de capas y propiedades.
-   La representación mediante SVG.
-   El cálculo de la distribución física en milímetros.
-   La generación de PDF multipágina.
-   El almacenamiento de la configuración en `localStorage`.
-   El almacenamiento de imágenes en IndexedDB.
-   La validación, los mensajes de error y las pruebas automatizadas.

Se debe reutilizar la arquitectura y las soluciones técnicas que sean
aplicables, evitando reescribir componentes que ya resuelvan
correctamente esas necesidades.

El nuevo proyecto tendrá su propio modelo de datos para calendarios
mensuales. No se debe limitar el resultado a modificar los textos del
generador de tarjetas.

## 3. Interfaz principal

La interfaz debe ser clara, responsive y estar optimizada para trabajar
en computadoras, sin impedir su uso en dispositivos móviles.

### 3.1. Barra superior de configuración general

En la parte superior de la aplicación se deben mostrar los siguientes
controles:

**A. Orientación de la hoja**

Selector con dos opciones:

-   Vertical.
-   Horizontal.

La orientación determina la distribución de los calendarios sobre las
hojas A4 de impresión. Al cambiarla, se recalculan automáticamente la
cuadrícula, la cantidad de calendarios por página y la paginación.

**B. Tamaño del calendario**

Dos campos numéricos editables, expresados en milímetros:

-   Ancho (mm).
-   Alto (mm).

Estos campos determinan las dimensiones físicas de cada calendario
mensual.

Validar que las dimensiones sean positivas y que el calendario pueda
colocarse dentro del área imprimible.

**C. Selector de año**

Selector numérico de año que permita elegir el año que se desea generar.

Al cambiar el año, la aplicación debe recalcular automáticamente las
fechas, los días de la semana, los días de cada mes y la distribución de
las semanas de enero a diciembre.

El cambio de año no debe eliminar las personalizaciones visuales de los
meses que ya estén configurados.

**D. Navegación mensual**

Debe existir un acceso visual a los 12 meses para seleccionar cuál se
desea editar.

Cada mes debe identificarse por su nombre en español y ofrecer acceso
directo a su editor.

Se recomienda mostrar una miniatura de cada mes y un indicador de si
contiene personalizaciones.

## 4. Diseño base de cada calendario mensual

La referencia visual es la imagen adjunta `Enero.webp`.

Cada calendario debe generarse automáticamente utilizando una estructura
visual similar a la siguiente:

### 4.1. Zona superior: fotografía o imagen principal

Una imagen horizontal ocupa la zona superior del calendario.

Debe poder:

-   Cargar una imagen desde el dispositivo.
-   Sustituirla por otra imagen.
-   Ajustar su posición.
-   Redimensionarla.
-   Recortarla o modificar su modo de ajuste.
-   Rotarla.
-   Ajustar su transparencia.
-   Voltearla horizontal o verticalmente, siguiendo las posibilidades
    del editor de referencia.

La imagen debe ser un elemento independiente y editable.

### 4.2. Zona inferior: encabezado del mes

La composición inferior debe incluir:

-   El año en una zona destacada.
-   El nombre del mes en español.
-   Una línea o elemento decorativo opcional.
-   Un área para notas.
-   La cuadrícula del calendario mensual.

El año y el nombre del mes deben ser elementos de texto editables, pero
sus valores iniciales deben generarse automáticamente a partir del año y
mes seleccionados.

El diseño debe mantener una distribución visual semejante a la
referencia, con el encabezado y el espacio para notas en la zona
izquierda y la cuadrícula de fechas en la zona derecha cuando las
dimensiones lo permitan.

Si el tamaño de la tarjeta es reducido, se debe priorizar una
distribución legible y mostrar una advertencia si no es posible
conservar la composición recomendada.

### 4.3. Cuadrícula de fechas

La cuadrícula debe generarse dinámicamente mediante un calendario real,
nunca mediante una imagen fija.

Los días de la semana, en el orden mostrado en la referencia, serán:

-   Dom
-   Lun
-   Mar
-   Mié
-   Jue
-   Vie
-   Sáb

Cada mes debe calcular correctamente:

-   El día de la semana en el que comienza.
-   La cantidad de días del mes.
-   La posición de cada fecha en su celda.
-   El número de semanas que necesita.
-   Los años bisiestos.
-   Los cambios de año y los meses que empiezan o terminan en distintos
    días de la semana.

El calendario debe seguir el calendario gregoriano.

Las celdas vacías anteriores al primer día y posteriores al último día
deben mostrarse correctamente cuando correspondan.

Las fechas deben ser datos reales asociados al mes, no textos estáticos
que puedan quedar incorrectos al cambiar el año.

### 4.4. Área de notas

Cada mes debe disponer de un área para notas, inspirada en la
referencia.

Debe ser posible:

-   Mostrar u ocultar el área.
-   Cambiar su posición y dimensiones.
-   Editar su título.
-   Modificar sus colores y bordes.
-   Agregar textos adicionales.

El área de notas es un elemento visual editable. No es necesario
implementar inicialmente una agenda digital con eventos o recordatorios.

## 5. Editor visual de cada mes

El editor debe ofrecer las mismas capacidades esenciales del generador
de tarjetas de referencia.

### 5.1. Agregar elementos

El usuario debe poder agregar:

-   Imágenes decorativas.
-   Fotografías.
-   Textos.
-   Elementos de texto estático.
-   Elementos gráficos simples, si pueden incorporarse sin complejidad
    excesiva.

El usuario debe poder seleccionar un elemento y modificar únicamente sus
propiedades.

### 5.2. Manipulación visual

Para cada elemento compatible, implementar:

-   Selección visual.
-   Arrastre con el ratón o mediante interacción táctil.
-   Redimensionamiento mediante controles en las esquinas.
-   Rotación mediante un control visual.
-   Ajuste de posición horizontal y vertical.
-   Centrado horizontal y vertical.
-   Control de transparencia.
-   Control de visibilidad.
-   Eliminación.
-   Orden de capas.
-   Ajustes numéricos precisos cuando correspondan.

Las coordenadas y dimensiones deben expresarse en milímetros,
manteniendo la coherencia entre el editor, la vista previa y el PDF.

### 5.3. Propiedades del texto

Cada texto debe permitir modificar:

-   Contenido.
-   Familia tipográfica.
-   Tamaño.
-   Color.
-   Negrita y cursiva cuando la fuente las admita.
-   Posición.
-   Rotación.
-   Transparencia.
-   Alineación.

Los textos largos deben gestionarse de forma controlada, evitando que se
recorten silenciosamente o se salgan del área imprimible.

### 5.4. Edición de los elementos propios del calendario

Además de los elementos decorativos, deben poder personalizarse los
componentes específicos del calendario:

-   Año.
-   Nombre del mes.
-   Encabezados de los días de la semana.
-   Números de los días.
-   Fondo de la cuadrícula.
-   Bordes y separadores de las celdas.
-   Colores de los números.
-   Área de notas.

Las fechas deben permanecer vinculadas a los datos del calendario.
Cambiar su estilo no debe modificar la fecha real que representan.

Se debe permitir modificar las propiedades visuales de los números de
los días sin convertir el calendario en una imagen estática.

## 6. Fondos independientes para los 12 meses

Esta es una de las diferencias principales respecto al generador de
tarjetas.

Cada mes debe tener su propia configuración de fondo.

Para cada uno de los 12 meses, el usuario debe poder seleccionar:

**Modo imagen** - Subir una imagen. - Sustituirla. - Ajustar su
encuadre. - Elegir entre cubrir el área o contener la imagen. -
Controlar la posición y las dimensiones según las posibilidades del
editor.

**Modo color** - Seleccionar un color sólido. - Modificarlo en cualquier
momento. - Trabajar sin necesidad de subir una imagen.

La selección de fondo de un mes no debe modificar los fondos de los
demás.

Ejemplo:

-   Enero: fotografía de una actividad escolar.
-   Febrero: fondo rosado.
-   Marzo: fotografía de estudiantes.
-   Abril: fondo celeste.
-   Los demás meses: configuraciones independientes.

Las imágenes y los colores deben persistir al cambiar de mes, modificar
el año o recargar la aplicación.

La aplicación debe distinguir entre la configuración visual de cada mes
y los controles generales de impresión.

## 7. Independencia entre los 12 meses

Cada mes debe contar con un modelo de datos independiente.

La estructura conceptual debe incluir:

-   Identificador del mes.
-   Año y número de mes.
-   Configuración del fondo.
-   Elementos gráficos.
-   Elementos de texto.
-   Propiedades visuales.
-   Posiciones y dimensiones.
-   Orden de las capas.
-   Configuración del área de notas.
-   Estilos de la cuadrícula.
-   Configuración visual de los días.

Las fechas y la distribución de la cuadrícula deben derivarse del año y
el mes, no guardarse como una colección de fechas fijas que quede
desactualizada.

Los meses deben compartir el motor de edición, pero no sus fondos,
elementos ni personalizaciones.

Si el usuario modifica la fotografía de enero, febrero debe permanecer
intacto.

Si el usuario modifica el color de los números de marzo, el estilo de
abril no debe cambiar.

## 8. Almacenamiento local: requisito obligatorio

La persistencia debe implementar el mismo enfoque utilizado por el
generador de tarjetas de referencia.

No se debe añadir un backend ni una base de datos remota para resolver
el guardado de diseños.

### 8.1. `localStorage`

Utilizar `localStorage` para guardar la configuración general y los
datos estructurados del proyecto, incluyendo:

-   Año seleccionado.
-   Orientación de la hoja.
-   Ancho y alto del calendario.
-   Configuración de impresión.
-   Configuración de los 12 meses.
-   Elementos y capas.
-   Textos.
-   Colores.
-   Posiciones.
-   Dimensiones.
-   Rotaciones.
-   Transparencias.
-   Estilos de los días.
-   Configuración de las áreas de notas.
-   Estado de visibilidad de los elementos.

### 8.2. IndexedDB

Utilizar IndexedDB para guardar las imágenes y los archivos binarios que
no conviene almacenar en `localStorage`.

Como mínimo:

-   Fondos de los 12 meses.
-   Imágenes decorativas de cada mes.

Cada archivo debe estar asociado de forma estable al mes y al elemento
correspondiente.

No almacenar imágenes como cadenas Base64 dentro de `localStorage` si
pueden conservarse como archivos binarios en IndexedDB.

### 8.3. Guardado automático

Implementar guardado automático al realizar cambios, evitando
operaciones innecesarias en cada movimiento del ratón.

Debe existir un mecanismo de control para impedir que una escritura
pendiente sobrescriba una configuración más reciente.

La aplicación debe restaurar la configuración al recargar la página.

### 8.4. Restauración y errores

Implementar:

-   Restauración del proyecto al iniciar.
-   Valores predeterminados para una primera visita.
-   Validación de datos guardados.
-   Manejo de configuraciones antiguas o incompletas.
-   Tratamiento de errores de almacenamiento.
-   Mensajes comprensibles si una imagen no puede recuperarse.
-   Acción para restablecer la configuración inicial con confirmación.

Restablecer los valores no debe provocar la eliminación accidental de
datos sin advertencia.

### 8.5. Persistencia por año

La configuración debe estar asociada al año seleccionado.

Al cambiar de año, se debe generar el calendario correspondiente a ese
año sin destruir los diseños personalizados de otros años.

Si todavía no existe una configuración para el nuevo año, se debe crear
una nueva configuración inicial con los 12 meses generados
automáticamente.

El mecanismo de almacenamiento debe permitir recuperar los diseños
previos de otros años dentro del mismo navegador.

No es necesario implementar sincronización entre dispositivos ni cuentas
de usuario.

## 9. Distribución para impresión

La aplicación debe conservar el sistema de distribución física del
generador de tarjetas.

Configuración general:

-   Papel A4.
-   Orientación vertical u horizontal.
-   Ancho y alto de cada calendario en milímetros.
-   Márgenes.
-   Separación horizontal.
-   Separación vertical.
-   Centrado de la cuadrícula.
-   Líneas de corte opcionales.

El motor debe calcular cuántos calendarios caben por página y cuántas
páginas se necesitan para imprimir los 12 calendarios.

La distribución debe respetar el tamaño físico configurado.

La cantidad de calendarios por página no debe estar fijada en el código:
debe calcularse a partir de las dimensiones, la orientación, los
márgenes y las separaciones.

Si un calendario no cabe físicamente en el área imprimible, se debe
mostrar un error claro y bloquear la exportación hasta corregirlo.

El sistema debe evitar solapamientos, calendarios fuera de la hoja,
páginas vacías y pérdida de meses.

## 10. Vista previa

Implementar una vista previa basada en SVG, siguiendo el enfoque de la
aplicación de referencia.

Debe permitir:

-   Ver el mes seleccionado en su tamaño físico.
-   Cambiar entre los 12 meses.
-   Revisar el diseño completo.
-   Visualizar la distribución de impresión.
-   Navegar entre páginas.
-   Mostrar miniaturas.
-   Aplicar zoom.
-   Mostrar u ocultar guías y líneas de corte.
-   Revisar los márgenes y las dimensiones.

La vista previa debe actualizarse al cambiar el año, el diseño, el
fondo, los elementos o las dimensiones.

El resultado mostrado debe coincidir con el PDF en cuanto a geometría,
posiciones, colores y tipografía.

## 11. Exportación a PDF

Generar un documento PDF multipágina listo para imprimir.

Requisitos:

-   Páginas A4 con dimensiones físicas exactas.
-   Orientación seleccionada por el usuario.
-   Distribución automática de los 12 calendarios.
-   Fechas correctas para el año elegido.
-   Fondos independientes por mes.
-   Imágenes incorporadas al documento.
-   Textos y elementos gráficos reproducidos correctamente.
-   Líneas de corte opcionales.
-   Conservación de las dimensiones físicas.
-   Nombre de archivo descriptivo, por ejemplo `calendario_2027.pdf`.

La exportación debe funcionar sin necesidad de enviar las imágenes o los
diseños a un servidor.

Debe validarse el documento antes de descargarlo.

Si el PDF no puede generarse, se debe mostrar el motivo y conservar el
diseño del usuario.

## 12. Diseño de la interfaz

La interfaz debe mantener una estructura sencilla, con controles
accesibles y sin saturar el espacio de edición.

Se recomienda organizar las herramientas en las siguientes secciones:

-   **General:** orientación, dimensiones y año.
-   **Meses:** navegación entre enero y diciembre.
-   **Fondo:** imagen o color del mes activo.
-   **Elementos:** textos, imágenes y capas.
-   **Calendario:** estilos de fechas, días y cuadrícula.
-   **Impresión:** márgenes, separaciones y líneas de corte.
-   **Vista previa:** revisión del resultado.
-   **Exportar:** generación del PDF.

Las propiedades del elemento seleccionado deben mostrarse en un panel
contextual o mediante controles flotantes, siguiendo el comportamiento
del editor de referencia.

La interfaz debe adaptarse a pantallas pequeñas y conservar una
experiencia funcional en dispositivos táctiles.

## 13. Arquitectura y tecnologías

Tomar como referencia la arquitectura del repositorio existente y
conservar sus tecnologías cuando resulten adecuadas.

Tecnologías previstas:

-   React.
-   TypeScript.
-   Vite.
-   SVG para el editor y la vista previa.
-   `pdf-lib` para la exportación PDF.
-   `fontkit` si se requiere mantener el tratamiento tipográfico del
    proyecto de referencia.
-   `localStorage` para configuración estructurada.
-   IndexedDB para imágenes.
-   Vitest y Testing Library para pruebas.

El agente debe inspeccionar las dependencias existentes antes de agregar
otras nuevas.

No incorporar una base de datos remota, autenticación, API propia ni un
backend para funcionalidades que puedan ejecutarse localmente.

## 14. Validaciones y tratamiento de errores

La aplicación debe detectar, como mínimo:

-   Año no válido.
-   Dimensiones negativas, nulas o no numéricas.
-   Calendario demasiado grande para la hoja.
-   Imagen inválida o no compatible.
-   Elementos fuera de los límites permitidos.
-   Datos de configuración incompletos.
-   Errores de lectura o escritura en IndexedDB.
-   Fallos durante la generación del PDF.
-   Inconsistencias entre los datos del mes y la cuadrícula generada.

Las validaciones deben distinguir entre errores bloqueantes y
advertencias.

Los errores bloqueantes impiden exportar un documento incorrecto. Las
advertencias informan de posibles problemas sin borrar ni modificar
automáticamente el trabajo del usuario.

## 15. Pruebas automatizadas obligatorias

El agente debe crear pruebas unitarias, de integración y de interfaz.

### Calendario y fechas

-   Los 12 meses se generan automáticamente.
-   Los años bisiestos se calculan correctamente.
-   Enero y diciembre respetan los cambios de año.
-   Los días de la semana coinciden con las fechas reales.
-   La cuadrícula muestra la cantidad correcta de días.
-   El orden de los días comienza en domingo.

### Independencia de los meses

-   Cada mes conserva su propio fondo.
-   Cambiar el fondo de un mes no afecta a los demás.
-   Los elementos y textos se mantienen independientes.
-   Cambiar de año no destruye las configuraciones anteriores.
-   Las modificaciones permanecen al recargar la página.

### Editor visual

-   Añadir, seleccionar y eliminar elementos.
-   Arrastrar y redimensionar.
-   Rotar y centrar.
-   Modificar estilos.
-   Cambiar el orden de las capas.
-   Mostrar y ocultar elementos.
-   Mantener la coherencia entre el editor y la vista previa.

### Almacenamiento

-   Guardado automático de los cambios.
-   Recuperación de la configuración.
-   Recuperación de las imágenes.
-   Manejo de datos incompletos o corruptos.
-   Persistencia independiente por año.

### Impresión y PDF

-   Orientación vertical y horizontal.
-   Cálculo correcto de la distribución.
-   Ausencia de solapamientos.
-   Dimensiones físicas correctas.
-   Inclusión de los 12 meses.
-   Fechas correctas en el PDF.
-   Fondos e imágenes incorporados.
-   Líneas de corte correctas.
-   Rechazo de documentos inválidos.

## 16. Criterios de aceptación

El proyecto se considerará funcional cuando se cumplan todos los
siguientes puntos:

1.  El usuario puede seleccionar el año y se generan automáticamente los
    12 meses con sus fechas correctas.
2.  Puede cambiar la orientación de la hoja entre vertical y horizontal.
3.  Puede configurar el ancho y alto del calendario en milímetros.
4.  Puede editar cada mes de manera independiente.
5.  Puede seleccionar una imagen o un color diferente para cada mes.
6.  Puede añadir, mover, redimensionar, rotar y eliminar elementos.
7.  Los cambios de un mes no afectan a los demás.
8.  El proyecto se guarda automáticamente mediante `localStorage` e
    IndexedDB.
9.  Al recargar la página, se recuperan los diseños y las imágenes.
10. Al cambiar de año, se generan las fechas correctas sin perder las
    personalizaciones de otros años.
11. La vista previa coincide con la distribución y las dimensiones del
    PDF.
12. Se puede exportar un PDF A4 con los 12 meses y sus fondos
    correspondientes.
13. La aplicación funciona sin backend ni base de datos remota.
14. Las pruebas automatizadas pasan y la compilación de producción
    termina correctamente.

## 17. Entregables del agente

El agente debe entregar:

-   Código fuente completo.
-   Aplicación funcional.
-   README con instalación, ejecución y compilación.
-   Especificación funcional actualizada.
-   Documentación de la estructura de almacenamiento.
-   Pruebas automatizadas.
-   Informe de resultados de las pruebas.
-   PDF de ejemplo de un año completo.
-   Capturas de la interfaz y de la vista previa.
-   Registro de tareas realizadas y decisiones técnicas.

El agente debe trabajar por etapas, registrar sus avances y ejecutar las
pruebas después de cada bloque funcional importante.

No debe declarar finalizado el proyecto si solo existe una maqueta
visual, si el PDF contiene fechas incorrectas o si el almacenamiento
local no funciona.

## 18. Orden recomendado de implementación

**Fase 1. Base del proyecto:** análisis del repositorio, arquitectura,
modelo de datos y configuración general.

**Fase 2. Motor de calendario:** generación automática de los 12 meses,
cálculo de fechas y años bisiestos.

**Fase 3. Editor mensual:** fondo independiente, textos, imágenes, capas
y manipulación visual.

**Fase 4. Persistencia:** almacenamiento local de las configuraciones y
de las imágenes, con recuperación por año.

**Fase 5. Impresión:** cálculo de la distribución en A4, vista previa
SVG y exportación PDF.

**Fase 6. Validación:** pruebas automatizadas, corrección de errores,
comprobación del PDF y documentación.

El agente debe priorizar la exactitud de las fechas, la independencia de
los diseños mensuales, la persistencia y la fidelidad del PDF antes de
añadir funciones opcionales.

------------------------------------------------------------------------

## Instrucción final para el agente

Implementa el Generador de Calendarios de Mundo Inicial siguiendo este
brief y utilizando como referencia el repositorio
`https://github.com/jcwpplugins/generador-tarjetas`.

Inspecciona el código fuente antes de programar. Reutiliza los
componentes y patrones que ya funcionan, especialmente el editor visual,
el motor geométrico, la vista previa SVG, la exportación PDF y el
almacenamiento mediante `localStorage` e IndexedDB.

La aplicación debe generar automáticamente un año completo, mantener los
12 meses editables e independientes, permitir fondos diferentes para
cada mes y guardar los diseños localmente para recuperarlos después.

No sustituyas el calendario real por una imagen fija. No elimines
funcionalidades existentes del editor de referencia sin una
justificación técnica. No implementes un backend si no es necesario.

Completa el proyecto de extremo a extremo, ejecuta las pruebas y
documenta cualquier limitación que no hayas podido resolver.
