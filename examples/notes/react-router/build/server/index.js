import { PassThrough } from "node:stream";
import { createReadableStreamFromReadable } from "@react-router/node";
import { Link, Links, Meta, Outlet, Scripts, ScrollRestoration, ServerRouter, UNSAFE_withComponentProps, data } from "react-router";
import { isbot } from "isbot";
import { renderToPipeableStream } from "react-dom/server";
import { jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
// \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, flags) => {
	let target = Object.setPrototypeOf({}, null);
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return flags & 2 ? target : Object.preventExtensions(target);
};
// node_modules/@react-router/dev/dist/config/defaults/entry.server.node.tsx
var entry_server_node_exports = /* @__PURE__ */ __exportAll({
	default: () => handleRequest,
	streamTimeout: () => streamTimeout
});
var streamTimeout = 5e3;
function handleRequest(request, responseStatusCode, responseHeaders, routerContext, loadContext) {
	if (request.method.toUpperCase() === "HEAD") return new Response(null, {
		status: responseStatusCode,
		headers: responseHeaders
	});
	return new Promise((resolve, reject) => {
		let shellRendered = false;
		let userAgent = request.headers.get("user-agent");
		let readyOption = userAgent && isbot(userAgent) || routerContext.isSpaMode ? "onAllReady" : "onShellReady";
		let timeoutId = setTimeout(() => abort(), 6e3);
		const { pipe, abort } = renderToPipeableStream(/* @__PURE__ */ jsx(ServerRouter, {
			context: routerContext,
			url: request.url
		}), {
			[readyOption]() {
				shellRendered = true;
				const body = new PassThrough({ final(callback) {
					clearTimeout(timeoutId);
					timeoutId = void 0;
					callback();
				} });
				const stream = createReadableStreamFromReadable(body);
				responseHeaders.set("Content-Type", "text/html");
				pipe(body);
				resolve(new Response(stream, {
					headers: responseHeaders,
					status: responseStatusCode
				}));
			},
			onShellError(error) {
				reject(error);
			},
			onError(error) {
				responseStatusCode = 500;
				if (shellRendered) console.error(error);
			}
		});
	});
}
// app/root.tsx
var root_exports = /* @__PURE__ */ __exportAll({
	Layout: () => Layout,
	default: () => root_default
});
function Layout({ children }) {
	return /* @__PURE__ */ jsxs("html", {
		lang: "en",
		children: [/* @__PURE__ */ jsxs("head", { children: [
			/* @__PURE__ */ jsx("meta", {
				name: "viewport",
				content: "width=device-width, initial-scale=1"
			}),
			/* @__PURE__ */ jsx(Meta, {}),
			/* @__PURE__ */ jsx(Links, {})
		] }), /* @__PURE__ */ jsxs("body", {
			style: { margin: 0 },
			children: [
				children,
				/* @__PURE__ */ jsx(ScrollRestoration, {}),
				/* @__PURE__ */ jsx(Scripts, {})
			]
		})]
	});
}
var root_default = UNSAFE_withComponentProps(function App() {
	return /* @__PURE__ */ jsx(Outlet, {});
});
// app/lib/notes.ts
var KEY = "notes";
var FIRST = [{
	id: "1",
	text: "Buy milk",
	done: false
}, {
	id: "2",
	text: "Call the bank",
	done: true
}];
function useNotes() {
	const [notes, setNotes] = useState(null);
	useEffect(() => {
		const saved = localStorage.getItem(KEY);
		setNotes(saved ? JSON.parse(saved) : FIRST);
	}, []);
	function save(next) {
		setNotes(next);
		localStorage.setItem(KEY, JSON.stringify(next));
	}
	return {
		notes,
		save
	};
}
// app/lib/styles.ts
var page = {
	display: "flex",
	flexDirection: "column",
	alignItems: "flex-start",
	gap: 14,
	boxSizing: "border-box",
	width: "100%",
	maxWidth: 560,
	margin: "0 auto",
	padding: 24,
	fontFamily: "system-ui"
};
var title = {
	margin: 0,
	fontSize: 32,
	fontWeight: 700
};
var text = { margin: 0 };
var link = {
	fontSize: 17,
	color: "#2456c5"
};
var button = {
	border: 0,
	borderRadius: 8,
	padding: "11px 18px",
	fontFamily: "inherit",
	fontSize: 17,
	color: "#fff",
	backgroundColor: "#2456c5"
};
// app/routes/home.tsx
var home_exports = /* @__PURE__ */ __exportAll({
	default: () => home_default,
	meta: () => meta$3
});
var row = {
	display: "flex",
	alignItems: "center",
	gap: 12,
	width: "100%"
};
function meta$3() {
	return [{ title: "Notes" }, {
		name: "description",
		content: "A short list of things to do."
	}];
}
var home_default = UNSAFE_withComponentProps(function Home() {
	const { notes, save } = useNotes();
	const [text$1, setText] = useState("");
	function add() {
		if (!notes || !text$1.trim()) return;
		save([...notes, {
			id: String(notes.length + 1),
			text: text$1.trim(),
			done: false
		}]);
		setText("");
	}
	const left = notes?.filter((note) => !note.done).length ?? 0;
	return /* @__PURE__ */ jsxs("main", {
		style: page,
		children: [
			/* @__PURE__ */ jsx("h1", {
				style: title,
				children: "Notes"
			}),
			notes && /* @__PURE__ */ jsx("p", {
				style: {
					...text,
					color: "#5c6570"
				},
				children: left === 1 ? "1 thing left" : `${left} things left`
			}),
			notes?.map((note) => /* @__PURE__ */ jsxs("div", {
				style: row,
				children: [/* @__PURE__ */ jsx("input", {
					type: "checkbox",
					"aria-label": `Done: ${note.text}`,
					checked: note.done,
					onChange: () => save(notes.map((other) => other.id === note.id ? {
						...other,
						done: !other.done
					} : other)),
					style: {
						width: 24,
						height: 24,
						margin: 0
					}
				}), /* @__PURE__ */ jsx(Link, {
					to: `/note/${note.id}`,
					style: link,
					children: note.text
				})]
			}, note.id)),
			/* @__PURE__ */ jsxs("form", {
				style: row,
				onSubmit: (event) => {
					event.preventDefault();
					if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
					add();
				},
				children: [/* @__PURE__ */ jsx("input", {
					"aria-label": "New note",
					value: text$1,
					onChange: (event) => setText(event.currentTarget.value),
					style: {
						flex: 1,
						minWidth: 0,
						border: "1px solid #8a94a0",
						borderRadius: 8,
						padding: 10,
						fontSize: 17
					}
				}), /* @__PURE__ */ jsx("button", {
					type: "submit",
					disabled: !text$1.trim(),
					style: button,
					children: "Add"
				})]
			}),
			/* @__PURE__ */ jsx(Link, {
				to: "/about",
				style: link,
				children: "About"
			})
		]
	});
});
// app/routes/about.tsx
var about_exports = /* @__PURE__ */ __exportAll({
	default: () => about_default,
	meta: () => meta$2
});
function meta$2() {
	return [{ title: "About Notes" }];
}
var about_default = UNSAFE_withComponentProps(function About() {
	return /* @__PURE__ */ jsxs("main", {
		style: page,
		children: [
			/* @__PURE__ */ jsx("h1", {
				style: title,
				children: "About"
			}),
			/* @__PURE__ */ jsx("p", {
				style: text,
				children: "Notes stay on this device."
			}),
			/* @__PURE__ */ jsx(Link, {
				to: "/",
				style: link,
				children: "All notes"
			})
		]
	});
});
// app/routes/note.tsx
var note_exports = /* @__PURE__ */ __exportAll({
	default: () => note_default,
	meta: () => meta$1
});
function meta$1({ params }) {
	return [{ title: `Note ${params.id}` }];
}
var note_default = UNSAFE_withComponentProps(function Note({ params }) {
	const { notes } = useNotes();
	const [copied, setCopied] = useState(false);
	const note = notes?.find((other) => other.id === params.id);
	async function copy() {
		if (!note) return;
		await navigator.clipboard.writeText(note.text);
		setCopied(true);
	}
	return /* @__PURE__ */ jsxs("main", {
		style: page,
		children: [
			notes && /* @__PURE__ */ jsx("h1", {
				style: title,
				children: note ? note.text : "No such note"
			}),
			note && /* @__PURE__ */ jsx("p", {
				style: text,
				children: note.done ? "Done" : "Not done yet"
			}),
			note && /* @__PURE__ */ jsx("button", {
				type: "button",
				onClick: copy,
				style: button,
				children: copied ? "Copied" : "Copy text"
			}),
			/* @__PURE__ */ jsx(Link, {
				to: "/",
				style: link,
				children: "All notes"
			})
		]
	});
});
// app/routes/not-found.tsx
var not_found_exports = /* @__PURE__ */ __exportAll({
	default: () => not_found_default,
	loader: () => loader,
	meta: () => meta
});
function loader() {
	return data(null, { status: 404 });
}
function meta() {
	return [{ title: "Not found" }];
}
var not_found_default = UNSAFE_withComponentProps(function NotFound() {
	return /* @__PURE__ */ jsxs("main", {
		style: page,
		children: [/* @__PURE__ */ jsx("h1", {
			style: title,
			children: "Nothing here"
		}), /* @__PURE__ */ jsx(Link, {
			to: "/",
			style: link,
			children: "All notes"
		})]
	});
});
// \0virtual:react-router/server-manifest
var server_manifest_default = {
	"entry": {
		"module": "/assets/entry.client-DPuucbWt.js",
		"imports": ["/assets/jsx-runtime-B-Q180pL.js"],
		"css": []
	},
	"routes": {
		"root": {
			"id": "root",
			"parentId": void 0,
			"path": "",
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/root-CT6TK1E4.js",
			"imports": ["/assets/jsx-runtime-B-Q180pL.js", "/assets/lib-DRI1npAj.js"],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/home": {
			"id": "routes/home",
			"parentId": "root",
			"path": void 0,
			"index": true,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/home-B3lC0JVS.js",
			"imports": [
				"/assets/jsx-runtime-B-Q180pL.js",
				"/assets/lib-DRI1npAj.js",
				"/assets/notes-c_HJN4k2.js",
				"/assets/styles-D2xKA5F6.js"
			],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/about": {
			"id": "routes/about",
			"parentId": "root",
			"path": "about",
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/about-I40gsBi6.js",
			"imports": [
				"/assets/jsx-runtime-B-Q180pL.js",
				"/assets/lib-DRI1npAj.js",
				"/assets/styles-D2xKA5F6.js"
			],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/note": {
			"id": "routes/note",
			"parentId": "root",
			"path": "note/:id",
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": false,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/note-B46XYnvU.js",
			"imports": [
				"/assets/jsx-runtime-B-Q180pL.js",
				"/assets/lib-DRI1npAj.js",
				"/assets/notes-c_HJN4k2.js",
				"/assets/styles-D2xKA5F6.js"
			],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		},
		"routes/not-found": {
			"id": "routes/not-found",
			"parentId": "root",
			"path": "*",
			"index": void 0,
			"caseSensitive": void 0,
			"hasAction": false,
			"hasLoader": true,
			"hasClientAction": false,
			"hasClientLoader": false,
			"hasClientMiddleware": false,
			"hasDefaultExport": true,
			"hasErrorBoundary": false,
			"module": "/assets/not-found-BZd--elf.js",
			"imports": [
				"/assets/jsx-runtime-B-Q180pL.js",
				"/assets/lib-DRI1npAj.js",
				"/assets/styles-D2xKA5F6.js"
			],
			"css": [],
			"clientActionModule": void 0,
			"clientLoaderModule": void 0,
			"clientMiddlewareModule": void 0,
			"hydrateFallbackModule": void 0
		}
	},
	"url": "/assets/manifest-8905ac2c.js",
	"version": "8905ac2c",
	"sri": void 0
};
// \0virtual:react-router/server-build
var assetsBuildDirectory = "build/client";
var basename = "/";
var future = {
	"unstable_customRouteDiscovery": false,
	"unstable_enableNodeReadableStream": false,
	"unstable_optimizeDeps": false
};
var ssr = true;
var unstable_apiOnly = false;
var unstable_apiServerOrigin = void 0;
var isSpaMode = false;
var prerender = ["/", "/about"];
var routeDiscovery = {
	"mode": "lazy",
	"manifestPath": "/__manifest"
};
var publicPath = "/";
var entry = { module: entry_server_node_exports };
var routes = {
	"root": {
		id: "root",
		parentId: void 0,
		path: "",
		index: void 0,
		caseSensitive: void 0,
		module: root_exports
	},
	"routes/home": {
		id: "routes/home",
		parentId: "root",
		path: void 0,
		index: true,
		caseSensitive: void 0,
		module: home_exports
	},
	"routes/about": {
		id: "routes/about",
		parentId: "root",
		path: "about",
		index: void 0,
		caseSensitive: void 0,
		module: about_exports
	},
	"routes/note": {
		id: "routes/note",
		parentId: "root",
		path: "note/:id",
		index: void 0,
		caseSensitive: void 0,
		module: note_exports
	},
	"routes/not-found": {
		id: "routes/not-found",
		parentId: "root",
		path: "*",
		index: void 0,
		caseSensitive: void 0,
		module: not_found_exports
	}
};
var allowedActionOrigins = false;
export { allowedActionOrigins, server_manifest_default as assets, assetsBuildDirectory, basename, entry, future, isSpaMode, prerender, publicPath, routeDiscovery, routes, ssr, unstable_apiOnly, unstable_apiServerOrigin };
