import {
    createNote,
    createId,
    createRelation,
    createScene,
    createShape,
    createStroke,
    createTable,
    findElementAt
} from "./model.mjs";
import { SceneHistory } from "./history.mjs";
import { loadProject, saveProject } from "./persistence.mjs";
import { generatePostgresSql } from "./postgres-export.mjs";
import { CanvasRenderer } from "./renderer.mjs";

const canvas = document.getElementById("scene-canvas");
const viewport = document.getElementById("canvas-viewport");
const renderer = new CanvasRenderer(canvas, viewport);
const elements = {
    projectName: document.getElementById("project-name"),
    saveStatus: document.getElementById("save-status"),
    schemaList: document.getElementById("schema-list"),
    schemaSummary: document.getElementById("schema-summary"),
    announcement: document.getElementById("editor-announcement"),
    contextMenu: document.getElementById("canvas-context-menu"),
    noteDialog: document.getElementById("note-dialog"),
    noteForm: document.getElementById("note-form"),
    noteText: document.getElementById("note-text"),
    tableDialog: document.getElementById("table-dialog"),
    tableForm: document.getElementById("table-form"),
    tableDialogTitle: document.getElementById("table-dialog-title"),
    tableName: document.getElementById("table-name"),
    tableColumns: document.getElementById("table-columns"),
    tableError: document.getElementById("table-form-error"),
    deleteTable: document.getElementById("delete-table"),
    relationDialog: document.getElementById("relation-dialog"),
    relationForm: document.getElementById("relation-form"),
    relationSummary: document.getElementById("relation-summary"),
    relationParentColumn: document.getElementById("relation-parent-column"),
    relationChildColumn: document.getElementById("relation-child-column"),
    relationError: document.getElementById("relation-form-error"),
    sqlDialog: document.getElementById("sql-dialog"),
    sqlOutput: document.getElementById("sql-output"),
    sqlError: document.getElementById("sql-error"),
    strokeColor: document.getElementById("stroke-color"),
    strokeWidth: document.getElementById("stroke-width"),
    strokeWidthValue: document.getElementById("stroke-width-value"),
    undo: document.getElementById("undo-action"),
    redo: document.getElementById("redo-action")
};

let scene;
let history;
let activeTool = "select";
let selectedId = null;
let gesture = null;
let selectedRelationParentId = null;
let editingTableId = null;
let pendingShapeId = null;
let pendingNotePosition = null;
let contextElementId = null;
let announcementTimeout = 0;
let saveTimeout = 0;
let initializeStorage = false;

try {
    const savedScene = loadProject();
    scene = savedScene || createScene();
    initializeStorage = savedScene === null;
} catch (error) {
    scene = createScene();
    showAnnouncement(`${error.message} El proyecto no se ha sobrescrito; pulsa «Nuevo» para reemplazarlo.`);
    setSaveStatus("No se pudo cargar", true);
    console.error("Error al cargar el proyecto de Colibrí:", error);
}
history = new SceneHistory(scene);
elements.projectName.value = scene.name;
canvas.dataset.tool = activeTool;
renderer.resize(scene);
renderInterface();
window.addEventListener("resize", () => renderer.resize(scene));

function showAnnouncement(message) {
    elements.announcement.textContent = message;
    elements.announcement.classList.add("is-visible");
    window.clearTimeout(announcementTimeout);
    announcementTimeout = window.setTimeout(() => {
        elements.announcement.classList.remove("is-visible");
    }, 4200);
}

function setSaveStatus(message, failed = false, saving = false) {
    elements.saveStatus.textContent = message;
    elements.saveStatus.classList.toggle("is-saving", saving || failed);
    if (failed) elements.saveStatus.setAttribute("aria-label", `Error: ${message}`);
    else elements.saveStatus.removeAttribute("aria-label");
}

function persistScene() {
    setSaveStatus("Guardando…", false, true);
    try {
        saveProject(scene);
        setSaveStatus("Guardado local");
    } catch (error) {
        setSaveStatus("Error al guardar", true);
        showAnnouncement(error.message);
        console.error("Error al guardar el proyecto de Colibrí:", error);
    }
}

function commitScene({ notify = null } = {}) {
    history.commit(scene);
    renderInterface();
    persistScene();
    if (notify) showAnnouncement(notify);
}

