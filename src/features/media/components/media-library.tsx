"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import type { Id } from "@/lib/types";
import { useGetMediaQuery } from "../api";
import { IMAGE_RULES } from "../upload";
import { MediaDetailsDialog } from "./media-details-dialog";
import { MediaGrid } from "./media-grid";
import { MediaImage } from "./media-image";
import { UploadButton, UploadFailures, useImageUpload } from "./upload";

export function MediaLibrary() {
  const { data } = useGetMediaQuery();
  const [openId, setOpenId] = useState<Id | null>(null);
  const upload = useImageUpload();
  useResetOnHide(() => setOpenId(null));

  return (
    <>
      <PageHeader title="Photos" description={`All your shop photos. Tap one to change it. ${IMAGE_RULES}`} actions={<UploadButton upload={upload} />} />
      <div className="flex flex-col gap-4">
        <UploadFailures upload={upload} />
        <MediaGrid className="grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {(media) => (
            <button
              type="button"
              aria-label={media.alt ? `Edit ${media.alt}` : "Edit image with no description"}
              onClick={() => setOpenId(media.id)}
              className="group flex w-full flex-col gap-1.5 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="block aspect-square overflow-hidden rounded-lg border bg-muted transition-colors group-hover:border-input">
                <MediaImage media={media} alt="" />
              </span>
              <span className={media.alt ? "truncate text-sm" : "truncate text-sm text-muted-foreground"}>
                {media.alt || "No description"}
              </span>
            </button>
          )}
        </MediaGrid>
      </div>
      <MediaDetailsDialog media={data?.find((item) => item.id === openId)} onClose={() => setOpenId(null)} />
    </>
  );
}
