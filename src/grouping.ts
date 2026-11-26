import { ActiveSelection, Group, type Canvas } from "fabric";
import { t } from "./i18n";

declare module "fabric" {
  interface FabricObject {
    userGroup?: boolean;
  }
  interface SerializedObjectProps {
    userGroup?: boolean;
  }
}

export function groupSelection(canvas: Canvas) {
  const selected = new Set(canvas.getActiveObjects());
  if (selected.size < 2) return false;
  const stack = canvas.getObjects();
  const members = stack.filter((object) => selected.has(object));
  if (members.length < 2) return false;
  const index = stack.indexOf(members[0]);
  canvas.discardActiveObject();
  canvas.remove(...members);
  const group = new Group(members, { userGroup: true, label: t("Group") });
  canvas.insertAt(index, group);
  canvas.setActiveObject(group);
  return true;
}

export function ungroupSelection(canvas: Canvas) {
  const group = canvas.getActiveObject();
  if (!(group instanceof Group) || !group.userGroup) return false;
  const index = canvas.getObjects().indexOf(group);
  if (index < 0) return false;
  canvas.discardActiveObject();
  canvas.remove(group);
  const members = group.removeAll();
  for (const member of members) {
    member.set({
      opacity: member.opacity * group.opacity,
      visible: member.visible && group.visible,
    });
  }
  canvas.insertAt(index, ...members);
  if (members.length > 1)
    canvas.setActiveObject(new ActiveSelection(members, { canvas }));
  else if (members.length) canvas.setActiveObject(members[0]);
  group.dispose();
  return true;
}
