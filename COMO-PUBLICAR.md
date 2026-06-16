# Publicar Breathy en GitHub Pages (paso a paso)

Tu app es 100% estática y ya es una **PWA** (se instala como app y funciona sin conexión).
Estos pasos la dejan en una **URL fija que no se cae**. No hace falta saber programar.

> Importante: los datos (ánimo, hábitos, diario…) se guardan **en tu móvil**, no en internet.
> Son privados y van contigo. Si borras los datos del navegador o cambias de móvil, se pierden.

## 1. Crear cuenta en GitHub (si no tienes)
- Ve a https://github.com → **Sign up**. Es gratis.

## 2. Crear el repositorio
- Pulsa **+ → New repository**.
- **Repository name:** `breathy`
- Marca **Public** y pulsa **Create repository**.

## 3. Subir los archivos
- En la página del repo, pulsa **uploading an existing file** (o **Add file → Upload files**).
- Abre la carpeta `breathy/app-nueva` en tu ordenador y **selecciona TODOS los archivos de dentro**
  (no la carpeta, sino su contenido):
  - `index.html`, `styles.css`, `app.js`, `server.js`
  - `manifest.webmanifest`, `sw.js`, `.nojekyll`
  - `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`
- Arrástralos a la página de GitHub y pulsa **Commit changes**.

  > Si no ves el archivo `.nojekyll` al seleccionar, no pasa nada crítico; pero mejor
  > súbelo (en Windows, en el explorador activa "Elementos ocultos" para verlo).

## 4. Activar GitHub Pages
- En el repo: **Settings** (arriba) → en el menú lateral, **Pages**.
- En **Source**, elige **Deploy from a branch**.
- En **Branch**, elige **main** y carpeta **/ (root)** → **Save**.
- Espera ~1 minuto y recarga: aparecerá tu URL, del estilo:
  **https://TU-USUARIO.github.io/breathy/**

## 5. Instalarla en el móvil
- Abre esa URL en el móvil (Chrome en Android, Safari en iPhone).
- **Android (Chrome):** menú ⋮ → *Añadir a pantalla de inicio* / *Instalar app*.
- **iPhone (Safari):** botón Compartir → *Añadir a pantalla de inicio*.
- Quedará con su icono y se abrirá a pantalla completa, como una app.

## Cuando cambie el diseño o el código
1. Sube de nuevo los archivos modificados (Add file → Upload files → Commit).
2. En `sw.js`, sube el número de versión (`const CACHE = "breathy-v2"`, luego v3…) para que
   los móviles cojan la versión nueva en vez de la cacheada.

## Probar en tu ordenador antes de publicar
En la carpeta `app-nueva`:  `node server.js`  → abre http://localhost:3300