function renderInterface() {
    renderer.render(scene, { preview: gesture?.preview || null, selectedId });
    updateHistoryButtons();
    renderSchemaList();
}

function updateHistoryButtons() {
    elements.undo.disabled = !history.canUndo;
    elements.redo.disabled = !history.canRedo;
}

function tableElements() {
    return scene.elements.filter((element) => element.type === "table");
}

function renderSchemaList() {
    const tables = tableElements();
    const relations = scene.elements.filter((element) => element.type === "relation");
    elements.schemaSummary.textContent = `${tables.length} ${tables.length === 1 ? "tabla" : "tablas"} · ${relations.length} ${relations.length === 1 ? "relación" : "relaciones"}`;
    elements.schemaList.replaceChildren();

    if (tables.length === 0) {
        const empty = document.createElement("p");
        empty.className = "editor-schema-empty";
        empty.textContent = "Aún no hay tablas. Añade una para comenzar el esquema.";
        elements.schemaList.append(empty);
        return;
    }

    for (const table of tables) {
        const card = document.createElement("article");
        card.className = "editor-schema-card";
        card.dataset.tableId = table.id;
        const header = document.createElement("div");
        header.className = "editor-schema-card-header";
        const name = document.createElement("strong");
        name.textContent = table.name;
        const actions = document.createElement("div");
        actions.className = "editor-schema-card-actions";
        actions.append(
            createCardAction("Editar", "edit", table.id),
            createCardAction("Conectar", "connect", table.id)
        );
        header.append(name, actions);
        card.append(header);

        for (const column of table.columns) {
            const row = document.createElement("div");
            row.className = "editor-schema-column";
            const columnName = document.createElement("span");
            columnName.textContent = column.name;
            if (column.primaryKey) columnName.classList.add("editor-primary-key");
            const columnType = document.createElement("span");
            columnType.textContent = column.dataType;
            row.append(columnName, columnType);
            card.append(row);
        }
        elements.schemaList.append(card);
    }
}

function createCardAction(label, action, tableId) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.dataset.action = action;
    button.dataset.tableId = tableId;
    button.setAttribute("aria-label", `${label} tabla`);
    return button;
}

function setActiveTool(tool) {
    activeTool = tool;
    if (tool !== "relation") selectedRelationParentId = null;
    selectedId = null;
    elements.contextMenu.hidden = true;
    canvas.dataset.tool = tool;
    document.querySelectorAll(".editor-tool[data-tool]").forEach((button) => {
        const isActive = button.dataset.tool === tool;
        button.classList.toggle("is-active", isActive);
        button.setAttribute("aria-pressed", String(isActive));
    });
    renderer.render(scene, { selectedId });
}

function pointFromEvent(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
}

function getTableById(id) {
    return scene.elements.find((element) => element.type === "table" && element.id === id) || null;
}

function placeNewTable() {
    const center = {
        x: Math.max(24, Math.min(scene.size.width - 275, viewport.scrollLeft + viewport.clientWidth / 2 - 125)),
        y: Math.max(24, Math.min(scene.size.height - 220, viewport.scrollTop + viewport.clientHeight / 2 - 75))
    };
    openTableDialog({ position: center });
}

function openTableDialog({ table = null, position = null, shape = null } = {}) {
    editingTableId = table?.id || null;
    pendingShapeId = shape?.id || null;
    elements.tableDialogTitle.textContent = table ? "Editar tabla" : shape ? "Convertir en tabla" : "Nueva tabla";
    elements.tableName.value = table?.name || (shape ? "nueva_tabla" : "");
    elements.tableColumns.value = table
        ? table.columns.map((column) => {
            const modifiers = [
                column.primaryKey ? "primary key" : "",
                column.nullable === false && !column.primaryKey ? "not null" : ""
            ].filter(Boolean);
            return `${column.name}: ${column.dataType}${modifiers.length ? ` ${modifiers.join(" ")}` : ""}`;
        }).join("\n")
        : "id: UUID primary key\nnombre: TEXT\ncorreo: TEXT";
    elements.tableError.textContent = "";
    elements.deleteTable.hidden = !table;
    elements.tableDialog.dataset.x = String(position?.x ?? table?.x ?? shape?.x ?? 100);
    elements.tableDialog.dataset.y = String(position?.y ?? table?.y ?? shape?.y ?? 100);
    elements.tableDialog.showModal();
    elements.tableName.focus();
    elements.tableName.select();
}

