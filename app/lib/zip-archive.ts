export type ArchiveFileKind =
	| "html"
	| "image"
	| "video"
	| "audio"
	| "pdf"
	| "text"
	| "binary";

export interface ArchiveEntry {
	path: string;
	name: string;
	dir: string;
	ext: string;
	size: number;
	compressedSize: number;
	mimeType: string;
	kind: ArchiveFileKind;
	blob: Blob;
	blobUrl: string;
	/** Lazily populated or eagerly read for text/html files */
	textContent?: string;
}

export interface ArchiveTreeNode {
	name: string;
	path: string;
	isFolder: boolean;
	entry?: ArchiveEntry;
	children: ArchiveTreeNode[];
	fileCount: number;
	totalSize: number;
}

export interface LoadedArchive {
	fileName: string;
	fileSize: number;
	entries: ArchiveEntry[];
	entryMap: Map<string, ArchiveEntry>;
	tree: ArchiveTreeNode[];
	defaultEntryPath: string | null;
	htmlTitle: string | null;
	/** Cache of rewritten HTML strings keyed by entry path */
	renderedHtmlCache: Map<string, string>;
	/** Additional object URLs created on demand (e.g. "open in new tab") */
	extraBlobUrls: string[];
}

export interface LoadProgress {
	loaded: number;
	total: number;
	currentFile?: string;
}

const MIME_BY_EXT: Record<string, string> = {
	html: "text/html; charset=utf-8",
	htm: "text/html; charset=utf-8",
	css: "text/css; charset=utf-8",
	js: "text/javascript; charset=utf-8",
	mjs: "text/javascript; charset=utf-8",
	cjs: "text/javascript; charset=utf-8",
	json: "application/json; charset=utf-8",
	xml: "application/xml; charset=utf-8",
	svg: "image/svg+xml",
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	gif: "image/gif",
	webp: "image/webp",
	avif: "image/avif",
	bmp: "image/bmp",
	ico: "image/x-icon",
	tif: "image/tiff",
	tiff: "image/tiff",
	mp4: "video/mp4",
	m4v: "video/mp4",
	webm: "video/webm",
	mov: "video/quicktime",
	ogv: "video/ogg",
	mkv: "video/x-matroska",
	mp3: "audio/mpeg",
	wav: "audio/wav",
	ogg: "audio/ogg",
	oga: "audio/ogg",
	m4a: "audio/mp4",
	flac: "audio/flac",
	aac: "audio/aac",
	opus: "audio/opus",
	woff: "font/woff",
	woff2: "font/woff2",
	ttf: "font/ttf",
	otf: "font/otf",
	eot: "application/vnd.ms-fontobject",
	pdf: "application/pdf",
	txt: "text/plain; charset=utf-8",
	md: "text/markdown; charset=utf-8",
	markdown: "text/markdown; charset=utf-8",
	csv: "text/csv; charset=utf-8",
	tsv: "text/tab-separated-values; charset=utf-8",
	log: "text/plain; charset=utf-8",
	yaml: "text/yaml; charset=utf-8",
	yml: "text/yaml; charset=utf-8",
	toml: "text/plain; charset=utf-8",
	ini: "text/plain; charset=utf-8",
	ts: "text/typescript; charset=utf-8",
	tsx: "text/typescript; charset=utf-8",
	jsx: "text/javascript; charset=utf-8",
	py: "text/x-python; charset=utf-8",
	go: "text/x-go; charset=utf-8",
	rs: "text/x-rust; charset=utf-8",
	sh: "text/x-shellscript; charset=utf-8",
	sql: "text/x-sql; charset=utf-8",
};

const TEXT_EXTENSIONS = new Set([
	"txt",
	"md",
	"markdown",
	"json",
	"css",
	"js",
	"mjs",
	"cjs",
	"ts",
	"tsx",
	"jsx",
	"xml",
	"csv",
	"tsv",
	"log",
	"yaml",
	"yml",
	"toml",
	"ini",
	"conf",
	"cfg",
	"env",
	"py",
	"rb",
	"go",
	"rs",
	"java",
	"c",
	"cpp",
	"h",
	"hpp",
	"cs",
	"php",
	"sh",
	"bash",
	"zsh",
	"sql",
	"gitignore",
	"editorconfig",
]);

const IMAGE_EXTENSIONS = new Set([
	"png",
	"jpg",
	"jpeg",
	"gif",
	"webp",
	"svg",
	"avif",
	"bmp",
	"ico",
]);

const VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "webm", "mov", "ogv"]);
const AUDIO_EXTENSIONS = new Set([
	"mp3",
	"wav",
	"ogg",
	"oga",
	"m4a",
	"flac",
	"aac",
	"opus",
]);

export function normalizeZipPath(rawPath: string): string {
	return rawPath
		.replace(/\\/g, "/")
		.replace(/^\/+/, "")
		.replace(/^\.\//, "");
}

export function isIgnoredZipEntry(normalizedPath: string): boolean {
	if (!normalizedPath) return true;
	const parts = normalizedPath.split("/");
	if (parts.some((p) => p === "__MACOSX" || p === ".DS_Store" || p === "Thumbs.db")) {
		return true;
	}
	const base = parts[parts.length - 1];
	if (base.startsWith("._")) return true;
	return false;
}

export function getExtension(filename: string): string {
	const base = filename.split("/").pop() ?? filename;
	const idx = base.lastIndexOf(".");
	if (idx <= 0 || idx === base.length - 1) return "";
	return base.slice(idx + 1).toLowerCase();
}

export function getMimeType(filename: string): string {
	const ext = getExtension(filename);
	return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export function getFileKind(filename: string): ArchiveFileKind {
	const ext = getExtension(filename);
	if (ext === "html" || ext === "htm") return "html";
	if (IMAGE_EXTENSIONS.has(ext)) return "image";
	if (VIDEO_EXTENSIONS.has(ext)) return "video";
	if (AUDIO_EXTENSIONS.has(ext)) return "audio";
	if (ext === "pdf") return "pdf";
	if (TEXT_EXTENSIONS.has(ext)) return "text";
	return "binary";
}

export function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
	if (bytes < 1024) return `${bytes} B`;
	const units = ["KB", "MB", "GB"];
	let value = bytes / 1024;
	let unitIndex = 0;
	while (value >= 1024 && unitIndex < units.length - 1) {
		value /= 1024;
		unitIndex++;
	}
	return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[unitIndex]}`;
}

export function resolveRelativePath(baseFilePath: string, relativeRef: string): string | null {
	const trimmed = relativeRef.trim();
	if (!trimmed) return null;
	if (
		trimmed.startsWith("#") ||
		trimmed.startsWith("//") ||
		/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
	) {
		return null;
	}

	// Strip query and hash for lookup
	const cleanRef = trimmed.split(/[?#]/)[0];
	if (!cleanRef) return null;

	const baseParts = baseFilePath.split("/");
	baseParts.pop(); // remove filename

	const refParts = cleanRef.startsWith("/")
		? cleanRef.slice(1).split("/")
		: [...baseParts, ...cleanRef.split("/")];

	const resolved: string[] = [];
	for (const part of refParts) {
		if (!part || part === ".") continue;
		if (part === "..") {
			resolved.pop();
		} else {
			resolved.push(part);
		}
	}

	return resolved.join("/");
}

function lookupEntry(
	entryMap: Map<string, ArchiveEntry>,
	lowerMap: Map<string, ArchiveEntry>,
	baseFilePath: string,
	rawRef: string,
): { entry: ArchiveEntry; hash: string } | null {
	const resolved = resolveRelativePath(baseFilePath, rawRef);
	if (!resolved) return null;

	const hashIdx = rawRef.indexOf("#");
	const hash = hashIdx >= 0 ? rawRef.slice(hashIdx) : "";

	const direct = entryMap.get(resolved);
	if (direct) return { entry: direct, hash };

	try {
		const decoded = decodeURIComponent(resolved);
		const byDecoded = entryMap.get(decoded);
		if (byDecoded) return { entry: byDecoded, hash };

		const byDecodedLower = lowerMap.get(decoded.toLowerCase());
		if (byDecodedLower) return { entry: byDecodedLower, hash };
	} catch {
		// ignore malformed URI sequence
	}

	const byLower = lowerMap.get(resolved.toLowerCase());
	if (byLower) return { entry: byLower, hash };

	return null;
}

function rewriteCssUrls(
	cssText: string,
	baseFilePath: string,
	entryMap: Map<string, ArchiveEntry>,
	lowerMap: Map<string, ArchiveEntry>,
): string {
	return cssText.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, quote, ref) => {
		const found = lookupEntry(entryMap, lowerMap, baseFilePath, ref);
		if (!found) return full;
		return `url(${quote || '"'}${found.entry.blobUrl}${quote || '"'})`;
	});
}

function rewriteSrcset(
	srcset: string,
	baseFilePath: string,
	entryMap: Map<string, ArchiveEntry>,
	lowerMap: Map<string, ArchiveEntry>,
): string {
	return srcset
		.split(",")
		.map((candidate) => {
			const trimmed = candidate.trim();
			if (!trimmed) return candidate;
			const parts = trimmed.split(/\s+/);
			const url = parts[0];
			const descriptor = parts.slice(1).join(" ");
			const found = lookupEntry(entryMap, lowerMap, baseFilePath, url);
			if (!found) return trimmed;
			return descriptor ? `${found.entry.blobUrl} ${descriptor}` : found.entry.blobUrl;
		})
		.join(", ");
}

export interface SandboxedHtmlResult {
	html: string;
	assetPaths: string[];
	cssTemplates: Record<string, string>;
}

function rewriteCssWithPlaceholders(
	cssText: string,
	baseFilePath: string,
	entryMap: Map<string, ArchiveEntry>,
	lowerMap: Map<string, ArchiveEntry>,
	referencedPaths: Set<string>,
): string {
	return cssText.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, quote, ref) => {
		const found = lookupEntry(entryMap, lowerMap, baseFilePath, ref);
		if (!found) return full;
		referencedPaths.add(found.entry.path);
		return `url(${quote || '"'}<<<AV_ASSET:${encodeURIComponent(found.entry.path)}:AV_ASSET>>>${quote || '"'})`;
	});
}

/**
 * Builds HTML safe for rendering inside an opaque-origin sandboxed iframe
 * (without `allow-same-origin`). Local assets are hydrated inside the iframe's
 * own origin via `postMessage` + `URL.createObjectURL`, avoiding Chrome's
 * cross-partition Blob URL restrictions while preserving strict XSS isolation.
 */
export function buildSandboxedHtml(
	archive: LoadedArchive,
	htmlEntry: ArchiveEntry,
	frameId: string,
): SandboxedHtmlResult {
	const rawHtml = htmlEntry.textContent ?? "";
	const lowerMap = new Map<string, ArchiveEntry>();
	for (const [k, v] of archive.entryMap.entries()) {
		lowerMap.set(k.toLowerCase(), v);
	}

	const parser = new DOMParser();
	const doc = parser.parseFromString(rawHtml, "text/html");
	const referencedPaths = new Set<string>();
	const cssTemplates: Record<string, string> = {};

	const rewriteAttr = (selector: string, attr: string) => {
		for (const node of doc.querySelectorAll(selector)) {
			const val = node.getAttribute(attr);
			if (!val) continue;
			const found = lookupEntry(archive.entryMap, lowerMap, htmlEntry.path, val);
			if (!found) continue;
			referencedPaths.add(found.entry.path);
			node.setAttribute(`data-av-${attr}`, found.entry.path);
			node.removeAttribute(attr);
		}
	};

	rewriteAttr("img[src]", "src");
	rewriteAttr("video[src]", "src");
	rewriteAttr("video[poster]", "poster");
	rewriteAttr("audio[src]", "src");
	rewriteAttr("source[src]", "src");
	rewriteAttr("track[src]", "src");
	rewriteAttr("iframe[src]", "src");
	rewriteAttr("embed[src]", "src");
	rewriteAttr("input[src]", "src");
	rewriteAttr("object[data]", "data");

	// Linked stylesheets and other <link> elements
	for (const link of doc.querySelectorAll("link[href]")) {
		const val = link.getAttribute("href");
		if (!val) continue;
		const found = lookupEntry(archive.entryMap, lowerMap, htmlEntry.path, val);
		if (!found) continue;
		if (found.entry.ext === "css" && found.entry.textContent?.includes("url(")) {
			cssTemplates[found.entry.path] = rewriteCssWithPlaceholders(
				found.entry.textContent,
				found.entry.path,
				archive.entryMap,
				lowerMap,
				referencedPaths,
			);
		}
		referencedPaths.add(found.entry.path);
		link.setAttribute("data-av-href", found.entry.path);
		link.removeAttribute("href");
	}

	// Local <script src="..."> tags
	for (const script of doc.querySelectorAll("script[src]")) {
		const val = script.getAttribute("src");
		if (!val) continue;
		const found = lookupEntry(archive.entryMap, lowerMap, htmlEntry.path, val);
		if (!found) continue;
		referencedPaths.add(found.entry.path);
		script.setAttribute("data-av-script-src", found.entry.path);
		script.removeAttribute("src");
	}

	// srcset attributes
	for (const node of doc.querySelectorAll("img[srcset], source[srcset]")) {
		const val = node.getAttribute("srcset");
		if (!val) continue;
		let changed = false;
		const template = val
			.split(",")
			.map((candidate) => {
				const trimmed = candidate.trim();
				if (!trimmed) return candidate;
				const parts = trimmed.split(/\s+/);
				const url = parts[0];
				const descriptor = parts.slice(1).join(" ");
				const found = lookupEntry(archive.entryMap, lowerMap, htmlEntry.path, url);
				if (!found) return trimmed;
				changed = true;
				referencedPaths.add(found.entry.path);
				const token = `<<<AV_ASSET:${encodeURIComponent(found.entry.path)}:AV_ASSET>>>`;
				return descriptor ? `${token} ${descriptor}` : token;
			})
			.join(", ");
		if (changed) {
			node.setAttribute("data-av-srcset", template);
			node.removeAttribute("srcset");
		}
	}

	// Anchor links
	for (const anchor of doc.querySelectorAll("a[href]")) {
		const href = anchor.getAttribute("href");
		if (!href) continue;
		const trimmedHref = href.trim();
		const found = lookupEntry(archive.entryMap, lowerMap, htmlEntry.path, href);
		if (!found) {
			if (/^https?:\/\//i.test(trimmedHref)) {
				anchor.setAttribute("target", "_blank");
				anchor.setAttribute("rel", "noopener noreferrer");
			}
			continue;
		}
		if (found.entry.kind === "html") {
			anchor.setAttribute("href", `#archive-nav:${encodeURIComponent(found.entry.path)}`);
			anchor.setAttribute("data-archive-nav", found.entry.path);
		} else {
			referencedPaths.add(found.entry.path);
			anchor.setAttribute("data-av-href", found.entry.path);
			if (found.hash) {
				anchor.setAttribute("data-av-hash", found.hash);
			}
			anchor.removeAttribute("href");
			if (!anchor.hasAttribute("download")) {
				anchor.setAttribute("target", "_blank");
				anchor.setAttribute("rel", "noopener noreferrer");
			}
		}
	}

	// Inline <style> url(...)
	for (const styleEl of doc.querySelectorAll("style")) {
		if (styleEl.textContent && styleEl.textContent.includes("url(")) {
			const templated = rewriteCssWithPlaceholders(
				styleEl.textContent,
				htmlEntry.path,
				archive.entryMap,
				lowerMap,
				referencedPaths,
			);
			if (templated !== styleEl.textContent) {
				styleEl.setAttribute("data-av-css", "1");
				styleEl.textContent = templated;
			}
		}
	}

	// Inline style="..." url(...)
	for (const styledEl of doc.querySelectorAll("[style]")) {
		const styleVal = styledEl.getAttribute("style");
		if (styleVal && styleVal.includes("url(")) {
			const templated = rewriteCssWithPlaceholders(
				styleVal,
				htmlEntry.path,
				archive.entryMap,
				lowerMap,
				referencedPaths,
			);
			if (templated !== styleVal) {
				styledEl.setAttribute("data-av-style", templated);
				styledEl.setAttribute("style", templated);
			}
		}
	}

	// Always inject navigation guard & asset hydrator so in-page hash links (e.g. reply jumps)
	// never trigger about:srcdoc fallback-base-URL navigation back to the host page.
	const bootstrap = doc.createElement("script");
	const safeFrameId = JSON.stringify(frameId);
	const needsAssetHydration = referencedPaths.size > 0;
	bootstrap.textContent = `
(function() {
	var FRAME_ID = ${safeFrameId};
	var hydrated = false;
	var createdUrls = [];

	function replaceTokens(text, urlMap) {
		return text.replace(/<<<AV_ASSET:([^<>]+?):AV_ASSET>>>/g, function(full, enc) {
			try {
				var p = decodeURIComponent(enc);
				return urlMap[p] || full;
			} catch (e) {
				return full;
			}
		});
	}

	function hydrate(payload) {
		if (hydrated || !payload || payload.id !== FRAME_ID) return;
		hydrated = true;
		var blobs = payload.assets || {};
		var cssTemplates = payload.cssTemplates || {};
		var urlMap = Object.create(null);

		for (var path in blobs) {
			if (Object.prototype.hasOwnProperty.call(blobs, path)) {
				var url = URL.createObjectURL(blobs[path]);
				urlMap[path] = url;
				createdUrls.push(url);
			}
		}

		// Hydrate external CSS templates with iframe-local blob URLs
		for (var cssPath in cssTemplates) {
			if (Object.prototype.hasOwnProperty.call(cssTemplates, cssPath)) {
				var resolvedCss = replaceTokens(cssTemplates[cssPath], urlMap);
				var cssBlob = new Blob([resolvedCss], { type: "text/css; charset=utf-8" });
				var cssUrl = URL.createObjectURL(cssBlob);
				urlMap[cssPath] = cssUrl;
				createdUrls.push(cssUrl);
			}
		}

		var attrs = ["src", "poster", "data", "href"];
		for (var i = 0; i < attrs.length; i++) {
			var attr = attrs[i];
			var dataAttr = "data-av-" + attr;
			var nodes = document.querySelectorAll("[" + dataAttr + "]");
			for (var j = 0; j < nodes.length; j++) {
				var el = nodes[j];
				var p = el.getAttribute(dataAttr);
				var u = p && urlMap[p];
				if (u) {
					var hash = el.getAttribute("data-av-hash") || "";
					el.setAttribute(attr, u + hash);
				}
			}
		}

		var mediaNodes = document.querySelectorAll("video, audio");
		for (var v = 0; v < mediaNodes.length; v++) {
			if (mediaNodes[v].querySelector("source[data-av-src]")) {
				try { mediaNodes[v].load(); } catch (e) {}
			}
		}

		var srcsetNodes = document.querySelectorAll("[data-av-srcset]");
		for (var k = 0; k < srcsetNodes.length; k++) {
			var sEl = srcsetNodes[k];
			var tmpl = sEl.getAttribute("data-av-srcset");
			if (tmpl) sEl.setAttribute("srcset", replaceTokens(tmpl, urlMap));
		}

		var styleBlocks = document.querySelectorAll("style[data-av-css]");
		for (var m = 0; m < styleBlocks.length; m++) {
			var st = styleBlocks[m];
			if (st.textContent) st.textContent = replaceTokens(st.textContent, urlMap);
		}

		var styledNodes = document.querySelectorAll("[data-av-style]");
		for (var n = 0; n < styledNodes.length; n++) {
			var sn = styledNodes[n];
			var sTmpl = sn.getAttribute("data-av-style");
			if (sTmpl) sn.setAttribute("style", replaceTokens(sTmpl, urlMap));
		}

		var scriptNodes = document.querySelectorAll("script[data-av-script-src]");
		for (var s = 0; s < scriptNodes.length; s++) {
			var oldScript = scriptNodes[s];
			var sp = oldScript.getAttribute("data-av-script-src");
			var su = sp && urlMap[sp];
			if (su && oldScript.parentNode) {
				var fresh = document.createElement("script");
				fresh.src = su;
				oldScript.parentNode.replaceChild(fresh, oldScript);
			}
		}
	}

	if (${needsAssetHydration ? "true" : "false"}) {
		window.addEventListener("message", function(ev) {
			if (ev.data && ev.data.type === "archive-viewer:assets") {
				hydrate(ev.data);
			}
		});

		window.addEventListener("unload", function() {
			for (var i = 0; i < createdUrls.length; i++) {
				URL.revokeObjectURL(createdUrls[i]);
			}
		});
	}

	document.addEventListener("click", function(e) {
		var el = e.target && e.target.closest ? e.target.closest("a[href]") : null;
		if (!el) return;

		if (el.hasAttribute("data-archive-nav")) {
			e.preventDefault();
			var targetPath = el.getAttribute("data-archive-nav");
			if (targetPath && window.parent) {
				window.parent.postMessage({ type: "archive-viewer:navigate", path: targetPath }, "*");
			}
			return;
		}

		var rawHref = (el.getAttribute("href") || "").trim();
		if (rawHref.charAt(0) === "#") {
			e.preventDefault();
			var id = rawHref.slice(1);
			if (!id) {
				window.scrollTo({ top: 0, behavior: "smooth" });
				return;
			}
			var targetEl = document.getElementById(id);
			if (!targetEl) {
				try { targetEl = document.getElementById(decodeURIComponent(id)); } catch (err) {}
			}
			if (!targetEl && typeof CSS !== "undefined" && CSS.escape) {
				try { targetEl = document.querySelector('[name="' + CSS.escape(id) + '"]'); } catch (err) {}
			}
			if (targetEl && targetEl.scrollIntoView) {
				targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
			}
			return;
		}

		// Prevent unresolved relative/empty links from navigating the srcdoc iframe to the host app
		if (
			!el.hasAttribute("download") &&
			el.getAttribute("target") !== "_blank" &&
			!/^(mailto:|tel:|javascript:)/i.test(rawHref)
		) {
			e.preventDefault();
		}
	}, true);

	if (${needsAssetHydration ? "true" : "false"} && window.parent) {
		window.parent.postMessage({ type: "archive-viewer:ready", id: FRAME_ID }, "*");
	}
})();
`;
	(doc.body ?? doc.documentElement).appendChild(bootstrap);

	return {
		html: `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`,
		assetPaths: Array.from(referencedPaths),
		cssTemplates,
	};
}

