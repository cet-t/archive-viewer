import { useRef, useState } from "react";
import {
	AlertCircle,
	Archive,
	FileCode2,
	FileImage,
	FileText,
	Film,
	FolderUp,
	Loader2,
	Moon,
	ShieldCheck,
	Sun,
} from "lucide-react";
import type { ThemeMode } from "~/lib/theme";
import type { LoadProgress } from "~/lib/zip-archive";

interface DropZoneProps {
	onFileSelect: (file: File) => void;
	isLoading: boolean;
	progress: LoadProgress | null;
	error: string | null;
	theme: ThemeMode;
	onToggleTheme: () => void;
}

export function DropZone({
	onFileSelect,
	isLoading,
	progress,
	error,
	theme,
	onToggleTheme,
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
		<div className="min-h-screen flex flex-col bg-md-surface text-md-on-surface">
			{/* M3 Top App Bar */}
			<header className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-md-outline-variant/60 bg-md-surface">
				<div className="flex items-center gap-3">
					<div className="w-10 h-10 rounded-2xl bg-md-primary-container text-md-on-primary-container flex items-center justify-center">
						<Archive className="w-5 h-5" />
					</div>
					<span className="text-[20px] font-medium tracking-tight text-md-on-surface">
						Archive Viewer
					</span>
				</div>

				<button
					type="button"
					onClick={onToggleTheme}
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
						<Sun className="w-5 h-5" />
					) : (
						<Moon className="w-5 h-5" />
					)}
				</button>
			</header>

			{/* Main centered content */}
			<main className="flex-1 flex flex-col items-center justify-center px-4 py-10">
				<div className="w-full max-w-xl flex flex-col items-center">
					<h1 className="text-[28px] sm:text-[32px] font-normal tracking-tight text-md-on-surface text-center mb-2">
						ZIPアーカイブをプレビュー
					</h1>
					<p className="text-sm text-md-on-surface-variant text-center mb-8 max-w-md leading-6">
						ZIPファイルを選択またはドロップするだけで、
						<code className="px-1.5 py-0.5 rounded-md bg-md-surface-container-highest text-md-on-surface text-xs font-mono mx-0.5">
							archive.html
						</code>
						や画像・添付ファイルを解凍せずに閲覧できます。
					</p>

					{/* M3 Extra-Large Surface Card Dropzone */}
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
							"w-full rounded-[28px] border-2 border-dashed px-8 py-12 transition-colors duration-150 cursor-pointer",
							"flex flex-col items-center justify-center text-center select-none",
							isLoading
								? "border-md-primary bg-md-surface-container-low cursor-wait"
								: isDragOver
									? "border-md-primary bg-md-primary-container/35"
									: "border-md-outline-variant bg-md-surface-container-low hover:border-md-primary hover:bg-md-surface-container",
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
								<Loader2 className="w-10 h-10 text-md-primary animate-spin mb-4" />
								<p className="text-base font-medium text-md-on-surface mb-1">
									ZIPファイルを展開中...
								</p>
								{progress && progress.total > 0 && (
									<>
										{/* M3 Linear Progress Indicator */}
										<div className="w-full h-1 rounded-full bg-md-surface-container-highest overflow-hidden mt-4 mb-2.5">
											<div
												className="h-full bg-md-primary rounded-full transition-all duration-150"
												style={{ width: `${percent}%` }}
											/>
										</div>
										<p className="text-xs text-md-on-surface-variant truncate max-w-full">
											{progress.loaded} / {progress.total} ファイル
											{progress.currentFile
												? ` — ${progress.currentFile}`
												: ""}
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
											? "bg-md-primary text-md-on-primary"
											: "bg-md-primary-container text-md-on-primary-container",
									].join(" ")}
								>
									<FolderUp className="w-7 h-7" />
								</div>
								<p className="text-base font-medium text-md-on-surface mb-1">
									{isDragOver
										? "ここにドロップして開く"
										: "ZIPファイルをここにドロップ"}
								</p>
								<p className="text-xs text-md-on-surface-variant mb-6">
									またはクリックしてファイルを選択 (.zip)
								</p>
								{/* M3 Filled Button */}
								<span className="md-state-layer inline-flex items-center justify-center h-10 px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-medium tracking-[0.01em] md-elevation-1">
									ZIPファイルを選択
								</span>
							</>
						)}
					</div>

					{/* M3 Error Container Alert */}
					{error && (
						<div
							role="alert"
							className="mt-4 w-full rounded-2xl bg-md-error-container text-md-on-error-container px-4 py-3.5 flex items-start gap-3 text-sm"
						>
							<AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
							<span>{error}</span>
						</div>
					)}

					{/* M3 Assist Chips */}
					<div className="mt-7 flex flex-wrap items-center justify-center gap-2">
						<AssistChip
							icon={<FileCode2 className="w-4 h-4" />}
							label="HTMLアーカイブ"
						/>
						<AssistChip
							icon={<FileImage className="w-4 h-4" />}
							label="画像・添付"
						/>
						<AssistChip
							icon={<Film className="w-4 h-4" />}
							label="動画・音声"
						/>
						<AssistChip
							icon={<FileText className="w-4 h-4" />}
							label="テキスト・PDF"
						/>
					</div>

					{/* Privacy note */}
					<div className="mt-6 flex items-center gap-2 text-xs text-md-on-surface-variant">
						<ShieldCheck className="w-4 h-4 text-md-primary shrink-0" />
						<span>
							すべてブラウザ内で処理されます。ファイルは外部に送信されません。
						</span>
					</div>
				</div>
			</main>
		</div>
	);
}

function AssistChip({
	icon,
	label,
}: {
	icon: React.ReactNode;
	label: string;
}) {
	return (
		<div className="inline-flex items-center gap-2 h-8 px-3 rounded-lg border border-md-outline-variant bg-md-surface text-xs font-medium text-md-on-surface-variant">
			<span className="text-md-primary">{icon}</span>
			<span>{label}</span>
		</div>
	);
}
