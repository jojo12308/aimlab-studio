# Aimlab Studio

App web per creare, provare ed esportare **mirini (crosshair)** per giochi FPS, con un pannello **Display** che ricalca il Pannello di controllo NVIDIA: colori del desktop e risoluzione stretched.

## Funzioni

- **Editor mirino** — colore, dimensioni, spessore, contorno, punto centrale, stile a T; anteprima live su scena di gioco.
- **Preset** pronti e **raccolta** dei mirini salvati (localStorage).
- **Display → Colori** — profili rapidi (Predefinito, Competitivo, Vivido, Notturno), canali Tutti/Rosso/Verde/Blu, luminosità, contrasto, gamma, vibranza digitale, tonalità; il filtro si applica a tutta l'anteprima con pulsante **Confronta**.
- **Display → Risoluzione stretched** — monitor e risoluzione di gioco (anche personalizzata), modalità *Proporzioni / A schermo intero / Nessun ridimensionamento / Numero intero*, ridimensionamento su GPU o Display, spunta «Ignora la modalità da giochi e programmi», scorciatoie (Stretch 4:3, Stretch 5:4, Bande nere, Nativo).
- **Schermo intero** — il risultato con colori e stretching applicati riempie tutto lo schermo (Esc per uscire).
- **Esporta setup** — file JSON con mirino + impostazioni Display (formato versione 2).
- Tema chiaro/scuro, interfaccia in italiano, layout responsive.

> **Nota:** è una simulazione: una pagina web non può modificare le impostazioni del driver per altri programmi. L'app applica colori e scaling alla propria anteprima (anche a schermo intero) e ti mostra i valori pronti da copiare con «Copia valori».

## Sviluppo

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output in dist/
npm run preview
```

Per un file unico portabile: dopo `npm run build`, `dist/index.html` (con `dist/images/`) oppure usa la build single-file generata da `vite-plugin-singlefile`.

## Stack

React 19 · TypeScript · Vite 7 · Tailwind CSS 4 · lucide-react · vite-plugin-singlefile
