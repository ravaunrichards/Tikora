import { createVisionGatewayHandler } from "./handler.mjs";

Deno.serve(createVisionGatewayHandler({ env: Deno.env }));