function parseColumns(text) {
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) throw new Error("Añade al menos una columna.");
    const names = new Set();
    let primaryKeyCount = 0;

    const columns = lines.map((line, index) => {
        const separator = line.indexOf(":");
        if (separator <= 0) throw new Error(`La línea ${index + 1} debe tener el formato nombre: TIPO.`);
        const name = line.slice(0, separator).trim();
        const definition = line.slice(separator + 1).trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
            throw new Error(`"${name}" no es un nombre de columna válido. Usa letras, números y guion bajo.`);
        }
        if (names.has(name.toLowerCase())) throw new Error(`La columna "${name}" está repetida.`);
        names.add(name.toLowerCase());

        const primaryKey = /\bprimary\s+key\b/i.test(definition);
        const nullable = !/\bnot\s+null\b/i.test(definition) && !primaryKey;
        const dataType = definition
            .replace(/\bprimary\s+key\b/ig, "")
            .replace(/\bnot\s+null\b/ig, "")
            .trim();
        if (!dataType) throw new Error(`Indica el tipo de dato de la columna "${name}".`);
        if (primaryKey) primaryKeyCount += 1;
        return { name, dataType, primaryKey, nullable };
    });

    if (primaryKeyCount > 1) throw new Error("Por ahora cada tabla puede tener una sola llave primaria.");
    return columns;
}

function parseAndValidateTable(nameInput, columnsInput, tableId = null) {
    const name = nameInput.trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
        throw new Error("El nombre de la tabla debe empezar con una letra o guion bajo y contener solo letras, números o guion bajo.");
    }
    if (tableElements().some((table) => table.id !== tableId && table.name.toLowerCase() === name.toLowerCase())) {
        throw new Error(`Ya existe una tabla llamada "${name}".`);
    }
    const columns = parseColumns(columnsInput);
    const currentTable = tableId ? getTableById(tableId) : null;
    const columnsByName = new Map((currentTable?.columns || []).map((column) => [column.name.toLowerCase(), column]));
    for (const column of columns) {
        const existing = columnsByName.get(column.name.toLowerCase());
        if (existing) column.id = existing.id;
    }

    const candidate = currentTable
        ? { ...currentTable, name, columns }
        : createTable(0, 0, name, columns);
    const testScene = {
        ...scene,
        elements: scene.elements
            .filter((element) => element.type !== "table" || element.id !== tableId)
            .filter((element) => {
                if (element.type !== "relation") return true;
                const validIds = new Set(columns.map((column) => column.id));
                return (element.fromTableId !== tableId || validIds.has(element.fromColumnId))
                    && (element.toTableId !== tableId || validIds.has(element.toColumnId));
            })
            .concat(candidate)
    };
    generatePostgresSql(testScene);
    return { name, columns };
}

function openRelationDialog(parentTable, childTable) {
    if (parentTable.id === childTable.id) {
        showAnnouncement("Elige dos tablas distintas para crear una relación.");
        return;
    }
    const primaryKeys = parentTable.columns.filter((column) => column.primaryKey);
    if (primaryKeys.length === 0) {
        showAnnouncement(`Añade una llave primaria a "${parentTable.name}" antes de conectarla.`);
        return;
    }
    elements.relationError.textContent = "";
    elements.relationSummary.textContent = `${parentTable.name} (principal) → ${childTable.name} (tabla relacionada)`;
    elements.relationParentColumn.replaceChildren();
    for (const column of primaryKeys) {
        const option = document.createElement("option");
        option.value = column.id;
        option.textContent = `${column.name} · ${column.dataType}`;
        elements.relationParentColumn.append(option);
    }
    elements.relationChildColumn.value = `${parentTable.name}_id`.replace(/[^A-Za-z0-9_]/g, "_").toLowerCase();
    elements.relationDialog.dataset.parentId = parentTable.id;
    elements.relationDialog.dataset.childId = childTable.id;
    elements.relationDialog.showModal();
    elements.relationChildColumn.focus();
}

