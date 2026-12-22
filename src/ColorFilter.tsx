import type { FilterParams } from "./display";

const f = (n: number) => Number(n.toFixed(4));

/**
 * Filtro SVG che riproduce la correzione colore della GPU: gamma → contrasto/luminosità per canale,
 * poi vibranza (saturazione) e tonalità. Si applica con `filter: url(#id)` a tutto ciò che è "sullo schermo".
 */
export function ColorFilter({ id, params }: { id: string; params: FilterParams | null }) {
  if (!params) return null;
  const { exponent: e, slope: s, intercept: i } = params;
  return (
    <svg className="svg-defs" width="0" height="0" aria-hidden focusable="false">
      <defs>
        <filter key={id} id={id} colorInterpolationFilters="sRGB" x="0" y="0" width="1" height="1">
          <feComponentTransfer>
            <feFuncR type="gamma" amplitude="1" exponent={f(e[0])} offset="0" />
            <feFuncG type="gamma" amplitude="1" exponent={f(e[1])} offset="0" />
            <feFuncB type="gamma" amplitude="1" exponent={f(e[2])} offset="0" />
          </feComponentTransfer>
          <feComponentTransfer>
            <feFuncR type="linear" slope={f(s[0])} intercept={f(i[0])} />
            <feFuncG type="linear" slope={f(s[1])} intercept={f(i[1])} />
            <feFuncB type="linear" slope={f(s[2])} intercept={f(i[2])} />
          </feComponentTransfer>
          <feColorMatrix type="saturate" values={String(f(params.saturation))} />
          <feColorMatrix type="hueRotate" values={String(f(params.hue))} />
        </filter>
      </defs>
    </svg>
  );
}
