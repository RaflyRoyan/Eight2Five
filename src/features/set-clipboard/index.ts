import { copySets } from "../../core";
import { selectCurrentSet, useEditor } from "../../store/editor";
import { useSetClipboard } from "../../store/slots/clipboard";
import { registerMenuItem } from "../registry";

function copy(all: boolean): void {
  const s = useEditor.getState();
  const ids = all ? s.show.sets.map((x) => x.id) : [selectCurrentSet(s).id];
  const clip = copySets(s.show, ids);
  const bag = useSetClipboard.getState();
  bag.setClip(clip);
  bag.setNotice(clip ? `${clip.sets.length} set disalin (${clip.performers.length} performer). Buka file lain lalu Edit > Tempel set.` : null);
}

function paste(): void {
  const bag = useSetClipboard.getState();
  if (!bag.clip) return;
  const res = useEditor.getState().pasteSets(bag.clip);
  bag.setNotice(`${res.insertedSetIds.length} set ditempel: ${res.matched} performer cocok (kode sama), ${res.added} performer baru.`);
}

registerMenuItem({ id: "edit-copy-set", menu: "edit", order: 40, label: "Salin set aktif", separatorBefore: true, run: () => copy(false) });
registerMenuItem({ id: "edit-copy-all-sets", menu: "edit", order: 41, label: "Salin semua set", run: () => copy(true) });
registerMenuItem({
  id: "edit-paste-set", menu: "edit", order: 42, label: "Tempel set (setelah set aktif)",
  useDisabled: () => useSetClipboard((s) => s.clip === null),
  run: paste,
});
