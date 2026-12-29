import jQuery from "jquery";
import { DOM } from "../../../../tools/DOM.js";
import { downloadFile, openContextMenu } from "../../../../tools/HtmlTools.js";
import type { Workspace } from "../../../workspace/Workspace.js";
import type { MainBase } from "../../MainBase.js";
import { buildDatabaseDiagramModel, type DatabaseDiagramModel, type DiagramTable } from "./DatabaseDiagramModel.js";
import { DatabaseDiagramMessages } from "./DatabaseDiagramMessages.js";
import { LayoutEdge, LayoutNode, placeBoxes } from "./DiagramLayout.js";
import { DiagramLines, type RelationRoute } from "./DiagramLines.js";
import { createSvgElement, DiagramUnit } from "./DiagramSvg.js";
import { Point, Rectangle, routeArrows, RoutingArrow, RoutingInput, RoutingOutput } from "./Router.js";
import RouterWorker from "./RouterWorker?worker";
import { TableBox, type TableBoxListener, type TableBoxOptions } from "./TableBox.js";
import { ZoomControl } from "./ZoomControl.js";

import "/assets/css/diagram.css";

type SerializedTableBox = { left: number, top: number, expanded: boolean };

/** Stored in the settings of the workspace, in the embedded version in the browser's IndexedDB. */
export type SerializedDatabaseDiagram = {
    /** key: name of the table in lower case */
    boxes: { [tableName: string]: SerializedTableBox },
    blackLines: boolean,
    withTypes: boolean,
    withForeignKeys: boolean
}

// all lengths are grid units (DiagramUnit)
const margin = 5;
const boxGapX = 12;
const boxGapY = 9;
/** straight part of a line next to a box: there must be enough space for the cardinality */
const straightSection = 4;

/**
 * Tab "DB (Graph)" in the right div: shows the tables of the current database as boxes and their foreign keys as lines
 * (see DatabaseDiagramModel). GUI and appearance follow the class diagram of the Online-IDE.
 */
export class DatabaseDiagram implements TableBoxListener {

    private scrollpane: HTMLElement;
    private canvas: HTMLElement;
    private svg: SVGSVGElement;
    private linesGroup: SVGGElement;
    private boxesGroup: SVGGElement;
    private zoomfactor: number = 1;

    /** workspace the boxes belong to */
    private workspace: Workspace | undefined;

    private model: DatabaseDiagramModel = { tables: [], relations: [] };
    /** key: name of the table in lower case */
    private boxes: Map<string, TableBox> = new Map();

    /**
     * Positions as they were loaded or stored last. This includes tables that don't exist (any more), so that a table
     * gets its old position if it is dropped and created again.
     */
    private storedBoxes: { [tableName: string]: SerializedTableBox } = {};
    private hasStoredLayout: boolean = false;

    private blackLines: boolean = false;
    private withTypes: boolean = false;
    private withForeignKeys: boolean = false;

    private visible: boolean = false;
    private needsRedraw: boolean = true;

    private worker: Worker | undefined;
    /** true if web workers aren't available */
    private routeWithoutWorker: boolean = false;
    private routingInProgress: boolean = false;
    private routingVersion: number = 0;
    /** called when the routes requested last are rendered */
    private routingListeners: (() => void)[] = [];

    constructor(private container: HTMLElement, private main: MainBase) {
    }

    onShow() {
        this.visible = true;
        if (this.svg == null) this.initGUI();
        if (this.needsRedraw || this.workspace != this.main.getCurrentWorkspace()) this.draw();
    }

    onHide() {
        this.visible = false;
    }

    /** Call this method if the structure of the database has changed or if another database is shown. */
    onDatabaseChanged() {
        this.needsRedraw = true;
        if (this.visible) this.draw();
    }

    /** Call this method if the stored layout of the current workspace has been loaded later than its database. */
    onStoredLayoutLoaded() {
        this.workspace = undefined;
        this.onDatabaseChanged();
    }

