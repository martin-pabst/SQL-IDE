import type { Rectangle } from "./Router.js";

/** Size of a grid unit in px. Boxes, their distances and the routes of the lines are aligned to this grid. */
export const DiagramUnit = 8;

/**
 * The css variables are set by ThemeManager. The fallbacks are the colors of the light theme; they apply in the
 * downloaded png file, where the variables don't exist.
 */
export const DiagramColors = {
    foreground: "var(--classdiagram-foreground, #000000)",
    background: "var(--classdiagram-background, #ffffff)",
    key: "var(--classdiagram-key, #dbb200)",
    lines: ["#0075dc", "#993f00", "#005c31", "#ff5005", "#2bce48", "#0000ff", "#ffa405", "#ffa8bb", "#740aff", "#990000", "#ff0000"]
        .map((color, index) => `var(--classdiagram-arrow-${index}, ${color})`)
}

const fontFamily = "sans-serif";

export type TextStyle = { fontSize?: number, bold?: boolean, italic?: boolean };

export function createSvgElement<K extends keyof SVGElementTagNameMap>(name: K, parent: Element | null,
    attributes: { [name: string]: string | number } = {}, styles: { [name: string]: string } = {}): SVGElementTagNameMap[K] {

    let element = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (let key in attributes) element.setAttribute(key, "" + attributes[key]);
    // colors with css variables have to be styles: not all browsers accept var(...) in attributes
    for (let key in styles) element.style.setProperty(key, styles[key]);
    parent?.appendChild(element);
    return element;
}

/** y is the position of the baseline */
export function createSvgText(text: string, parent: Element, x: number, y: number, style: TextStyle = {},
    anchor: "start" | "middle" = "start", color: string = DiagramColors.foreground): SVGTextElement {

    let element = createSvgElement("text", parent, {
        x: x, y: y, "text-anchor": anchor, "font-family": fontFamily, "font-size": (style.fontSize ?? 16) + "px",
        "font-weight": style.bold ? "bold" : "normal", "font-style": style.italic ? "italic" : "normal"
    }, { fill: color });
    element.textContent = text;
    return element;
}

export function addTooltip(element: SVGElement, text: string) {
    createSvgElement("title", element).textContent = text;
}

let measureContext: CanvasRenderingContext2D;

export function getTextWidth(text: string, style: TextStyle = {}): number {
    measureContext ??= document.createElement("canvas").getContext("2d");
    measureContext.font = `${style.italic ? "italic " : ""}${style.bold ? "bold " : ""}${style.fontSize ?? 16}px ${fontFamily}`;
    return measureContext.measureText(text).width;
}

/** Key symbol (16 x 16 px) like assets/icons/light/key.svg */
export function createKeySymbol(parent: Element, x: number, y: number) {
    let group = createSvgElement("g", parent, { transform: `translate(${x} ${y})` });
    createSvgElement("circle", group, { cx: 7, cy: 4.5, r: 2.44, "stroke-width": 2 }, { fill: "none", stroke: DiagramColors.key });
    createSvgElement("path", group, { d: "M 6 7.5 h 2 v 3.5 h 2 v 2 h -4 z" }, { fill: DiagramColors.key });
}

export function rectanglesOverlap(r1: Rectangle, r2: Rectangle): boolean {
    return r1.left < r2.left + r2.width && r2.left < r1.left + r1.width && r1.top < r2.top + r2.height && r2.top < r1.top + r1.height;
}