function saveTableFromDialog(event) {
    event.preventDefault();
    try {
        const x = Number(elements.tableDialog.dataset.x);
        const y = Number(elements.tableDialog.dataset.y);
        const { name, columns } = parseAndValidateTable(
            elements.tableName.value,
            elements.tableColumns.value,
            editingTableId
        );

        if (editingTableId) {
            const table = getTableById(editingTableId);
            table.name = name;
            table.columns = columns;
            const columnIds = new Set(columns.map((column) => column.id));
            const beforeCount = scene.elements.length;
            scene.elements = scene.elements.filter((element) =>
                element.type !== "relation"
                || (element.fromTableId !== table.id || columnIds.has(element.fromColumnId))
                    && (element.toTableId !== table.id || columnIds.has(element.toColumnId))
            );
            const removedRelations = beforeCount - scene.elements.length;
            elements.tableDialog.close();
            commitScene({ notify: removedRelations ? `Tabla actualizada; se quitaron ${removedRelations} relación(es) cuyas columnas ya no existen.` : "Tabla actualizada." });
        } else {
            const table = createTable(x, y, name, columns);
            scene.elements.push(table);
            if (pendingShapeId) {
                scene.elements = scene.elements.filter((element) => element.id !== pendingShapeId);
            }
            selectedId = table.id;
            elements.tableDialog.close();
            commitScene({ notify: pendingShapeId ? "El boceto ahora forma parte del modelo de tablas." : "Tabla creada." });
        }
    } catch (error) {
        elements.tableError.textContent = error.message;
    }
}

function saveRelationFromDialog(event) {
    event.preventDefault();
    const parent = getTableById(elements.relationDialog.dataset.parentId);
    const child = getTableById(elements.relationDialog.dataset.childId);
    if (!parent || !child) {
        elements.relationError.textContent = "Una de las tablas ya no está disponible.";
        return;
    }

    const parentColumn = parent.columns.find((column) => column.id === elements.relationParentColumn.value);
    const columnName = elements.relationChildColumn.value.trim();
    if (!parentColumn || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(columnName)) {
        elements.relationError.textContent = "Elige la llave principal y escribe un nombre válido para la llave foránea.";
        return;
    }
    const existing = child.columns.find((column) => column.name.toLowerCase() === columnName.toLowerCase());
    if (existing && existing.dataType.trim().toUpperCase().replace(/\s+/g, " ") !== parentColumn.dataType.trim().toUpperCase().replace(/\s+/g, " ")) {
        elements.relationError.textContent = `La columna "${existing.name}" debe tener el mismo tipo (${parentColumn.dataType}) que la llave principal.`;
        return;
    }
    if (existing?.primaryKey) {
        elements.relationError.textContent = "La llave foránea no puede ser también la llave primaria.";
        return;
    }
    if (scene.elements.some((element) =>
        element.type === "relation"
        && element.fromTableId === child.id
        && element.fromColumnId === existing?.id
        && element.toTableId === parent.id
        && element.toColumnId === parentColumn.id
    )) {
        elements.relationError.textContent = "Esta relación ya existe.";
        return;
    }

    try {
        let childColumn = existing;
        if (!childColumn) {
            childColumn = {
                id: createId(),
                name: columnName,
                dataType: parentColumn.dataType,
                primaryKey: false,
                nullable: true
            };
            child.columns.push(childColumn);
        }
        scene.elements.push(createRelation(child.id, parent.id, childColumn.id, parentColumn.id));
        elements.relationDialog.close();
        selectedId = child.id;
        commitScene({ notify: `Relación creada: ${child.name}.${childColumn.name} → ${parent.name}.${parentColumn.name}.` });
    } catch (error) {
        elements.relationError.textContent = error.message;
    }
}

function deleteTable(tableId) {
    const table = getTableById(tableId);
    if (!table) return;
    const relationsCount = scene.elements.filter((element) =>
        element.type === "relation" && (element.fromTableId === tableId || element.toTableId === tableId)
    ).length;
    if (!window.confirm(`¿Eliminar la tabla "${table.name}"${relationsCount ? ` y sus ${relationsCount} relación(es)` : ""}?`)) return;
    scene.elements = scene.elements.filter((element) =>
        element.id !== tableId
        && !(element.type === "relation" && (element.fromTableId === tableId || element.toTableId === tableId))
    );
    if (selectedRelationParentId === tableId) selectedRelationParentId = null;
    if (selectedId === tableId) selectedId = null;
    commitScene({ notify: `Tabla "${table.name}" eliminada.` });
}

