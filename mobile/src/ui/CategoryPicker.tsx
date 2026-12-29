import { useLedger } from '@/data/transactions';
import { categoryNames, type CategoryType } from '@/domain/categories';
import { newUuid } from '@/sync/ids';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { PickerSheet } from '@/ui/PickerSheet';
import { PREDEFINED_TAGS } from '@/domain/tags';

interface Choice {
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onClose: () => void;
}

/** Choose a category by name, or make a new one of the same type. */
export function CategoryPicker({ type, ...choice }: Choice & { type: CategoryType }) {
  const { customCategories, addCustomCategory } = useLedger();
  return (
    <PickerSheet
      title="Category"
      options={categoryNames(type, customCategories).map((name) => {
        const look = categoryStyleFor(name);
        return { key: name, label: name, icon: { name: look.icon, color: look.fg, background: look.bg } };
      })}
      create={{
        label: 'New Category',
        placeholder: 'Category name (e.g. Subscriptions)',
        submit: 'Create Category',
        onCreate: (name) => {
          const error = addCustomCategory({ name, type });
          return error ? { error } : { key: name.trim() };
        },
      }}
      {...choice}
    />
  );
}

/** Choose a tag by id, or make a new one. */
export function TagPicker(choice: Choice) {
  const { customTags, addCustomTag } = useLedger();
  return (
    <PickerSheet
      title="Tag"
      options={[...PREDEFINED_TAGS, ...customTags].map((t) => ({ key: t.id, label: t.label, emoji: t.emoji }))}
      create={{
        label: 'New Tag',
        placeholder: 'Tag name (e.g. Roommates)',
        submit: 'Create Tag',
        onCreate: (label) => {
          const id = newUuid();
          const error = addCustomTag({ label, emoji: '' }, id);
          return error ? { error } : { key: id };
        },
      }}
      {...choice}
    />
  );
}
