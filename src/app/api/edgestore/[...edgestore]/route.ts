import { initEdgeStore } from "@edgestore/server";
import { createEdgeStoreNextHandler } from "@edgestore/server/adapters/next/app";
import { getAuthorizationActor } from "~/lib/authorization/actor";

const es = initEdgeStore.context<{ userId: string }>().create();

/**
 * This is the main router for the Edge Store buckets.
 */
const edgeStoreRouter = es.router({
  publicFiles: es
    .fileBucket()
    .beforeUpload(({ ctx }) => Boolean(ctx.userId))
    .beforeDelete(({ ctx }) => Boolean(ctx.userId)),
});

const handler = createEdgeStoreNextHandler({
  router: edgeStoreRouter,
  createContext: async () => {
    const actor = await getAuthorizationActor();
    if (!actor) throw new Error("Authentication required.");
    return { userId: actor.userId };
  },
});

export { handler as GET, handler as POST };

/**
 * This type is used to create the type-safe client for the frontend.
 */
export type EdgeStoreRouter = typeof edgeStoreRouter;
