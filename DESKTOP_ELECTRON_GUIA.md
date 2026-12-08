# Guía de escritorio con Electron y actualizaciones automáticas

El proyecto ya incluye toda la compatibilidad para funcionar como aplicación de escritorio con **Electron** y recibir actualizaciones automáticas desde **GitHub Releases** mediante `electron-updater`.

---

## 1. Cómo funciona el actualizador automático

1. Cada vez que lanzás una nueva versión (por ejemplo `v1.0.1`), **GitHub Actions** compila automáticamente el instalador (`.exe` en Windows, `.dmg`/`.zip` en macOS, `.AppImage` en Linux) junto con el archivo de control `latest.yml`.
2. Cuando abrís **Field Protocol // 8** en tu PC, Electron consulta automáticamente la última versión publicada en tu repositorio de GitHub (y también tenés el botón **"Buscar actualizaciones"** en la barra lateral).
3. Si hay una versión más nueva, te muestra **"Descargar vX.Y.Z"** y luego **"Reiniciar e instalar"** para actualizarse sola sin que tengas que bajar el instalador manualmente.

---

## 2. Pasos para activarlo en tu repositorio de GitHub

1. **Descargá el código** del proyecto desde Google AI Studio y subilo a un repositorio tuyo en GitHub (puede ser público; si es privado requiere configurar un token).
2. Abrí el archivo `electron-builder.yml` y reemplazá estos dos valores por los de tu repositorio:
   ```yaml
   publish:
     provider: github
     owner: TU_USUARIO_GITHUB
     repo: TU_REPOSITORIO
   ```
3. Guardá el cambio y subilo a tu rama principal (`main`).
4. En GitHub, entrá a **Settings > Actions > General > Workflow permissions** y asegurate de marcar **Read and write permissions** (para que el flujo pueda crear los Releases automáticamente).

---

## 3. Cómo publicar tu primer instalador y futuras actualizaciones

Cada vez que hagas cambios y quieras enviar una actualización a tu app de escritorio:

1. Subí el número de versión en `package.json` (por ejemplo de `"1.0.0"` a `"1.0.1"`).
2. Creá una etiqueta (`tag`) con esa misma versión y subila a GitHub:
   ```bash
   git add .
   git commit -m "Versión 1.0.1"
   git tag v1.0.1
   git push origin main --tags
   ```
3. En la pestaña **Actions** de tu repositorio en GitHub vas a ver ejecutarse **Publicar app de escritorio (Electron)**. Cuando termine, el instalador ya estará listo para descargar en **Releases** y todas las copias instaladas recibirán la actualización automáticamente.

---

## 4. Cómo probar o compilar en tu propia PC

Si querés probar Electron en tu computadora antes de subir un tag:

```bash
npm install
npm run desktop:prepare
npm --prefix electron install --omit=dev
npm install --no-save electron@33.2.0 electron-builder@25.1.8
npx electron electron/main.cjs
```

Para generar el instalador en tu PC (queda guardado en la carpeta `release/`):

```bash
npm run desktop:prepare
npx electron-builder --config electron-builder.yml
```

---

## 5. Configurar tu clave de Gemini en escritorio

La primera vez que abras la app instalada en tu computadora, creará automáticamente un archivo `.env` en tu carpeta de usuario. Desde el menú superior de la ventana podés hacer clic en **Archivo > Abrir carpeta de configuración (.env)**, pegar tu `GEMINI_API_KEY` y reiniciar la app.
