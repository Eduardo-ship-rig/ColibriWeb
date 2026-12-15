import { cloneScene } from "./model.mjs";

export class SceneHistory {
    constructor(initialScene, limit = 100) {
        this.limit = limit;
        this.past = [cloneScene(initialScene)];
        this.future = [];
    }

    get current() {
        return this.past[this.past.length - 1];
    }

    get canUndo() {
        return this.past.length > 1;
    }

    get canRedo() {
        return this.future.length > 0;
    }

    commit(scene) {
        const next = cloneScene(scene);
        if (JSON.stringify(this.current) === JSON.stringify(next)) return false;
        this.past.push(next);
        if (this.past.length > this.limit) this.past.shift();
        this.future = [];
        return true;
    }

    undo() {
        if (!this.canUndo) return null;
        this.future.push(this.past.pop());
        return cloneScene(this.current);
    }

    redo() {
        if (!this.canRedo) return null;
        const next = this.future.pop();
        this.past.push(next);
        return cloneScene(next);
    }

    reset(scene) {
        this.past = [cloneScene(scene)];
        this.future = [];
    }
}
