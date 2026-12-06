export const MAX_COMMENT_ATTACHMENT_BYTES = 2 * 1024 * 1024;
const extensions = [
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "md",
  "txt",
  "js",
  "jsx",
  "ts",
  "tsx",
  "json",
  "css",
  "scss",
  "html",
  "xml",
  "yaml",
  "yml",
  "toml",
  "ini",
  "csv",
  "sql",
  "py",
  "java",
  "c",
  "h",
  "cpp",
  "cs",
  "go",
  "rs",
  "rb",
  "php",
  "sh",
  "bat",
  "ps1",
  "vue",
  "svelte",
  "kt",
  "swift",
  "log",
  "graphql",
  "dockerfile",
];
export const COMMENT_ATTACHMENT_ACCEPT = extensions.map((ext) => `.${ext}`).join(",");

export function validateCommentFiles(files: readonly File[]) {
  for (const file of files) {
    if (!file.size || file.size > MAX_COMMENT_ATTACHMENT_BYTES)
      throw new Error("comments.filesMustNotBeEmptyAndMust");
    const ext =
      file.name.toLowerCase() === "dockerfile"
        ? "dockerfile"
        : file.name.includes(".")
          ? file.name.split(".").pop()?.toLowerCase()
          : undefined;
    if (!ext || !extensions.includes(ext)) throw new Error("comments.unsupportedFileType");
  }
}

export const commentFileKey = (file: File) => `${file.name}:${file.size}:${file.lastModified}`;

export function mergeCommentFiles(current: readonly File[], added: readonly File[]) {
  validateCommentFiles(added);
  return [...new Map([...current, ...added].map((file) => [commentFileKey(file), file])).values()];
}
