import { catalogApi } from "@/features/catalog/api";
import { productApi } from "@/features/catalog/product-api";
import { mediaApi } from "@/features/media/api";
import { errorCode } from "@/lib/errors";
import type { Id } from "@/lib/types";
import { useAppDispatch } from "@/store";
import type { Known, References } from "./section-values";

/**
 * Asks the API afresh which of the named records still exist. Throws when that cannot be found out,
 * so nothing is ever dropped on a guess: only a plain "not found" counts as deleted.
 */
export function useFindExisting() {
  const dispatch = useAppDispatch();
  const fresh = { subscribe: false, forceRefetch: true };

  return async (refs: References): Promise<Known> => {
    const products = new Set<Id>();
    const [categories, media] = await Promise.all([
      refs.categories.length ? dispatch(catalogApi.endpoints.getCategories.initiate(undefined, fresh)).unwrap() : [],
      refs.media.length ? dispatch(mediaApi.endpoints.getMedia.initiate(undefined, fresh)).unwrap() : [],
      Promise.all(
        refs.products.map(async (id) => {
          try {
            await dispatch(productApi.endpoints.getProduct.initiate(id, fresh)).unwrap();
            products.add(id);
          } catch (error) {
            if (errorCode(error) !== "NOT_FOUND") throw error;
          }
        }),
      ),
    ]);
    return {
      products,
      categories: new Set(categories.map((item) => item.id)),
      media: new Set(media.map((item) => item.id)),
    };
  };
}
