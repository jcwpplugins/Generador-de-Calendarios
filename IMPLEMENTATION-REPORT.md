# Informe de implementación

## Incluido

- Aplicación React + TypeScript + Vite responsive.
- Calendario gregoriano dinámico, con semana iniciada en domingo y años bisiestos.
- Selección y edición visual básica independiente de los 12 meses.
- Imágenes en IndexedDB y ajustes de cada año en localStorage.
- Distribución física en A4, hojas seleccionables en vista ampliada y exportación PDF desde la misma composición SVG de impresión a 240 dpi.
- Pruebas unitarias del motor de fechas en `src/calendar.test.ts`.

## Verificación

- `npm run build`: correcto (20/12/2026). Vite muestra una advertencia de bundle superior a 500 kB por `pdf-lib` y dependencias.
- `npm test`: no ejecutable en el entorno usado; el paquete Vitest no está disponible localmente y la instalación desde npm no produjo dependencias. La prueba queda preparada para correr después de `npm install`.

## Pendiente frente al brief

El editor de capas avanzado con arrastre, redimensionado, rotación y propiedades tipográficas no está implementado. Tampoco hay control de encuadre/ajuste de imagen, guías de preview de impresión, reporte de errores de persistencia detallado, ni exportación de fondos WebP. El PDF reproduce la plantilla base vectorial y los fondos PNG/JPEG, pero no incorpora un fondo sólido distinto de la franja superior como fotografía en el área completa. No se creó PDF de ejemplo ni capturas automatizadas.
