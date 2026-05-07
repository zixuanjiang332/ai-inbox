import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import WatchedFolderManager from "../components/WatchedFolderManager";
import {
  addWatchedFolder,
  listWatchedFolders,
  removeWatchedFolder,
  scanAllWatchedFolders,
  scanWatchedFolder,
  updateWatchedFolder,
} from "../lib/api";
import type { WatchedFolder, WatchedFolderScanResult } from "../lib/types";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("../lib/api", () => ({
  addWatchedFolder: vi.fn(),
  listWatchedFolders: vi.fn(),
  removeWatchedFolder: vi.fn(),
  scanAllWatchedFolders: vi.fn(),
  scanWatchedFolder: vi.fn(),
  updateWatchedFolder: vi.fn(),
}));

const watchedFolder: WatchedFolder = {
  id: "folder-1",
  path: "C:/Users/PC/Inbox",
  enabled: true,
  lastScanAt: "2026-05-06T12:00:00Z",
  lastError: null,
  importedCount: 4,
  failedCount: 1,
  duplicateCount: 2,
  createdAt: "2026-05-06T10:00:00Z",
  updatedAt: "2026-05-06T12:00:00Z",
};

function scanResult(folder: WatchedFolder): WatchedFolderScanResult {
  return {
    folder,
    items: [],
    importedCount: folder.importedCount,
    failedCount: folder.failedCount,
    duplicateCount: folder.duplicateCount,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listWatchedFolders).mockResolvedValue([watchedFolder]);
  vi.mocked(addWatchedFolder).mockImplementation(async (path) => ({
    ...watchedFolder,
    id: "folder-2",
    path,
    importedCount: 0,
    failedCount: 0,
    duplicateCount: 0,
    lastScanAt: null,
  }));
  vi.mocked(updateWatchedFolder).mockImplementation(async ({ enabled }) => ({
    ...watchedFolder,
    enabled,
  }));
  vi.mocked(removeWatchedFolder).mockResolvedValue(undefined);
  vi.mocked(scanWatchedFolder).mockResolvedValue(scanResult({ ...watchedFolder, importedCount: 5 }));
  vi.mocked(scanAllWatchedFolders).mockResolvedValue([
    scanResult({ ...watchedFolder, importedCount: 6, failedCount: 0, duplicateCount: 3 }),
  ]);
});

describe("WatchedFolderManager", () => {
  it("loads persistent watched folders with scan metadata and row actions", async () => {
    renderWithI18n(<WatchedFolderManager />);

    const row = await screen.findByRole("listitem", { name: /C:\/Users\/PC\/Inbox/ });

    expect(within(row).getByLabelText("Folder enabled")).toBeChecked();
    expect(within(row).getByText("Last scan: 2026-05-06 12:00")).toBeInTheDocument();
    expect(within(row).getByText("Imported 4")).toBeInTheDocument();
    expect(within(row).getByText("Failed 1")).toBeInTheDocument();
    expect(within(row).getByText("Duplicates 2")).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Scan" })).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Remove" })).toBeInTheDocument();
  });

  it("adds, toggles, scans, scans all, and removes persistent folders", async () => {
    renderWithI18n(<WatchedFolderManager />);

    await userEvent.type(await screen.findByLabelText("Folder path"), "D:/Drop");
    await userEvent.click(screen.getByRole("button", { name: "Add folder" }));

    expect(addWatchedFolder).toHaveBeenCalledWith("D:/Drop");
    expect(await screen.findByText("D:/Drop")).toBeInTheDocument();

    await userEvent.click(screen.getAllByLabelText("Folder enabled")[0]);

    expect(updateWatchedFolder).toHaveBeenCalledWith({ folderId: "folder-1", enabled: false });
    expect(await screen.findByText("Disabled")).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("button", { name: "Scan" })[0]);

    expect(scanWatchedFolder).toHaveBeenCalledWith("folder-1");
    expect(await screen.findByText("Imported 5")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Scan all" }));

    expect(scanAllWatchedFolders).toHaveBeenCalled();
    expect(await screen.findByText("Duplicates 3")).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("button", { name: "Remove" })[0]);

    expect(removeWatchedFolder).toHaveBeenCalledWith("folder-1");
    expect(screen.queryByText("C:/Users/PC/Inbox")).not.toBeInTheDocument();
  });

  it("shows folder errors from the persistent record", async () => {
    vi.mocked(listWatchedFolders).mockResolvedValue([
      {
        ...watchedFolder,
        lastError: "Could not read folder",
      },
    ]);
    renderWithI18n(<WatchedFolderManager />);

    expect(await screen.findByText("Error: Could not read folder")).toBeInTheDocument();
  });
});
