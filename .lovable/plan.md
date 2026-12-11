# Sección Música para Cornet

## Experiencia
- Crear `/music` como una página real dentro de Cornet, con la identidad visual Cosmephant 2.0 y el AppShell existente.
- Reproducir canciones o listas mediante el reproductor oficial incrustado de YouTube; aceptar enlaces públicos de YouTube y YouTube Music, validarlos antes de mostrarlos y no extraer audio ni depender de APIs no oficiales.
- Incluir una lista de reproducción en cola con controles para seleccionar y quitar elementos, adaptada a móvil y escritorio.
- La preferencia de búsqueda musical sigue pendiente: partir de añadir enlaces públicos y adaptar esa parte cuando respondas. La cola puede mantenerse en este navegador; no se añadirá otra base de datos ni se tocará Supabase.

## Navegación y compatibilidad
- Añadir la ruta `/music` sin cambiar funcionalidades existentes. La navegación de la aplicación ya contempla el acceso a Música.
- Añadir metadatos propios para la página y estilos limitados a la sección; respetar los temas globales y el diseño de Cosmephant.
- Mantener la reproducción pública mediante enlaces validados; no acceder a contenido privado.

## Detalles técnicos
- Implementar la vista en una ruta TanStack Start y usar el componente Button del proyecto para las acciones.
- Guardar y restaurar la cola con almacenamiento local solo después de la hidratación para evitar diferencias entre servidor y navegador.
- Crear un reproductor oficial de YouTube con dominios permitidos y formato de video/lista; no implementar scraping, extracción de audio ni un backend nuevo.
