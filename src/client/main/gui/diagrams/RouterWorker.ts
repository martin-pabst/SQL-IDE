import { routeArrows, RoutingInput } from "./Router.js";

/**
 * Web worker that routes the lines of a database diagram (see Router.ts and DatabaseDiagram.updateLines).
 */
self.onmessage = (event: MessageEvent<RoutingInput>) => {
    self.postMessage(routeArrows(event.data));
};
