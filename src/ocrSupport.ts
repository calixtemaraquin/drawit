// The single-file build cannot carry the 4.5 MB recognition engine.
export const OCR_AVAILABLE = import.meta.env.MODE !== "standalone";
