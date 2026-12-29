import type { DiagramRelation } from "./DatabaseDiagramModel.js";
import { addTooltip, createSvgElement, createSvgText, DiagramColors, DiagramUnit, getTextWidth, rectanglesOverlap } from "./DiagramSvg.js";
import type { Point, Rectangle } from "./Router.js";

/** Route of a relation. All coordinates are px. */
export type RelationRoute = {
    relation: DiagramRelation,
    points: Point[],
    /** dashed line from the box of the link table to the n:m line */
    linkTablePoints?: Point[]
}

const labelStyle = { fontSize: 14 };
const labelHeight = 14;
/** distance between label and line */
const labelGap = 3;

type LabelPosition = { rect: Rectangle, cost: number };

/**
 * Renders the lines of the database diagram with their labels: cardinalities at both ends, the name of the link table
 * if it has no box and the name of the foreign key if a table references itself. The labels are placed so that they don't cover boxes, lines and other labels, if possible.
 */
export class DiagramLines {

    /** boxes and labels placed so far */
    private obstacles: Rectangle[];
    private segments: Rectangle[] = [];

    /** right border of the rightmost label */
    labelsRight: number = 0;

    constructor(private parent: Element, private size: { width: number, height: number }, boxes: Rectangle[], private routes: RelationRoute[], private black: boolean,
        private onLinkTableClicked: (relation: DiagramRelation) => void) {

        this.obstacles = boxes.slice();
        for (let route of routes) {
            this.addSegments(route.points);
            this.addSegments(route.linkTablePoints ?? []);
        }
    }

    render() {
        this.parent.replaceChildren();

        let groups = this.routes.map((route, i) => this.renderLine(route, this.getColor(i)));

        // the cardinalities have fewer possible positions than the names, so they come first
        this.routes.forEach((route, i) => {
            if (route.points.length < 2) return;
            let relation = route.relation;
            let reversed = route.points.slice().reverse();
            this.renderCardinality(groups[i], relation.type == "1:n" ? relation.sourceCardinality : "n", route.points, this.getColor(i));
            this.renderCardinality(groups[i], relation.type == "1:n" ? "1" : "m", reversed, this.getColor(i));
        });
        this.routes.forEach((route, i) => {
            if (route.points.length < 2) return;
            let name = this.getName(route.relation);
            if (name != null) this.renderName(groups[i], name, route.points, this.getColor(i));
        });
    }

    private getName(relation: DiagramRelation): string | undefined {
        if (relation.type == "n:m") return relation.withBox ? undefined : relation.linkTable.name;
        // the role of a table that references itself can't be seen from the tables' names
        return relation.source == relation.dest ? relation.foreignKeyColumns.join(", ") : undefined;
    }

    private getColor(index: number): string {
        return this.black ? DiagramColors.foreground : DiagramColors.lines[index % DiagramColors.lines.length];
    }

    private renderLine(route: RelationRoute, color: string): SVGGElement {
        let relation = route.relation;
        let group = createSvgElement("g", this.parent, { class: "jo_diagram-line" });
        addTooltip(group, relation.type == "n:m" ? relation.linkTable.name + ":\n" + relation.description : relation.description);

        if (relation.type == "n:m" && !relation.withBox) {
            group.classList.add("jo_diagram-line-clickable");
            group.addEventListener("click", () => this.onLinkTableClicked(relation));
        }

        this.renderPath(group, route.points, color);
        if (route.linkTablePoints != null) this.renderPath(group, route.linkTablePoints, color, "6 4");
        return group;
    }

    private renderPath(group: SVGGElement, points: Point[], color: string, dashArray?: string) {
        if (points.length < 2) return;
        let d = points.map((p, i) => (i == 0 ? "M " : "L ") + p.x + " " + p.y).join(" ");
        let attributes = { d: d, "stroke-width": 1.5 };
        if (dashArray != null) attributes["stroke-dasharray"] = dashArray;
        createSvgElement("path", group, attributes, { fill: "none", stroke: color });
        // invisible broad line, so that it's easier to hit it with the mouse
        createSvgElement("path", group, { class: "jo_diagram-line-hitarea", d: d, "stroke-width": 11 }, { fill: "none", stroke: "transparent" });
    }

