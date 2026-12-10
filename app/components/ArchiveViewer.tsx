import { useCallback, useEffect, useRef, useState } from "react";
import {
	Archive,
	Code2,
	Download,
	ExternalLink,
	Eye,
	FolderOpen,
	FolderUp,
	PanelLeft,
	X,
} from "lucide-react";
import {
	createOpenInNewTabUrl,
	disposeArchive,
	formatBytes,
	loadZipArchive,
	type ArchiveEntry,
	type LoadedArchive,
	type LoadProgress,
} from "~/lib/zip-archive";
import { DropZone } from "./DropZone";
import { EntryPreview, type HtmlViewMode } from "./EntryPreview";
import { FileTreeSidebar } from "./FileTreeSidebar";

export function ArchiveViewer() {
	const [archive, setArchive] = useState<LoadedArchive | null>(null);
	const [selectedPath, setSelectedPath] = useState<string | null>(null);
	const [htmlViewMode, setHtmlViewMode] = useState<HtmlViewMode>("render");
	const [sidebarOpen, setSidebarOpen] = useState(false);
	const [isLoading, setIsLoading] = useState(false);
	const [progress, setProgress] = useState<LoadProgress | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isGlobalDragOver, setIsGlobalDragOver] = useState(false);

	const archiveRef = useRef<LoadedArchive | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const dragDepthRef = useRef(0);

	// Cleanup object URLs on unmount
	useEffect(() => {
		return () => {
			disposeArchive(archiveRef.current);
		};
	}, []);

	const handleOpenFile = useCallback(async (file: File) => {
		setError(null);
		setIsLoading(true);
		setProgress({ loaded: 0, total: 0 });

		try {
			const loaded = await loadZipArchive(file, (p) => setProgress(p));
			disposeArchive(archiveRef.current);
			archiveRef.current = loaded;
			setArchive(loaded);
			setSelectedPath(loaded.defaultEntryPath);
			setHtmlViewMode("render");

			// If an HTML entry exists, give it full width by default; otherwise open sidebar so user sees all files
			const defaultEntry = loaded.defaultEntryPath
				? loaded.entryMap.get(loaded.defaultEntryPath)
				: undefined;
			const shouldOpenSidebar =
				!defaultEntry || defaultEntry.kind !== "html";
			setSidebarOpen(shouldOpenSidebar);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: "ZIPファイルの読み込み中にエラーが発生しました。",
			);
		} finally {
			setIsLoading(false);
			setProgress(null);
		}
	}, []);

	const handleCloseArchive = useCallback(() => {
		disposeArchive(archiveRef.current);
		archiveRef.current = null;
		setArchive(null);
		setSelectedPath(null);
		setError(null);
		setSidebarOpen(false);
	}, []);

	// Listen for internal HTML link navigation from sandboxed iframe
	useEffect(() => {
		const onMessage = (event: MessageEvent) => {
			const data = event.data;
			if (
				data &&
				typeof data === "object" &&
				data.type === "archive-viewer:navigate" &&
				typeof data.path === "string"
			) {
				const current = archiveRef.current;
				if (current && current.entryMap.has(data.path)) {
					setSelectedPath(data.path);
					setHtmlViewMode("render");
				}
			}
		};
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);

	// Global drag-and-drop so user can drop a new ZIP anytime even while viewing one
	useEffect(() => {
		if (!archive) return;

		const hasFiles = (e: DragEvent) =>
			Array.from(e.dataTransfer?.types ?? []).includes("Files");

		const onDragEnter = (e: DragEvent) => {
			if (!hasFiles(e)) return;
			e.preventDefault();
			dragDepthRef.current += 1;
			setIsGlobalDragOver(true);
		};

		const onDragOver = (e: DragEvent) => {
			if (!hasFiles(e)) return;
			e.preventDefault();
		};

		const onDragLeave = (e: DragEvent) => {
			if (!hasFiles(e)) return;
			e.preventDefault();
			dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
			if (dragDepthRef.current === 0) {
				setIsGlobalDragOver(false);
			}
		};

		const onDrop = (e: DragEvent) => {
			e.preventDefault();
			dragDepthRef.current = 0;
			setIsGlobalDragOver(false);
			const file = e.dataTransfer?.files?.[0];
			if (file) {
				handleOpenFile(file);
			}
		};

		window.addEventListener("dragenter", onDragEnter);
		window.addEventListener("dragover", onDragOver);
		window.addEventListener("dragleave", onDragLeave);
		window.addEventListener("drop", onDrop);
		return () => {
			window.removeEventListener("dragenter", onDragEnter);
			window.removeEventListener("dragover", onDragOver);
			window.removeEventListener("dragleave", onDragLeave);
			window.removeEventListener("drop", onDrop);
		};
	}, [archive, handleOpenFile]);

	// Keyboard shortcut: Ctrl/Cmd + B to toggle file sidebar
	useEffect(() => {
		if (!archive) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
				e.preventDefault();
				setSidebarOpen((v) => !v);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [archive]);

	const handleDownloadEntry = useCallback((entry: ArchiveEntry) => {
		const a = document.createElement("a");
		a.href = entry.blobUrl;
		a.download = entry.name;
		document.body.appendChild(a);
		a.click();
		a.remove();
	}, []);

	const handleOpenInNewTab = useCallback(
		(entry: ArchiveEntry) => {
			if (!archive) return;
			const url = createOpenInNewTabUrl(archive, entry);
			window.open(url, "_blank", "noopener,noreferrer");
		},
		[archive],
	);

	if (!archive) {
		return (
			<DropZone
				onFileSelect={handleOpenFile}
				isLoading={isLoading}
				progress={progress}
				error={error}
			/>
		);
	}

	const selectedEntry = selectedPath
		? (archive.entryMap.get(selectedPath) ?? null)
		: null;

	return (
		<div className="h-screen w-screen flex flex-col bg-[#1e1f22] text-[#dbdee1] overflow-hidden relative">
			<input
				ref={fileInputRef}
				type="file"
				accept=".zip,application/zip,application/x-zip-compressed"
				onChange={(e) => {
					const file = e.target.files?.[0];
					if (file) handleOpenFile(file);
					e.target.value = "";
				}}
				className="hidden"
			/>

			{/* Top toolbar */}
			<header className="h-12 shrink-0 bg-[#1e1f22] border-b border-[#3f4147] px-3 flex items-center justify-between gap-2 z-20">
				{/* Left: sidebar toggle + archive info */}
				<div className="flex items-center gap-2 min-w-0">
					<button
						type="button"
						onClick={() => setSidebarOpen((v) => !v)}
						title="ファイル一覧の表示/非表示 (Ctrl+B)"
						aria-pressed={sidebarOpen}
						className={[
							"inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors shrink-0",
							sidebarOpen
								? "bg-[#5865f2] text-white"
								: "bg-[#2b2d31] hover:bg-[#35373c] text-[#dbdee1] border border-[#3f4147]",
						].join(" ")}
					>
						<PanelLeft className="w-3.5 h-3.5" />
						<span className="hidden sm:inline">ファイル一覧</span>
						<span
							className={[
								"px-1.5 py-0.2 rounded text-[10px] tabular-nums",
								sidebarOpen
									? "bg-white/20 text-white"
									: "bg-[#1e1f22] text-[#949ba4]",
							].join(" ")}
						>
							{archive.entries.length}
						</span>
					</button>

					<div className="flex items-center gap-2 min-w-0 pl-1">
						<Archive className="w-4 h-4 text-[#5865f2] shrink-0 hidden sm:block" />
						<div className="min-w-0 flex items-baseline gap-2">
							<span
								className="text-sm font-semibold text-[#f2f3f5] truncate"
								title={archive.fileName}
							>
								{archive.htmlTitle || archive.fileName}
							</span>
							{archive.htmlTitle && (
								<span
									className="text-xs text-[#949ba4] truncate hidden md:inline"
									title={archive.fileName}
								>
									{archive.fileName}
								</span>
							)}
							<span className="text-[11px] text-[#949ba4] shrink-0 hidden lg:inline tabular-nums">
								({formatBytes(archive.fileSize)})
							</span>
						</div>
					</div>
				</div>

				{/* Right: actions */}
				<div className="flex items-center gap-1.5 shrink-0">
					{/* HTML render/source switch */}
					{selectedEntry?.kind === "html" && (
						<div className="flex items-center rounded-md bg-[#2b2d31] p-0.5 border border-[#3f4147]">
							<button
								type="button"
								onClick={() => setHtmlViewMode("render")}
								className={[
									"inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors",
									htmlViewMode === "render"
										? "bg-[#5865f2] text-white"
										: "text-[#b5bac1] hover:text-[#f2f3f5]",
								].join(" ")}
							>
								<Eye className="w-3.5 h-3.5" />
								<span className="hidden sm:inline">プレビュー</span>
							</button>
							<button
								type="button"
								onClick={() => setHtmlViewMode("source")}
								className={[
									"inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors",
									htmlViewMode === "source"
										? "bg-[#5865f2] text-white"
										: "text-[#b5bac1] hover:text-[#f2f3f5]",
								].join(" ")}
							>
								<Code2 className="w-3.5 h-3.5" />
								<span className="hidden sm:inline">ソース</span>
							</button>
						</div>
					)}

					{selectedEntry && (
						<>
							<button
								type="button"
								onClick={() => handleOpenInNewTab(selectedEntry)}
								title="新しいタブで開く"
								className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#2b2d31] hover:bg-[#35373c] border border-[#3f4147] text-xs text-[#dbdee1] transition-colors"
							>
								<ExternalLink className="w-3.5 h-3.5" />
								<span className="hidden xl:inline">新しいタブ</span>
							</button>
							<button
								type="button"
								onClick={() => handleDownloadEntry(selectedEntry)}
								title={`${selectedEntry.name} をダウンロード`}
								className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#2b2d31] hover:bg-[#35373c] border border-[#3f4147] text-xs text-[#dbdee1] transition-colors"
							>
								<Download className="w-3.5 h-3.5" />
								<span className="hidden xl:inline">保存</span>
							</button>
						</>
					)}

					<button
						type="button"
						onClick={() => fileInputRef.current?.click()}
						title="別のZIPファイルを開く"
						className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#5865f2] hover:bg-[#4752c4] text-xs font-medium text-white transition-colors"
					>
						<FolderOpen className="w-3.5 h-3.5" />
						<span className="hidden sm:inline">別のZIPを開く</span>
					</button>

					<button
						type="button"
						onClick={handleCloseArchive}
						title="アーカイブを閉じる"
						aria-label="アーカイブを閉じる"
						className="p-1.5 rounded-md hover:bg-[#35373c] text-[#949ba4] hover:text-[#f2f3f5] transition-colors"
					>
						<X className="w-4 h-4" />
					</button>
				</div>
			</header>

			{/* Inline error banner when switching archive failed */}
			{error && (
				<div className="bg-red-500/15 border-b border-red-500/30 px-4 py-2 text-xs text-red-200 flex items-center justify-between gap-2">
					<span>{error}</span>
					<button
						type="button"
						onClick={() => setError(null)}
						className="text-red-300 hover:text-white"
					>
						<X className="w-3.5 h-3.5" />
					</button>
				</div>
			)}

			{/* Main workspace */}
			<div className="flex-1 flex min-h-0 relative">
				{/* Desktop sidebar */}
				{sidebarOpen && (
					<>
						<div className="hidden md:flex h-full">
							<FileTreeSidebar
								tree={archive.tree}
								entries={archive.entries}
								selectedPath={selectedPath}
								onSelect={(path) => {
									setSelectedPath(path);
									setHtmlViewMode("render");
								}}
							/>
						</div>
						{/* Mobile drawer */}
						<div className="md:hidden fixed inset-0 top-12 z-30 flex">
							<FileTreeSidebar
								tree={archive.tree}
								entries={archive.entries}
								selectedPath={selectedPath}
								onSelect={(path) => {
									setSelectedPath(path);
									setHtmlViewMode("render");
								}}
								onCloseMobile={() => setSidebarOpen(false)}
							/>
							<div
								onClick={() => setSidebarOpen(false)}
								className="flex-1 bg-black/60"
							/>
						</div>
					</>
				)}

				{/* Preview area */}
				<EntryPreview
					archive={archive}
					entry={selectedEntry}
					htmlViewMode={htmlViewMode}
					onDownload={handleDownloadEntry}
				/>
			</div>

			{/* Global drop overlay */}
			{isGlobalDragOver && (
				<div className="fixed inset-0 z-50 bg-[#1e1f22]/85 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
					<div className="rounded-2xl border-2 border-dashed border-[#5865f2] bg-[#2b2d31]/95 px-12 py-10 flex flex-col items-center text-center shadow-2xl">
						<FolderUp className="w-12 h-12 text-[#5865f2] mb-3" />
						<p className="text-lg font-bold text-[#f2f3f5]">
							ドロップして新しいZIPを開く
						</p>
						<p className="text-xs text-[#949ba4] mt-1">
							現在開いているアーカイブと切り替わります
						</p>
					</div>
				</div>
			)}
		</div>
	);
}
