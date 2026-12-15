import test from "node:test";
import assert from "node:assert/strict";
import { createRelation, createScene, createTable, validateScene } from "../public_html/assets/js/editor/model.mjs";
import { SceneHistory } from "../public_html/assets/js/editor/history.mjs";
import { loadProject, saveProject } from "../public_html/assets/js/editor/persistence.mjs";
import { generatePostgresSql } from "../public_html/assets/js/editor/postgres-export.mjs";

function createRelatedTables() {
    const scene = createScene("Tienda");
    const customers = createTable(80, 90, "clientes", [
        { name: "id", dataType: "UUID", primaryKey: true, nullable: false }
    ]);
    const orders = createTable(400, 90, "pedidos", [
        { name: "id", dataType: "UUID", primaryKey: true, nullable: false },
        { name: "cliente_id", dataType: "UUID", primaryKey: false, nullable: true }
    ]);
    scene.elements.push(
        customers,
        orders,
        createRelation(orders.id, customers.id, orders.columns[1].id, customers.columns[0].id)
    );
    return scene;
}

test("PostgreSQL export includes both tables and the foreign key relation", () => {
    const sql = generatePostgresSql(createRelatedTables());
    assert.match(sql, /CREATE TABLE "clientes"/);
    assert.match(sql, /CREATE TABLE "pedidos"/);
    assert.match(sql, /FOREIGN KEY \("cliente_id"\)/);
    assert.match(sql, /REFERENCES "clientes" \("id"\)/);
});

test("scene validation rejects a relation referencing a missing table", () => {
    const scene = createRelatedTables();
    scene.elements[2].toTableId = "missing-table";
    assert.throws(() => validateScene(scene), /relación que apunta a una tabla o columna inexistente/);
});

test("history supports undo and redo for schema edits", () => {
    const scene = createScene();
    const history = new SceneHistory(scene);
    const updated = structuredClone(scene);
    updated.elements.push(createTable(10, 10, "usuarios", [
        { name: "id", dataType: "UUID", primaryKey: true, nullable: false }
    ]));
    history.commit(updated);
    assert.equal(history.undo().elements.length, 0);
    assert.equal(history.redo().elements.length, 1);
});

test("project persistence stores and loads the scene JSON", () => {
    const values = new Map();
    const storage = {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value)
    };
    const scene = createRelatedTables();
    saveProject(scene, storage);
    assert.deepEqual(loadProject(storage), scene);
});
