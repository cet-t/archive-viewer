import { useRef, useState } from "react";
import {
	Archive,
	FileCode2,
	FileImage,
	FileText,
	Film,
	FolderUp,
	Loader2,
	ShieldCheck,
	AlertCircle,
} from "lucide-react";
import type { LoadProgress } from "~/lib/zip-archive";

interface DropZoneProps {
	onFileSelect: (file: File) => void;
	isLoading: boolean;
	progress: LoadProgress | null;
	error: string | null;
}

export function DropZone({
	onFileSelect,
	isLoading,
	progress,
	error,
}: DropZoneProps) {
	const inputRef = useRef<HTMLInputElement>(null);
	const [isDragOver, setIsDragOver] = useState(false);

	const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (file) {
			onFileSelect(file);
		}
		e.target.value = "";
	};

	const handleDragOver = (e: React.DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		if (!isDragOver) setIsDragOver(true);
	};

	const handleDragLeave = (e: React.DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
		setIsDragOver(false);
	};

	const handleDrop = (e: React.DragEvent) => {
		e.preventDefault();
		e.stopPropagation();
		setIsDragOver(false);
		const file = e.dataTransfer.files?.[0];
		if (file) {
			onFileSelect(file);
		}
	};

	const percent =
		progress && progress.total > 0
			? Math.round((progress.loaded / progress.total) * 100)
			: 0;

	return (
		<div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-[#1e1f22] text-[#dbdee1] relative overflow-hidden">
			{/* Subtle background glow */}
			<div
				aria-hidden="true"
				className="pointer-events-none absolute top-[-180px] left-1/2 -translate-x-1/2 w-[720px] h-[420px] rounded-full bg-[#5865f2]/15 blur-[120px]"
			/>

			<div className="w-full max-w-xl relative z-10 flex flex-col items-center">
				{/* Brand header */}
				<div className="flex items-center gap-3 mb-3">
					<div className="w-11 h-11 rounded-xl bg-[#5865f2] text-white flex items-center justify-center shadow-lg shadow-[#5865f2]/25">
						<Archive className="w-6 h-6" />
					</div>
					<div>
						<h1 className="text-2xl font-bold tracking-tight text-[#f2f3f5]">
							Archive Viewer
						</h1>
						<p className="text-xs text-[#949ba4]">
							ZIPアーカイブ ブラウザプレビュー
						</p>
					</div>
				</div>

				<p className="text-sm text-[#b5bac1] text-center mb-8 max-w-md leading-relaxed">
					ZIPファイルを選択またはドラッグ＆ドロップするだけで、
					<code className="px-1.5 py-0.5 rounded bg-[#2b2d31] text-[#f2f3f5] text-xs mx-0.5">
						archive.html
					</code>
					や画像・添付ファイルを解凍せずにそのままプレビューできます。
				</p>

				{/* Drop area */}
				<div
					role="button"
					tabIndex={0}
					aria-label="ZIPファイルを選択またはドロップ"
					onClick={() => !isLoading && inputRef.current?.click()}
					onKeyDown={(e) => {
						if ((e.key === "Enter" || e.key === " ") && !isLoading) {
							e.preventDefault();
							inputRef.current?.click();
						}
					}}
					onDragOver={handleDragOver}
					onDragLeave={handleDragLeave}
					onDrop={handleDrop}
					className={[
						"w-full rounded-2xl border-2 border-dashed p-10 transition-all duration-150 cursor-pointer",
						"flex flex-col items-center justify-center text-center select-none",
						isLoading
							? "border-[#5865f2]/60 bg-[#2b2d31]/80 cursor-wait"
							: isDragOver
								? "border-[#5865f2] bg-[#5865f2]/15 scale-[1.01] shadow-xl shadow-[#5865f2]/15"
								: "border-[#3f4147] bg-[#2b2d31]/90 hover:border-[#5865f2]/80 hover:bg-[#2e3035]",
					].join(" ")}
				>
					<input
						ref={inputRef}
						type="file"
						accept=".zip,application/zip,application/x-zip-compressed"
						onChange={handleInputChange}
						className="hidden"
					/>

					{isLoading ? (
						<div className="flex flex-col items-center w-full max-w-xs">
							<Loader2 className="w-10 h-10 text-[#5865f2] animate-spin mb-4" />
							<p className="text-base font-semibold text-[#f2f3f5] mb-1">
								ZIPファイルを展開中...
							</p>
							{progress && progress.total > 0 && (
								<>
									<div className="w-full h-2 rounded-full bg-[#1e1f22] overflow-hidden mt-3 mb-2">
										<div
											className="h-full bg-[#5865f2] transition-all duration-150"
											style={{ width: `${percent}%` }}
										/>
									</div>
									<p className="text-xs text-[#949ba4] truncate max-w-full">
										{progress.loaded} / {progress.total} ファイル
										{progress.currentFile ? ` — ${progress.currentFile}` : ""}
									</p>
								</>
							)}
						</div>
					) : (
						<>
							<div
								className={[
									"w-14 h-14 rounded-2xl flex items-center justify-center mb-4 transition-colors",
									isDragOver
										? "bg-[#5865f2] text-white"
										: "bg-[#313338] text-[#949ba4]",
								].join(" ")}
							>
								<FolderUp className="w-7 h-7" />
							</div>
							<p className="text-base font-semibold text-[#f2f3f5] mb-1.5">
								{isDragOver
									? "ここにドロップして開く"
									: "ZIPファイルをここにドロップ"}
							</p>
							<p className="text-xs text-[#949ba4] mb-5">
								またはクリックしてファイルを選択 (.zip)
							</p>
							<span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#5865f2] hover:bg-[#4752c4] text-white text-sm font-medium transition-colors shadow-sm">
								ZIPファイルを選択
							</span>
						</>
					)}
				</div>

				{/* Error banner */}
				{error && (
					<div
						role="alert"
						className="mt-4 w-full rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 flex items-start gap-3 text-sm text-red-300"
					>
						<AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
						<span>{error}</span>
					</div>
				)}

				{/* Feature badges */}
				<div className="mt-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full">
					<FeatureChip icon={<FileCode2 className="w-4 h-4" />} label="HTMLアーカイブ" />
					<FeatureChip icon={<FileImage className="w-4 h-4" />} label="画像・添付" />
					<FeatureChip icon={<Film className="w-4 h-4" />} label="動画・音声" />
					<FeatureChip icon={<FileText className="w-4 h-4" />} label="テキスト・PDF" />
				</div>

				{/* Privacy note */}
				<div className="mt-6 flex items-center gap-2 text-xs text-[#949ba4]">
					<ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
					<span>
						すべてブラウザ内で処理されます。選択したファイルはサーバーに送信されません。
					</span>
				</div>
			</div>
		</div>
	);
}

function FeatureChip({
	icon,
	label,
}: {
	icon: React.ReactNode;
	label: string;
}) {
	return (
		<div className="flex items-center justify-center gap-2 rounded-lg bg-[#2b2d31]/70 border border-[#3f4147]/70 px-3 py-2 text-xs text-[#b5bac1]">
			<span className="text-[#5865f2]">{icon}</span>
			<span>{label}</span>
		</div>
	);
}
