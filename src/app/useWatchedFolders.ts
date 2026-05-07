import { useEffect, useState } from "react";
import {
  addWatchedFolder,
  listWatchedFolders,
  removeWatchedFolder,
  scanAllWatchedFolders,
  scanWatchedFolder,
  updateWatchedFolder,
} from "../lib/api";
import type { WatchedFolder } from "../lib/types";

export type WatchedFolderStatusKind = "error" | "info" | "success";

export interface WatchedFolderStatus {
  kind: WatchedFolderStatusKind;
  message: string;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function replaceFolder(folders: WatchedFolder[], updated: WatchedFolder): WatchedFolder[] {
  return folders.map((folder) => (folder.id === updated.id ? updated : folder));
}

export function useWatchedFolders(copy: {
  adding: string;
  added: string;
  scanning: string;
  scanned: string;
  removed: string;
  updated: string;
}) {
  const [folders, setFolders] = useState<WatchedFolder[]>([]);
  const [status, setStatus] = useState<WatchedFolderStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [isScanningAll, setIsScanningAll] = useState(false);
  const [busyFolderId, setBusyFolderId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadFolders() {
      setIsLoading(true);
      try {
        const loaded = await listWatchedFolders();
        if (!cancelled) {
          setFolders(loaded);
        }
      } catch (error) {
        if (!cancelled) {
          setStatus({ kind: "error", message: errorMessage(error) });
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadFolders();

    return () => {
      cancelled = true;
    };
  }, []);

  async function add(path: string): Promise<boolean> {
    setIsAdding(true);
    setStatus({ kind: "info", message: copy.adding });

    try {
      const folder = await addWatchedFolder(path);
      setFolders((current) =>
        current.some((existing) => existing.id === folder.id)
          ? replaceFolder(current, folder)
          : [...current, folder],
      );
      setStatus({ kind: "success", message: copy.added });
      return true;
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
      return false;
    } finally {
      setIsAdding(false);
    }
  }

  async function toggle(folder: WatchedFolder) {
    setBusyFolderId(folder.id);

    try {
      const updated = await updateWatchedFolder({ folderId: folder.id, enabled: !folder.enabled });
      setFolders((current) => replaceFolder(current, updated));
      setStatus({ kind: "success", message: copy.updated });
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setBusyFolderId(null);
    }
  }

  async function remove(folderId: string) {
    setBusyFolderId(folderId);

    try {
      await removeWatchedFolder(folderId);
      setFolders((current) => current.filter((folder) => folder.id !== folderId));
      setStatus({ kind: "success", message: copy.removed });
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setBusyFolderId(null);
    }
  }

  async function scan(folderId: string) {
    setBusyFolderId(folderId);
    setStatus({ kind: "info", message: copy.scanning });

    try {
      const result = await scanWatchedFolder(folderId);
      setFolders((current) => replaceFolder(current, result.folder));
      setStatus({ kind: "success", message: copy.scanned });
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setBusyFolderId(null);
    }
  }

  async function scanAll() {
    setIsScanningAll(true);
    setStatus({ kind: "info", message: copy.scanning });

    try {
      const results = await scanAllWatchedFolders();
      setFolders((current) =>
        results.reduce((next, result) => replaceFolder(next, result.folder), current),
      );
      setStatus({ kind: "success", message: copy.scanned });
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setIsScanningAll(false);
    }
  }

  return {
    add,
    busyFolderId,
    folders,
    isAdding,
    isLoading,
    isScanningAll,
    remove,
    scan,
    scanAll,
    status,
    toggle,
  };
}
