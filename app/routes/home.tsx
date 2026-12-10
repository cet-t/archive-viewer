import type { Route } from "./+types/home";
import { ArchiveViewer } from "~/components/ArchiveViewer";

export function meta({}: Route.MetaArgs) {
	return [
		{ title: "Archive Viewer - ZIPアーカイブ プレビュー" },
		{
			name: "description",
			content:
				"ZIPファイルを選択してブラウザ上で直接プレビューできるローカルアーカイブビューアー",
		},
	];
}

export default function Home() {
	return <ArchiveViewer />;
}
