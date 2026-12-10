import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
	Check,
	Copy,
	Download,
	FileQuestion,
	Maximize2,
	Music,
	WrapText,
	ZoomIn,
	ZoomOut,
} from "lucide-react";
import {
	buildSandboxedHtml,
	formatBytes,
	type ArchiveEntry,
	type LoadedArchive,
} from "~/lib/zip-archive";

export type HtmlViewMode = "render" | "source";

interface EntryPreviewProps {
	archive: LoadedArchive;
	entry: ArchiveEntry | null;
	htmlViewMode: HtmlViewMode;
	onDownload: (entry: ArchiveEntry) => void;
}

export function EntryPreview({
	archive,
	entry,
	htmlViewMode,
	onDownload,
}: EntryPreviewProps) {
	if (!entry) {
		return (
			<div className="flex-1 flex flex-col items-center justify-center bg-md-surface text-md-on-surface-variant p-8 text-center">
				<FileQuestion className="w-12 h-12 mb-3 opacity-60" />
				<p className="text-sm font-medium text-md-on-surface">
					プレビューするファイルを選択してください
				</p>
			</div>
		);
	}

	if (entry.kind === "html") {
		if (htmlViewMode === "source") {
			return <TextPreview entry={entry} />;
		}
		return <HtmlRenderPreview archive={archive} entry={entry} />;
	}

	if (entry.kind === "image") {
		return <ImagePreview key={entry.path} entry={entry} />;
	}

	if (entry.kind === "video") {
		return (
			<div className="flex-1 flex flex-col items-center justify-center bg-md-surface p-6 overflow-auto">
				<video
					key={entry.path}
					src={entry.blobUrl}
					controls
					playsInline
					className="max-w-full max-h-[80vh] rounded-2xl md-elevation-2 bg-black"
				/>
				<p className="mt-3 text-xs text-md-on-surface-variant font-mono">
					{entry.path} ({formatBytes(entry.size)})
				</p>
			</div>
		);
	}

	if (entry.kind === "audio") {
		return (
			<div className="flex-1 flex flex-col items-center justify-center bg-md-surface p-6">
				<div className="w-full max-w-md rounded-[28px] bg-md-surface-container-low border border-md-outline-variant p-8 flex flex-col items-center text-center md-elevation-1">
					<div className="w-16 h-16 rounded-2xl bg-md-primary-container text-md-on-primary-container flex items-center justify-center mb-4">
						<Music className="w-8 h-8" />
					</div>
					<p className="text-base font-medium text-md-on-surface break-all mb-1">
						{entry.name}
					</p>
					<p className="text-xs text-md-on-surface-variant mb-6">
						{entry.mimeType} · {formatBytes(entry.size)}
					</p>
					<audio
						key={entry.path}
						src={entry.blobUrl}
						controls
						className="w-full"
					/>
				</div>
			</div>
		);
	}

	if (entry.kind === "pdf") {
		return (
			<div className="flex-1 flex flex-col bg-md-surface">
				<iframe
					key={entry.path}
					src={entry.blobUrl}
					title={entry.name}
					className="w-full flex-1 border-0 bg-white"
				/>
			</div>
		);
	}

	if (entry.kind === "text") {
		return <TextPreview key={entry.path} entry={entry} />;
	}

	return (
		<div className="flex-1 flex flex-col items-center justify-center bg-md-surface p-6">
			<div className="w-full max-w-md rounded-[28px] bg-md-surface-container-low border border-md-outline-variant p-8 flex flex-col items-center text-center md-elevation-1">
				<div className="w-14 h-14 rounded-2xl bg-md-surface-container-highest text-md-on-surface-variant flex items-center justify-center mb-4">
					<FileQuestion className="w-7 h-7" />
				</div>
				<p className="text-base font-medium text-md-on-surface break-all mb-1">
					{entry.name}
				</p>
				<p className="text-xs text-md-on-surface-variant mb-6">
					このファイル形式はブラウザ内プレビューに対応していません
				</p>
				<div className="w-full rounded-2xl bg-md-surface-container px-4 py-3.5 text-xs text-left space-y-2 mb-6 text-md-on-surface">
					<div className="flex justify-between gap-4">
						<span className="text-md-on-surface-variant">パス</span>
						<span className="truncate font-mono">{entry.path}</span>
					</div>
					<div className="flex justify-between gap-4">
						<span className="text-md-on-surface-variant">サイズ</span>
						<span className="tabular-nums">{formatBytes(entry.size)}</span>
					</div>
					<div className="flex justify-between gap-4">
						<span className="text-md-on-surface-variant">MIME</span>
						<span className="font-mono truncate">{entry.mimeType}</span>
					</div>
				</div>
				<button
					type="button"
					onClick={() => onDownload(entry)}
					className="md-state-layer inline-flex items-center gap-2 h-10 px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-medium cursor-pointer"
				>
					<Download className="w-4 h-4" />
					ファイルをダウンロード
				</button>
			</div>
		</div>
	);
}

