# Entreclase

Cuaderno universitario para Android y web. Reúne el horario, las entregas, las notas, los apuntes y la bitácora de tesis.

[Aplicación web](https://folio-universidad.vercel.app) · [Instalar en Android](https://github.com/3xotiC777/Universidad/releases/latest/download/Entreclase.apk) · [Versiones](https://github.com/3xotiC777/Universidad/releases)

## Usar Entreclase

1. Crea tu cuenta con correo y contraseña. El proyecto admite registro inmediato. Completa tu nombre, universidad, área, carrera y las fechas de tu semestre.
2. En **Horario**, pulsa **+** para leer una imagen o introducir bloques manualmente. Revisa los días y horas y guarda. Cada materia aparece en **Materias**. Desde Android puedes activar el aviso diez minutos antes de clase. Para avisos puntuales, permite las alarmas exactas en **Mi perfil**.
3. En cada materia puedes añadir trabajos, apuntes con foto y calificaciones. Las notas van de 0 a 5. Una definitiva reemplaza el promedio simple de los parciales de su materia. El promedio del semestre da el mismo peso a cada materia calificada.
4. En **Tesis**, registra el objetivo, los avances, las fotos y los recordatorios. La bitácora admite observaciones, masa, volumen, temperatura, concentración, pH, tiempo, longitud y conteos con sus unidades.
5. Abre **Equipo** en una materia o tesis para generar una invitación válida durante 48 horas. Los compañeros pegan el código en **Unirme a un equipo**. Cada integrante conserva sus notas y horario personales.

Android reconoce el texto con el modelo de ML Kit incluido en el APK. La web descarga el motor y el idioma de Tesseract al usar el lector por primera vez. Las imágenes del horario se procesan en el dispositivo. Los apuntes y avances con fotos usan un bucket privado, compresión JPEG y enlaces temporales. La sincronización requiere conexión.

Los avisos son locales en Android. Los cambios de un compañero se incorporan al sincronizar la app. El sistema mantiene hasta 450 avisos próximos y repone la lista al volver a abrir Entreclase.

## Desarrollo

Requiere Node.js 24, npm y, para Android, JDK 21 y Android SDK 35.

```sh
npm ci
npm run dev
npm test
npm run build
npm run android:sync
```

La migración de `supabase/migrations` reproduce las tablas, índices, políticas RLS, funciones de equipo, publicación Realtime y bucket del proyecto `qkqzqagvxaiwureyxsra`. El cliente usa la clave publicable. La tabla de invitaciones está en un esquema privado sin acceso directo para los clientes.

El catálogo local combina denominaciones de pregrado del Ministerio de Educación de Colombia y programas adicionales. Admite escribir carreras de otros países o programas recientes. Para regenerarlo ejecuta `node scripts/catalogo.mjs`. [Datos del Ministerio de Educación](https://www.datos.gov.co/Educaci-n/MEN_MATRICULA_ESTADISTICA_ES/5wck-szir)

## Publicar actualizaciones

Vercel publica la web desde la rama `main` en el proyecto `diego-1769/folio-universidad`. Desde la versión 1.1.1, Entreclase busca actualizaciones al abrir la app Android, incluso antes de iniciar sesión. Si encuentra una versión nueva, descarga el APK, comprueba su SHA-256 y abre el instalador. Si Android pide permiso de instalación, toca **Permitir instalación** y vuelve a la app. Confirma **Actualizar** en Android para conservar tus datos. Puedes posponer la instalación con **Ahora no**.

Para distribuir otra versión desde Windows:

1. Actualiza la versión `x.y.z` en `package.json` y `package-lock.json`. En `android/app/build.gradle` usa el mismo `versionName` e incrementa `versionCode`.
2. Ejecuta las pruebas, confirma los cambios y sube el commit a GitHub. Crea la etiqueta `vX.Y.Z` en ese commit y súbela.
3. Define `JAVA_HOME` y `ANDROID_HOME` y ejecuta `.\scripts\android-release.ps1 -Publish`. El script guarda el APK firmado en `release/Entreclase.apk`. Al publicar incluye una copia idéntica llamada `Folio.apk` para que quienes instalaron versiones hasta la 1.0.3 puedan actualizar desde la app.

La firma de producción está en `%LOCALAPPDATA%\Folio\Signing\folio-release.p12`. Su contraseña se guarda protegida con DPAPI de la cuenta de Windows. Conserva una copia privada del almacén y un respaldo recuperable de la contraseña para migrar de equipo. La misma clave de firma permite que Android acepte versiones futuras.
