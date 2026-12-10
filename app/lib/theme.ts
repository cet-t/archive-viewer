import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

const STORAGE_KEY = "archive-viewer-theme";

function getDocumentTheme(): ThemeMode {
	if (typeof document === "undefined") return "dark";
	return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function applyTheme(mode: ThemeMode) {
	if (typeof document === "undefined") return;
	document.documentElement.dataset.theme = mode;
	document.documentElement.classList.toggle("dark", mode === "dark");
	document.documentElement.style.colorScheme = mode;
}

export function useTheme() {
	const [theme, setThemeState] = useState<ThemeMode>("dark");

	useEffect(() => {
		setThemeState(getDocumentTheme());
	}, []);

	const setTheme = useCallback((next: ThemeMode) => {
		setThemeState(next);
		applyTheme(next);
		try {
			window.localStorage.setItem(STORAGE_KEY, next);
		} catch {
			// storage unavailable
		}
	}, []);

	const toggleTheme = useCallback(() => {
		setTheme(theme === "dark" ? "light" : "dark");
	}, [theme, setTheme]);

	return { theme, setTheme, toggleTheme };
}

export const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem("${STORAGE_KEY}");var t=(s==="light"||s==="dark")?s:(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");var r=document.documentElement;r.dataset.theme=t;r.classList.toggle("dark",t==="dark");r.style.colorScheme=t;}catch(e){}})();`;