function removeElement(elementId) {
    const target = scene.elements.find((element) => element.id === elementId);
    if (!target || target.type === "table") return;
    scene.elements = scene.elements.filter((element) => element.id !== elementId);
    selectedId = null;
    commitScene({ notify: "Elemento eliminado." });
}

function toolPointerDown(event) {
    if (event.button !== 0 || !event.isPrimary) return;
    const point = pointFromEvent(event);
    const hit = findElementAt(scene, point);
    elements.contextMenu.hidden = true;

    if (activeTool === "select") {
        selectedId = hit?.id || null;
        if (hit && hit.type !== "relation") {
            gesture = {
                kind: "move",
                elementId: hit.id,
                start: point,
                originalX: hit.x,
                originalY: hit.y,
                originalPoints: hit.type === "stroke"
                    ? hit.points.map((strokePoint) => ({ ...strokePoint }))
                    : null,
                moved: false
            };
            canvas.setPointerCapture(event.pointerId);
        }
        renderInterface();
        return;
    }

    if (activeTool === "relation") {
        if (!hit || hit.type !== "table") {
            showAnnouncement("Selecciona una tabla para iniciar una relación.");
            return;
        }
        if (!selectedRelationParentId) {
            selectedRelationParentId = hit.id;
            selectedId = hit.id;
            renderInterface();
            showAnnouncement(`Ahora selecciona la tabla relacionada con "${hit.name}".`);
            return;
        }
        const parent = getTableById(selectedRelationParentId);
        selectedRelationParentId = null;
        if (parent?.id === hit.id) {
            showAnnouncement("Elige dos tablas distintas para crear una relación.");
            return;
        }
        if (parent) openRelationDialog(parent, hit);
        return;
    }

    if (activeTool === "eraser") {
        if (hit && hit.type !== "table") removeElement(hit.id);
        else if (hit?.type === "table") showAnnouncement("El borrador elimina anotaciones y bocetos, no tablas. Usa «Editar» para eliminar una tabla.");
        return;
    }

    if (activeTool === "note") {
        pendingNotePosition = point;
        elements.noteDialog.showModal();
        elements.noteText.focus();
        return;
    }

    gesture = { kind: activeTool, start: point, current: point };
    if (activeTool === "pen") gesture.points = [point];
    canvas.setPointerCapture(event.pointerId);
    renderer.render(scene, { preview: previewForGesture(), selectedId });
}

function previewForGesture() {
    if (!gesture) return null;
    if (gesture.kind === "pen") return createStroke(gesture.points, elements.strokeColor.value, Number(elements.strokeWidth.value));
    if (gesture.kind === "shape") {
        return createShape(
            gesture.start.x,
            gesture.start.y,
            gesture.current.x - gesture.start.x,
            gesture.current.y - gesture.start.y,
            elements.strokeColor.value
        );
    }
    return null;
}

function toolPointerMove(event) {
    if (!gesture) return;
    const point = pointFromEvent(event);
    if (gesture.kind === "move") {
        const target = scene.elements.find((element) => element.id === gesture.elementId);
        if (!target) return;
        const dx = point.x - gesture.start.x;
        const dy = point.y - gesture.start.y;
        if (Math.abs(dx) + Math.abs(dy) > 2) gesture.moved = true;
        if (target.type === "stroke") {
            target.points = gesture.originalPoints.map((strokePoint) => ({ x: strokePoint.x + dx, y: strokePoint.y + dy }));
        } else {
            target.x = Math.max(0, Math.min(scene.size.width - 40, gesture.originalX + dx));
            target.y = Math.max(0, Math.min(scene.size.height - 30, gesture.originalY + dy));
        }
        renderer.render(scene, { selectedId });
        return;
    }

    gesture.current = point;
    if (gesture.kind === "pen") gesture.points.push(point);
    renderer.render(scene, { preview: previewForGesture(), selectedId });
}

