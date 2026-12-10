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
		<aside className="flex flex-col h-full w-72 shrink-0 bg-[#2b2d31] border-r border-[#3f4147] text-[#dbdee1] select-none">
			{/* Search header */}
			<div className="p-2.5 border-b border-[#3f4147]">
				<div className="relative">
					<Search className="w-3.5 h-3.5 text-[#949ba4] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
					<input
						type="search"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder="ファイルを検索..."
						aria-label="アーカイブ内のファイルを検索"
						className="w-full bg-[#1e1f22] text-xs text-[#f2f3f5] placeholder-[#949ba4] rounded-md pl-8 pr-7 py-1.5 border border-[#3f4147] focus:outline-none focus:border-[#5865f2]"
					/>
					{query && (
						<button
							type="button"
							onClick={() => setQuery("")}
							aria-label="検索をクリア"
							className="absolute right-2 top-1/2 -translate-y-1/2 text-[#949ba4] hover:text-[#f2f3f5]"
						>
							<X className="w-3.5 h-3.5" />
						</button>
					)}
				</div>
			</div>

			{/* Tree / search list */}
			<div className="flex-1 overflow-y-auto py-1.5 px-1.5">
				{filteredEntries ? (
					filteredEntries.length === 0 ? (
						<p className="text-xs text-[#949ba4] text-center py-8 px-3">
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
											"w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-xs transition-colors",
											active
												? "bg-[#5865f2] text-white"
												: "hover:bg-[#35373c] text-[#dbdee1]",
										].join(" ")}
									>
										<FileKindIcon
											kind={entry.kind}
											active={active}
										/>
										<span className="truncate flex-1">{entry.path}</span>
										<span
											className={[
												"text-[10px] shrink-0 tabular-nums",
												active ? "text-white/80" : "text-[#949ba4]",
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
					<p className="text-xs text-[#949ba4] text-center py-8 px-3">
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
			<div className="px-3 py-2 border-t border-[#3f4147] text-[11px] text-[#949ba4] flex items-center justify-between">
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
	const paddingLeft = 8 + depth * 14;

	if (node.isFolder) {
		const isCollapsed = collapsedFolders.has(node.path);
		return (
			<div>
				<button
					type="button"
					onClick={() => onToggleFolder(node.path)}
					style={{ paddingLeft }}
					className="w-full flex items-center gap-1.5 pr-2 py-1.5 rounded-md text-left text-xs text-[#b5bac1] hover:bg-[#35373c] hover:text-[#f2f3f5] transition-colors"
				>
					{isCollapsed ? (
						<ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#949ba4]" />
					) : (
						<ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#949ba4]" />
					)}
					{isCollapsed ? (
						<Folder className="w-3.5 h-3.5 shrink-0 text-amber-400/90" />
					) : (
						<FolderOpen className="w-3.5 h-3.5 shrink-0 text-amber-400/90" />
					)}
					<span className="truncate flex-1 font-medium">{node.name}</span>
					<span className="text-[10px] text-[#949ba4] shrink-0 tabular-nums">
						{node.fileCount}
					</span>
				</button>
				{!isCollapsed && (
					<div className="space-y-0.5">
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
				"w-full flex items-center gap-2 pr-2 py-1.5 rounded-md text-left text-xs transition-colors",
				active
					? "bg-[#5865f2] text-white"
					: "text-[#dbdee1] hover:bg-[#35373c]",
			].join(" ")}
		>
			<FileKindIcon kind={entry.kind} active={active} />
			<span className="truncate flex-1">{node.name}</span>
			<span
				className={[
					"text-[10px] shrink-0 tabular-nums",
					active ? "text-white/80" : "text-[#949ba4]",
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
	const cls = "w-3.5 h-3.5 shrink-0";
	if (active) {
		switch (kind) {
			case "html":
				return <FileCode2 className={`${cls} text-white`} />;
			case "image":
				return <FileImage className={`${cls} text-white`} />;
			case "video":
				return <FileVideo className={`${cls} text-white`} />;
			case "audio":
				return <FileAudio className={`${cls} text-white`} />;
			case "text":
			case "pdf":
				return <FileText className={`${cls} text-white`} />;
			default:
				return <File className={`${cls} text-white`} />;
		}
	}

	switch (kind) {
		case "html":
			return <FileCode2 className={`${cls} text-sky-400`} />;
		case "image":
			return <FileImage className={`${cls} text-emerald-400`} />;
		case "video":
			return <FileVideo className={`${cls} text-purple-400`} />;
		case "audio":
			return <FileAudio className={`${cls} text-pink-400`} />;
		case "pdf":
			return <FileText className={`${cls} text-rose-400`} />;
		case "text":
			return <FileText className={`${cls} text-[#b5bac1]`} />;
		default:
			return <File className={`${cls} text-[#949ba4]`} />;
	}
}