    /** Label near the first point of the line */
    private renderCardinality(group: SVGGElement, text: string, points: Point[], color: string) {
        let width = getTextWidth(text, labelStyle);
        let [p, q] = points;
        let dx = Math.sign(q.x - p.x), dy = Math.sign(q.y - p.y);

        let positions: LabelPosition[] = [];
        for (let k = 0; k < 4; k++) {
            let distance = 4 + (dx != 0 ? width : labelHeight) / 2 + k * DiagramUnit / 2;
            positions.push(...this.getPositionsBeside({ x: p.x + dx * distance, y: p.y + dy * distance }, dx != 0, width, k));
        }
        this.renderLabel(group, text, positions, color);
    }

    /** Label near the middle of the line */
    private renderName(group: SVGGElement, text: string, points: Point[], color: string) {
        let width = getTextWidth(text, labelStyle);
        let length = 0;
        for (let i = 0; i + 1 < points.length; i++) length += distanceBetween(points[i], points[i + 1]);

        let positions: LabelPosition[] = [];
        let before = 0;
        for (let i = 0; i + 1 < points.length; i++) {
            let p = points[i], q = points[i + 1];
            let segmentLength = distanceBetween(p, q);
            for (let t = 0; t <= segmentLength; t += DiagramUnit / 2) {
                let point = { x: p.x + Math.sign(q.x - p.x) * t, y: p.y + Math.sign(q.y - p.y) * t };
                positions.push(...this.getPositionsBeside(point, p.y == q.y, width, Math.abs(before + t - length / 2) / DiagramUnit));
            }
            before += segmentLength;
        }
        this.renderLabel(group, text, positions, color);
    }

    /** Positions on both sides of a line that passes the point horizontally or vertically */
    private getPositionsBeside(point: Point, horizontal: boolean, width: number, cost: number): LabelPosition[] {
        let offsetX = horizontal ? 0 : width / 2 + labelGap;
        let offsetY = horizontal ? labelHeight / 2 + labelGap : 0;
        return [1, -1].map(side => ({
            // above and to the right are preferred
            rect: {
                left: point.x + side * offsetX - width / 2, top: point.y - side * offsetY - labelHeight / 2,
                width: width, height: labelHeight
            },
            cost: cost + (side == 1 ? 0 : 0.5)
        }));
    }

    private renderLabel(group: SVGGElement, text: string, positions: LabelPosition[], color: string) {
        let best: LabelPosition | undefined;
        for (let position of positions) {
            let cost = position.cost;
            if (best != null && cost >= best.cost) continue;
            cost += 100 * this.obstacles.filter(o => rectanglesOverlap(o, position.rect)).length;
            cost += 20 * this.segments.filter(s => rectanglesOverlap(s, position.rect)).length;
            let { left, top, width, height } = position.rect;
            // The label would be cut off. That's worse than covering something.
            if (left < 0 || top < 0 || top + height > this.size.height) cost += 10000;
            // The diagram gets broader then, which should be avoided.
            if (left + width > this.size.width) cost += 10;
            if (best == null || cost < best.cost) best = { rect: position.rect, cost: cost };
        }
        if (best == null) return;

        this.obstacles.push(best.rect);
        this.labelsRight = Math.max(this.labelsRight, best.rect.left + best.rect.width);
        let element = createSvgText(text, group, best.rect.left, best.rect.top + 12, labelStyle, "start", color);
        // outline in the background's color, so that the label is readable even if it covers a line
        element.style.setProperty("stroke", DiagramColors.background);
        element.style.setProperty("stroke-width", "3px");
        element.style.setProperty("paint-order", "stroke");
    }

    private addSegments(points: Point[]) {
        for (let i = 0; i + 1 < points.length; i++) {
            let p = points[i], q = points[i + 1];
            this.segments.push({
                left: Math.min(p.x, q.x) - 1, top: Math.min(p.y, q.y) - 1,
                width: Math.abs(p.x - q.x) + 2, height: Math.abs(p.y - q.y) + 2
            });
        }
    }

}

/** The lines are horizontal or vertical */
function distanceBetween(p: Point, q: Point): number {
    return Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
}
