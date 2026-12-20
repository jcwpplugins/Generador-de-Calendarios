# Generador de Calendarios · Mundo Inicial

Aplicación web local para diseñar los doce calendarios de un año, con fondos y detalles independientes por mes, cálculo gregoriano y exportación PDF A4.

## Ejecutar

Requiere Node.js 20 o posterior.

```sh
npm install
npm run dev
```

`npm run build` compila TypeScript y genera `dist/`. `npm test` ejecuta las pruebas del motor de fechas.

## Publicación

Cada cambio que se sube a `main` activa GitHub Actions y publica la aplicación en [calendarios.mundo-inicial.com](https://calendarios.mundo-inicial.com/). También se puede iniciar manualmente desde la pestaña **Actions**.

## Uso

Elige año, mes, color o fotografía, texto de notas y acento. Ajusta orientación, dimensiones, márgenes y separación para ver cuántos calendarios caben en cada hoja. Exportar descarga `calendario_AÑO.pdf` con los doce meses y sus fechas calculadas.

Al abrir la aplicación se muestra la página **Mis diseños**, con todos los calendarios creados agrupados por año. Desde ahí se pueden crear varios diseños para un mismo año, duplicarlos, eliminarlos (con confirmación) o abrir cualquiera para editarlo.

Los diseños se guardan de forma independiente: el índice de diseños y cada proyecto estructurado se guardan automáticamente en `localStorage` (`mundo-inicial.calendar.v2.index` y `mundo-inicial.calendar.v2.design.<id>`). Las imágenes de cada diseño se guardan como Blob en IndexedDB (`mundo-inicial-calendar`, almacén `images`) con clave `<idDelDiseño>-<mes>`. Los proyectos de la versión anterior (`mundo-inicial.calendar.v1.*`) se migran automáticamente al primer arranque. No se usa backend.

## Alcance implementado y límites

Incluye editor por mes, color o imagen de fondo con recorte cover y posición independiente, rótulo de notas y acento, controles de impresión, mini vista de distribución, fechas gregorianas y vista ampliada seleccionable por hoja. El PDF rasteriza a 240 dpi el mismo SVG de cada hoja mostrado en la vista de impresión para igualar la composición.

El editor avanzado de capas (arrastrar, girar, redimensionar, tipografía por elemento) y la manipulación del encuadre de la imagen todavía no están implementados. El botón de restablecer mes vuelve a los valores iniciales. La versión inicial guardaba una única configuración activa por año; ahora cada diseño tiene su propio registro y se conserva el historial de diseños por año dentro del mismo navegador.
