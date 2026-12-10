"use client";

import { MediaPicker } from "@/components/media-picker/media-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { moveItem } from "@/features/catalog/category-values";
import { useGetMediaQuery } from "@/features/media/api";
import { MediaImage } from "@/features/media/components/media-image";
import type { Id } from "@/lib/types";
import { ChosenList, ChosenRow, Note, OrderButtons } from "./chosen-list";

type BannerImagesProps = { value: Id[]; onChange: (value: Id[]) => void; max: number };

/** A few pictures in order. The picker never hands back the same picture twice. */
export function BannerImages({ value, onChange, max }: BannerImagesProps) {
  const { data, isFetching } = useGetMediaQuery(undefined, { skip: value.length === 0 });

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {value.length > 0 && (
        <ChosenList>
          {value.map((mediaId, index) => {
            const media = data?.find((item) => item.id === mediaId);
            const deleted = !media && data !== undefined && !isFetching;
            return (
              <ChosenRow
                key={mediaId}
                picture={
                  media ? (
                    <MediaImage media={media} alt="" />
                  ) : (
                    <Skeleton className={deleted ? "size-full animate-none" : "size-full"} />
                  )
                }
                title={`Picture ${index + 1}`}
                note={
                  deleted ? (
                    <Note>Deleted. It is removed when you save.</Note>
                  ) : (
                    <span className="truncate text-sm text-muted-foreground">{media?.alt || "No description"}</span>
                  )
                }
                buttons={
                  <OrderButtons
                    name={`picture ${index + 1}`}
                    index={index}
                    count={value.length}
                    onMove={(delta) => onChange(moveItem(value, index, delta))}
                    onRemove={() => onChange(value.filter((other) => other !== mediaId))}
                  />
                }
              />
            );
          })}
        </ChosenList>
      )}
      <MediaPicker
        multiple
        max={max}
        showChosen={false}
        label={value.length ? "Add or remove pictures" : "Choose pictures"}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}
