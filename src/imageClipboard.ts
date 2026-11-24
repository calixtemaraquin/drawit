function isImage(type: string) {
  return type === "image/png" || type === "image/jpeg";
}

export function clipboardImage(data: DataTransfer | null): File | undefined {
  if (!data) return;
  const file = Array.from(data.files).find(({ type }) => isImage(type));
  if (file) return file;
  for (const item of Array.from(data.items)) {
    if (item.kind === "file" && isImage(item.type)) {
      const image = item.getAsFile();
      if (image) return image;
    }
  }
}
