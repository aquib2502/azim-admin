/**
 * Types from the API contract:
 * azim-backend/docs/superpowers/plans/2026-12-08-azim-0-overview-and-api-contract.md
 * Change the contract first, then this file.
 */

export type ErrorCode =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "CSRF"
  | "NOT_FOUND"
  | "CONFLICT"
  | "IN_USE"
  | "TRACKING_OFF"
  | "INSUFFICIENT_STOCK"
  | "RATE_LIMITED"
  | "INTERNAL";

/** `fields[""]` is an error about the whole form, not one field. */
export type ApiError = { error: { code: ErrorCode; message: string; fields?: Record<string, string> } };

/** `?page=1&pageSize=20`, pageSize at most 100. */
export type Paged<T> = { items: T[]; page: number; pageSize: number; total: number };
export type PageQuery = { page?: number; pageSize?: number };

export type Id = string;
export type ImageDisplay = "cover" | "photo";
export type Need = "books" | "care" | "prayer" | "clothing" | "gifts";
export type Audience = "myself" | "family" | "someone" | "child" | "household";
export type Purpose = "everyday" | "worship" | "learning" | "gifting" | "occasion";
export type StockState = "untracked" | "sold_out" | "low" | "in_stock";
/** `remaining` only when the state is "low". */
export type StockInfo = { state: StockState; remaining: number | null };
/** `path` looks like "/media/<uuid>.webp". */
export type Media = { id: Id; path: string; alt: string; width: number; height: number };
/** `hex` looks like "#rrggbb". */
export type Colour = { id: Id; name: string; hex: string };
export type SizeGuide = { columns: string[]; rows: string[][] } | null;

export type Category = {
  id: Id;
  name: string;
  shortName: string;
  slug: string;
  description: string;
  image: Media | null;
  imageDisplay: ImageDisplay;
  order: number;
  active: boolean;
  sizeGuide: SizeGuide;
};

/** POST /admin/categories; PATCH takes any part of it. `slug` and `order` are chosen by the API when absent. */
export type CategoryInput = Omit<Category, "id" | "image" | "slug" | "order"> & {
  imageId: Id | null;
  slug?: string;
  order?: number;
};
/** POST /admin/colours; PATCH takes any part of it. */
export type ColourInput = Omit<Colour, "id">;

export type ProductImage = { id: Id; media: Media; colourId: Id | null; display: ImageDisplay; order: number };

export type Variant = {
  id: Id;
  size: string | null;
  colour: Colour | null;
  sku: string;
  pricePaise: number | null;
  salePricePaise: number | null;
  lowStockThreshold: number | null;
  stockOnHand: number;
  active: boolean;
  /** Has a stock movement: it cannot be removed, nor change its size or colour. */
  hasHistory: boolean;
};

export type Product = {
  id: Id;
  title: string;
  slug: string;
  description: string;
  categoryId: Id;
  active: boolean;
  featured: boolean;
  trackStock: boolean;
  /** Starts at 1; send it back to save the product. */
  version: number;
  tags: string[];
  needs: Need[];
  audiences: Audience[];
  purposes: Purpose[];
  images: ProductImage[];
  /** In the order they were last saved in. */
  variants: Variant[];
};

export type ProductInput = Omit<Product, "id" | "slug" | "trackStock" | "version" | "images" | "variants"> & {
  /** Generated from the title when absent; unique. */
  slug?: string;
  images: { mediaId: Id; colourId: Id | null; display: ImageDisplay; order: number }[];
  /** At least one. Stock is never set through this input. */
  variants: {
    id?: Id;
    size: string | null;
    colourId: Id | null;
    sku?: string;
    pricePaise: number | null;
    salePricePaise: number | null;
    lowStockThreshold: number | null;
    active: boolean;
  }[];
};
/** `version` is the version of the Product being edited. A stale one answers 409 CONFLICT. */
export type ProductUpdate = ProductInput & { version: number };

