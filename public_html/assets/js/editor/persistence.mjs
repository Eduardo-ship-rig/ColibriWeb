import { validateScene } from "./model.mjs";

export const CURRENT_PROJECT_KEY = "colibri.editor.current-project.v1";

export function loadProject(storage = globalThis.localStorage) {
    const serialized = storage.getItem(CURRENT_PROJECT_KEY);
    if (serialized === null) return null;

    let project;
    try {
        project = JSON.parse(serialized);
    } catch (error) {
        throw new Error("No se pudo leer el proyecto guardado. Puedes iniciar uno nuevo.", { cause: error });
    }
    return validateScene(project);
}

export function saveProject(scene, storage = globalThis.localStorage) {
    validateScene(scene);
    try {
        storage.setItem(CURRENT_PROJECT_KEY, JSON.stringify(scene));
    } catch (error) {
        if (error instanceof DOMException && error.name === "QuotaExceededError") {
            throw new Error("El almacenamiento local está lleno. Exporta una copia del proyecto y libera espacio.", { cause: error });
        }
        throw new Error("No se pudo guardar el proyecto en este navegador.", { cause: error });
    }
}
