import { createNetworkGatewayHandler } from "./handler.mjs";

Deno.serve(createNetworkGatewayHandler({ env: Deno.env }));
