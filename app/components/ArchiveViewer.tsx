import { useCallback, useEffect, useRef, useState } from "react";
import {
	Archive,
	Check,
	Code2,
	Download,
	ExternalLink,
	Eye,
	FolderOpen,
	FolderUp,
	Moon,
	PanelLeft,
	Sun,
	X,
} from "lucide-react";
import { useTheme } from "~/lib/theme";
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
	const { theme, toggleTheme } = useTheme();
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

			// If an HTML entry exists, give it full width by default; otherwise open drawer so user sees all files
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

	// Keyboard shortcut: Ctrl/Cmd + B to toggle file drawer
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
				theme={theme}
				onToggleTheme={toggleTheme}
			/>
		);
	}

	const selectedEntry = selectedPath
		? (archive.entryMap.get(selectedPath) ?? null)
		: null;

	return (
		<div className="h-screen w-screen flex flex-col bg-md-surface text-md-on-surface overflow-hidden relative">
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

			{/* M3 Top App Bar (64px) */}
			<header className="h-16 shrink-0 bg-md-surface-container border-b border-md-outline-variant px-3 sm:px-4 flex items-center justify-between gap-3 z-20">
				{/* Leading: Drawer toggle + Archive title */}
				<div className="flex items-center gap-2.5 min-w-0">
					<button
						type="button"
						onClick={() => setSidebarOpen((v) => !v)}
						title="ファイル一覧の表示/非表示 (Ctrl+B)"
						aria-pressed={sidebarOpen}
						className={[
							"md-state-layer inline-flex items-center gap-2 h-10 px-3.5 rounded-full text-sm font-medium transition-colors shrink-0 cursor-pointer",
							sidebarOpen
								? "bg-md-secondary-container text-md-on-secondary-container"
								: "border border-md-outline-variant bg-md-surface-container-low text-md-on-surface",
						].join(" ")}
					>
						<PanelLeft className="w-4 h-4" />
						<span className="hidden sm:inline">ファイル</span>
						<span
							className={[
								"px-2 py-0.5 rounded-full text-[11px] tabular-nums",
								sidebarOpen
									? "bg-md-primary text-md-on-primary"
									: "bg-md-surface-container-highest text-md-on-surface-variant",
							].join(" ")}
						>
							{archive.entries.length}
						</span>
					</button>

					<div className="flex items-center gap-2.5 min-w-0 pl-0.5">
						<div className="w-8 h-8 rounded-xl bg-md-primary-container text-md-on-primary-container hidden sm:flex items-center justify-center shrink-0">
							<Archive className="w-4 h-4" />
						</div>
						<div className="min-w-0 flex flex-col">
							<span
								className="text-sm sm:text-base font-medium text-md-on-surface truncate leading-tight"
								title={archive.fileName}
							>
								{archive.htmlTitle || archive.fileName}
							</span>
							<span
								className="text-[11px] text-md-on-surface-variant truncate hidden md:block leading-tight mt-0.5"
								title={archive.fileName}
							>
								{archive.htmlTitle ? `${archive.fileName} · ` : ""}
								{formatBytes(archive.fileSize)}
							</span>
						</div>
					</div>
				</div>

				{/* Trailing actions */}
				<div className="flex items-center gap-1.5 shrink-0">
					{/* M3 Segmented Button for HTML render/source switch */}
					{selectedEntry?.kind === "html" && (
						<div
							role="group"
							aria-label="HTML表示モード"
							className="inline-flex items-center h-9 rounded-full border border-md-outline overflow-hidden mr-1"
						>
							<button
								type="button"
								onClick={() => setHtmlViewMode("render")}
								aria-pressed={htmlViewMode === "render"}
								className={[
									"md-state-layer inline-flex items-center gap-1.5 h-full px-3 text-xs font-medium transition-colors border-r border-md-outline cursor-pointer",
									htmlViewMode === "render"
										? "bg-md-secondary-container text-md-on-secondary-container"
										: "text-md-on-surface",
								].join(" ")}
							>
								{htmlViewMode === "render" ? (
									<Check className="w-3.5 h-3.5" />
								) : (
									<Eye className="w-3.5 h-3.5" />
								)}
								<span className="hidden sm:inline">プレビュー</span>
							</button>
							<button
								type="button"
								onClick={() => setHtmlViewMode("source")}
								aria-pressed={htmlViewMode === "source"}
								className={[
									"md-state-layer inline-flex items-center gap-1.5 h-full px-3 text-xs font-medium transition-colors cursor-pointer",
									htmlViewMode === "source"
										? "bg-md-secondary-container text-md-on-secondary-container"
										: "text-md-on-surface",
								].join(" ")}
							>
								{htmlViewMode === "source" ? (
									<Check className="w-3.5 h-3.5" />
								) : (
									<Code2 className="w-3.5 h-3.5" />
								)}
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
								aria-label="新しいタブで開く"
								className="md-state-layer w-10 h-10 rounded-full flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface transition-colors cursor-pointer"
							>
								<ExternalLink className="w-[18px] h-[18px]" />
							</button>
							<button
								type="button"
								onClick={() => handleDownloadEntry(selectedEntry)}
								title={`${selectedEntry.name} をダウンロード`}
								aria-label={`${selectedEntry.name} をダウンロード`}
								className="md-state-layer w-10 h-10 rounded-full flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface transition-colors cursor-pointer"
							>
								<Download className="w-[18px] h-[18px]" />
							</button>
						</>
					)}

					{/* M3 Theme Toggle Icon Button */}
					<button
						type="button"
						onClick={toggleTheme}
						title={
							theme === "dark"
								? "ライトテーマに切り替え"
								: "ダークテーマに切り替え"
						}
						aria-label={
							theme === "dark"
								? "ライトテーマに切り替え"
								: "ダークテーマに切り替え"
						}
						className="md-state-layer w-10 h-10 rounded-full flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface transition-colors cursor-pointer"
					>
						{theme === "dark" ? (
							<Sun className="w-[18px] h-[18px]" />
						) : (
							<Moon className="w-[18px] h-[18px]" />
						)}
					</button>

					{/* M3 Filled Button */}
					<button
						type="button"
						onClick={() => fileInputRef.current?.click()}
						title="別のZIPファイルを開く"
						className="md-state-layer inline-flex items-center gap-2 h-10 px-4 rounded-full bg-md-primary text-md-on-primary text-sm font-medium transition-colors cursor-pointer ml-1"
					>
						<FolderOpen className="w-4 h-4" />
						<span className="hidden sm:inline">別のZIPを開く</span>
					</button>

					<button
						type="button"
						onClick={handleCloseArchive}
						title="アーカイブを閉じる"
						aria-label="アーカイブを閉じる"
						className="md-state-layer w-10 h-10 rounded-full flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface transition-colors cursor-pointer"
					>
						<X className="w-5 h-5" />
					</button>
				</div>
			</header>

			{/* M3 Error Banner */}
			{error && (
				<div className="bg-md-error-container text-md-on-error-container px-4 py-2.5 text-xs flex items-center justify-between gap-2">
					<span>{error}</span>
					<button
						type="button"
						onClick={() => setError(null)}
						className="md-state-layer w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
					>
						<X className="w-4 h-4" />
					</button>
				</div>
			)}

			{/* Main workspace */}
			<div className="flex-1 flex min-h-0 relative">
				{/* Desktop Navigation Drawer */}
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
						{/* Mobile Modal Navigation Drawer */}
						<div className="md:hidden fixed inset-0 top-16 z-30 flex">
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
								className="flex-1 bg-black/50"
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

			{/* Global M3 drop overlay */}
			{isGlobalDragOver && (
				<div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
					<div className="rounded-[28px] border-2 border-dashed border-md-primary bg-md-surface-container-high px-12 py-10 flex flex-col items-center text-center md-elevation-2">
						<div className="w-14 h-14 rounded-2xl bg-md-primary-container text-md-on-primary-container flex items-center justify-center mb-4">
							<FolderUp className="w-7 h-7" />
						</div>
						<p className="text-lg font-medium text-md-on-surface">
							ドロップして新しいZIPを開く
						</p>
						<p className="text-xs text-md-on-surface-variant mt-1">
							現在開いているアーカイブと切り替わります
						</p>
					</div>
				</div>
			)}
		</div>
	);
}