function toolPointerUp() {
    if (!gesture) return;
    const finishedGesture = gesture;
    gesture = null;
    if (finishedGesture.kind === "move") {
        if (finishedGesture.moved) commitScene();
        else renderer.render(scene, { selectedId });
        return;
    }
    if (finishedGesture.kind === "pen") {
        const stroke = createStroke(finishedGesture.points, elements.strokeColor.value, Number(elements.strokeWidth.value));
        if (stroke.points.length > 0) scene.elements.push(stroke);
    } else if (finishedGesture.kind === "shape") {
        const width = Math.abs(finishedGesture.current.x - finishedGesture.start.x);
        const height = Math.abs(finishedGesture.current.y - finishedGesture.start.y);
        if (width >= 12 && height >= 12) {
            scene.elements.push(createShape(
                finishedGesture.start.x,
                finishedGesture.start.y,
                finishedGesture.current.x - finishedGesture.start.x,
                finishedGesture.current.y - finishedGesture.start.y,
                elements.strokeColor.value
            ));
        }
    }
    commitScene();
}

function openSqlDialog() {
    elements.sqlError.textContent = "";
    try {
        elements.sqlOutput.textContent = generatePostgresSql(scene);
        elements.sqlDialog.showModal();
    } catch (error) {
        elements.sqlOutput.textContent = "";
        elements.sqlError.textContent = error.message;
        elements.sqlDialog.showModal();
    }
}

function downloadFile(filename, blob) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(name) {
    return name.trim().replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "colibri";
}

document.querySelectorAll(".editor-tool[data-tool]").forEach((button) => {
    button.addEventListener("click", () => setActiveTool(button.dataset.tool));
});

canvas.addEventListener("pointerdown", toolPointerDown);
canvas.addEventListener("pointermove", toolPointerMove);
canvas.addEventListener("pointerup", toolPointerUp);
canvas.addEventListener("pointercancel", () => {
    if (gesture?.kind === "move") {
        const target = scene.elements.find((element) => element.id === gesture.elementId);
        if (target) {
            if (target.type === "stroke") target.points = gesture.originalPoints;
            else {
                target.x = gesture.originalX;
                target.y = gesture.originalY;
            }
        }
    }
    gesture = null;
    renderInterface();
});
canvas.addEventListener("dblclick", (event) => {
    const hit = findElementAt(scene, pointFromEvent(event));
    if (hit?.type === "table") openTableDialog({ table: hit });
});
canvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    const point = pointFromEvent(event);
    const hit = findElementAt(scene, point);
    if (!hit || hit.type === "table") {
        elements.contextMenu.hidden = true;
        return;
    }
    contextElementId = hit.id;
    elements.contextMenu.querySelector('[data-context-action="convert"]').hidden = hit.type !== "shape";
    elements.contextMenu.style.left = `${event.clientX - viewport.getBoundingClientRect().left + viewport.scrollLeft}px`;
    elements.contextMenu.style.top = `${event.clientY - viewport.getBoundingClientRect().top + viewport.scrollTop}px`;
    elements.contextMenu.hidden = false;
});

elements.contextMenu.addEventListener("click", (event) => {
    const action = event.target.closest("[data-context-action]")?.dataset.contextAction;
    const target = scene.elements.find((element) => element.id === contextElementId);
    elements.contextMenu.hidden = true;
    if (!target || target.type === "table") return;
    if (action === "convert" && target.type === "shape") openTableDialog({ shape: target, position: { x: target.x, y: target.y } });
    else if (action === "delete") removeElement(target.id);
});

document.addEventListener("pointerdown", (event) => {
    if (!elements.contextMenu.hidden && !elements.contextMenu.contains(event.target) && event.target !== canvas) {
        elements.contextMenu.hidden = true;
    }
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
});

document.getElementById("add-table").addEventListener("click", placeNewTable);
document.getElementById("sidebar-add-table").addEventListener("click", placeNewTable);
elements.tableForm.addEventListener("submit", saveTableFromDialog);
elements.relationForm.addEventListener("submit", saveRelationFromDialog);
elements.noteForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = elements.noteText.value.trim();
    if (!text) return;
    const position = pendingNotePosition || {
        x: viewport.scrollLeft + viewport.clientWidth / 2 - 90,
        y: viewport.scrollTop + viewport.clientHeight / 2 - 30
    };
    const x = Math.max(0, Math.min(scene.size.width - 280, position.x));
    const y = Math.max(0, Math.min(scene.size.height - 100, position.y));
    scene.elements.push(createNote(x, y, text));
    elements.noteDialog.close();
    elements.noteText.value = "";
    pendingNotePosition = null;
    commitScene({ notify: "Nota añadida al lienzo." });
});
elements.deleteTable.addEventListener("click", () => {
    const tableId = editingTableId;
    elements.tableDialog.close();
    if (tableId) deleteTable(tableId);
});