export type Link = { label: string; href: string };
export type HeroContent = {
  headline: { text: string; style: "strong" | "italic" | "regular" }[];
  text: string;
  primary: Link;
  secondary: Link;
  /** 2000..15000, default 3000. */
  rotateMs: number;
  slides: { productId: Id; fit: "cover" | "contain"; backdrop: string | null }[];
};
export type FeatureIcon = "layout-grid" | "search" | "book-open-check" | "gift" | "package" | "message-circle";
export type SectionContent =
  | { type: "hero"; content: HeroContent }
  | { type: "category_tiles"; content: { heading: string; text: string; categoryIds: Id[] } }
  | { type: "product_row"; content: { heading: string; productIds: Id[] } }
  | {
      type: "collection_banner";
      /** mediaIds: at most 5. */
      content: { sectionHeading: string; heading: string; text: string; button: Link; mediaIds: Id[] };
    }
  | {
      type: "promo_rows";
      content: { rows: { title: string; text: string; mediaId: Id; fit: "cover" | "contain"; link: Link }[] };
    }
  | { type: "recommend_teaser"; content: { heading: string; text: string } }
  | {
      type: "feature_points";
      content: { heading: string; points: { icon: FeatureIcon; title: string; text: string }[] };
    };
export type HomeSection = SectionContent & { id: Id; order: number; active: boolean };

export type PageSlug = "about" | "contact" | "faq" | "shipping" | "returns" | "privacy" | "terms";
/** `body` is Markdown. */
export type Page = { slug: PageSlug; title: string; body: string; active: boolean };

export type Settings = {
  shopName: string;
  tagline: string;
  phone: string;
  /** Stored as 10 to 15 digits. */
  whatsappNumber: string;
  address: string;
  openingHours: string;
  footerBlurb: string;
  defaultLowStockThreshold: number;
};

export type MovementReason = "opening" | "received" | "removed" | "damaged" | "correction";
export type StockMovement = {
  id: Id;
  variantId: Id;
  productTitle: string;
  variantLabel: string;
  sku: string;
  reason: MovementReason;
  /** Signed. */
  quantity: number;
  balanceAfter: number;
  note: string | null;
  userEmail: string;
  createdAt: string;
};
export type InventoryRow = {
  variantId: Id;
  productId: Id;
  productTitle: string;
  categoryName: string;
  variantLabel: string;
  sku: string;
  trackStock: boolean;
  stockOnHand: number;
  threshold: number;
  state: StockState;
  variantActive: boolean;
  productActive: boolean;
  pricePaise: number | null;
  salePricePaise: number | null;
};
/**
 * add: opening | received | correction. remove: removed | damaged | correction. set: opening | correction.
 * quantity: integer; add/remove >= 1, set >= 0; at most 100000. requestId: a uuid, one per user action.
 */
export type StockInput = {
  mode: "add" | "remove" | "set";
  quantity: number;
  reason: MovementReason;
  note?: string;
  requestId: string;
};
export type StockResult = { stockOnHand: number; movement: StockMovement | null };

export type Dashboard = {
  activeProducts: number;
  activeVariants: number;
  /** Active variants whose stock is counted. */
  trackedCount: number;
  /** Every category with something on sale: its items, and the pieces counted among them. */
  byCategory: { categoryName: string; items: number; pieces: number }[];
  unitsInStock: number;
  stockValuePaise: number;
  unpricedUnits: number;
  /** At most 10 each. */
  low: InventoryRow[];
  soldOut: InventoryRow[];
  lowCount: number;
  soldOutCount: number;
  /** The last 10. */
  recent: StockMovement[];
};
export type Analytics = {
  /** Every day in the range. */
  daily: { date: string; added: number; removed: number }[];
  byReason: { reason: MovementReason; units: number }[];
  byCategory: { categoryName: string; added: number; removed: number }[];
  /** Top 10. */
  mostMoved: { variantId: Id; label: string; units: number }[];
  /** Tracked, in stock, no movement in the range; at most 20. */
  notMoved: { variantId: Id; label: string; stockOnHand: number }[];
};

export type AdminUser = { id: Id; email: string };
/** POST /admin/auth/login and GET /admin/auth/me. */
export type Session = { user: AdminUser; csrfToken: string };
