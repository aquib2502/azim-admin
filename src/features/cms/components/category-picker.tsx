"use client";

import { useId } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { useGetCategoriesQuery } from "@/features/catalog/api";
import { moveItem } from "@/features/catalog/category-values";
import { MediaImage } from "@/features/media/components/media-image";
import { errorMessage } from "@/lib/errors";
import type { Id } from "@/lib/types";
import { ChosenList, ChosenRow, Note, OrderButtons } from "./chosen-list";

type CategoryPickerProps = { value: Id[]; onChange: (value: Id[]) => void; max: number };

/** The categories shown as tiles, in order. A category can be chosen once. */
export function CategoryPicker({ value, onChange, max }: CategoryPickerProps) {
  const id = useId();
  const { data, error } = useGetCategoriesQuery(undefined, { refetchOnMountOrArgChange: 30 });
  const left = data?.filter((category) => !value.includes(category.id)) ?? [];

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {value.length > 0 && (
        <ChosenList>
          {value.map((categoryId, index) => {
            const category = data?.find((item) => item.id === categoryId);
            const name = category?.name ?? (data ? "Deleted category" : `category ${index + 1}`);
            return (
              <ChosenRow
                key={categoryId}
                picture={category?.image ? <MediaImage media={category.image} alt="" /> : undefined}
                title={name}
                note={
                  data && !category ? (
                    <Note>Deleted. It is removed when you save.</Note>
                  ) : category && !category.active ? (
                    <Note>Hidden on the website: switched off</Note>
                  ) : null
                }
                buttons={
                  <OrderButtons
                    name={name}
                    index={index}
                    count={value.length}
                    onMove={(delta) => onChange(moveItem(value, index, delta))}
                    onRemove={() => onChange(value.filter((other) => other !== categoryId))}
                  />
                }
              />
            );
          })}
        </ChosenList>
      )}
      <div className="flex max-w-sm flex-col gap-1">
        <label htmlFor={`${id}-add`} className="text-sm font-medium">
          Add a category
        </label>
        <NativeSelect
          id={`${id}-add`}
          value=""
          disabled={left.length === 0 || value.length >= max}
          onChange={(event) => event.target.value && onChange([...value, event.target.value])}
        >
          <option value="">{!data ? "Loading…" : left.length === 0 ? "Every category is chosen" : "Choose one to add"}</option>
          {left.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
              {category.active ? "" : " (switched off)"}
            </option>
          ))}
        </NativeSelect>
        {error && !data && <p className="text-sm text-destructive">{errorMessage(error)}</p>}
      </div>
    </div>
  );
}
