export const DEFAULT_SCENE_SIZE = Object.freeze({ width: 1800, height: 1200 });
export const TABLE_WIDTH = 250;
export const TABLE_HEADER_HEIGHT = 36;
export const TABLE_ROW_HEIGHT = 28;

export function createId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `el-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createScene(name = "Mi proyecto") {
    return {
        version: 1,
        name,
        size: { ...DEFAULT_SCENE_SIZE },
        elements: []
    };
}

export function cloneScene(scene) {
    return JSON.parse(JSON.stringify(scene));
}

export function createStroke(points, color, width) {
    return { id: createId(), type: "stroke", points, color, width };
}

export function createShape(x, y, width, height, color) {
    return {
        id: createId(),
        type: "shape",
        shape: "rectangle",
        x: Math.min(x, x + width),
        y: Math.min(y, y + height),
        width: Math.abs(width),
        height: Math.abs(height),
        color
    };
}

export function createNote(x, y, text) {
    return { id: createId(), type: "note", x, y, text };
}

export function createTable(x, y, name, columns) {
    return {
        id: createId(),
        type: "table",
        x,
        y,
        width: TABLE_WIDTH,
        name,
        columns: columns.map((column) => ({ id: createId(), ...column }))
    };
}

export function createRelation(fromTableId, toTableId, fromColumnId, toColumnId) {
    return {
        id: createId(),
        type: "relation",
        fromTableId,
        toTableId,
        fromColumnId,
        toColumnId
    };
}

export function tableHeight(table) {
    return TABLE_HEADER_HEIGHT + Math.max(table.columns.length, 1) * TABLE_ROW_HEIGHT;
}

export function tableColumnAt(table, x, y) {
    const row = Math.floor((y - table.y - TABLE_HEADER_HEIGHT) / TABLE_ROW_HEIGHT);
    return row >= 0 && row < table.columns.length ? table.columns[row] : null;
}

function distanceToSegment(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) return Math.hypot(point.x - start.x, point.y - start.y);
    const projection = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
    return Math.hypot(point.x - start.x - projection * dx, point.y - start.y - projection * dy);
}

function hitStroke(stroke, point) {
    const threshold = Math.max(stroke.width / 2 + 8, 10);
    if (stroke.points.length === 1) {
        return Math.hypot(point.x - stroke.points[0].x, point.y - stroke.points[0].y) <= threshold;
    }

    return stroke.points.slice(1).some((end, index) =>
        distanceToSegment(point, stroke.points[index], end) <= threshold
    );
}

export function findElementAt(scene, point) {
    for (let index = scene.elements.length - 1; index >= 0; index -= 1) {
        const element = scene.elements[index];
        if (element.type === "table") {
            if (
                point.x >= element.x &&
                point.x <= element.x + element.width &&
                point.y >= element.y &&
                point.y <= element.y + tableHeight(element)
            ) return element;
        } else if (element.type === "shape") {
            if (
                point.x >= element.x - 8 &&
                point.x <= element.x + element.width + 8 &&
                point.y >= element.y - 8 &&
                point.y <= element.y + element.height + 8
            ) return element;
        } else if (element.type === "note") {
            const width = Math.max(150, Math.min(260, element.text.length * 8 + 28));
            const height = Math.max(54, Math.ceil(element.text.length / 28) * 22 + 30);
            if (
                point.x >= element.x &&
                point.x <= element.x + width &&
                point.y >= element.y &&
                point.y <= element.y + height
            ) return element;
        } else if (element.type === "stroke" && hitStroke(element, point)) {
            return element;
        }
    }
    return null;
}

export function validateScene(scene) {
    if (!scene || scene.version !== 1 || typeof scene.name !== "string" || !Array.isArray(scene.elements)) {
        throw new Error("El archivo del proyecto no tiene un formato de Colibrí compatible.");
    }
    if (
        !scene.size ||
        !Number.isFinite(scene.size.width) ||
        !Number.isFinite(scene.size.height) ||
        scene.size.width < 400 ||
        scene.size.height < 300
    ) {
        throw new Error("El tamaño del lienzo guardado no es válido.");
    }

    const ids = new Set();
    const tables = new Map();
    for (const element of scene.elements) {
        if (!element || typeof element.id !== "string" || ids.has(element.id)) {
            throw new Error("El proyecto contiene elementos sin un identificador válido.");
        }
        ids.add(element.id);
        if (!["stroke", "shape", "note", "table", "relation"].includes(element.type)) {
            throw new Error("El proyecto contiene un tipo de elemento desconocido.");
        }
        if (element.type === "stroke") {
            if (
                !Array.isArray(element.points) ||
                element.points.length === 0 ||
                !element.points.every((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y)) ||
                typeof element.color !== "string" ||
                !Number.isFinite(element.width) ||
                element.width <= 0
            ) {
                throw new Error("El proyecto contiene un trazo incompleto.");
            }
        } else if (element.type === "shape") {
            if (
                !["rectangle"].includes(element.shape) ||
                ![element.x, element.y, element.width, element.height].every(Number.isFinite) ||
                element.width <= 0 ||
                element.height <= 0 ||
                typeof element.color !== "string"
            ) {
                throw new Error("El proyecto contiene una forma incompleta.");
            }
        } else if (element.type === "note") {
            if (!Number.isFinite(element.x) || !Number.isFinite(element.y) || typeof element.text !== "string") {
                throw new Error("El proyecto contiene una nota incompleta.");
            }
        } else if (element.type === "table") {
            if (
                typeof element.name !== "string" ||
                !element.name.trim() ||
                !Number.isFinite(element.x) ||
                !Number.isFinite(element.y) ||
                !Number.isFinite(element.width) ||
                element.width <= 0 ||
                !Array.isArray(element.columns) ||
                element.columns.length === 0
            ) {
                throw new Error("El proyecto contiene una tabla incompleta.");
            }
            const columnIds = new Set();
            const columnNames = new Set();
            for (const column of element.columns) {
                if (
                    !column ||
                    typeof column.id !== "string" ||
                    !column.id ||
                    ids.has(column.id) ||
                    columnIds.has(column.id) ||
                    typeof column.name !== "string" ||
                    !column.name.trim() ||
                    typeof column.dataType !== "string" ||
                    !column.dataType.trim()
                ) {
                    throw new Error(`La tabla "${element.name}" contiene una columna incompleta.`);
                }
                const normalizedName = column.name.trim().toLowerCase();
                if (columnNames.has(normalizedName)) {
                    throw new Error(`La tabla "${element.name}" contiene columnas repetidas.`);
                }
                columnIds.add(column.id);
                columnNames.add(normalizedName);
            }
            for (const columnId of columnIds) ids.add(columnId);
            tables.set(element.id, element);
        }
        if (element.type === "relation" && (!element.fromTableId || !element.toTableId)) {
            throw new Error("El proyecto contiene una relación incompleta.");
        }
    }
    for (const element of scene.elements) {
        if (element.type !== "relation") continue;
        const fromTable = tables.get(element.fromTableId);
        const toTable = tables.get(element.toTableId);
        if (
            !fromTable ||
            !toTable ||
            !fromTable.columns.some((column) => column.id === element.fromColumnId) ||
            !toTable.columns.some((column) => column.id === element.toColumnId)
        ) {
            throw new Error("El proyecto contiene una relación que apunta a una tabla o columna inexistente.");
        }
    }
    return scene;
}
