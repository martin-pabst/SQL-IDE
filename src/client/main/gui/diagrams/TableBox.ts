import type { DiagramColumn, DiagramTable } from "./DatabaseDiagramModel.js";
import { addTooltip, createKeySymbol, createSvgElement, createSvgText, DiagramColors, DiagramUnit, getTextWidth } from "./DiagramSvg.js";
import type { Rectangle } from "./Router.js";

export type TableBoxOptions = {
    withTypes: boolean,
    withForeignKeys: boolean
}

export interface TableBoxListener {
    onBoxMoved(box: TableBox): void;
    onBoxDropped(box: TableBox): void;
    onBoxToggled(box: TableBox): void;
    onBoxClicked(box: TableBox): void;
}

const headerHeight = 4 * DiagramUnit;
const lineHeight = 20;
const paddingX = 10;
const paddingY = 5;
const keyWidth = 18;
const maxTypeLength = 40;

/** Pointer movements up to this distance (px) are part of a click. */
const clickTolerance = 4;

/**
 * Box of a table in the database diagram. It looks like the classes in the class diagram of the Online-IDE: collapsed it
 * only shows the table's name, the small triangle at the top right expands it.
 */
export class TableBox {

    element: SVGGElement;

    /** in grid units (DiagramUnit) */
    left: number = 0;
    top: number = 0;
    width: number = 0;
    height: number = 0;

    expanded: boolean = false;

    constructor(parent: Element, public table: DiagramTable, private listener: TableBoxListener) {
        this.element = createSvgElement("g", parent, { class: "jo_diagram-box" });
        this.initDragging();
    }

    getRectangle(): Rectangle {
        return { left: this.left, top: this.top, width: this.width, height: this.height };
    }

    moveTo(left: number, top: number) {
        this.left = left;
        this.top = top;
        this.element.setAttribute("transform", `translate(${left * DiagramUnit} ${top * DiagramUnit})`);
    }

    bringToFront() {
        // moving the element in the DOM would release the pointer capture
        if (this.element.parentElement?.lastElementChild != this.element) this.element.parentElement?.appendChild(this.element);
    }

    remove() {
        this.element.remove();
    }

    render(options: TableBoxOptions) {

        let columns = !this.expanded ? [] : this.table.columns.filter(c => options.withForeignKeys || !c.isForeignKey || c.isPrimaryKey);
        let texts = columns.map(c => this.getColumnTexts(c, options));
        let textLeft = paddingX + (columns.some(c => c.isPrimaryKey) ? keyWidth : 0);

        let width = Math.max(getTextWidth(this.table.name, { bold: true }) + 2 * paddingX + 8,
            ...texts.map((t, i) => textLeft + getTextWidth(t.name + t.type, { italic: columns[i].isForeignKey }) + paddingX));
        let height = headerHeight + (this.expanded ? columns.length * lineHeight + 2 * paddingY : 0);

        this.width = Math.ceil(width / DiagramUnit);
        this.height = Math.ceil(height / DiagramUnit);
        width = this.width * DiagramUnit;
        height = this.height * DiagramUnit;

        this.element.replaceChildren();

        createSvgElement("rect", this.element, { width: width, height: height, "stroke-width": 1.9 },
            { fill: DiagramColors.background, stroke: DiagramColors.foreground });

        createSvgText(this.table.name, this.element, width / 2, 21, { bold: true }, "middle");

        if (this.expanded) {
            createSvgElement("line", this.element, { x1: 0, y1: headerHeight, x2: width, y2: headerHeight, "stroke-width": 1.9 },
                { stroke: DiagramColors.foreground });
        }

        columns.forEach((column, i) => {
            let y = headerHeight + paddingY + i * lineHeight;
            if (column.isPrimaryKey) createKeySymbol(this.element, paddingX - 3, y + 2);

            let text = createSvgText("", this.element, textLeft, y + 15, { italic: column.isForeignKey });
            let name = createSvgElement("tspan", text, column.isPrimaryKey ? { "text-decoration": "underline" } : {});
            name.textContent = texts[i].name;
            createSvgElement("tspan", text).textContent = texts[i].type;
            if (texts[i].tooltip != null) addTooltip(text, texts[i].tooltip);
        });

        this.renderTriangle(width);
    }

    private getColumnTexts(column: DiagramColumn, options: TableBoxOptions): { name: string, type: string, tooltip?: string } {
        if (!options.withTypes || column.type == "") return { name: column.name, type: "" };
        if (column.type.length <= maxTypeLength) return { name: column.name, type: ": " + column.type };
        // enum types may be very long
        return { name: column.name, type: ": " + column.type.substring(0, maxTypeLength - 1) + "\u2026", tooltip: column.name + ": " + column.type };
    }

    private renderTriangle(width: number) {
        let triangle = createSvgElement("path", this.element, {
            class: "jo_diagram-triangle",
            transform: `translate(${width - 14} 3)`,
            d: this.expanded ? "M 0 7 L 11 7 L 5.5 1 Z" : "M 0 1 L 11 1 L 5.5 7 Z"
        });
        triangle.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        triangle.addEventListener("pointerup", (ev) => {
            ev.stopPropagation();
            if (ev.button != 0) return;
            this.expanded = !this.expanded;
            this.listener.onBoxToggled(this);
        });
    }

    private initDragging() {
        // position of pointer (px) and box (grid units) on pointerdown
        let start: { pointerId: number, x: number, y: number, left: number, top: number } | undefined;
        let dragging: boolean = false;

        this.element.addEventListener("pointerdown", (ev) => {
            ev.stopPropagation();
            if (ev.button != 0 || start != null) return;
            this.bringToFront();
            start = { pointerId: ev.pointerId, x: ev.clientX, y: ev.clientY, left: this.left, top: this.top };
            dragging = false;
            this.element.setPointerCapture(ev.pointerId);
        });

        this.element.addEventListener("pointermove", (ev) => {
            if (ev.pointerId != start?.pointerId) return;
            let dx = ev.clientX - start.x;
            let dy = ev.clientY - start.y;
            if (!dragging && Math.hypot(dx, dy) <= clickTolerance) return;
            dragging = true;
            this.element.classList.add("jo_dragging");

            // size of a grid unit on the screen (depends on the zoom factor)
            let unit = this.element.getScreenCTM().a * DiagramUnit;
            let left = start.left + Math.round(dx / unit);
            let top = start.top + Math.round(dy / unit);
            if (left == this.left && top == this.top) return;
            this.moveTo(left, top);
            this.listener.onBoxMoved(this);
        });

        let end = (ev: PointerEvent, isClick: boolean) => {
            if (ev.pointerId != start?.pointerId) return;
            start = undefined;
            this.element.classList.remove("jo_dragging");
            if (dragging) {
                this.listener.onBoxDropped(this);
            } else if (isClick) {
                this.listener.onBoxClicked(this);
            }
        };

        this.element.addEventListener("pointerup", (ev) => end(ev, true));
        this.element.addEventListener("pointercancel", (ev) => end(ev, false));
    }

}