    private initGUI() {
        this.scrollpane = DOM.makeDiv(this.container, "jo_scrollable", "jo_diagram-scrollpane");
        this.canvas = DOM.makeDiv(this.scrollpane, "jo_diagram-canvas");
        this.svg = createSvgElement("svg", this.canvas, { class: "jo_diagram-svg" });
        this.linesGroup = createSvgElement("g", this.svg);
        this.boxesGroup = createSvgElement("g", this.svg);

        let menuButton = DOM.makeDiv(this.container, "jo_diagram-menubutton", "jo_button", "jo_active", "img_menu-three-bars");
        menuButton.title = DatabaseDiagramMessages.Menu();
        menuButton.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            this.openMenu(ev);
        });

        new ZoomControl(jQuery(this.container), (factor) => this.setZoom(factor));
        this.initPanning();
    }

    private openMenu(ev: MouseEvent) {
        // if only some of the boxes are expanded, then the menu item expands the others
        let allExpanded = this.boxes.size > 0 && [...this.boxes.values()].every(box => box.expanded);
        openContextMenu([
            {
                caption: DatabaseDiagramMessages.ArrangeAutomatically(),
                callback: () => this.arrangeAutomatically()
            },
            {
                caption: allExpanded ? DatabaseDiagramMessages.CollapseAll() : DatabaseDiagramMessages.ExpandAll(),
                callback: () => this.setAllExpanded(!allExpanded)
            },
            {
                caption: this.blackLines ? DatabaseDiagramMessages.ConnectionsColored() : DatabaseDiagramMessages.ConnectionsBlack(),
                callback: () => {
                    this.blackLines = !this.blackLines;
                    this.updateLines();
                    this.store();
                }
            },
            {
                caption: DatabaseDiagramMessages.DownloadAsPng(),
                callback: () => this.downloadAsPng()
            },
            {
                caption: this.withTypes ? DatabaseDiagramMessages.WithoutTypes() : DatabaseDiagramMessages.WithTypes(),
                callback: () => {
                    this.withTypes = !this.withTypes;
                    this.renderAllBoxes();
                }
            },
            {
                caption: this.withForeignKeys ? DatabaseDiagramMessages.HideForeignKeys() : DatabaseDiagramMessages.ShowForeignKeys(),
                callback: () => {
                    this.withForeignKeys = !this.withForeignKeys;
                    this.renderAllBoxes();
                }
            }
        ], ev.pageX + 2, ev.pageY + 2);
    }

    /** Dragging the background with the mouse scrolls the diagram. (Touch: the browser does it.) */
    private initPanning() {
        let last: { x: number, y: number } | undefined;

        this.scrollpane.addEventListener("pointerdown", (ev) => {
            if (ev.button != 0 || ev.pointerType != "mouse") return;
            let rect = this.scrollpane.getBoundingClientRect();
            let onScrollbar = ev.clientX - rect.left >= this.scrollpane.clientWidth || ev.clientY - rect.top >= this.scrollpane.clientHeight;
            if (!onScrollbar) last = { x: ev.clientX, y: ev.clientY };
        });

        this.scrollpane.addEventListener("pointermove", (ev) => {
            if (last == null) return;
            if ((ev.buttons & 1) == 0) {
                last = undefined;
                return;
            }
            let dx = ev.clientX - last.x, dy = ev.clientY - last.y;
            if (!this.scrollpane.hasPointerCapture(ev.pointerId)) {
                if (Math.hypot(dx, dy) < 4) return;     // may become a click on a line
                this.scrollpane.setPointerCapture(ev.pointerId);
            }
            this.scrollpane.scrollBy(-dx, -dy);
            last = { x: ev.clientX, y: ev.clientY };
        });

        for (let type of ["pointerup", "pointercancel"]) {
            this.scrollpane.addEventListener(type, () => { last = undefined; });
        }
    }

    private setZoom(factor: number) {
        // the point in the middle of the visible area stays where it is
        let pane = this.scrollpane;
        let x = (pane.scrollLeft + pane.clientWidth / 2) / this.zoomfactor;
        let y = (pane.scrollTop + pane.clientHeight / 2) / this.zoomfactor;
        this.zoomfactor = factor;
        this.canvas.style.transform = `scale(${factor})`;
        pane.scrollTo(x * factor - pane.clientWidth / 2, y * factor - pane.clientHeight / 2);
    }

    private draw() {
        this.needsRedraw = false;

        let workspace = this.main.getCurrentWorkspace();
        if (workspace != this.workspace) this.switchToWorkspace(workspace);

        this.model = buildDatabaseDiagramModel(workspace == null ? undefined : this.main.getDatabaseTool().databaseStructure);

        let newBoxes = this.updateBoxes();
        this.layoutBoxes(newBoxes);
        this.adjustSize();
        this.updateLines();

        // Positions which only result from the automatic layout needn't be stored: they are computed again next time, then
        // for the current size of the visible area.
        if (newBoxes.length > 0 && this.hasStoredLayout) this.store();
    }

    private switchToWorkspace(workspace: Workspace | undefined) {
        this.workspace = workspace;
        this.boxes.forEach(box => box.remove());
        this.boxes.clear();
        this.linesGroup.replaceChildren();
        this.scrollpane.scrollTo(0, 0);

        let stored = workspace == null ? undefined : this.main.loadDatabaseDiagram(workspace);
        this.hasStoredLayout = stored != null;
        this.storedBoxes = { ...stored?.boxes };
        this.blackLines = stored?.blackLines ?? false;
        this.withTypes = stored?.withTypes ?? false;
        this.withForeignKeys = stored?.withForeignKeys ?? false;
    }

    /**
     * Creates, updates and removes boxes according to this.model. Returns the new boxes that don't have a stored position.
     */
    private updateBoxes(): TableBox[] {
        let tables = new Map(this.model.tables.map(table => [table.name.toLowerCase(), table]));

        let boxesWithoutTable = [...this.boxes].filter(([name]) => !tables.has(name));
        let boxesWithoutPosition: TableBox[] = [];

        for (let [name, table] of tables) {
            let box = this.boxes.get(name);
            if (box == null) {
                // table renamed?
                let index = this.storedBoxes[name] != null ? -1 :
                    boxesWithoutTable.findIndex(([_, box]) => getColumnSignature(box.table) == getColumnSignature(table));
                if (index >= 0) {
                    let [[oldName, renamedBox]] = boxesWithoutTable.splice(index, 1);
                    this.boxes.delete(oldName);
                    delete this.storedBoxes[oldName];
                    box = renamedBox;
                } else {
                    box = new TableBox(this.boxesGroup, table, this);
                    let stored = this.storedBoxes[name];
                    if (Number.isFinite(stored?.left) && Number.isFinite(stored?.top)) {
                        box.expanded = stored.expanded == true;
                        box.moveTo(Math.round(stored.left), Math.round(stored.top));
                    } else {
                        boxesWithoutPosition.push(box);
                    }
                }
                this.boxes.set(name, box);
            }
            box.table = table;
            box.render(this.getBoxOptions());
        }

        for (let [name, box] of boxesWithoutTable) {
            this.storedBoxes[name] = serializeBox(box);
            box.remove();
            this.boxes.delete(name);
        }

        return boxesWithoutPosition;
    }

    /** Moves the given boxes to positions computed by DiagramLayout; the other boxes keep their position. */
    private layoutBoxes(boxesToPlace: TableBox[]) {
        if (boxesToPlace.length == 0) return;

        let boxes = [...this.boxes.values()];
        let nodes: LayoutNode[] = boxes.map(box => ({ ...box.getRectangle(), placed: !boxesToPlace.includes(box) }));

        let edges: LayoutEdge[] = [];
        let addEdge = (source: DiagramTable, dest: DiagramTable, type: string) => {
            edges.push({ source: boxes.indexOf(this.getBox(source)), dest: boxes.indexOf(this.getBox(dest)), type: type });
        };
        for (let relation of this.model.relations) {
            if (relation.type == "1:n") addEdge(relation.source, relation.dest, "1:n");
        }
        for (let relation of this.model.relations) {
            if (relation.type != "n:m") continue;
            if (relation.withBox) {
                // the tables get side by side with the box of the link table below
                addEdge(relation.linkTable, relation.source, "n:m");
                addEdge(relation.linkTable, relation.dest, "n:m");
            } else {
                addEdge(relation.source, relation.dest, "n:m");
            }
        }

        let unit = DiagramUnit * this.zoomfactor;
        placeBoxes(nodes, edges, {
            margin: margin, gapX: boxGapX, gapY: boxGapY, raster: 1,
            visibleWidth: Math.max(1, this.scrollpane.offsetWidth / unit),
            visibleHeight: Math.max(1, this.scrollpane.offsetHeight / unit)
        });

        for (let box of boxesToPlace) {
            let node = nodes[boxes.indexOf(box)];
            box.moveTo(Math.round(node.left), Math.round(node.top));
        }
    }

    private getBox(table: DiagramTable): TableBox | undefined {
        return this.boxes.get(table.name.toLowerCase());
    }

    /** Fits the size of the diagram to its boxes. If there are boxes beyond the left or top margin, then all boxes are moved. */
    private adjustSize() {
        let boxes = [...this.boxes.values()];

        let dx = Math.max(0, ...boxes.map(box => margin - box.left));
        let dy = Math.max(0, ...boxes.map(box => margin - box.top));
        if (dx > 0 || dy > 0) {
            boxes.forEach(box => box.moveTo(box.left + dx, box.top + dy));
        }

        let width = Math.max(0, ...boxes.map(box => box.left + box.width)) + margin;
        let height = Math.max(0, ...boxes.map(box => box.top + box.height)) + margin;
        // one more unit because lines may run along the border of the routing grid
        this.canvas.style.width = (width + 1) * DiagramUnit + "px";
        this.canvas.style.height = (height + 1) * DiagramUnit + "px";

        if (dx > 0 || dy > 0) {
            this.scrollpane.scrollBy(dx * DiagramUnit * this.zoomfactor, dy * DiagramUnit * this.zoomfactor);
        }
    }

    private getBoxOptions(): TableBoxOptions {
        return { withTypes: this.withTypes, withForeignKeys: this.withForeignKeys };
    }

    private renderAllBoxes() {
        this.boxes.forEach(box => box.render(this.getBoxOptions()));
        this.adjustSize();
        this.updateLines();
        this.store();
    }

    private setAllExpanded(expanded: boolean) {
        this.boxes.forEach(box => {
            box.expanded = expanded;
            box.render(this.getBoxOptions());   // the layout needs the new sizes
        });
        this.arrangeAutomatically();
    }

    private arrangeAutomatically() {
        this.storedBoxes = {};
        this.layoutBoxes([...this.boxes.values()]);
        this.adjustSize();
        this.scrollpane.scrollTo(0, 0);
        this.updateLines();
        this.store();
    }

    onBoxMoved(box: TableBox) {
        this.updateLines();
    }

    onBoxDropped(box: TableBox) {
        this.adjustSize();
        this.updateLines();
        this.store();
    }

    onBoxToggled(box: TableBox) {
        box.render(this.getBoxOptions());
        box.bringToFront();
        this.adjustSize();
        this.updateLines();
        this.store();
    }

    onBoxClicked(box: TableBox) {
        this.main.getResultsetPresenter().showTable(box.table.table);
    }

    private store() {
        if (this.workspace == null) return;
        this.boxes.forEach((box, name) => this.storedBoxes[name] = serializeBox(box));
        this.hasStoredLayout = true;
        this.main.saveDatabaseDiagram(this.workspace, {
            boxes: { ...this.storedBoxes },
            blackLines: this.blackLines,
            withTypes: this.withTypes,
            withForeignKeys: this.withForeignKeys
        });
    }

    /**
     * Routes the lines in a web worker and renders them afterwards. While the worker is busy no further requests are sent;
     * when it is ready it gets the current state of the diagram.
     */
    private updateLines() {
        this.routingVersion++;
        if (!this.routingInProgress) this.startRouting();
    }

    private startRouting() {
        let boxes = [...this.boxes.values()];
        let relations = this.model.relations;

        // While a box is dragged it may be beyond the left or top border. The routing grid begins one unit inside of the
        // diagram, so that lines along its border aren't clipped.
        let offsetX = Math.max(0, ...boxes.map(box => margin - box.left)) - 1;
        let offsetY = Math.max(0, ...boxes.map(box => margin - box.top)) - 1;
        let rectangles = boxes.map(box => {
            let r = box.getRectangle();
            return { left: r.left + offsetX, top: r.top + offsetY, width: r.width, height: r.height };
        });

        let indexOf = (table: DiagramTable) => boxes.indexOf(this.getBox(table));
        let arrows: RoutingArrow[] = relations.map((relation, i) => ({
            identifier: "" + i, arrowType: relation.type,
            sourceRectangleIndex: indexOf(relation.source), destRectangleIndex: indexOf(relation.dest)
        }));
        relations.forEach((relation, i) => {
            if (relation.type != "n:m" || !relation.withBox) return;
            arrows.push({
                identifier: "link table " + i, arrowType: "link table",
                sourceRectangleIndex: indexOf(relation.linkTable), destRectangleIndex: -1, destArrowIndex: i
            });
        });

        let input: RoutingInput = {
            rectangles: rectangles, arrows: arrows,
            xMax: Math.max(0, ...rectangles.map(r => r.left + r.width)) + margin,
            yMax: Math.max(0, ...rectangles.map(r => r.top + r.height)) + margin,
            straightArrowSectionAfterRectangle: straightSection,
            version: this.routingVersion
        };

        this.routingInProgress = true;
        this.route(input).then((output) => {
            this.routingInProgress = false;

            // relations or boxes may have changed in the meantime
            if (relations == this.model.relations) {
                let toPx = (points: Point[] | undefined) =>
                    (points ?? []).map(p => ({ x: (p.x - offsetX) * DiagramUnit, y: (p.y - offsetY) * DiagramUnit }));
                let routes: RelationRoute[] = relations.map((relation, i) => ({ relation: relation, points: toPx(output.arrows[i].points) }));
                for (let arrow of output.arrows) {
                    if (arrow.destArrowIndex != null) routes[arrow.destArrowIndex].linkTablePoints = toPx(arrow.points);
                }
                this.renderLines(routes);
            }

            if (output.version != this.routingVersion) {
                this.startRouting();
            } else {
                this.routingListeners.splice(0).forEach(listener => listener());
            }
        });
    }

    private renderLines(routes: RelationRoute[]) {
        let boxRectangles: Rectangle[] = [...this.boxes.values()].map(box => ({
            left: box.left * DiagramUnit, top: box.top * DiagramUnit, width: box.width * DiagramUnit, height: box.height * DiagramUnit
        }));
        this.canvas.style.minWidth = "";
        let size = { width: this.canvas.offsetWidth, height: this.canvas.offsetHeight };
        let lines = new DiagramLines(this.linesGroup, size, boxRectangles, routes, this.blackLines, (relation) => {
            if (relation.type == "n:m") this.main.getResultsetPresenter().showTable(relation.linkTable.table);
        });
        lines.render();
        // long labels may reach beyond the right border
        if (lines.labelsRight > size.width) this.canvas.style.minWidth = Math.ceil(lines.labelsRight + DiagramUnit) + "px";
    }

    private route(input: RoutingInput): Promise<RoutingOutput> {
        // @ts-ignore  (web workers aren't available if embedded in a cross-origin iframe, see DatabaseTool.initializeWorker)
        if (window.jo_doc) this.routeWithoutWorker = true;

        if (!this.routeWithoutWorker && this.worker == null) {
            try {
                this.worker = new RouterWorker();
            } catch (e) {
                this.routeWithoutWorker = true;
            }
        }
        if (this.routeWithoutWorker) return Promise.resolve().then(() => routeArrows(input));

        return new Promise((resolve) => {
            this.worker.onmessage = (ev: MessageEvent<RoutingOutput>) => resolve(ev.data);
            this.worker.onerror = (ev) => {
                console.log("Database diagram: web worker failed, routing without it. " + (ev.message ?? ""));
                this.worker.terminate();
                this.worker = undefined;
                this.routeWithoutWorker = true;
                resolve(routeArrows(input));
            };
            this.worker.postMessage(input);
        });
    }

    private async downloadAsPng() {
        // the lines may not be up to date yet
        if (this.routingInProgress) await new Promise<void>(resolve => this.routingListeners.push(resolve));

        try {
            let blob = await this.renderPng();
            downloadFile(blob, DatabaseDiagramMessages.Filename() + ".png", true);
        } catch (e) {
            console.error(e);
            alert(DatabaseDiagramMessages.PngError());
        }
    }

    private async renderPng(): Promise<Blob> {
        // The diagram may contain unused space at the left and at the top.
        let bounds = [this.linesGroup, this.boxesGroup].map(group => group.getBBox()).filter(box => box.width > 0);
        let padding = 2 * DiagramUnit;
        let left = Math.min(...bounds.map(box => box.x)) - padding;
        let top = Math.min(...bounds.map(box => box.y)) - padding;
        let width = Math.max(...bounds.map(box => box.x + box.width)) + padding - left;
        let height = Math.max(...bounds.map(box => box.y + box.height)) + padding - top;
        if (bounds.length == 0) [left, top, width, height] = [0, 0, 100, 100];

        // browsers limit the size of a canvas (Safari on iOS: 16 megapixels)
        let scale = Math.min(4, 8000 / width, 8000 / height, Math.sqrt(16000000 / (width * height)));
        let canvasWidth = Math.floor(width * scale);
        let canvasHeight = Math.floor(height * scale);

        let svg = <SVGSVGElement>this.svg.cloneNode(true);
        svg.querySelectorAll(".jo_diagram-triangle, .jo_diagram-line-hitarea").forEach(element => element.remove());
        let transparent = this.main.getSettings().getValue("databaseDiagram.background") != "white";
        if (transparent) {
            // the outlines of the labels have the color of the diagram's background
            svg.querySelectorAll<SVGTextElement>(".jo_diagram-line text").forEach(text => text.style.removeProperty("stroke"));
        }
        svg.setAttribute("viewBox", `${left} ${top} ${width} ${height}`);
        svg.setAttribute("width", "" + canvasWidth);
        svg.setAttribute("height", "" + canvasHeight);

        let image = new Image();
        await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () => reject(new Error("The svg image couldn't be loaded."));
            image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
        });

        let canvas = document.createElement("canvas");
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        let context = canvas.getContext("2d");
        if (!transparent) {
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvasWidth, canvasHeight);
        }
        context.drawImage(image, 0, 0, canvasWidth, canvasHeight);

        return new Promise((resolve, reject) => {
            canvas.toBlob(blob => blob == null ? reject(new Error("canvas.toBlob failed")) : resolve(blob), "image/png");
        });
    }

}

function serializeBox(box: TableBox): SerializedTableBox {
    return { left: box.left, top: box.top, expanded: box.expanded };
}

function getColumnSignature(table: DiagramTable): string {
    return JSON.stringify(table.columns.map(c => [c.name, c.type]));
}
