export type CleanerTabId = "orphans" | "emptyNotes" | "emptyFolders" | "duplicates" | "health";

export interface OrphanAttachmentItem {
  path: string;
  name: string;
  size: number;
  mtime: number;
  ext: string;
}

export interface EmptyNoteItem {
  path: string;
  name: string;
  reason: "纯空笔记" | "空白未命名草稿";
  size: number;
  mtime: number;
}

export interface EmptyFolderItem {
  path: string;
  depth: number;
}

export interface DuplicateGroup {
  hash: string;
  size: number;
  keepPath: string;
  keepName: string;
  redundantPaths: string[];
  savableBytes: number;
}

export interface BrokenLinkItem {
  sourcePath: string;
  sourceName: string;
  targets: string[];
}

export interface LargeFileItem {
  path: string;
  name: string;
  size: number;
  ext: string;
}

export interface VaultCleanerReport {
  scannedAt: number;
  totalFiles: number;
  totalSize: number;
  healthScore: number;
  savableBytes: number;
  orphans: OrphanAttachmentItem[];
  emptyNotes: EmptyNoteItem[];
  emptyFolders: EmptyFolderItem[];
  duplicates: DuplicateGroup[];
  brokenLinks: BrokenLinkItem[];
  largeFiles: LargeFileItem[];
}
