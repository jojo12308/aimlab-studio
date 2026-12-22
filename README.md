# Aimlab Studio

App web per creare, provare ed esportare **mirini (crosshair)** per giochi FPS, con un pannello **Display** che ricalca il Pannello di controllo NVIDIA: colori del desktop e risoluzione stretched.

## 🔗 Provala online

**<https://jojo12308.github.io/aimlab-studio/>**

La pagina GitHub Pages pubblica un unico file `index.html` autonomo — HTML, CSS, JavaScript e sfondo sono tutti incorporati: funziona anche scaricandolo e aprendolo con doppio clic, senza rete (i font Google se assenti degradano a font di sistema).

## Funzioni

- **Editor mirino** — colore, dimensioni, spessore, contorno, punto centrale, stile a T; anteprima live su scena di gioco.
- **Preset** pronti e **raccolta** dei mirini salvati nel browser (localStorage).
- **Display → Colori** — profili rapidi (Predefinito, Competitivo, Vivido, Notturno), canali Tutti/Rosso/Verde/Blu, luminosità, contrasto, gamma, vibranza digitale, tonalità; il filtro si applica a tutta l'anteprima con pulsante **Confronta**.
- **Display → Risoluzione stretched** — monitor e risoluzione di gioco (anche personalizzata), modalità *Proporzioni / A schermo intero / Nessun ridimensionamento / Numero intero*, ridimensionamento su GPU o Display, spunta «Ignora la modalità da giochi e programmi», scorciatoie (Stretch 4:3, Stretch 5:4, Bande nere, Nativo).
- **Schermo intero** — il risultato con colori e stretching applicati riempie tutto lo schermo (Esc per uscire).
- **Esporta setup** — file JSON con mirino + impostazioni Display (formato versione 2).
- Tema chiaro/scuro, interfaccia in italiano, layout responsive.

> **Nota:** è una simulazione. Una pagina web non può modificare le impostazioni del driver per altri programmi: l'app applica colori e scaling alla propria anteprima (anche a schermo intero) e mostra i valori pronti da copiare con «Copia valori».

## Sviluppo

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output in dist/
npm run preview
```

### Artefatto HTML singolo

La build usa [`vite-plugin-singlefile`](https://github.com/richardtallent/vite-plugin-singlefile) per incorporare JavaScript e CSS in `dist/index.html`; le immagini nella cartella `public/` (copiate tali e quali da Vite) restano esterne. Per incorporare anche quelle e ottenere un unico file portabile:

```bash
npm run artifact
# → aimlab-studio.html  (alla radice del progetto)
```

Oppure, su una build già pronta:

```bash
node scripts/inline-artifact.mjs dist/index.html aimlab-studio.html
```

### Aggiornare GitHub Pages

Il sito è servito dal branch **`gh-pages`** (root del repository) che contiene il solo `index.html` generato come artefatto singolo. Per ripubblicare dopo una modifica:

```bash
npm run artifact
# quindi aggiorna il branch gh-pages con aimlab-studio.html rinominato index.html
```

## Stack

React 19 · TypeScript · Vite 7 · Tailwind CSS 4 · lucide-react · vite-plugin-singlefile
