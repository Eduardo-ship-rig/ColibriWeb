import { TABLE_HEADER_HEIGHT, TABLE_ROW_HEIGHT, tableHeight } from "./model.mjs";

const GRID_SIZE = 28;
const FONT = '13px "Lato", "Segoe UI", sans-serif';

function drawGrid(context, width, height) {
    context.save();
    context.strokeStyle = "#edf1ed";
    context.lineWidth = 1;
    context.beginPath();
    for (let x = GRID_SIZE; x < width; x += GRID_SIZE) {
        context.moveTo(x, 0);
        context.lineTo(x, height);
    }
    for (let y = GRID_SIZE; y < height; y += GRID_SIZE) {
        context.moveTo(0, y);
        context.lineTo(width, y);
    }
    context.stroke();
    context.restore();
}

function drawStroke(context, stroke) {
    if (stroke.points.length === 0) return;
    context.save();
    context.strokeStyle = stroke.color;
    context.fillStyle = stroke.color;
    context.lineWidth = stroke.width;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(stroke.points[0].x, stroke.points[0].y);
    if (stroke.points.length === 1) {
        context.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
        context.fill();
    } else {
        for (const point of stroke.points.slice(1)) context.lineTo(point.x, point.y);
        context.stroke();
    }
    context.restore();
}

function drawNote(context, note, selected) {
    const width = Math.max(150, Math.min(260, note.text.length * 8 + 28));
    const lines = [];
    const maxChars = 28;
    for (let index = 0; index < note.text.length; index += maxChars) {
        lines.push(note.text.slice(index, index + maxChars));
    }
    const height = Math.max(54, lines.length * 20 + 30);

    context.save();
    context.fillStyle = "#fff8df";
    context.strokeStyle = selected ? "#4c8b62" : "#dfc978";
    context.lineWidth = selected ? 2 : 1;
    context.beginPath();
    context.roundRect(note.x, note.y, width, height, 7);
    context.fill();
    context.stroke();
    context.fillStyle = "#b68b3d";
    context.font = "600 11px Lato, sans-serif";
    context.fillText("NOTA", note.x + 12, note.y + 16);
    context.fillStyle = "#4d4b40";
    context.font = FONT;
    lines.forEach((line, index) => context.fillText(line, note.x + 12, note.y + 35 + index * 18));
    context.restore();
}

function drawShape(context, shape, selected) {
    context.save();
    context.strokeStyle = selected ? "#40815a" : shape.color;
    context.lineWidth = selected ? 2.5 : 2;
    context.setLineDash([7, 5]);
    context.beginPath();
    context.roundRect(shape.x, shape.y, shape.width, shape.height, 8);
    context.stroke();
    context.restore();
}

function getRelationPoints(fromTable, toTable) {
    const fromCenterX = fromTable.x + fromTable.width / 2;
    const fromCenterY = fromTable.y + tableHeight(fromTable) / 2;
    const toCenterX = toTable.x + toTable.width / 2;
    const toCenterY = toTable.y + tableHeight(toTable) / 2;

    if (Math.abs(toCenterX - fromCenterX) >= Math.abs(toCenterY - fromCenterY)) {
        const fromRight = toCenterX >= fromCenterX;
        const start = { x: fromRight ? fromTable.x + fromTable.width : fromTable.x, y: fromCenterY };
        const end = { x: fromRight ? toTable.x : toTable.x + toTable.width, y: toCenterY };
        const bend = Math.max(45, Math.abs(end.x - start.x) * 0.45);
        return {
            start,
            end,
            controlOne: { x: start.x + (fromRight ? bend : -bend), y: start.y },
            controlTwo: { x: end.x - (fromRight ? bend : -bend), y: end.y }
        };
    }

    const fromBottom = toCenterY >= fromCenterY;
    const start = { x: fromCenterX, y: fromBottom ? fromTable.y + tableHeight(fromTable) : fromTable.y };
    const end = { x: toCenterX, y: fromBottom ? toTable.y : toTable.y + tableHeight(toTable) };
    const bend = Math.max(45, Math.abs(end.y - start.y) * 0.45);
    return {
        start,
        end,
        controlOne: { x: start.x, y: start.y + (fromBottom ? bend : -bend) },
        controlTwo: { x: end.x, y: end.y - (fromBottom ? bend : -bend) }
    };
}

