const ALLOWED_POSTGRES_TYPES = new Set([
    "SMALLINT",
    "INTEGER",
    "BIGINT",
    "SERIAL",
    "BIGSERIAL",
    "TEXT",
    "BOOLEAN",
    "UUID",
    "DATE",
    "TIME",
    "TIMESTAMP",
    "TIMESTAMPTZ",
    "JSON",
    "JSONB",
    "REAL",
    "DOUBLE PRECISION"
]);

function quoteIdentifier(identifier) {
    return `"${identifier.replaceAll('"', '""')}"`;
}

function normalizeType(type) {
    const normalized = type.trim().toUpperCase().replace(/\s+/g, " ");
    const parameterizedType = /^(VARCHAR|CHAR|NUMERIC|DECIMAL)\(\d+(?:\s*,\s*\d+)?\)$/.test(normalized);
    if (!ALLOWED_POSTGRES_TYPES.has(normalized) && !parameterizedType) {
        throw new Error(`El tipo de dato "${type}" no está permitido en el exportador.`);
    }
    return normalized;
}

function makeConstraintName(tableName, columnName) {
    return `fk_${tableName}_${columnName}`;
}

export function generatePostgresSql(scene) {
    const tables = scene.elements.filter((element) => element.type === "table");
    const relations = scene.elements.filter((element) => element.type === "relation");
    if (tables.length === 0) return "-- Agrega al menos una tabla para generar SQL.";

    const tableById = new Map(tables.map((table) => [table.id, table]));
    const tableNames = new Set();
    const statements = [];

    for (const table of tables) {
        if (!table.name?.trim()) throw new Error("Todas las tablas deben tener nombre.");
        const normalizedTableName = table.name.trim().toLowerCase();
        if (tableNames.has(normalizedTableName)) {
            throw new Error(`Hay más de una tabla llamada "${table.name}".`);
        }
        tableNames.add(normalizedTableName);

        if (!Array.isArray(table.columns) || table.columns.length === 0) {
            throw new Error(`La tabla "${table.name}" necesita al menos una columna.`);
        }

        const columnNames = new Set();
        const primaryKeys = table.columns.filter((column) => column.primaryKey);
        if (primaryKeys.length > 1) throw new Error(`La tabla "${table.name}" tiene más de una llave primaria.`);

        const columns = table.columns.map((column) => {
            const name = column.name?.trim();
            if (!name) throw new Error(`La tabla "${table.name}" tiene una columna sin nombre.`);
            const normalizedName = name.toLowerCase();
            if (columnNames.has(normalizedName)) throw new Error(`La columna "${name}" está repetida en "${table.name}".`);
            columnNames.add(normalizedName);

            const definition = `    ${quoteIdentifier(name)} ${normalizeType(column.dataType)}`
                + (column.primaryKey ? " PRIMARY KEY" : "")
                + (!column.nullable || column.primaryKey ? " NOT NULL" : "");
            return definition;
        });

        statements.push(
            `CREATE TABLE ${quoteIdentifier(table.name.trim())} (\n${columns.join(",\n")}\n);`
        );
    }

    for (const relation of relations) {
        const child = tableById.get(relation.fromTableId);
        const parent = tableById.get(relation.toTableId);
        if (!child || !parent) throw new Error("Hay una relación que apunta a una tabla inexistente.");

        const childColumn = child.columns.find((column) => column.id === relation.fromColumnId);
        const parentColumn = parent.columns.find((column) => column.id === relation.toColumnId);
        if (!childColumn || !parentColumn) throw new Error("Hay una relación que apunta a una columna inexistente.");
        if (normalizeType(childColumn.dataType) !== normalizeType(parentColumn.dataType)) {
            throw new Error(`Los tipos de "${childColumn.name}" y "${parentColumn.name}" deben coincidir para crear la relación.`);
        }

        const constraintName = makeConstraintName(child.name, childColumn.name);
        statements.push(
            `ALTER TABLE ${quoteIdentifier(child.name.trim())}\n`
            + `    ADD CONSTRAINT ${quoteIdentifier(constraintName)}\n`
            + `    FOREIGN KEY (${quoteIdentifier(childColumn.name.trim())})\n`
            + `    REFERENCES ${quoteIdentifier(parent.name.trim())} (${quoteIdentifier(parentColumn.name.trim())});`
        );
    }

    return [
        "-- SQL generado por Colibrí para PostgreSQL",
        "-- Revisa el esquema antes de ejecutarlo en una base con datos.",
        "",
        ...statements,
        ""
    ].join("\n");
}