export function buildRenderedHtml(
	archive: LoadedArchive,
	htmlEntry: ArchiveEntry,
): string {
	const cached = archive.renderedHtmlCache.get(htmlEntry.path);
	if (cached !== undefined) return cached;

	const rawHtml = htmlEntry.textContent ?? "";
	const lowerMap = new Map<string, ArchiveEntry>();
	for (const [k, v] of archive.entryMap.entries()) {
		lowerMap.set(k.toLowerCase(), v);
	}

	const parser = new DOMParser();
	const doc = parser.parseFromString(rawHtml, "text/html");

	const rewriteAttr = (selector: string, attr: string) => {
		const nodes = doc.querySelectorAll(selector);
		for (const node of nodes) {
			const val = node.getAttribute(attr);
			if (!val) continue;
			const found = lookupEntry(archive.entryMap, lowerMap, htmlEntry.path, val);
			if (found) {
				node.setAttribute(attr, found.entry.blobUrl);
			}
		}
	};

	rewriteAttr("img[src]", "src");
	rewriteAttr("video[src]", "src");
	rewriteAttr("video[poster]", "poster");
	rewriteAttr("audio[src]", "src");
	rewriteAttr("source[src]", "src");
	rewriteAttr("track[src]", "src");
	rewriteAttr("script[src]", "src");
	rewriteAttr("iframe[src]", "src");
	rewriteAttr("embed[src]", "src");
	rewriteAttr("input[src]", "src");
	rewriteAttr("object[data]", "data");
	rewriteAttr("link[href]", "href");

	for (const node of doc.querySelectorAll("img[srcset], source[srcset]")) {
		const val = node.getAttribute("srcset");
		if (!val) continue;
		node.setAttribute(
			"srcset",
			rewriteSrcset(val, htmlEntry.path, archive.entryMap, lowerMap),
		);
	}

	let hasInternalHtmlNav = false;
	for (const anchor of doc.querySelectorAll("a[href]")) {
		const href = anchor.getAttribute("href");
		if (!href) continue;
		const found = lookupEntry(archive.entryMap, lowerMap, htmlEntry.path, href);
		if (!found) {
			// External links should open safely in a new tab instead of navigating the sandboxed iframe
			if (/^https?:\/\//i.test(href.trim()) && !anchor.getAttribute("target")) {
				anchor.setAttribute("target", "_blank");
				anchor.setAttribute("rel", "noopener noreferrer");
			}
			continue;
		}
		if (found.entry.kind === "html") {
			hasInternalHtmlNav = true;
			anchor.setAttribute("href", `#archive-nav:${encodeURIComponent(found.entry.path)}`);
			anchor.setAttribute("data-archive-nav", found.entry.path);
		} else {
			anchor.setAttribute("href", `${found.entry.blobUrl}${found.hash}`);
			if (!anchor.hasAttribute("download")) {
				anchor.setAttribute("target", "_blank");
				anchor.setAttribute("rel", "noopener noreferrer");
			}
		}
	}

	// Rewrite url(...) in inline <style> blocks
	for (const styleEl of doc.querySelectorAll("style")) {
		if (styleEl.textContent) {
			styleEl.textContent = rewriteCssUrls(
				styleEl.textContent,
				htmlEntry.path,
				archive.entryMap,
				lowerMap,
			);
		}
	}

	// Rewrite url(...) in inline style attributes
	for (const styledEl of doc.querySelectorAll("[style]")) {
		const styleVal = styledEl.getAttribute("style");
		if (styleVal && styleVal.includes("url(")) {
			styledEl.setAttribute(
				"style",
				rewriteCssUrls(styleVal, htmlEntry.path, archive.entryMap, lowerMap),
			);
		}
	}

	if (hasInternalHtmlNav) {
		const navScript = doc.createElement("script");
		navScript.textContent = `
			document.addEventListener("click", function(e) {
				var el = e.target && e.target.closest ? e.target.closest("a[data-archive-nav]") : null;
				if (!el) return;
				e.preventDefault();
				var targetPath = el.getAttribute("data-archive-nav");
				if (targetPath && window.parent) {
					window.parent.postMessage({ type: "archive-viewer:navigate", path: targetPath }, "*");
				}
			});
		`;
		(doc.body ?? doc.documentElement).appendChild(navScript);
	}

	const serialized = `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
	archive.renderedHtmlCache.set(htmlEntry.path, serialized);
	return serialized;
}

export function extractHtmlTitle(htmlText: string): string | null {
	const match = htmlText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
	if (!match) return null;
	const decoded = match[1].replace(/\s+/g, " ").trim();
	return decoded || null;
}

export function findDefaultEntryPath(entries: ArchiveEntry[]): string | null {
	if (entries.length === 0) return null;

	const htmlEntries = entries.filter((e) => e.kind === "html");
	if (htmlEntries.length > 0) {
		const ranked = [...htmlEntries].sort((a, b) => {
			const score = (entry: ArchiveEntry): number => {
				const lower = entry.path.toLowerCase();
				const depth = entry.path.split("/").length - 1;
				const nameLower = entry.name.toLowerCase();
				if (lower === "archive.html") return 0;
				if (lower === "index.html") return 1;
				if (depth === 1 && nameLower === "archive.html") return 2;
				if (depth === 1 && nameLower === "index.html") return 3;
				return 10 + depth * 10 + (nameLower === "archive.html" ? 0 : nameLower === "index.html" ? 1 : 2);
			};
			const diff = score(a) - score(b);
			if (diff !== 0) return diff;
			return a.path.localeCompare(b.path);
		});
		return ranked[0].path;
	}

	const preferredOrder: ArchiveFileKind[] = ["image", "pdf", "video", "audio", "text", "binary"];
	for (const kind of preferredOrder) {
		const hit = entries.find((e) => e.kind === kind);
		if (hit) return hit.path;
	}

	return entries[0].path;
}

export function buildFileTree(entries: ArchiveEntry[]): ArchiveTreeNode[] {
	const root: ArchiveTreeNode = {
		name: "",
		path: "",
		isFolder: true,
		children: [],
		fileCount: 0,
		totalSize: 0,
	};

	const folderMap = new Map<string, ArchiveTreeNode>();
	folderMap.set("", root);

	const getOrCreateFolder = (folderPath: string): ArchiveTreeNode => {
		const existing = folderMap.get(folderPath);
		if (existing) return existing;

		const parts = folderPath.split("/");
		const name = parts[parts.length - 1];
		const parentPath = parts.slice(0, -1).join("/");
		const parent = getOrCreateFolder(parentPath);

		const node: ArchiveTreeNode = {
			name,
			path: folderPath,
			isFolder: true,
			children: [],
			fileCount: 0,
			totalSize: 0,
		};
		parent.children.push(node);
		folderMap.set(folderPath, node);
		return node;
	};

	for (const entry of entries) {
		const parent = getOrCreateFolder(entry.dir);
		parent.children.push({
			name: entry.name,
			path: entry.path,
			isFolder: false,
			entry,
			children: [],
			fileCount: 1,
			totalSize: entry.size,
		});
	}

	const finalize = (node: ArchiveTreeNode): { count: number; size: number } => {
		if (!node.isFolder) {
			return { count: 1, size: node.totalSize };
		}
		node.children.sort((a, b) => {
			if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
			return a.name.localeCompare(b.name, "ja");
		});
		let count = 0;
		let size = 0;
		for (const child of node.children) {
			const res = finalize(child);
			count += res.count;
			size += res.size;
		}
		node.fileCount = count;
		node.totalSize = size;
		return { count, size };
	};

	finalize(root);
	return root.children;
}

export async function loadZipArchive(
	file: File,
	onProgress?: (progress: LoadProgress) => void,
): Promise<LoadedArchive> {
	const JSZip = (await import("jszip")).default;
	const arrayBuffer = await file.arrayBuffer();

	let zip: Awaited<ReturnType<typeof JSZip.loadAsync>>;
	try {
		zip = await JSZip.loadAsync(arrayBuffer);
	} catch (err) {
		throw new Error(
			"ZIPファイルの読み込みに失敗しました。有効なZIPアーカイブであることを確認してください。",
			{ cause: err },
		);
	}

	const fileObjects: Array<{
		normalizedPath: string;
		zipObj: (typeof zip.files)[string];
	}> = [];

	for (const [rawName, zipObj] of Object.entries(zip.files)) {
		if (zipObj.dir) continue;
		const normalizedPath = normalizeZipPath(rawName);
		if (isIgnoredZipEntry(normalizedPath)) continue;
		fileObjects.push({ normalizedPath, zipObj });
	}

	const entries: ArchiveEntry[] = [];
	const entryMap = new Map<string, ArchiveEntry>();
	const total = fileObjects.length;

	for (let i = 0; i < fileObjects.length; i++) {
		const { normalizedPath, zipObj } = fileObjects[i];
		onProgress?.({ loaded: i, total, currentFile: normalizedPath });

		const parts = normalizedPath.split("/");
		const name = parts[parts.length - 1];
		const dir = parts.slice(0, -1).join("/");
		const ext = getExtension(name);
		const mimeType = getMimeType(name);
		const kind = getFileKind(name);

		const arrayBuf = await zipObj.async("arraybuffer");
		const blob = new Blob([arrayBuf], { type: mimeType });
		const blobUrl = URL.createObjectURL(blob);

		let textContent: string | undefined;
		if (kind === "html" || ext === "css" || (kind === "text" && arrayBuf.byteLength <= 5 * 1024 * 1024)) {
			textContent = new TextDecoder("utf-8").decode(arrayBuf);
		}

		// Access internal JSZip metadata if available for compressed size
		const internalData = (zipObj as unknown as { _data?: { compressedSize?: number } })._data;
		const compressedSize = internalData?.compressedSize ?? 0;

		const entry: ArchiveEntry = {
			path: normalizedPath,
			name,
			dir,
			ext,
			size: arrayBuf.byteLength,
			compressedSize,
			mimeType,
			kind,
			blob,
			blobUrl,
			textContent,
		};

		entries.push(entry);
		entryMap.set(normalizedPath, entry);
	}

	// Second pass: rewrite relative url(...) inside CSS files so linked stylesheets resolve assets
	const lowerMap = new Map<string, ArchiveEntry>();
	for (const [k, v] of entryMap.entries()) {
		lowerMap.set(k.toLowerCase(), v);
	}
	for (const entry of entries) {
		if (entry.ext === "css" && entry.textContent && entry.textContent.includes("url(")) {
			const rewrittenCss = rewriteCssUrls(entry.textContent, entry.path, entryMap, lowerMap);
			if (rewrittenCss !== entry.textContent) {
				URL.revokeObjectURL(entry.blobUrl);
				const cssBlob = new Blob([rewrittenCss], { type: entry.mimeType });
				entry.blob = cssBlob;
				entry.blobUrl = URL.createObjectURL(cssBlob);
			}
		}
	}

	onProgress?.({ loaded: total, total });

	const defaultEntryPath = findDefaultEntryPath(entries);
	const defaultEntry = defaultEntryPath ? entryMap.get(defaultEntryPath) : undefined;
	const htmlTitle =
		defaultEntry?.kind === "html" && defaultEntry.textContent
			? extractHtmlTitle(defaultEntry.textContent)
			: null;

	return {
		fileName: file.name,
		fileSize: file.size,
		entries,
		entryMap,
		tree: buildFileTree(entries),
		defaultEntryPath,
		htmlTitle,
		renderedHtmlCache: new Map(),
		extraBlobUrls: [],
	};
}

export function disposeArchive(archive: LoadedArchive | null): void {
	if (!archive) return;
	for (const entry of archive.entries) {
		URL.revokeObjectURL(entry.blobUrl);
	}
	for (const url of archive.extraBlobUrls) {
		URL.revokeObjectURL(url);
	}
	archive.renderedHtmlCache.clear();
	archive.extraBlobUrls.length = 0;
}

export function createOpenInNewTabUrl(
	archive: LoadedArchive,
	entry: ArchiveEntry,
): string {
	if (entry.kind === "html") {
		const rendered = buildRenderedHtml(archive, entry);
		const blob = new Blob([rendered], { type: "text/html; charset=utf-8" });
		const url = URL.createObjectURL(blob);
		archive.extraBlobUrls.push(url);
		return url;
	}
	return entry.blobUrl;
}