function drawRelation(context, relation, tableById, selected) {
    const fromTable = tableById.get(relation.fromTableId);
    const toTable = tableById.get(relation.toTableId);
    if (!fromTable || !toTable) return;
    const { start, end, controlOne, controlTwo } = getRelationPoints(fromTable, toTable);

    context.save();
    context.strokeStyle = selected ? "#e16c58" : "#568b68";
    context.fillStyle = context.strokeStyle;
    context.lineWidth = selected ? 3 : 2;
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.bezierCurveTo(controlOne.x, controlOne.y, controlTwo.x, controlTwo.y, end.x, end.y);
    context.stroke();
    context.beginPath();
    context.arc(start.x, start.y, 4, 0, Math.PI * 2);
    context.arc(end.x, end.y, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
}

function drawTable(context, table, selected) {
    const height = tableHeight(table);
    context.save();
    context.shadowColor = "rgba(34, 69, 50, 0.11)";
    context.shadowBlur = 12;
    context.shadowOffsetY = 4;
    context.fillStyle = "#ffffff";
    context.strokeStyle = selected ? "#43825a" : "#dce7de";
    context.lineWidth = selected ? 2 : 1;
    context.beginPath();
    context.roundRect(table.x, table.y, table.width, height, 9);
    context.fill();
    context.stroke();
    context.shadowColor = "transparent";
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;

    context.save();
    context.beginPath();
    context.roundRect(table.x, table.y, table.width, height, 9);
    context.clip();
    context.fillStyle = "#eff7f0";
    context.fillRect(table.x, table.y, table.width, TABLE_HEADER_HEIGHT);
    context.fillStyle = "#34704c";
    context.font = "700 13px Lato, sans-serif";
    context.fillText(table.name, table.x + 14, table.y + 23);
    context.fillStyle = "#91a096";
    context.font = "11px Lato, sans-serif";
    context.fillText("•••", table.x + table.width - 30, table.y + 22);

    table.columns.forEach((column, index) => {
        const rowY = table.y + TABLE_HEADER_HEIGHT + index * TABLE_ROW_HEIGHT;
        context.strokeStyle = "#edf1ed";
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(table.x, rowY + TABLE_ROW_HEIGHT);
        context.lineTo(table.x + table.width, rowY + TABLE_ROW_HEIGHT);
        context.stroke();

        context.fillStyle = column.primaryKey ? "#c08b36" : "#9ca9a0";
        context.font = "11px Lato, sans-serif";
        context.fillText(column.primaryKey ? "◆" : "○", table.x + 13, rowY + 18);
        context.fillStyle = "#394a3e";
        context.font = "12px Lato, sans-serif";
        context.fillText(column.name, table.x + 32, rowY + 18, 115);
        context.fillStyle = "#87938b";
        context.font = "10px Lato, sans-serif";
        context.textAlign = "right";
        context.fillText(column.dataType, table.x + table.width - 12, rowY + 18, 88);
        context.textAlign = "left";
    });
    context.restore();
    context.restore();
}

export class CanvasRenderer {
    constructor(canvas, viewport) {
        this.canvas = canvas;
        this.viewport = viewport;
        this.context = canvas.getContext("2d");
        if (!this.context) throw new Error("Este navegador no pudo crear el lienzo 2D.");
    }

    resize(scene) {
        const ratio = Math.max(1, window.devicePixelRatio || 1);
        const width = Math.ceil(scene.size.width * ratio);
        const height = Math.ceil(scene.size.height * ratio);
        this.canvas.style.width = `${scene.size.width}px`;
        this.canvas.style.height = `${scene.size.height}px`;
        if (this.canvas.width !== width || this.canvas.height !== height) {
            this.canvas.width = width;
            this.canvas.height = height;
        }
        this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
        this.render(scene);
    }

    render(scene, { preview = null, selectedId = null } = {}) {
        const context = this.context;
        context.clearRect(0, 0, scene.size.width, scene.size.height);
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, scene.size.width, scene.size.height);
        drawGrid(context, scene.size.width, scene.size.height);

        const tables = scene.elements.filter((element) => element.type === "table");
        const tableById = new Map(tables.map((table) => [table.id, table]));

        for (const element of scene.elements) {
            if (element.type === "stroke") drawStroke(context, element);
            else if (element.type === "shape") drawShape(context, element, element.id === selectedId);
            else if (element.type === "note") drawNote(context, element, element.id === selectedId);
        }

        for (const element of scene.elements) {
            if (element.type === "relation") drawRelation(context, element, tableById, element.id === selectedId);
        }
        for (const table of tables) drawTable(context, table, table.id === selectedId);

        if (preview?.type === "stroke") drawStroke(context, preview);
        if (preview?.type === "shape") drawShape(context, preview, false);
    }
}