elements.schemaList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (button) {
        const table = getTableById(button.dataset.tableId);
        if (!table) return;
        if (button.dataset.action === "edit") openTableDialog({ table });
        if (button.dataset.action === "connect") {
            if (!selectedRelationParentId) {
                selectedRelationParentId = table.id;
                showAnnouncement(`Elige «Conectar» en otra tabla para relacionarla con "${table.name}".`);
            } else {
                const parent = getTableById(selectedRelationParentId);
                selectedRelationParentId = null;
                if (parent) openRelationDialog(parent, table);
            }
        }
        return;
    }
    const card = event.target.closest("[data-table-id]");
    const table = card ? getTableById(card.dataset.tableId) : null;
    if (!table) return;
    selectedId = table.id;
    renderer.render(scene, { selectedId });
});

elements.strokeWidth.addEventListener("input", () => {
    elements.strokeWidthValue.value = elements.strokeWidth.value;
    elements.strokeWidthValue.textContent = elements.strokeWidth.value;
});

document.getElementById("undo-action").addEventListener("click", () => {
    const previous = history.undo();
    if (!previous) return;
    scene = previous;
    elements.projectName.value = scene.name;
    selectedId = null;
    renderInterface();
    persistScene();
});
document.getElementById("redo-action").addEventListener("click", () => {
    const next = history.redo();
    if (!next) return;
    scene = next;
    elements.projectName.value = scene.name;
    selectedId = null;
    renderInterface();
    persistScene();
});

elements.projectName.addEventListener("input", () => {
    scene.name = elements.projectName.value.trim() || "Mi proyecto";
    window.clearTimeout(saveTimeout);
    setSaveStatus("Sin guardar", false, true);
    saveTimeout = window.setTimeout(() => {
        history.commit(scene);
        persistScene();
    }, 350);
});

document.getElementById("new-project").addEventListener("click", () => {
    if (scene.elements.length && !window.confirm("Esto reemplazará el proyecto actual guardado en este navegador. ¿Continuar?")) return;
    scene = createScene();
    history.reset(scene);
    elements.projectName.value = scene.name;
    selectedId = null;
    selectedRelationParentId = null;
    persistScene();
    renderInterface();
    showAnnouncement("Proyecto nuevo creado.");
});

document.getElementById("open-sql").addEventListener("click", openSqlDialog);
document.getElementById("download-sql").addEventListener("click", () => {
    if (!elements.sqlOutput.textContent || elements.sqlError.textContent) return;
    downloadFile(`${safeFilename(scene.name)}.sql`, new Blob([elements.sqlOutput.textContent], { type: "text/sql;charset=utf-8" }));
});
document.getElementById("export-png").addEventListener("click", () => {
    canvas.toBlob((blob) => {
        if (!blob) {
            showAnnouncement("No se pudo generar el PNG. Inténtalo de nuevo.");
            return;
        }
        downloadFile(`${safeFilename(scene.name)}.png`, blob);
        showAnnouncement("Imagen PNG exportada.");
    }, "image/png");
});

document.addEventListener("keydown", (event) => {
    const target = event.target;
    const isEditingText = target instanceof HTMLElement
        && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    if (isEditingText) return;

    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === "z") {
        event.preventDefault();
        (event.shiftKey ? elements.redo : elements.undo).click();
        return;
    }
    if ((event.ctrlKey || event.metaKey) && key === "y") {
        event.preventDefault();
        elements.redo.click();
        return;
    }
    if (key === "escape") {
        selectedRelationParentId = null;
        elements.contextMenu.hidden = true;
        return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const shortcuts = { v: "select", p: "pen", r: "shape", n: "note", e: "eraser", l: "relation" };
    if (shortcuts[key]) {
        event.preventDefault();
        if (key === "n") {
            pendingNotePosition = null;
            elements.noteDialog.showModal();
            elements.noteText.focus();
        } else {
            setActiveTool(shortcuts[key]);
        }
    }
});

if (initializeStorage) persistScene();