function HtmlRenderPreview({
	archive,
	entry,
}: {
	archive: LoadedArchive;
	entry: ArchiveEntry;
}) {
	const baseId = useId();
	const frameId = `${baseId}:${archive.fileName}:${entry.path}`;
	const iframeRef = useRef<HTMLIFrameElement>(null);

	const sandboxed = useMemo(
		() => buildSandboxedHtml(archive, entry, frameId),
		[archive, entry, frameId],
	);

	const sendAssets = useCallback(() => {
		const win = iframeRef.current?.contentWindow;
		if (!win || sandboxed.assetPaths.length === 0) return;

		const assets: Record<string, Blob> = {};
		for (const path of sandboxed.assetPaths) {
			const assetEntry = archive.entryMap.get(path);
			if (assetEntry) {
				assets[path] = assetEntry.blob;
			}
		}

		win.postMessage(
			{
				type: "archive-viewer:assets",
				id: frameId,
				assets,
				cssTemplates: sandboxed.cssTemplates,
			},
			"*",
		);
	}, [archive, frameId, sandboxed]);

	useEffect(() => {
		const onMessage = (event: MessageEvent) => {
			if (
				event.data &&
				typeof event.data === "object" &&
				event.data.type === "archive-viewer:ready" &&
				event.data.id === frameId
			) {
				sendAssets();
			}
		};
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, [frameId, sendAssets]);

	return (
		<div className="flex-1 flex flex-col bg-md-surface min-h-0">
			<iframe
				ref={iframeRef}
				key={frameId}
				srcDoc={sandboxed.html}
				onLoad={sendAssets}
				title={entry.name}
				sandbox="allow-scripts allow-downloads allow-popups allow-popups-to-escape-sandbox"
				className="w-full flex-1 border-0 bg-md-surface"
			/>
		</div>
	);
}

function ImagePreview({ entry }: { entry: ArchiveEntry }) {
	const [zoom, setZoom] = useState<number | "fit">("fit");
	const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(
		null,
	);

	const zoomIn = () => {
		setZoom((prev) => {
			const base = prev === "fit" ? 1 : prev;
			return Math.min(4, Math.round((base + 0.25) * 100) / 100);
		});
	};

	const zoomOut = () => {
		setZoom((prev) => {
			const base = prev === "fit" ? 1 : prev;
			return Math.max(0.25, Math.round((base - 0.25) * 100) / 100);
		});
	};

	return (
		<div className="flex-1 flex flex-col bg-md-surface min-h-0">
			{/* Sub-toolbar */}
			<div className="px-4 py-2 bg-md-surface-container-low border-b border-md-outline-variant flex flex-wrap items-center justify-between gap-2 text-xs text-md-on-surface-variant">
				<div className="flex items-center gap-3 min-w-0">
					<span className="font-mono truncate text-md-on-surface font-medium">
						{entry.path}
					</span>
					{dimensions && (
						<span className="shrink-0 tabular-nums">
							{dimensions.w} × {dimensions.h} px
						</span>
					)}
					<span className="shrink-0 tabular-nums">
						{formatBytes(entry.size)}
					</span>
				</div>
				<div className="flex items-center gap-1">
					<button
						type="button"
						onClick={zoomOut}
						title="縮小"
						className="md-state-layer w-8 h-8 rounded-full flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface cursor-pointer"
					>
						<ZoomOut className="w-4 h-4" />
					</button>
					<button
						type="button"
						onClick={() => setZoom("fit")}
						className={[
							"md-state-layer h-8 px-3 rounded-full text-xs font-medium tabular-nums transition-colors cursor-pointer",
							zoom === "fit"
								? "bg-md-secondary-container text-md-on-secondary-container"
								: "text-md-on-surface-variant hover:text-md-on-surface",
						].join(" ")}
					>
						{zoom === "fit" ? "フィット" : `${Math.round(zoom * 100)}%`}
					</button>
					<button
						type="button"
						onClick={zoomIn}
						title="拡大"
						className="md-state-layer w-8 h-8 rounded-full flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface cursor-pointer"
					>
						<ZoomIn className="w-4 h-4" />
					</button>
					<button
						type="button"
						onClick={() => setZoom(1)}
						title="等倍表示 (100%)"
						className="md-state-layer w-8 h-8 rounded-full flex items-center justify-center text-md-on-surface-variant hover:text-md-on-surface cursor-pointer"
					>
						<Maximize2 className="w-3.5 h-3.5" />
					</button>
				</div>
			</div>

			{/* Canvas */}
			<div className="flex-1 overflow-auto flex items-center justify-center p-6 checkerboard-bg">
				<img
					src={entry.blobUrl}
					alt={entry.name}
					onLoad={(e) => {
						const img = e.currentTarget;
						setDimensions({ w: img.naturalWidth, h: img.naturalHeight });
					}}
					style={
						zoom === "fit"
							? undefined
							: {
									width: dimensions ? dimensions.w * zoom : undefined,
									maxWidth: "none",
									maxHeight: "none",
								}
					}
					className={
						zoom === "fit"
							? "max-w-full max-h-full object-contain rounded-xl md-elevation-2"
							: "rounded-xl md-elevation-2"
					}
				/>
			</div>
		</div>
	);
}

function TextPreview({ entry }: { entry: ArchiveEntry }) {
	const [copied, setCopied] = useState(false);
	const [wrap, setWrap] = useState(true);
	const [prettyJson, setPrettyJson] = useState(false);
	const [loadedText, setLoadedText] = useState<string | null>(
		entry.textContent ?? null,
	);

	useEffect(() => {
		if (entry.textContent !== undefined) {
			setLoadedText(entry.textContent);
			return;
		}
		let cancelled = false;
		entry.blob.text().then((text) => {
			if (!cancelled) setLoadedText(text);
		});
		return () => {
			cancelled = true;
		};
	}, [entry]);

	const displayContent = useMemo(() => {
		const raw = loadedText ?? "";
		if (prettyJson && entry.ext === "json") {
			try {
				return JSON.stringify(JSON.parse(raw), null, 2);
			} catch {
				return raw;
			}
		}
		return raw;
	}, [loadedText, prettyJson, entry.ext]);

	const lines = useMemo(() => displayContent.split("\n"), [displayContent]);

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(displayContent);
			setCopied(true);
			setTimeout(() => setCopied(false), 1800);
		} catch {
			// clipboard unavailable
		}
	};

	return (
		<div className="flex-1 flex flex-col bg-md-surface min-h-0">
			<div className="px-4 py-2 bg-md-surface-container-low border-b border-md-outline-variant flex flex-wrap items-center justify-between gap-2 text-xs text-md-on-surface-variant">
				<div className="flex items-center gap-3 min-w-0">
					<span className="font-mono truncate text-md-on-surface font-medium">
						{entry.path}
					</span>
					<span className="shrink-0 tabular-nums">
						{lines.length.toLocaleString()} 行 · {formatBytes(entry.size)}
					</span>
				</div>
				<div className="flex items-center gap-2">
					{entry.ext === "json" && (
						<button
							type="button"
							onClick={() => setPrettyJson((v) => !v)}
							className={[
								"md-state-layer inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer",
								prettyJson
									? "bg-md-secondary-container text-md-on-secondary-container"
									: "border border-md-outline text-md-on-surface-variant hover:text-md-on-surface",
							].join(" ")}
						>
							{prettyJson && <Check className="w-3.5 h-3.5" />}
							整形
						</button>
					)}
					<button
						type="button"
						onClick={() => setWrap((v) => !v)}
						title="折り返し切り替え"
						className={[
							"md-state-layer inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer",
							wrap
								? "bg-md-secondary-container text-md-on-secondary-container"
								: "border border-md-outline text-md-on-surface-variant hover:text-md-on-surface",
						].join(" ")}
					>
						<WrapText className="w-3.5 h-3.5" />
						折り返し
					</button>
					<button
						type="button"
						onClick={handleCopy}
						className="md-state-layer inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-md-outline text-md-on-surface text-xs font-medium transition-colors cursor-pointer"
					>
						{copied ? (
							<>
								<Check className="w-3.5 h-3.5 text-md-primary" />
								コピー済
							</>
						) : (
							<>
								<Copy className="w-3.5 h-3.5" />
								コピー
							</>
						)}
					</button>
				</div>
			</div>

			<div className="flex-1 overflow-auto font-mono text-xs leading-6 text-md-on-surface bg-md-surface-container-lowest">
				<table className="w-full border-collapse">
					<tbody>
						{lines.map((line, idx) => (
							<tr key={idx} className="hover:bg-md-surface-container-low">
								<td className="select-none text-right pr-3 pl-3 text-md-on-surface-variant/60 border-r border-md-outline-variant/50 w-12 align-top tabular-nums">
									{idx + 1}
								</td>
								<td
									className={[
										"pl-4 pr-4 align-top",
										wrap ? "whitespace-pre-wrap break-all" : "whitespace-pre",
									].join(" ")}
								>
									{line || " "}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
