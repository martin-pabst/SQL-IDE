/**
 * Minimal helper to build DOM trees without jQuery:
 * h("div", { class: "a b", text: "Hello", onclick: () => ... }, child1, child2)
 *
 * Attributes:
 *  - class, text, title, style (object or string)
 *  - on<event>: function -> addEventListener(<event>, function)
 *  - every other key: property of the element if it has one, otherwise an attribute
 */
export type HAttributes = {
    class?: string,
    text?: string,
    title?: string,
    style?: Partial<CSSStyleDeclaration> | string,
    [key: string]: any
};

export type HChild = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attributes?: HAttributes | null, ...children: HChild[]): HTMLElementTagNameMap[K] {
    let element = document.createElement(tag);

    if (attributes) {
        for (let key in attributes) {
            let value = attributes[key];
            if (value == null || value === false) continue;
            switch (key) {
                case "class": element.className = value; break;
                case "text": element.textContent = value; break;
                case "style":
                    if (typeof value == "string") element.setAttribute("style", value);
                    else Object.assign(element.style, value);
                    break;
                default:
                    if (key.startsWith("on") && typeof value == "function") {
                        element.addEventListener(key.substring(2), value);
                    } else if (key in element && !key.startsWith("data")) {
                        (<any>element)[key] = value;
                    } else {
                        element.setAttribute(key, value === true ? "" : String(value));
                    }
            }
        }
    }

    for (let child of children) {
        if (child == null || child === false) continue;
        element.append(child);
    }

    return element;
}

export function clear(element: HTMLElement) {
    while (element.firstChild) element.removeChild(element.firstChild);
}
