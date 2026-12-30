// ثوابت CSS وتفكيك الكتل — مستخرجة حرفياً من verify.mjs
// بادئة المشروع: مصدر واحد، حتى لا يتحقّق الفحص من بادئة قديمة ويمرّ بصمت
export const PREFIX = (process.env.TB_PREFIX || 'tb') + '-';
export const ALLOW = new RegExp(PREFIX.replace('-', '\\-') + 'allow:');
export const KNOWN = new Set('align-items alignment-baseline all animation appearance aspect-ratio backdrop-filter background background-attachment background-color background-image background-position background-repeat background-size block-size border border-block border-block-end border-block-start border-collapse border-color border-image border-inline border-inline-end border-inline-start border-radius border-style border-width bottom box-decoration-break box-shadow box-sizing break-after break-before break-inside caption-side caret-color clear clip clip-path color color-scheme column-count column-gap columns contain contain-intrinsic-size content counter-increment cursor direction display empty-cells fill filter flex flex-basis flex-direction flex-flow flex-grow flex-shrink flex-wrap float font font-family font-feature-settings font-kerning font-optical-sizing font-size font-stretch font-style font-synthesis font-variant font-variant-numeric font-weight gap grid grid-area grid-auto-columns grid-auto-flow grid-auto-rows grid-column grid-row grid-template grid-template-areas grid-template-columns grid-template-rows hanging-punctuation height hyphens inline-size inset inset-block inset-block-end inset-block-start inset-inline inset-inline-end inset-inline-start isolation justify-content justify-items justify-self left letter-spacing line-break line-height list-style list-style-type margin margin-block margin-block-end margin-block-start margin-inline margin-inline-end margin-inline-start marker-offset masks max-block-size max-height max-inline-size max-width min-block-size min-height min-inline-size min-width mix-blend-mode object-fit object-position opacity order outline outline-offset overflow overflow-anchor overflow-wrap overscroll-behavior padding padding-block padding-block-end padding-block-start padding-inline padding-inline-end padding-inline-start page paint-order perspective place-content place-items place-self pointer-events position quotes resize right row-gap scroll-behavior scroll-margin scroll-padding shape-outside size speak src tab-size table-layout text-align text-align-last text-decoration text-decoration-color text-decoration-line text-decoration-thickness text-emphasis text-indent text-justify text-orientation text-overflow text-rendering text-shadow text-transform text-underline-offset top touch-transform transform transform-box transform-origin transition transition-delay transition-duration transition-property transition-timing-function unicode-bidi user-select vertical-align visibility white-space widows width will-change word-break word-spacing word-wrap writing-mode z-index zoom'
  .split(' '));

export function blocks(css) {
  const out = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let m;
  const re = /([^{}]+)\{([^{}]*)\}/g;
  while ((m = re.exec(clean))) {
    const sel = m[1].trim();
    const decls = m[2].split(';').map((d) => d.trim()).filter(Boolean)
      .filter((d) => !d.startsWith('@') && d.includes(':')).map((d) => {
        const i = d.indexOf(':');
        return { prop: d.slice(0, i).trim().toLowerCase(), val: d.slice(i + 1).trim() };
      });
    out.push({ sel, decls });
  }
  return out;
}
