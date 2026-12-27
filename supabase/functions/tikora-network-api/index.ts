import { createNetworkApiHandler } from "./handler.mjs";

const handler = createNetworkApiHandler({ env: Deno.env });
Deno.serve(handler);
