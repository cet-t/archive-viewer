import { useMemo, useState } from "react";
import {
	ChevronDown,
	ChevronRight,
	File,
	FileAudio,
	FileCode2,
	FileImage,
	FileText,
	FileVideo,
	Folder,
	FolderOpen,
	Search,
	X,
} from "lucide-react";
import {
	formatBytes,
	type ArchiveEntry,
	type ArchiveFileKind,
	type ArchiveTreeNode,
} from "~/lib/zip-archive";

interface FileTreeSidebarProps {
	tree: ArchiveTreeNode[];
	entries: ArchiveEntry[];
	selectedPath: string | null;
	onSelect: (path: string) => void;
	onCloseMobile?: () => void;
}

export function FileTreeSidebar({
	tree,
	entries,
	selectedPath,
	onSelect,
	onCloseMobile,
}: FileTreeSidebarProps) {
	const [query, setQuery] = useState("");
	const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(
		() => new Set(),
	);

	const totalSize = useMemo(
		() => entries.reduce((sum, e) => sum + e.size, 0),
		[entries],
	);

	const filteredEntries = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return null;
		return entries.filter((e) => e.path.toLowerCase().includes(q));
	}, [entries, query]);

	const toggleFolder = (path: string) => {
		setCollapsedFolders((prev) => {
			const next = new Set(prev);
			if (next.has(path)) {
				next.delete(path);
			} else {
				next.add(path);
			}
			return next;
		});
	};

	const handleSelect = (path: string) => {
		onSelect(path);
		onCloseMobile?.();
	};

	return (
		<aside className="flex flex-col h-full w-76 shrink-0 bg-md-surface-container-low border-r border-md-outline-variant text-md-on-surface select-none">
			{/* M3 Search Bar */}
			<div className="p-3">
				<div className="relative flex items-center">
					<Search className="w-4 h-4 text-md-on-surface-variant absolute left-3.5 pointer-events-none" />
					<input
						type="search"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder="ファイルを検索"
						aria-label="アーカイブ内のファイルを検索"
						className="w-full h-10 bg-md-surface-container-high text-sm text-md-on-surface placeholder:text-md-on-surface-variant rounded-full pl-10 pr-9 border border-transparent focus:outline-none focus:border-md-primary transition-colors"
					/>
					{query && (
						<button
							type="button"
							onClick={() => setQuery("")}
							aria-label="検索をクリア"
							className="md-state-layer absolute right-1.5 w-7 h-7 rounded-full flex items-center justify-center text-md-on-surface-variant cursor-pointer"
						>
							<X className="w-4 h-4" />
						</button>
					)}
				</div>
			</div>

			{/* M3 Navigation Drawer list */}
			<div className="flex-1 overflow-y-auto px-3 pb-3">
				{filteredEntries ? (
					filteredEntries.length === 0 ? (
						<p className="text-xs text-md-on-surface-variant text-center py-8 px-3">
							一致するファイルがありません
						</p>
					) : (
						<div className="space-y-0.5">
							{filteredEntries.map((entry) => {
								const active = entry.path === selectedPath;
								return (
									<button
										key={entry.path}
										type="button"
										onClick={() => handleSelect(entry.path)}
										title={entry.path}
										className={[
											"md-state-layer w-full flex items-center gap-2.5 px-3.5 py-2 rounded-full text-left text-xs transition-colors cursor-pointer",
											active
												? "bg-md-secondary-container text-md-on-secondary-container font-medium"
												: "text-md-on-surface-variant hover:text-md-on-surface",
										].join(" ")}
									>
										<FileKindIcon kind={entry.kind} active={active} />
										<span className="truncate flex-1">{entry.path}</span>
										<span
											className={[
												"text-[11px] shrink-0 tabular-nums",
												active
													? "text-md-on-secondary-container/80"
													: "text-md-on-surface-variant/80",
											].join(" ")}
										>
											{formatBytes(entry.size)}
										</span>
									</button>
								);
							})}
						</div>
					)
				) : tree.length === 0 ? (
					<p className="text-xs text-md-on-surface-variant text-center py-8 px-3">
						ZIP内にファイルがありません
					</p>
				) : (
					<div className="space-y-0.5">
						{tree.map((node) => (
							<TreeNodeItem
								key={node.path}
								node={node}
								depth={0}
								selectedPath={selectedPath}
								collapsedFolders={collapsedFolders}
								onToggleFolder={toggleFolder}
								onSelect={handleSelect}
							/>
						))}
					</div>
				)}
			</div>

			{/* Footer stats */}
			<div className="px-4 py-3 border-t border-md-outline-variant text-xs text-md-on-surface-variant flex items-center justify-between">
				<span>{entries.length} ファイル</span>
				<span className="tabular-nums">展開計 {formatBytes(totalSize)}</span>
			</div>
		</aside>
	);
}

function TreeNodeItem({
	node,
	depth,
	selectedPath,
	collapsedFolders,
	onToggleFolder,
	onSelect,
}: {
	node: ArchiveTreeNode;
	depth: number;
	selectedPath: string | null;
	collapsedFolders: Set<string>;
	onToggleFolder: (path: string) => void;
	onSelect: (path: string) => void;
}) {
	const paddingLeft = 12 + depth * 14;

	if (node.isFolder) {
		const isCollapsed = collapsedFolders.has(node.path);
		return (
			<div>
				<button
					type="button"
					onClick={() => onToggleFolder(node.path)}
					style={{ paddingLeft }}
					className="md-state-layer w-full flex items-center gap-2 pr-3 py-2 rounded-full text-left text-xs text-md-on-surface-variant hover:text-md-on-surface transition-colors cursor-pointer"
				>
					{isCollapsed ? (
						<ChevronRight className="w-3.5 h-3.5 shrink-0" />
					) : (
						<ChevronDown className="w-3.5 h-3.5 shrink-0" />
					)}
					{isCollapsed ? (
						<Folder className="w-4 h-4 shrink-0 text-md-primary" />
					) : (
						<FolderOpen className="w-4 h-4 shrink-0 text-md-primary" />
					)}
					<span className="truncate flex-1 font-medium text-md-on-surface">
						{node.name}
					</span>
					<span className="text-[11px] text-md-on-surface-variant shrink-0 tabular-nums">
						{node.fileCount}
					</span>
				</button>
				{!isCollapsed && (
					<div className="space-y-0.5 mt-0.5">
						{node.children.map((child) => (
							<TreeNodeItem
								key={child.path}
								node={child}
								depth={depth + 1}
								selectedPath={selectedPath}
								collapsedFolders={collapsedFolders}
								onToggleFolder={onToggleFolder}
								onSelect={onSelect}
							/>
						))}
					</div>
				)}
			</div>
		);
	}

	const entry = node.entry!;
	const active = entry.path === selectedPath;

	return (
		<button
			type="button"
			onClick={() => onSelect(entry.path)}
			title={`${entry.path} (${formatBytes(entry.size)})`}
			style={{ paddingLeft: paddingLeft + 14 }}
			className={[
				"md-state-layer w-full flex items-center gap-2.5 pr-3.5 py-2 rounded-full text-left text-xs transition-colors cursor-pointer",
				active
					? "bg-md-secondary-container text-md-on-secondary-container font-medium"
					: "text-md-on-surface-variant hover:text-md-on-surface",
			].join(" ")}
		>
			<FileKindIcon kind={entry.kind} active={active} />
			<span className="truncate flex-1">{node.name}</span>
			<span
				className={[
					"text-[11px] shrink-0 tabular-nums",
					active
						? "text-md-on-secondary-container/80"
						: "text-md-on-surface-variant/80",
				].join(" ")}
			>
				{formatBytes(entry.size)}
			</span>
		</button>
	);
}

function FileKindIcon({
	kind,
	active,
}: {
	kind: ArchiveFileKind;
	active: boolean;
}) {
	const cls = "w-4 h-4 shrink-0";
	const colorClass = active ? "text-md-on-secondary-container" : "text-md-primary";

	switch (kind) {
		case "html":
			return <FileCode2 className={`${cls} ${colorClass}`} />;
		case "image":
			return <FileImage className={`${cls} ${colorClass}`} />;
		case "video":
			return <FileVideo className={`${cls} ${colorClass}`} />;
		case "audio":
			return <FileAudio className={`${cls} ${colorClass}`} />;
		case "pdf":
		case "text":
			return (
				<FileText
					className={`${cls} ${active ? "text-md-on-secondary-container" : "text-md-on-surface-variant"}`}
				/>
			);
		default:
			return (
				<File
					className={`${cls} ${active ? "text-md-on-secondary-container" : "text-md-on-surface-variant"}`}
				/>
			);
	}
}
